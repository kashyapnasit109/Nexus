import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export const maxDuration = 60;

const MODEL = 'gemini-2.0-flash-lite'; // Free tier: 30 RPM, 1500 RPD

const ATTENDANCE_PROMPT = `You are an expert attendance data extractor for Indian college portals (GTU, Mumbai, VTU, SPPU, CSPIT).

Analyze this attendance screenshot and extract EVERY subject row visible in the table.

The table typically has:
- Course column: "CEUC201 / FSE" format (code / abbreviation)  
- Class Type: LECT, LAB, TH, PR, Theory, Practical
- Present/Total: "18/32", "18 out of 32", "(18,32)"
- Percentage: ignore this, only use the raw counts
- Course Name column (if present): full subject name

For EACH valid subject row output:
{
  "name": "Full course name (e.g. Fundamentals of Software Engineering). Use abbreviation if full name unavailable.",
  "shortName": "Abbreviation like FSE, COA, FDSA, DAA — extract from 'CODE / SHORT' format",
  "code": "Course code like CEUC201, ITUC202 — the part before the slash",
  "type": "LECTURE" or "LAB",
  "attended": <integer attended>,
  "total": <integer total (NOT percentage)>
}

LAB indicators: LAB, PR, Practical, P, TW, E, Elective-Practical
LECTURE indicators: LECT, TH, Theory, Lecture, L

If same subject appears twice (once LECT + once LAB/PR) → TWO separate entries.

Number formats to handle:
  "18/32" → attended:18, total:32
  "83% (18/32)" → attended:18, total:32  
  "(18, 32)" → attended:18, total:32

Skip: rows with total=0, grand total rows, header rows.
Return ONLY a raw JSON array — absolutely no markdown, no code fences, no explanation:
[{"name":"...","shortName":"FSE","code":"CEUC201","type":"LECTURE","attended":18,"total":32}]`;

export async function POST(req: Request) {
    try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ error: 'GEMINI_API_KEY not configured on server.' }, { status: 503 });
        }

        let body: any;
        try { body = await req.json(); }
        catch { return NextResponse.json({ error: 'Request body too large. Please ensure image is compressed.' }, { status: 413 }); }

        const { imageBase64, mimeType } = body;
        if (!imageBase64 || !mimeType) {
            return NextResponse.json({ error: 'imageBase64 and mimeType are required' }, { status: 400 });
        }

        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
            model: MODEL,
            contents: [{
                role: 'user',
                parts: [
                    { text: ATTENDANCE_PROMPT },
                    { inlineData: { mimeType: mimeType as string, data: imageBase64 } },
                ],
            }],
            config: { temperature: 0.05, maxOutputTokens: 8192 },
        });

        const raw = (response.text ?? '').trim()
            .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```\s*$/i, '').trim();

        let subjects: any[];
        try { subjects = JSON.parse(raw); }
        catch {
            const match = raw.match(/\[[\s\S]*\]/);
            if (!match) return NextResponse.json({ error: 'AI could not extract structured attendance data. Use manual entry.' }, { status: 422 });
            subjects = JSON.parse(match[0]);
        }

        const cleaned = subjects
            .filter((s: any) => s.name && Number(s.total) > 0)
            .map((s: any) => ({
                name: String(s.name).trim(),
                shortName: String(s.shortName || '').trim().toUpperCase() || String(s.name).split(' ').map((w: string) => w[0]).join('').toUpperCase(),
                code: String(s.code || '').trim(),
                type: s.type === 'LAB' ? 'LAB' : 'LECTURE',
                attended: Math.max(0, parseInt(s.attended) || 0),
                total: Math.max(1, parseInt(s.total) || 1),
            }));

        if (cleaned.length === 0) {
            return NextResponse.json({ error: 'No valid attendance rows found. Ensure screenshot shows subject names and counts.' }, { status: 422 });
        }

        return NextResponse.json({ subjects: cleaned });
    } catch (err: any) {
        const msg = err?.message || String(err);
        console.error('[parse-attendance]', msg);
        if (msg.includes('429') || msg.toLowerCase().includes('quota')) {
            return NextResponse.json({ error: 'API rate limit reached. Please wait 1 minute and try again, or use manual entry.' }, { status: 429 });
        }
        return NextResponse.json({ error: `Attendance parsing failed: ${msg}` }, { status: 500 });
    }
}
