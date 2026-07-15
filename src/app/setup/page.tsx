'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { parseAttendanceText } from '@/lib/parseAttendance';
import { parseScheduleText } from '@/lib/parseSchedule';

// ───────────────────────── types ────────────────────────────────────────────
interface SubjectEntry {
    id: string;
    name: string;        // full name e.g. "Fundamentals of Software Engineering"
    shortName: string;   // abbreviation e.g. "FSE"
    code: string;        // course code e.g. "CEUC201"
    type: 'LECTURE' | 'LAB';
    attended: number;
    total: number;
}
interface ScheduleSlot {
    id: string;
    subjectName: string;
    subjectType: 'LECTURE' | 'LAB';
    dayOfWeek: number;
    periodsCount: number;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const STEP_LABELS = ['Attendance', 'Batch', 'Timetable', 'Confirm', 'Live ✓'];
const PCT_COLOR = (p: number) => p >= 75 ? '#10b981' : p >= 60 ? '#f59e0b' : '#ef4444';
const uid = () => Math.random().toString(36).slice(2, 9);

// ─────────────────── client-side image compression ──────────────────────────
async function compressImage(file: File): Promise<{ base64: string; mime: string; previewUrl: string }> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const blobUrl = URL.createObjectURL(file);
        img.onload = () => {
            URL.revokeObjectURL(blobUrl);
            const MAX = 1600;
            let { width, height } = img;
            if (width > MAX || height > MAX) {
                if (width > height) { height = Math.round(height * MAX / width); width = MAX; }
                else { width = Math.round(width * MAX / height); height = MAX; }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width; canvas.height = height;
            canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
            const dataURL = canvas.toDataURL('image/jpeg', 0.88);
            const [header, base64] = dataURL.split(',');
            resolve({ base64, mime: header.match(/:(.*?);/)?.[1] || 'image/jpeg', previewUrl: dataURL });
        };
        img.onerror = () => { URL.revokeObjectURL(blobUrl); reject(new Error('Failed to load image')); };
        img.src = blobUrl;
    });
}

// ─────────────────── OCR-based Gemini extraction ────────────────────────────
// Uses Tesseract.js (free, no API limit) for OCR then smart regex parsers.
// If NEXT_PUBLIC_GEMINI_API_KEY is set and working, Gemini is tried first for better accuracy.
async function runOCR(imageFile: File): Promise<string> {
    const Tesseract = (await import('tesseract.js')).default;
    const result = await Tesseract.recognize(imageFile, 'eng', {
        logger: () => { }, // suppress logs
    });
    return result.data.text;
}

