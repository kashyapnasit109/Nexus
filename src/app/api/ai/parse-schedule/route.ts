import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

export const maxDuration = 60;

// ── Model tiers ──────────────────────────────────────────────────────────────
// Swap these two constants if free-tier availability changes (e.g. to
// 'gemini-3.5-flash' / 'gemini-3.1-pro-preview' once confirmed in AI Studio).
const PRIMARY_MODEL = 'gemini-2.5-flash';    // fast, strong, free-tier — default
const ESCALATION_MODEL = 'gemini-2.5-pro';   // used only when the primary pass looks weak

// ── Structured-output schema (eliminates fragile JSON scraping) ──────────────
const scheduleSchema = {
    type: Type.OBJECT,
    properties: {
        orientationDetected: { type: Type.STRING },
        schedule: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    subjectName: { type: Type.STRING },
                    subjectShort: { type: Type.STRING },
                    dayOfWeek: { type: Type.INTEGER },
                    type: { type: Type.STRING, enum: ['LECTURE', 'LAB'] },
                    periodsCount: { type: Type.INTEGER },
                    confidence: { type: Type.NUMBER },
                },
                required: ['subjectName', 'dayOfWeek', 'type', 'periodsCount'],
            },
        },
        warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ['schedule'],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any;

function buildSchedulePrompt(subjects: string[], userBatch: string): string {
    const subjectList = subjects.length > 0
        ? subjects.map((s, i) => `  ${i + 1}. ${s}`).join('\n')
        : '  (none provided — infer subject names directly from the timetable and its legend)';

    const batchRule = userBatch
        ? `The student's BATCH is "${userBatch}".
- Timetable cells are often split into per-batch sub-columns/sub-cells labelled like A1/A2/B1/B2/C1/C2 or Gr-A/Gr-B (frequently tiny superscripts).
- For such split cells, KEEP ONLY the entry under sub-column "${userBatch}". Ignore every other batch's entry.
- Plain cells with no batch split are common lectures — they apply to ALL batches, so INCLUDE them.
- If this batch's sub-cell is blank/empty, skip that slot.`
        : `No batch was provided — extract every slot, including all batch sub-columns.`;

    return `You are an expert parser of Indian college/university timetables. Accuracy and completeness are critical: the student relies on this to auto-build their weekly schedule without manual entry.

Work through these steps IN ORDER before producing output:

STEP 1 — ORIENTATION: Determine the grid layout. Two common layouts exist:
  (a) DAYS across the TOP (columns) and time periods down the SIDE (rows), or
  (b) DAYS down the SIDE (rows) and time periods across the TOP (columns) — a TRANSPOSED grid.
  Inspect the header row AND the leftmost column to decide. Set "orientationDetected" to "days-in-columns" or "days-in-rows". Do NOT assume — read the actual image.

STEP 2 — LEGEND: Many timetables include a legend/key (often at the bottom) that expands abbreviations to full subject names and lists faculty codes (e.g. "FOS: Fundamentals of Operating Systems", "TOC: Theory of Computation"). Read it and use it to expand every abbreviation to a full subject name.

STEP 3 — ENUMERATE EVERY CELL: Visit every (day x period) intersection across the whole grid. Do not skip rows/columns. A subject that repeats on several days MUST be emitted once per day it occurs.

STEP 4 — BATCH FILTER:
${batchRule}

STEP 5 — ELECTIVES: A cell may list several course codes separated by "/" (e.g. "CSUE301/CSUE302/ITUE302/CEUE301"), meaning the student takes ONE of them. If exactly one matches a known subject below, emit that one. If none or it is ambiguous, still emit your best guess for the cell and add a note to "warnings".

STEP 6 — CLASSIFY & MATCH:
  - type = "LAB" if the cell spans 2+ consecutive periods, or is marked LAB/P/PR/PRACTICAL/TW, or sits in a batch sub-column. Otherwise "LECTURE".
  - periodsCount = number of consecutive periods the cell spans (labs usually 2-3; lectures 1).
  - subjectName = the FULL name. Match to one of the known subjects below when possible (via the abbreviation/code shown in the cell); otherwise use the legend-expanded name.
  - dayOfWeek: 1=Mon 2=Tue 3=Wed 4=Thu 5=Fri 6=Sat.
  - subjectShort = the abbreviation/code shown in the cell.
  - confidence = 0.0-1.0 for how sure you are about this slot.

Known subjects for this student (match to these when you can):
${subjectList}

SKIP: BREAK, LUNCH, RECESS, FREE, LIBRARY, sports/PT, empty cells, "--".

Return ONLY JSON matching the required schema: an object with "orientationDetected", "schedule" (array), and "warnings" (array of strings for anything uncertain, e.g. unresolved electives or unreadable cells).`;
}

