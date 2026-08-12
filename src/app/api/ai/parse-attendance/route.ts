import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

export const maxDuration = 60;

// ── Model tiers ──────────────────────────────────────────────────────────────
// Swap these two constants if free-tier availability changes (e.g. to
// 'gemini-3.5-flash' / 'gemini-3.1-pro-preview' once confirmed in AI Studio).
const PRIMARY_MODEL = 'gemini-2.5-flash';    // fast, strong, free-tier — default
const ESCALATION_MODEL = 'gemini-2.5-pro';   // used only when the primary pass looks weak

// ── Structured-output schema (eliminates fragile JSON scraping) ──────────────
const attendanceSchema = {
    type: Type.OBJECT,
    properties: {
        subjects: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING },
                    shortName: { type: Type.STRING },
                    code: { type: Type.STRING },
                    type: { type: Type.STRING, enum: ['LECTURE', 'LAB'] },
                    attended: { type: Type.INTEGER },
                    total: { type: Type.INTEGER },
                    confidence: { type: Type.NUMBER },
                },
                required: ['name', 'type', 'attended', 'total'],
            },
        },
        warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ['subjects'],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any;

const ATTENDANCE_PROMPT = `You are an expert attendance-data extractor for Indian college portals (GTU, Mumbai University, VTU, SPPU, CHARUSAT/CSPIT). Accuracy and completeness are critical — the student relies on this to avoid manual entry.

Work through these steps before producing output:

STEP 1 — LOCATE THE TABLE: Find the attendance table. It commonly has:
  - A Course column in "CEUC201 / FSE" form (course code / abbreviation).
  - A Class Type column: LECT, LAB, TH, PR, Theory, Practical, TW.
  - A Present/Total figure: "18/32", "18 out of 32", "(18,32)".
  - A Percentage column (IGNORE it — use only the raw attended/total counts).
  - Optionally a full Course Name column.

STEP 2 — EXTRACT EVERY ROW: Output one entry per subject row. If the SAME subject appears twice (once as LECT and once as LAB/PR), emit TWO separate entries — one LECTURE and one LAB.

STEP 3 — CLASSIFY:
  - type = "LAB" for LAB / PR / Practical / P / TW / Elective-Practical.
  - type = "LECTURE" for LECT / TH / Theory / Lecture / L.

STEP 4 — FIELDS per entry:
  - name: the FULL course name (e.g. "Fundamentals of Software Engineering"); if only an abbreviation is visible, use it.
  - shortName: the abbreviation (e.g. FSE, COA, FDSA, DAA) — the part after the slash in "CODE / SHORT".
  - code: the course code (e.g. CEUC201, ITUC202) — the part before the slash.
  - attended: integer attended count.  total: integer total conducted (NOT the percentage).
  - confidence: 0.0-1.0 for how sure you are about this row.

Number formats:  "18/32" → attended:18,total:32 ·  "83% (18/32)" → 18,32 ·  "(18, 32)" → 18,32

SKIP: rows with total=0, grand-total rows, header rows, percentage-only rows.
Add a note to "warnings" for any row you could not read confidently.`;

interface RawAttendance { subjects: any[]; warnings: string[] } // eslint-disable-line @typescript-eslint/no-explicit-any

function parseAttendanceResponse(raw: string): RawAttendance {
    const text = (raw ?? '').trim()
        .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    let parsed: any; // eslint-disable-line @typescript-eslint/no-explicit-any
    try { parsed = JSON.parse(text); }
    catch {
        const objMatch = text.match(/\{[\s\S]*\}/);
        const arrMatch = text.match(/\[[\s\S]*\]/);
        parsed = objMatch ? JSON.parse(objMatch[0]) : (arrMatch ? JSON.parse(arrMatch[0]) : {});
    }
    const subjects = Array.isArray(parsed) ? parsed : (parsed?.subjects || []);
    const warnings = Array.isArray(parsed?.warnings) ? parsed.warnings.map(String) : [];
    return { subjects: Array.isArray(subjects) ? subjects : [], warnings };
}