async function callGeminiAttendance(imageBase64: string, mime: string, imageFile: File): Promise<SubjectEntry[]> {
    // Try Gemini first (if key is configured)
    const key = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (key) {
        try {
            const { GoogleGenAI } = await import('@google/genai');
            const ai = new GoogleGenAI({ apiKey: key });
            const response = await ai.models.generateContent({
                model: 'gemini-2.0-flash-lite',
                contents: [{
                    role: 'user', parts: [
                        { text: ATTENDANCE_PROMPT },
                        { inlineData: { mimeType: mime, data: imageBase64 } },
                    ]
                }],
                config: { temperature: 0.05, maxOutputTokens: 8192 },
            });
            const raw = (response.text ?? '').trim()
                .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```\s*$/i, '').trim();
            const parsed = JSON.parse(raw.match(/\[[\s\S]*\]/)?.[0] || raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed.filter((s: any) => s.name && Number(s.total) > 0).map((s: any) => ({
                    id: uid(), name: String(s.name).trim(),
                    shortName: String(s.shortName || s.name.split(' ').map((w: string) => w[0]).join('')).trim().toUpperCase(),
                    code: String(s.code || '').trim(),
                    type: s.type === 'LAB' ? 'LAB' : 'LECTURE',
                    attended: Math.max(0, parseInt(s.attended) || 0),
                    total: Math.max(1, parseInt(s.total) || 1),
                }));
            }
        } catch {
            // Gemini failed (quota/network) — fall through to Tesseract
        }
    }
    // Tesseract OCR fallback (always works, no API key needed)
    const ocrText = await runOCR(imageFile);
    const parsed = parseAttendanceText(ocrText);
    return parsed.map(s => ({ ...s, id: uid() }));
}

async function callGeminiSchedule(imageBase64: string, mime: string, imageFile: File, subjects: SubjectEntry[], batch: string): Promise<ScheduleSlot[]> {
    const key = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (key) {
        try {
            const { GoogleGenAI } = await import('@google/genai');
            const ai = new GoogleGenAI({ apiKey: key });
            const prompt = buildSchedulePrompt(subjects, batch);
            const response = await ai.models.generateContent({
                model: 'gemini-2.0-flash-lite',
                contents: [{
                    role: 'user', parts: [
                        { text: prompt },
                        { inlineData: { mimeType: mime, data: imageBase64 } },
                    ]
                }],
                config: { temperature: 0.05, maxOutputTokens: 8192 },
            });
            const raw = (response.text ?? '').trim()
                .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```\s*$/i, '').trim();
            const parsed = JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] || raw);
            const schedule: any[] = parsed.schedule || (Array.isArray(parsed) ? parsed : []);
            if (schedule.length > 0) {
                return schedule.filter((s: any) => s.subjectName && s.dayOfWeek >= 1 && s.dayOfWeek <= 6).map((s: any) => ({
                    id: uid(), subjectName: String(s.subjectName).trim(),
                    subjectType: s.type === 'LAB' ? 'LAB' : 'LECTURE',
                    dayOfWeek: parseInt(String(s.dayOfWeek)),
                    periodsCount: Math.max(1, Math.min(6, parseInt(String(s.periodsCount)) || 1)),
                }));
            }
        } catch {
            // Fall through to Tesseract
        }
    }
    // Tesseract OCR fallback
    const ocrText = await runOCR(imageFile);
    const parsed = parseScheduleText(ocrText, subjects, batch);
    return parsed.map(s => ({ id: uid(), subjectName: s.subjectName, subjectType: s.type, dayOfWeek: s.dayOfWeek, periodsCount: s.periodsCount }));
}
const ATTENDANCE_PROMPT = `You are an expert attendance data extractor for Indian college portals (GTU, Mumbai, VTU, SPPU).

Analyze this attendance screenshot and extract EVERY subject row.

IMPORTANT — the table format:
- Left columns typically show: Course code (e.g. "CEUC201") / Short name (e.g. "FSE"), Class Type (LECT/LAB/TH/PR), Present/Total (e.g. "18/32"), Percentage
- Right columns (if present) repeat: Course Code / Short name, full Course Name
- Extract BOTH lecture AND lab rows as SEPARATE entries if they appear
- Some rows may say "LAB", "PR", "TW", "Practical" — mark as LAB
- Others say "LECT", "TH", "Theory", "Lecture" — mark as LECTURE

For EACH row output:
{
  "name": "FULL Course Name if visible (e.g. Fundamentals of Software Engineering), else use short name",
  "shortName": "abbreviation like FSE, COA, FDSA, DAA — extract from 'CEUC201 / FSE' format",
  "code": "course code like CEUC201, ITUC202 — extract from 'CEUC201 / FSE' format",
  "type": "LECTURE" or "LAB",
  "attended": integer attended count,
  "total": integer total count (NOT percentage)
}

Number formats:
  "18/32" → attended:18, total:32
  "83% (18/32)" → attended:18, total:32
  "(18, 32)" → attended:18, total:32

Skip: rows with total=0, grand total rows, header rows, percentage-only rows.
Return ONLY a raw JSON array, no markdown, no extra text:
[{"name":"...","shortName":"FSE","code":"CEUC201","type":"LECTURE","attended":18,"total":32}]`;

const buildSchedulePrompt = (subjects: SubjectEntry[], batch: string) => `You are an expert Indian college timetable parser.

${batch ? `CRITICAL: User's batch is "${batch}". When timetable has batch sub-columns (A1/A2/B1/B2/C1/C2/Gr-A/Gr-B), ONLY extract slots for batch "${batch}". For lectures (no batch sub-columns), extract all of them.` : 'Extract all slots.'}

Known subjects (match to these):
${subjects.map((s, i) => `${i + 1}. ${s.name} (${s.shortName}) — ${s.code} — has ${s.type}`).join('\n')}

For each class slot in the timetable:
- subjectName: use the FULL name from the known subjects list above (match via abbreviation/code shown in timetable cell)
- dayOfWeek: 1=Mon 2=Tue 3=Wed 4=Thu 5=Fri 6=Sat
- type: "LECTURE" or "LAB" (labs span 2+ periods or have LAB/P/PR suffix or in batch sub-col)
- periodsCount: 1 for lecture, 2-3 for labs