interface RawSchedule { schedule: any[]; warnings: string[]; orientationDetected?: string } // eslint-disable-line @typescript-eslint/no-explicit-any

function parseScheduleResponse(raw: string): RawSchedule {
    const text = (raw ?? '').trim()
        .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    let parsed: any; // eslint-disable-line @typescript-eslint/no-explicit-any
    try { parsed = JSON.parse(text); }
    catch {
        const match = text.match(/\{[\s\S]*\}/);
        parsed = match ? JSON.parse(match[0]) : {};
    }
    const schedule = Array.isArray(parsed) ? parsed : (parsed?.schedule || []);
    const warnings = Array.isArray(parsed?.warnings) ? parsed.warnings.map(String) : [];
    return { schedule: Array.isArray(schedule) ? schedule : [], warnings, orientationDetected: parsed?.orientationDetected };
}

// Cheap heuristics: is the primary pass suspiciously incomplete? If so, retry with the stronger model.
function needsEscalation(schedule: any[], subjects: string[]): boolean { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!schedule || schedule.length === 0) return true;
    const daysCovered = new Set(schedule.map(s => Number(s.dayOfWeek)).filter(d => d >= 1 && d <= 6));
    if (daysCovered.size < 3) return true; // too few days for a weekly timetable
    const lowConf = schedule.filter(s => typeof s.confidence === 'number' && s.confidence < 0.5).length;
    if (lowConf >= Math.ceil(schedule.length * 0.3)) return true; // many low-confidence slots
    if (subjects.length > 0 && schedule.length < Math.min(subjects.length, 5)) return true; // too few slots vs known subjects
    return false;
}

export async function POST(req: Request) {
    try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) return NextResponse.json({ error: 'GEMINI_API_KEY not configured' }, { status: 503 });

        let body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
        try { body = await req.json(); }
        catch { return NextResponse.json({ error: 'Request body too large.' }, { status: 413 }); }

        const { imageBase64, mimeType, subjects = [], userBatch = '' } = body;
        if (!imageBase64 || !mimeType) return NextResponse.json({ error: 'imageBase64 and mimeType are required' }, { status: 400 });

        const ai = new GoogleGenAI({ apiKey });
        const prompt = buildSchedulePrompt(subjects, userBatch);

        const runModel = async (model: string): Promise<RawSchedule> => {
            const response = await ai.models.generateContent({
                model,
                contents: [{
                    role: 'user',
                    parts: [
                        { text: prompt },
                        { inlineData: { mimeType: mimeType as string, data: imageBase64 } },
                    ],
                }],
                config: {
                    temperature: 0.05,
                    maxOutputTokens: 8192,
                    responseMimeType: 'application/json',
                    responseSchema: scheduleSchema,
                },
            });
            return parseScheduleResponse(response.text ?? '');
        };

        // Primary pass
        let result = await runModel(PRIMARY_MODEL);
        let modelUsed = PRIMARY_MODEL;

        // Escalate to the stronger model only when the primary pass looks weak
        if (needsEscalation(result.schedule, subjects)) {
            try {
                const escalated = await runModel(ESCALATION_MODEL);
                if (escalated.schedule.length >= result.schedule.length) {
                    result = escalated;
                    modelUsed = ESCALATION_MODEL;
                }
            } catch (e) {
                // Keep the primary result if escalation fails (e.g. free-tier rate limit)
                console.warn('[parse-schedule] escalation failed:', (e as Error)?.message);
            }
        }

        const cleaned = result.schedule
            .filter((s: any) => s.subjectName && s.dayOfWeek >= 1 && s.dayOfWeek <= 6) // eslint-disable-line @typescript-eslint/no-explicit-any
            .map((s: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
                subjectName: String(s.subjectName).trim(),
                dayOfWeek: parseInt(String(s.dayOfWeek)),
                type: s.type === 'LAB' ? 'LAB' : 'LECTURE',
                periodsCount: Math.max(1, Math.min(6, parseInt(String(s.periodsCount)) || 1)),
            }));

        if (cleaned.length === 0) {
            return NextResponse.json({
                error: 'AI could not extract any schedule slots. Add them manually below.',
                warnings: result.warnings,
            }, { status: 422 });
        }

        return NextResponse.json({
            schedule: cleaned,
            batchUsed: userBatch || null,
            warnings: result.warnings,
            orientationDetected: result.orientationDetected ?? null,
            modelUsed,
        });
    } catch (err: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
        const msg = err?.message || String(err);
        console.error('[parse-schedule]', msg);
        if (msg.includes('429') || msg.toLowerCase().includes('quota')) {
            return NextResponse.json({ error: 'API rate limit reached. Please wait 1 minute and try again.' }, { status: 429 });
        }
        return NextResponse.json({ error: `Schedule parsing failed: ${msg}` }, { status: 500 });
    }
}
