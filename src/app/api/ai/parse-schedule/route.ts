import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export const maxDuration = 60;

const MODEL = 'gemini-2.0-flash-lite'; // Free tier: 30 RPM, 1500 RPD

function buildSchedulePrompt(subjects: string[], userBatch: string): string {
    const subjectList = subjects.length > 0
        ? subjects.map((s, i) => `  ${i + 1}. ${s}`).join('\n')
        : '  (infer subject names from timetable)';

    const batchInstructions = userBatch
        ? `
CRITICAL BATCH RULE — User's batch: "${userBatch}"
When the timetable shows multiple sub-columns per cell labeled A1/A2/B1/B2/C1/C2 or Gr-A/Gr-B etc.:
- ONLY extract the sub-column belonging to batch "${userBatch}"
- Other batch columns must be completely ignored
- Lectures (no batch sub-columns) apply to ALL — include them normally
- Empty cell for this batch = skip that slot`
        : `No batch specified — extract all lab slots.`;

    return `You are an expert Indian college timetable parser with high accuracy.

${batchInstructions}

The timetable structure:
- Rows = time periods (e.g. Period 1: 9:10-10:10, Period 2: 10:10-11:10...)
- Columns = days (Mon, Tue, Wed, Thu, Fri, Sat)
- Lab sessions: span 2-3 consecutive periods, marked with LAB/P/PR suffix, often have batch sub-columns
- Lectures: single period, subject abbreviation only

Known subjects for this user:
${subjectList}

For each class slot found:
- subjectName: EXACTLY match to one of the known subjects above (use full name from list)
- dayOfWeek: 1=Monday 2=Tuesday 3=Wednesday 4=Thursday 5=Friday 6=Saturday
- type: "LECTURE" or "LAB"
- periodsCount: 1 for lecture, 2 or 3 for lab sessions

Skip: BREAK, LUNCH, FREE, empty, library, PT/sports.

Return ONLY raw JSON — no markdown, no explanation:
{"schedule":[{"subjectName":"Full Subject Name","dayOfWeek":1,"type":"LECTURE","periodsCount":1}]}`;
}

export async function POST(req: Request) {
    try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) return NextResponse.json({ error: 'GEMINI_API_KEY not configured' }, { status: 503 });

        let body: any;
        try { body = await req.json(); }
        catch { return NextResponse.json({ error: 'Request body too large.' }, { status: 413 }); }

        const { imageBase64, mimeType, subjects = [], userBatch = '' } = body;
        if (!imageBase64 || !mimeType) return NextResponse.json({ error: 'imageBase64 and mimeType are required' }, { status: 400 });

        const ai = new GoogleGenAI({ apiKey });
        const prompt = buildSchedulePrompt(subjects, userBatch);

        const response = await ai.models.generateContent({
            model: MODEL,
            contents: [{
                role: 'user',
                parts: [
                    { text: prompt },
                    { inlineData: { mimeType: mimeType as string, data: imageBase64 } },
                ],
            }],
            config: { temperature: 0.05, maxOutputTokens: 8192 },
        });

        const raw = (response.text ?? '').trim()
            .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```\s*$/i, '').trim();

        let parsed: any;
        try { parsed = JSON.parse(raw); }
        catch {
            const match = raw.match(/\{[\s\S]*\}/);
            if (!match) return NextResponse.json({ error: 'AI could not extract schedule. Add slots manually.' }, { status: 422 });
            parsed = JSON.parse(match[0]);
        }

        const schedule: any[] = Array.isArray(parsed) ? parsed : (parsed.schedule || []);
        const cleaned = schedule
            .filter((s: any) => s.subjectName && s.dayOfWeek >= 1 && s.dayOfWeek <= 6)
            .map((s: any) => ({
                subjectName: String(s.subjectName).trim(),
                dayOfWeek: parseInt(String(s.dayOfWeek)),
                type: s.type === 'LAB' ? 'LAB' : 'LECTURE',
                periodsCount: Math.max(1, Math.min(6, parseInt(String(s.periodsCount)) || 1)),
            }));

        return NextResponse.json({ schedule: cleaned, batchUsed: userBatch || null });
    } catch (err: any) {
        const msg = err?.message || String(err);
        console.error('[parse-schedule]', msg);
        if (msg.includes('429') || msg.toLowerCase().includes('quota')) {
            return NextResponse.json({ error: 'API rate limit reached. Please wait 1 minute and try again.' }, { status: 429 });
        }
        return NextResponse.json({ error: `Schedule parsing failed: ${msg}` }, { status: 500 });
    }
}