Skip: BREAK, LUNCH, FREE, "--", empty cells.
Return ONLY raw JSON:
{"schedule":[{"subjectName":"Full Name","dayOfWeek":1,"type":"LECTURE","periodsCount":1}]}`;



// ─────────────────── Upload zone ─────────────────────────────────────────────
function UploadZone({ onFile, label, preview, loading }: {
    onFile: (file: File) => void; label: string; preview?: string; loading: boolean;
}) {
    const ref = useRef<HTMLInputElement>(null);
    const onDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        const f = e.dataTransfer.files[0];
        if (f?.type.startsWith('image/')) onFile(f);
    }, [onFile]);

    return (
        <div onDrop={onDrop} onDragOver={e => e.preventDefault()} onClick={() => !loading && ref.current?.click()}
            style={{ border: preview ? '2px solid rgba(109,40,217,0.55)' : '2px dashed rgba(109,40,217,0.3)', borderRadius: '20px', overflow: 'hidden', cursor: loading ? 'wait' : 'pointer', transition: 'all 0.3s', background: preview ? 'transparent' : 'rgba(109,40,217,0.03)', minHeight: '100px' }}>
            <input ref={ref} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
            {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '40px 24px' }}>
                    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.1, ease: 'linear' }}
                        style={{ width: 44, height: 44, borderRadius: '50%', border: '3px solid rgba(109,40,217,0.2)', borderTopColor: '#6d28d9' }} />
                    <div style={{ textAlign: 'center' }}>
                        <p style={{ color: '#c4b5fd', fontWeight: 800, letterSpacing: '2px', fontSize: '0.8rem', margin: '0 0 4px' }}>READING IMAGE…</p>
                        <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.73rem', margin: 0 }}>OCR + AI running in browser — no server, no timeout</p>
                    </div>
                </div>
            ) : preview ? (
                <div style={{ position: 'relative' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preview} alt="Preview" style={{ width: '100%', maxHeight: '200px', objectFit: 'contain', display: 'block' }} />
                    <div style={{ position: 'absolute', bottom: '8px', right: '8px', background: 'rgba(0,0,0,0.75)', borderRadius: '8px', padding: '3px 10px', fontSize: '0.68rem', color: '#c4b5fd', fontWeight: 800 }}>TAP TO CHANGE</div>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', padding: '40px 24px' }}>
                    <div style={{ fontSize: '2.2rem', opacity: 0.5 }}>📷</div>
                    <p style={{ fontWeight: 800, color: '#c4b5fd', margin: 0, fontSize: '0.92rem' }}>{label}</p>
                    <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.77rem', margin: 0 }}>Drag & drop or tap · Auto-compressed</p>
                </div>
            )}
        </div>
    );
}

// ─────────────────── editable subject table ───────────────────────────────────
function SubjectTable({ subjects, setSubjects }: { subjects: SubjectEntry[]; setSubjects: React.Dispatch<React.SetStateAction<SubjectEntry[]>>; }) {
    const update = (id: string, field: keyof SubjectEntry, val: any) =>
        setSubjects(p => p.map(s => s.id === id ? { ...s, [field]: val } : s));

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', overflow: 'hidden' }}>
            {/* Header */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 80px 1fr 90px 36px', gap: '0', background: 'rgba(109,40,217,0.15)', padding: '10px 14px', fontSize: '0.62rem', textTransform: 'uppercase', letterSpacing: '1.5px', color: 'rgba(255,255,255,0.4)', fontWeight: 800 }}>
                <span>Subject Name</span><span>Code</span><span>Type</span><span>Short</span><span style={{ textAlign: 'center' }}>Att / Total</span><span />
            </div>
            {subjects.map((s, i) => {
                const pct = s.total > 0 ? Math.round(s.attended / s.total * 100) : 0;
                return (
                    <motion.div key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                        style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 80px 1fr 90px 36px', gap: '0', alignItems: 'center', padding: '8px 14px', background: i % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'transparent', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                        <input value={s.name} onChange={e => update(s.id, 'name', e.target.value)}
                            style={{ background: 'transparent', border: 'none', outline: 'none', color: '#fff', fontSize: '0.8rem', fontWeight: 600, fontFamily: 'inherit', padding: '2px 0', width: '100%' }} />
                        <input value={s.code} onChange={e => update(s.id, 'code', e.target.value)}
                            style={{ background: 'transparent', border: 'none', outline: 'none', color: '#c4b5fd', fontSize: '0.75rem', fontFamily: 'inherit', padding: '2px 4px', width: '100%' }} />
                        <span onClick={() => update(s.id, 'type', s.type === 'LECTURE' ? 'LAB' : 'LECTURE')}
                            style={{ fontSize: '0.6rem', fontWeight: 900, padding: '3px 8px', borderRadius: '100px', cursor: 'pointer', textAlign: 'center', background: s.type === 'LAB' ? 'rgba(8,145,178,0.2)' : 'rgba(109,40,217,0.2)', color: s.type === 'LAB' ? '#38bdf8' : '#c4b5fd', border: `1px solid ${s.type === 'LAB' ? '#0891b230' : '#6d28d930'}`, display: 'inline-block' }}>{s.type}</span>
                        <input value={s.shortName} onChange={e => update(s.id, 'shortName', e.target.value.toUpperCase())}
                            style={{ background: 'transparent', border: 'none', outline: 'none', color: 'rgba(255,255,255,0.55)', fontSize: '0.75rem', fontFamily: 'inherit', padding: '2px 4px', width: '100%' }} />
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'center' }}>
                            <input type="number" value={s.attended} min={0} onChange={e => update(s.id, 'attended', parseInt(e.target.value) || 0)}
                                style={{ background: 'rgba(255,255,255,0.06)', border: 'none', outline: 'none', color: PCT_COLOR(pct), fontSize: '0.78rem', fontWeight: 800, fontFamily: 'inherit', borderRadius: '6px', padding: '3px 5px', width: '36px', textAlign: 'center' }} />
                            <span style={{ opacity: 0.35, fontSize: '0.8rem' }}>/</span>
                            <input type="number" value={s.total} min={1} onChange={e => update(s.id, 'total', parseInt(e.target.value) || 1)}
                                style={{ background: 'rgba(255,255,255,0.06)', border: 'none', outline: 'none', color: 'rgba(255,255,255,0.7)', fontSize: '0.78rem', fontWeight: 800, fontFamily: 'inherit', borderRadius: '6px', padding: '3px 5px', width: '36px', textAlign: 'center' }} />
                        </div>
                        <button onClick={() => setSubjects(p => p.filter(x => x.id !== s.id))}
                            style={{ background: 'none', border: 'none', color: 'rgba(239,68,68,0.6)', cursor: 'pointer', fontSize: '0.9rem', padding: '0', fontFamily: 'inherit' }}>✕</button>
                    </motion.div>
                );
            })}
            {/* Add row */}
            <div style={{ padding: '8px 14px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                <button onClick={() => setSubjects(p => [...p, { id: uid(), name: '', shortName: '', code: '', type: 'LECTURE', attended: 0, total: 1 }])}
                    style={{ background: 'transparent', border: '1px dashed rgba(109,40,217,0.4)', borderRadius: '8px', padding: '6px 16px', color: 'rgba(109,40,217,0.8)', cursor: 'pointer', fontWeight: 800, fontSize: '0.75rem', fontFamily: 'inherit', width: '100%' }}>
                    + ADD SUBJECT
                </button>
            </div>
        </div>
    );
}

// ─────────────────── week grid ────────────────────────────────────────────────
function WeekGrid({ slots, setSlots, subjects }: { slots: ScheduleSlot[]; setSlots: React.Dispatch<React.SetStateAction<ScheduleSlot[]>>; subjects: SubjectEntry[]; }) {
    const [modal, setModal] = useState<number | null>(null);
    const [ns, setNs] = useState({ subjectName: '', subjectType: 'LECTURE' as 'LECTURE' | 'LAB', periodsCount: 1 });

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {DAYS.map((day, idx) => {
                const dn = idx + 1;
                const ds = slots.filter(s => s.dayOfWeek === dn);
                return (
                    <div key={day} style={{ display: 'flex', gap: '8px', alignItems: 'center', minHeight: '34px' }}>
                        <span style={{ width: '30px', fontSize: '0.65rem', fontWeight: 800, opacity: 0.4, textTransform: 'uppercase', letterSpacing: '1px', textAlign: 'right', flexShrink: 0 }}>{day}</span>
                        <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                            {ds.map(slot => (
                                <motion.div key={slot.id} layout initial={{ scale: 0.85 }} animate={{ scale: 1 }}
                                    style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '4px 10px', borderRadius: '100px', background: slot.subjectType === 'LAB' ? 'rgba(8,145,178,0.14)' : 'rgba(109,40,217,0.14)', border: `1px solid ${slot.subjectType === 'LAB' ? '#0891b225' : '#6d28d925'}`, fontSize: '0.71rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                                    <span style={{ maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {subjects.find(s => s.name === slot.subjectName)?.shortName || slot.subjectName}
                                    </span>
                                    <span style={{ fontSize: '0.58rem', opacity: 0.5 }}>{slot.subjectType === 'LAB' ? 'L' : 'L'}×{slot.periodsCount}</span>
                                    <button onClick={() => setSlots(p => p.filter(s => s.id !== slot.id))} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0', fontSize: '0.7rem', lineHeight: 1 }}>✕</button>
                                </motion.div>
                            ))}
                            <button onClick={() => setModal(dn)} style={{ padding: '4px 9px', borderRadius: '100px', border: '1px dashed rgba(255,255,255,0.12)', background: 'transparent', color: 'rgba(255,255,255,0.25)', cursor: 'pointer', fontSize: '0.7rem', fontWeight: 700 }}>+</button>
                        </div>
                    </div>
                );
            })}
            <AnimatePresence>
                {modal !== null && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, backdropFilter: 'blur(10px)' }}
                        onClick={() => setModal(null)}>
                        <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} onClick={e => e.stopPropagation()}
                            style={{ background: 'rgba(10,6,18,0.98)', border: '1px solid rgba(109,40,217,0.45)', borderRadius: '22px', padding: '26px', width: '300px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                            <p style={{ fontWeight: 800, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '2px', opacity: 0.5, margin: 0 }}>ADD — {DAYS[modal - 1]}</p>
                            <select className="input" value={ns.subjectName} onChange={e => setNs(v => ({ ...v, subjectName: e.target.value }))} style={{ background: 'rgba(255,255,255,0.05)', fontFamily: 'inherit' }}>
                                <option value="">Select subject…</option>
                                {subjects.map(s => <option key={s.id} value={s.name}>{s.shortName} — {s.name}</option>)}
                            </select>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                {(['LECTURE', 'LAB'] as const).map(t => (
                                    <button key={t} onClick={() => setNs(v => ({ ...v, subjectType: t }))}
                                        style={{ flex: 1, padding: '8px', borderRadius: '10px', border: `1px solid ${ns.subjectType === t ? (t === 'LAB' ? '#0891b2' : '#6d28d9') : 'rgba(255,255,255,0.1)'}`, background: ns.subjectType === t ? (t === 'LAB' ? 'rgba(8,145,178,0.22)' : 'rgba(109,40,217,0.22)') : 'transparent', color: '#fff', cursor: 'pointer', fontWeight: 800, fontSize: '0.75rem', fontFamily: 'inherit' }}>{t}</button>
                                ))}
                            </div>
                            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                <label style={{ fontSize: '0.72rem', opacity: 0.45, fontWeight: 700 }}>Periods:</label>
                                <input type="number" className="input" value={ns.periodsCount} min={1} max={6}
                                    onChange={e => setNs(v => ({ ...v, periodsCount: parseInt(e.target.value) || 1 }))} style={{ width: '65px', background: 'rgba(255,255,255,0.06)' }} />
                            </div>
                            <button onClick={() => {
                                if (!ns.subjectName) return;
                                setSlots(p => [...p, { id: uid(), subjectName: ns.subjectName, subjectType: ns.subjectType, dayOfWeek: modal!, periodsCount: ns.periodsCount }]);
                                setNs({ subjectName: '', subjectType: 'LECTURE', periodsCount: 1 });
                                setModal(null);
                            }} className="btn btn-primary" style={{ padding: '10px' }}>ADD SLOT</button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// ─────────────────────── main wizard ─────────────────────────────────────────
export default function SetupPage() {
    const router = useRouter();
    const [step, setStep] = useState(0);
    const [subjects, setSubjects] = useState<SubjectEntry[]>([]);
    const [slots, setSlots] = useState<ScheduleSlot[]>([]);
    const [userBatch, setUserBatch] = useState('');
    const [attnLoading, setAttnLoading] = useState(false);
    const [attnError, setAttnError] = useState('');
    const [attnPreview, setAttnPreview] = useState('');
    const [schedLoading, setSchedLoading] = useState(false);
    const [schedError, setSchedError] = useState('');
    const [schedPreview, setSchedPreview] = useState('');
    const [activating, setActivating] = useState(false);
    const [activateError, setActivateError] = useState('');
    const [replaceExisting, setReplaceExisting] = useState(true);
    const [result, setResult] = useState<{ subjectCount: number; scheduleCount: number } | null>(null);

    useEffect(() => {
        fetch('/api/user').then(r => r.json()).then(d => { if (d.batch) setUserBatch(d.batch); }).catch(() => { });
    }, []);

    const handleAttnFile = async (file: File) => {
        setAttnLoading(true); setAttnError('');
        try {
            const { base64, mime, previewUrl } = await compressImage(file);
            setAttnPreview(previewUrl);
            const parsed = await callGeminiAttendance(base64, mime, file);
            setSubjects(parsed);
            if (parsed.length === 0) setAttnError('No rows extracted — edit the table manually below or try a clearer screenshot.');
        } catch (e: any) {
            setAttnError(e.message || 'Failed to read attendance.');
        } finally { setAttnLoading(false); }
    };

    const handleSchedFile = async (file: File) => {
        setSchedLoading(true); setSchedError('');
        try {
            const { base64, mime, previewUrl } = await compressImage(file);
            setSchedPreview(previewUrl);
            const parsed = await callGeminiSchedule(base64, mime, file, subjects, userBatch);
            setSlots(parsed);
            if (parsed.length === 0) setSchedError('No slots extracted — use + buttons below to add manually.');
        } catch (e: any) {
            setSchedError(e.message || 'Failed to read timetable.');
        } finally { setSchedLoading(false); }
    };

    const handleActivate = async () => {
        setActivating(true); setActivateError('');
        try {
            const scheduleEntries = slots.map(slot => {
                const sub = subjects.find(s => s.name === slot.subjectName || s.shortName === slot.subjectName);
                return { subjectName: slot.subjectName, subjectCode: sub?.code, subjectType: slot.subjectType, dayOfWeek: slot.dayOfWeek, periodsCount: slot.periodsCount };
            });
            const res = await fetch('/api/setup/bulk-create', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subjects, scheduleEntries, replaceExisting }),
            });
            const data = await res.json();
            if (!res.ok) { setActivateError(data.error || 'Activation failed'); return; }
            setResult(data); setStep(4);
        } catch { setActivateError('Network error during activation'); }
        finally { setActivating(false); }
    };

    const Err = ({ msg }: { msg: string }) => (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
            style={{ padding: '12px 16px', background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.28)', borderRadius: '12px', color: '#fca5a5', fontWeight: 700, fontSize: '0.85rem' }}>
            ⚠ {msg}
        </motion.div>
    );

    const BTN_BACK = (toStep: number) => (
        <button onClick={() => setStep(toStep)} style={{ flex: 1, padding: '13px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontWeight: 800, fontFamily: 'inherit', letterSpacing: '1px' }}>← BACK</button>
    );

    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '28px 20px 100px', width: '100%', maxWidth: '740px', margin: '0 auto', gap: '26px' }}>

            {/* ── Progress ─────────────────────────────────────────────── */}
            <div style={{ width: '100%', display: 'flex', alignItems: 'center' }}>
                {STEP_LABELS.map((label, i) => (
                    <div key={label} style={{ display: 'flex', alignItems: 'center', flex: i < STEP_LABELS.length - 1 ? 1 : undefined }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' }}>
                            <div style={{ width: 30, height: 30, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 900, transition: 'all 0.4s', background: i < step ? '#6d28d9' : i === step ? 'linear-gradient(135deg,#6d28d9,#0891b2)' : 'rgba(255,255,255,0.06)', border: `2px solid ${i <= step ? '#6d28d9' : 'rgba(255,255,255,0.08)'}`, color: i <= step ? '#fff' : 'rgba(255,255,255,0.22)', boxShadow: i === step ? '0 0 16px rgba(109,40,217,0.5)' : 'none' }}>
                                {i < step ? '✓' : i + 1}
                            </div>
                            <span style={{ fontSize: '0.55rem', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 800, color: i <= step ? '#c4b5fd' : 'rgba(255,255,255,0.18)', whiteSpace: 'nowrap' }}>{label}</span>
                        </div>
                        {i < STEP_LABELS.length - 1 && <div style={{ flex: 1, height: '2px', background: i < step ? '#6d28d9' : 'rgba(255,255,255,0.06)', margin: '0 4px', marginBottom: '18px', transition: 'background 0.4s' }} />}
                    </div>
                ))}
            </div>

            {/* ── Header ───────────────────────────────────────────────── */}
            <div style={{ textAlign: 'center', width: '100%' }}>
                <p style={{ fontSize: '0.65rem', letterSpacing: '4px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)', fontWeight: 800, marginBottom: '8px' }}>
                    {step < 4 ? `STEP ${step + 1} OF 5` : 'COMPLETE'}
                </p>
                <h1 style={{ fontSize: '2.4rem', fontWeight: 900, letterSpacing: '-1.5px', margin: 0, color: '#fff' }}>
                    {['ATTENDANCE IMPORT', 'YOUR BATCH', 'TIMETABLE IMPORT', 'REVIEW & CONFIRM', 'SYSTEM ONLINE'][step]}
                </h1>
                <p style={{ color: 'rgba(255,255,255,0.35)', marginTop: '10px', fontSize: '0.83rem', lineHeight: 1.75 }}>
                    {[
                        'Upload your attendance screenshot. Gemini reads directly in your browser — no server timeout.',
                        'Your batch tells AI which lab columns belong to you (A2 / B2 / C2 style batch timetables).',
                        'Upload your weekly timetable. AI filters your batch\'s lab slots and builds your schedule.',
                        'Review your subjects and weekly schedule. Edit anything, then activate.',
                        'Nexus attendance system is live. Auto-tracking begins tomorrow.',
                    ][step]}
                </p>
            </div>

            {/* ── Steps ────────────────────────────────────────────────── */}
            <AnimatePresence mode="wait">

                {/* STEP 0 — Attendance ─────────────────────────────────── */}
                {step === 0 && (
                    <motion.div key="s0" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <UploadZone onFile={handleAttnFile} label="Drop Attendance Screenshot Here" preview={attnPreview} loading={attnLoading} />
                        {attnError && <Err msg={attnError} />}

                        {subjects.length > 0 && (
                            <>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <p style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '2px', color: '#10b981', fontWeight: 800, margin: 0 }}>✓ {subjects.length} SUBJECTS EXTRACTED — TAP ANY CELL TO EDIT</p>
                                </div>
                                <SubjectTable subjects={subjects} setSubjects={setSubjects} />
                                <motion.button whileHover={{ scale: 1.02, boxShadow: '0 10px 40px rgba(109,40,217,0.4)' }} whileTap={{ scale: 0.97 }}
                                    onClick={() => setStep(1)} disabled={subjects.some(s => !s.name || s.total < 1)}
                                    className="btn btn-primary" style={{ width: '100%', padding: '14px', letterSpacing: '2px' }}>
                                    LOOKS GOOD → ENTER BATCH
                                </motion.button>
                            </>
                        )}

                        {subjects.length === 0 && !attnLoading && (
                            <div style={{ textAlign: 'center' }}>
                                <p style={{ opacity: 0.28, fontSize: '0.78rem', marginBottom: '10px' }}>— or enter manually —</p>
                                <button onClick={() => setSubjects([{ id: uid(), name: '', shortName: '', code: '', type: 'LECTURE', attended: 0, total: 1 }])}
                                    style={{ padding: '10px 22px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: 'rgba(255,255,255,0.45)', cursor: 'pointer', fontWeight: 700, fontSize: '0.8rem', fontFamily: 'inherit' }}>Enter Manually</button>
                            </div>
                        )}
                    </motion.div>
                )}

                {/* STEP 1 — Batch ──────────────────────────────────────── */}
                {step === 1 && (
                    <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            <div style={{ background: 'rgba(109,40,217,0.08)', border: '1px solid rgba(109,40,217,0.22)', borderRadius: '14px', padding: '14px' }}>
                                <p style={{ margin: '0 0 6px', fontWeight: 800, fontSize: '0.8rem', color: '#c4b5fd' }}>Why this matters:</p>
                                <p style={{ margin: 0, fontSize: '0.76rem', color: 'rgba(255,255,255,0.5)', lineHeight: 1.7 }}>
                                    Many college timetables split lab sessions by batch (A1/A2, B1/B2, C1/C2 etc.).
                                    The AI uses your batch to extract <strong style={{ color: '#fff' }}>only your lab slots</strong>.
                                    Lectures apply to everyone and are unaffected.
                                </p>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '2px', color: 'rgba(255,255,255,0.35)', fontWeight: 800, marginBottom: '10px' }}>Your Batch / Division</label>
                                <input className="input" value={userBatch} onChange={e => setUserBatch(e.target.value)}
                                    placeholder="e.g.  A2   B2   C2   Gr-A   DIV-B   3CSE-A"
                                    style={{ fontSize: '1.05rem', fontWeight: 800, letterSpacing: '3px', textAlign: 'center' }} />
                                <p style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.25)', marginTop: '8px', textAlign: 'center' }}>
                                    Look at your timetable header — batches are usually A1/A2/B1/B2/C1/C2.<br />
                                    Leave blank if your timetable has no batch sub-columns.
                                </p>
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            {BTN_BACK(0)}
                            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={() => setStep(2)} className="btn btn-primary" style={{ flex: 2, padding: '13px', letterSpacing: '2px' }}>
                                NEXT → TIMETABLE UPLOAD
                            </motion.button>
                        </div>
                    </motion.div>
                )}

                {/* STEP 2 — Timetable ──────────────────────────────────── */}
                {step === 2 && (
                    <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {userBatch && (
                            <div style={{ display: 'flex', justifyContent: 'center' }}>
                                <span style={{ background: 'rgba(109,40,217,0.18)', border: '1px solid rgba(109,40,217,0.4)', borderRadius: '100px', padding: '5px 16px', fontSize: '0.75rem', fontWeight: 800, color: '#c4b5fd', letterSpacing: '2px' }}>⬡ BATCH {userBatch.toUpperCase()}</span>
                            </div>
                        )}
                        <UploadZone onFile={handleSchedFile} label="Drop Weekly Timetable Image Here" preview={schedPreview} loading={schedLoading} />
                        {schedError && <Err msg={schedError} />}
                        {!schedLoading && (
                            <>
                                <p style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '2px', color: slots.length > 0 ? '#10b981' : 'rgba(255,255,255,0.3)', fontWeight: 800, margin: 0 }}>
                                    {slots.length > 0 ? `✓ ${slots.length} SLOTS EXTRACTED — VERIFY & EDIT BELOW` : 'WEEKLY SCHEDULE — USE + TO ADD MANUALLY'}
                                </p>
                                <WeekGrid slots={slots} setSlots={setSlots} subjects={subjects} />
                            </>
                        )}
                        <div style={{ display: 'flex', gap: '12px' }}>
                            {BTN_BACK(1)}
                            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={() => setStep(3)} className="btn btn-primary" style={{ flex: 2, padding: '13px', letterSpacing: '2px' }}>NEXT → REVIEW</motion.button>
                        </div>
                    </motion.div>
                )}

                {/* STEP 3 — Confirm ────────────────────────────────────── */}
                {step === 3 && (
                    <motion.div key="s3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                        {/* Subject summary */}
                        <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '18px', overflow: 'hidden' }}>
                            <div style={{ padding: '12px 16px', background: 'rgba(109,40,217,0.12)', fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '2px', color: 'rgba(255,255,255,0.4)', fontWeight: 800 }}>{subjects.length} SUBJECTS</div>
                            <SubjectTable subjects={subjects} setSubjects={setSubjects} />
                        </div>
                        {/* Schedule summary */}
                        {slots.length > 0 && (
                            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '18px', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <p style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '2px', color: 'rgba(255,255,255,0.35)', fontWeight: 800, margin: 0 }}>{slots.length} SCHEDULE SLOTS{userBatch ? ` · BATCH ${userBatch.toUpperCase()}` : ''}</p>
                                <WeekGrid slots={slots} setSlots={setSlots} subjects={subjects} />
                            </div>
                        )}
                        {/* Replace toggle */}
                        <div onClick={() => setReplaceExisting(!replaceExisting)} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '13px 16px', background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.18)', borderRadius: '14px', cursor: 'pointer' }}>
                            <div style={{ width: 18, height: 18, borderRadius: '5px', border: `2px solid ${replaceExisting ? '#f59e0b' : 'rgba(255,255,255,0.18)'}`, background: replaceExisting ? '#f59e0b' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                {replaceExisting && <span style={{ color: '#000', fontWeight: 900, fontSize: '0.65rem' }}>✓</span>}
                            </div>
                            <p style={{ margin: 0, fontWeight: 800, fontSize: '0.83rem', color: '#f59e0b' }}>Replace existing subjects — <span style={{ fontWeight: 400, color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem' }}>uncheck to merge alongside current data</span></p>
                        </div>
                        {activateError && <Err msg={activateError} />}
                        <div style={{ display: 'flex', gap: '12px' }}>
                            {BTN_BACK(2)}
                            <motion.button whileHover={{ scale: 1.02, boxShadow: '0 12px 40px rgba(109,40,217,0.55)' }} whileTap={{ scale: 0.97 }}
                                onClick={handleActivate} disabled={activating} className="btn btn-primary" style={{ flex: 2, padding: '14px', letterSpacing: '2px' }}>
                                {activating ? '⚡ ACTIVATING…' : '⚡ ACTIVATE NEXUS SYSTEM'}
                            </motion.button>
                        </div>
                    </motion.div>
                )}

                {/* STEP 4 — Success ────────────────────────────────────── */}
                {step === 4 && result && (
                    <motion.div key="s4" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} style={{ width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '22px', padding: '16px' }}>
                        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 280 }}
                            style={{ width: 88, height: 88, borderRadius: '50%', background: 'rgba(16,185,129,0.12)', border: '2px solid rgba(16,185,129,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.8rem', boxShadow: '0 0 50px rgba(16,185,129,0.22)' }}>✓</motion.div>
                        <div>
                            <h2 style={{ fontSize: '2rem', fontWeight: 900, color: '#10b981', margin: '0 0 10px', letterSpacing: '-1px' }}>CURRENT ATTENDANCE<br />UPDATED TO SYSTEM ✓</h2>
                            <p style={{ color: 'rgba(255,255,255,0.45)', lineHeight: 1.85, margin: 0, fontSize: '0.88rem' }}>
                                {result.subjectCount} subjects initialized with current attendance<br />
                                {result.scheduleCount} weekly schedule slots configured{userBatch ? ` for batch ${userBatch.toUpperCase()}` : ''}<br />
                                <strong style={{ color: '#fff' }}>Auto-hydration begins tomorrow at midnight</strong>
                            </p>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', width: '100%', maxWidth: '300px' }}>
                            {[{ l: 'Subjects', v: result.subjectCount, c: '#6d28d9' }, { l: 'Schedule Slots', v: result.scheduleCount, c: '#0891b2' }].map(st => (
                                <div key={st.l} style={{ padding: '16px', background: `${st.c}18`, border: `1px solid ${st.c}30`, borderRadius: '16px' }}>
                                    <div style={{ fontSize: '2.2rem', fontWeight: 900, color: st.c }}>{st.v}</div>
                                    <div style={{ fontSize: '0.62rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.45, fontWeight: 700 }}>{st.l}</div>
                                </div>
                            ))}
                        </div>
                        <div style={{ display: 'flex', gap: '12px', width: '100%', maxWidth: '340px' }}>
                            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={() => router.push('/schedule')}
                                style={{ flex: 1, padding: '12px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.12)', background: 'transparent', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', fontWeight: 800, letterSpacing: '1px', fontFamily: 'inherit', fontSize: '0.78rem' }}>
                                VIEW SCHEDULE
                            </motion.button>
                            <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={() => router.push('/')}
                                className="btn btn-primary" style={{ flex: 1, padding: '12px', letterSpacing: '1px', fontSize: '0.85rem' }}>
                                DASHBOARD →
                            </motion.button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