// Cheap heuristic: retry with the stronger model when the primary pass looks weak.
function needsEscalation(subjects: any[]): boolean { // eslint-disable-line @typescript-eslint/no-explicit-any
    const valid = subjects.filter(s => s?.name && Number(s?.total) > 0);
    if (valid.length === 0) return true;
    const lowConf = valid.filter(s => typeof s.confidence === 'number' && s.confidence < 0.5).length;
    return lowConf >= Math.ceil(valid.length * 0.3);
}

export async function POST(req: Request) {
    try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ error: 'GEMINI_API_KEY not configured on server.' }, { status: 503 });
        }

        let body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
        try { body = await req.json(); }
        catch { return NextResponse.json({ error: 'Request body too large. Please ensure image is compressed.' }, { status: 413 }); }

        const { imageBase64, mimeType } = body;
        if (!imageBase64 || !mimeType) {
            return NextResponse.json({ error: 'imageBase64 and mimeType are required' }, { status: 400 });
        }

        const ai = new GoogleGenAI({ apiKey });

        const runModel = async (model: string): Promise<RawAttendance> => {
            const response = await ai.models.generateContent({
                model,
                contents: [{
                    role: 'user',
                    parts: [
                        { text: ATTENDANCE_PROMPT },
                        { inlineData: { mimeType: mimeType as string, data: imageBase64 } },
                    ],
                }],
                config: {
                    temperature: 0.05,
                    maxOutputTokens: 8192,
                    responseMimeType: 'application/json',
                    responseSchema: attendanceSchema,
                },
            });
            return parseAttendanceResponse(response.text ?? '');
        };

        // Primary pass
        let result = await runModel(PRIMARY_MODEL);
        let modelUsed = PRIMARY_MODEL;

        // Escalate only when the primary pass looks weak
        if (needsEscalation(result.subjects)) {
            try {
                const escalated = await runModel(ESCALATION_MODEL);
                const validEsc = escalated.subjects.filter((s: any) => s?.name && Number(s?.total) > 0).length; // eslint-disable-line @typescript-eslint/no-explicit-any
                const validPri = result.subjects.filter((s: any) => s?.name && Number(s?.total) > 0).length; // eslint-disable-line @typescript-eslint/no-explicit-any
                if (validEsc >= validPri) { result = escalated; modelUsed = ESCALATION_MODEL; }
            } catch (e) {
                console.warn('[parse-attendance] escalation failed:', (e as Error)?.message);
            }
        }

        const cleaned = result.subjects
            .filter((s: any) => s.name && Number(s.total) > 0) // eslint-disable-line @typescript-eslint/no-explicit-any
            .map((s: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
                name: String(s.name).trim(),
                shortName: String(s.shortName || '').trim().toUpperCase() || String(s.name).split(' ').map((w: string) => w[0]).join('').toUpperCase(),
                code: String(s.code || '').trim(),
                type: s.type === 'LAB' ? 'LAB' : 'LECTURE',
                attended: Math.max(0, parseInt(s.attended) || 0),
                total: Math.max(1, parseInt(s.total) || 1),
            }));

        if (cleaned.length === 0) {
            return NextResponse.json({
                error: 'No valid attendance rows found. Ensure the screenshot shows subject names and counts.',
                warnings: result.warnings,
            }, { status: 422 });
        }

        return NextResponse.json({ subjects: cleaned, warnings: result.warnings, modelUsed });
    } catch (err: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
        const msg = err?.message || String(err);
        console.error('[parse-attendance]', msg);
        if (msg.includes('429') || msg.toLowerCase().includes('quota')) {
            return NextResponse.json({ error: 'API rate limit reached. Please wait 1 minute and try again, or use manual entry.' }, { status: 429 });
        }
        return NextResponse.json({ error: `Attendance parsing failed: ${msg}` }, { status: 500 });
    }
}
