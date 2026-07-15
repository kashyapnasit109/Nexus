'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';

const NexusBackground = dynamic(() => import('@/components/NexusBackground'), { ssr: false });

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

interface Schedule { id: string; dayOfWeek: number; lecturesCount: number; }
interface SubjectInfo {
    id: string; name: string; code: string; type: string;
    baseAttended: number; baseTotal: number;
    schedules: Schedule[];
}

export default function SubjectPage({ params }: { params: Promise<{ id: string }> }) {
    const [subjectId, setSubjectId] = useState<string | null>(null);
    const [subject, setSubject] = useState<SubjectInfo | null>(null);
    const [absences, setAbsences] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'incidents' | 'schedule'>('incidents');

    // Schedule editor state
    const [editingSchedule, setEditingSchedule] = useState(false);
    const [draftSchedules, setDraftSchedules] = useState<{ dayOfWeek: number; lecturesCount: number }[]>([]);
    const [scheduleLoading, setScheduleLoading] = useState(false);
    const [scheduleError, setScheduleError] = useState('');
    const [scheduleSuccess, setScheduleSuccess] = useState('');

    // Incident form state
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        type: 'ABSENT',
        lecturesMissed: 1,
        notes: ''
    });

    useEffect(() => {
        async function load() {
            const p = await params;
            setSubjectId(p.id);
            await Promise.all([fetchSubject(p.id), fetchAbsences(p.id)]);
            setLoading(false);
        }
        load();
    }, [params]);

    const fetchSubject = async (id: string) => {
        try {
            const res = await fetch(`/api/subjects?subjectId=${id}`);
            if (res.ok) {
                const data = await res.json();
                const found = Array.isArray(data) ? data.find((s: SubjectInfo) => s.id === id) : null;
                if (found) {
                    setSubject(found);
                    setDraftSchedules(found.schedules.map((s: Schedule) => ({ dayOfWeek: s.dayOfWeek, lecturesCount: s.lecturesCount })));
                }
            }
        } catch (e) { console.error(e); }
    };

    const fetchAbsences = async (id: string) => {
        try {
            const res = await fetch(`/api/absence?subjectId=${id}`);
            if (res.ok) setAbsences(await res.json());
        } catch (e) { console.error(e); }
    };

    const handleAddAbsence = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!subjectId) return;
        try {
            const res = await fetch('/api/absence', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...formData, subjectId })
            });
            if (res.ok) { fetchAbsences(subjectId); setFormData({ ...formData, notes: '' }); }
        } catch (err) { console.error(err); }
    };

    const handleDeleteAbsence = async (id: string) => {
        try {
            await fetch(`/api/absence?id=${id}`, { method: 'DELETE' });
            fetchAbsences(subjectId!);
        } catch (err) { console.error(err); }
    };

    const handleScheduleSave = async () => {
        if (!subjectId) return;
        if (draftSchedules.length === 0) { setScheduleError('At least one schedule day is required.'); return; }
        const days = draftSchedules.map(s => s.dayOfWeek);
        if (new Set(days).size !== days.length) { setScheduleError('Each day can only appear once. Remove duplicates.'); return; }
        setScheduleLoading(true); setScheduleError(''); setScheduleSuccess('');
        try {
            const res = await fetch('/api/subjects/schedule', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subjectId, schedules: draftSchedules }),
            });
            const json = await res.json();
            if (!res.ok) { setScheduleError(json.error || 'Failed to update schedule.'); return; }
            setScheduleSuccess('Schedule updated! Auto-marking activates from tomorrow.');
            setEditingSchedule(false);
            await fetchSubject(subjectId);
        } catch { setScheduleError('Network error. Please try again.'); }
        finally { setScheduleLoading(false); }
    };

    const addDraftDay = () => {
        const usedDays = new Set(draftSchedules.map(s => s.dayOfWeek));
        const nextDay = [1, 2, 3, 4, 5, 0, 6].find(d => !usedDays.has(d)) ?? 1;
        setDraftSchedules([...draftSchedules, { dayOfWeek: nextDay, lecturesCount: 1 }]);
    };

    const isLab = subject?.type === 'LAB';
    const accent = isLab ? '#8b5cf6' : '#3b82f6';
    const accentGlow = isLab ? 'rgba(139,92,246,0.3)' : 'rgba(59,130,246,0.3)';
    const accentAlpha = isLab ? 'rgba(139,92,246,0.08)' : 'rgba(59,130,246,0.08)';

    if (loading) return (
        <>
            <NexusBackground />
            <div className="orbital-sphere-1" /><div className="orbital-sphere-2" />
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }} style={{ width: '48px', height: '48px', border: '3px solid rgba(255,255,255,0.08)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
            </div>
        </>
    );

    return (
        <>
            <NexusBackground />
            <div className="orbital-sphere-1" />
            <div className="orbital-sphere-2" />

            <div className="page-container">
                {/* ── Back Link ── */}
                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
                    <Link
                        href="/"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '40px', opacity: 0.5, fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '3px', textDecoration: 'none', transition: 'opacity 0.2s' }}
                        onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                        onMouseLeave={e => (e.currentTarget.style.opacity = '0.5')}
                    >
                        ← Back to Nexus
                    </Link>
                </motion.div>

                {/* ── Subject Hero Header ── */}
                {subject && (
                    <motion.div
                        initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                        style={{ marginBottom: '48px' }}
                    >
                        {/* Type badge */}
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 16px', background: accentAlpha, border: `1px solid ${accentGlow}`, borderRadius: '100px', marginBottom: '20px' }}
                        >
                            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: accent, boxShadow: `0 0 8px ${accent}` }} />
                            <span style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '3px', textTransform: 'uppercase', color: accent }}>{subject.type}</span>
                        </motion.div>

                        <h1 style={{
                            fontSize: 'clamp(2.5rem, 6vw, 5rem)', fontWeight: 900, letterSpacing: '-3px',
                            textTransform: 'uppercase', lineHeight: 1,
                            background: 'linear-gradient(135deg, #fff 0%, rgba(255,255,255,0.5) 100%)',
                            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                            textShadow: 'none', marginBottom: '12px'
                        }}>
                            {subject.name}
                        </h1>
                        <p style={{ opacity: 0.35, letterSpacing: '4px', fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', margin: 0 }}>
                            {subject.code} · Gateway · Trajectory Override
                        </p>
                    </motion.div>
                )}

                {/* ── Tab Selector ── */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6 }}
                    style={{ display: 'flex', gap: '4px', marginBottom: '40px', background: 'rgba(255,255,255,0.02)', padding: '5px', borderRadius: '18px', border: '1px solid rgba(255,255,255,0.06)', width: 'fit-content', backdropFilter: 'blur(20px)' }}
                >
                    {(['incidents', 'schedule'] as const).map(tab => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            style={{
                                padding: '12px 28px', borderRadius: '14px', border: 'none', cursor: 'pointer',
                                fontSize: '0.78rem', fontWeight: 800, letterSpacing: '2px', textTransform: 'uppercase',
                                fontFamily: 'inherit',
                                background: activeTab === tab
                                    ? `linear-gradient(135deg, ${accentAlpha}, rgba(255,255,255,0.05))`
                                    : 'transparent',
                                color: activeTab === tab ? '#fff' : 'rgba(255,255,255,0.35)',
                                outline: activeTab === tab ? `1px solid ${accentGlow}` : 'none',
                                boxShadow: activeTab === tab ? `0 4px 20px ${accentGlow}` : 'none',
                                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                            }}
                        >
                            {tab === 'incidents' ? '⚡  Record Incident' : '📅  Schedule'}
                        </button>
                    ))}
                </motion.div>

                {/* ── Tab Content ── */}
                <AnimatePresence mode="wait">

                    {/* ═══ INCIDENTS TAB ═══ */}
                    {activeTab === 'incidents' && (
                        <motion.div key="incidents" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
                            <div className="grid" style={{ gridTemplateColumns: 'minmax(320px, 1fr) minmax(320px, 1fr)', gap: '32px' }}>

                                {/* Record Form */}
                                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05, duration: 0.5 }} className="glass-panel">
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
                                        <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'rgba(255,42,85,0.1)', border: '1px solid rgba(255,42,85,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>⚡</div>
                                        <div>
                                            <h2 style={{ margin: 0, fontSize: '1.3rem', letterSpacing: '-0.5px' }}>Record Incident</h2>
                                            <p style={{ margin: 0, opacity: 0.45, fontSize: '0.78rem', letterSpacing: '1px', textTransform: 'uppercase', fontWeight: 700 }}>Override Auto-Mark</p>
                                        </div>
                                    </div>
                                    <form onSubmit={handleAddAbsence} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                        <div>
                                            <label style={{ display: 'block', marginBottom: '10px', opacity: 0.7, fontSize: '0.78rem', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase' }}>Date of Occurrence</label>
                                            <input type="date" required className="input" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} style={{ colorScheme: 'dark' }} />
                                        </div>
                                        <div style={{ display: 'flex', gap: '16px' }}>
                                            <div style={{ flex: 2 }}>
                                                <label style={{ display: 'block', marginBottom: '10px', opacity: 0.7, fontSize: '0.78rem', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase' }}>Classification</label>
                                                <select className="select" value={formData.type} onChange={e => setFormData({ ...formData, type: e.target.value })}>
                                                    <option value="ABSENT" style={{ color: '#000', background: '#1a0a2e' }}>Unexcused Absent</option>
                                                    <option value="LEAVE" style={{ color: '#000', background: '#1a0a2e' }}>Approved Leave</option>
                                                    <option value="HOLIDAY" style={{ color: '#000', background: '#1a0a2e' }}>College Holiday</option>
                                                </select>
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <label style={{ display: 'block', marginBottom: '10px', opacity: 0.7, fontSize: '0.78rem', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase' }}>Count</label>
                                                <input type="number" min="1" max="10" required className="input" value={formData.lecturesMissed} onChange={e => setFormData({ ...formData, lecturesMissed: parseInt(e.target.value) })} />
                                            </div>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', marginBottom: '10px', opacity: 0.7, fontSize: '0.78rem', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase' }}>Notes (Optional)</label>
                                            <input className="input" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} placeholder="E.g. Fever, Internship Drive" />
                                        </div>
                                        <button type="submit" className="btn btn-primary" style={{ padding: '16px', fontSize: '0.85rem', fontWeight: 800, letterSpacing: '2.5px', marginTop: '4px' }}>
                                            Sync to Timeline →
                                        </button>
                                    </form>
                                </motion.div>

                                {/* Incident History */}
                                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1, duration: 0.5 }} className="glass-panel">
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
                                        <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>📋</div>
                                        <div>
                                            <h2 style={{ margin: 0, fontSize: '1.3rem', letterSpacing: '-0.5px' }}>Incident Log</h2>
                                            <p style={{ margin: 0, opacity: 0.45, fontSize: '0.78rem', letterSpacing: '1px', textTransform: 'uppercase', fontWeight: 700 }}>{absences.length} record{absences.length !== 1 ? 's' : ''}</p>
                                        </div>
                                    </div>
                                    {absences.length === 0 ? (
                                        <div style={{ background: 'rgba(255,255,255,0.015)', border: '1px dashed rgba(255,255,255,0.08)', borderRadius: '20px', padding: '48px', textAlign: 'center' }}>
                                            <div style={{ fontSize: '2rem', marginBottom: '16px', opacity: 0.4 }}>✦</div>
                                            <p style={{ opacity: 0.4, margin: 0, fontWeight: 700, letterSpacing: '1px', fontSize: '0.9rem' }}>No incidents recorded</p>
                                            <p style={{ opacity: 0.25, margin: '8px 0 0', fontSize: '0.8rem' }}>Attendance is fully auto-tracked</p>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '520px', overflowY: 'auto', paddingRight: '8px' }}>
                                            {absences.map((abs, i) => (
                                                <motion.div
                                                    key={abs.id}
                                                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                                                    style={{
                                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                                        background: 'rgba(255,255,255,0.025)', padding: '18px 20px',
                                                        borderRadius: '18px', border: '1px solid rgba(255,255,255,0.06)',
                                                        backdropFilter: 'blur(10px)', transition: 'border-color 0.2s'
                                                    }}
                                                    whileHover={{ borderColor: 'rgba(255,255,255,0.14)' }}
                                                >
                                                    <div>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                                                            <strong style={{ fontSize: '1rem', fontWeight: 900, letterSpacing: '-0.3px' }}>
                                                                {new Date(abs.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                                                            </strong>
                                                            <span style={{
                                                                fontSize: '0.65rem', padding: '3px 10px', borderRadius: '100px', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase',
                                                                background: abs.type === 'ABSENT' ? 'rgba(255,42,85,0.12)' : abs.type === 'LEAVE' ? 'rgba(59,130,246,0.12)' : 'rgba(255,214,10,0.12)',
                                                                color: abs.type === 'ABSENT' ? '#ff6b80' : abs.type === 'LEAVE' ? '#7dd3fc' : '#ffd60a',
                                                                border: `1px solid ${abs.type === 'ABSENT' ? 'rgba(255,42,85,0.25)' : abs.type === 'LEAVE' ? 'rgba(59,130,246,0.25)' : 'rgba(255,214,10,0.25)'}`
                                                            }}>
                                                                {abs.type}
                                                            </span>
                                                        </div>
                                                        <p style={{ opacity: 0.5, fontSize: '0.82rem', margin: 0, fontWeight: 600 }}>
                                                            {abs.lecturesMissed} class{abs.lecturesMissed > 1 ? 'es' : ''}
                                                            {abs.notes && <span style={{ opacity: 0.7 }}> · {abs.notes}</span>}
                                                        </p>
                                                    </div>
                                                    <motion.button
                                                        whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                                                        onClick={() => handleDeleteAbsence(abs.id)}
                                                        style={{ padding: '8px 18px', fontSize: '0.7rem', borderRadius: '100px', background: 'rgba(255,42,85,0.1)', border: '1px solid rgba(255,42,85,0.2)', color: '#ff2a55', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}
                                                    >
                                                        Revert
                                                    </motion.button>
                                                </motion.div>
                                            ))}
                                        </div>
                                    )}
                                </motion.div>
                            </div>
                        </motion.div>
                    )}

                    {/* ═══ SCHEDULE TAB ═══ */}
                    {activeTab === 'schedule' && (
                        <motion.div key="schedule" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
                            <div className="grid" style={{ gridTemplateColumns: 'minmax(320px, 1fr) minmax(320px, 1fr)', gap: '32px' }}>

                                {/* Current Schedule */}
                                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 }} className="glass-panel" style={{ height: 'fit-content' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: accentAlpha, border: `1px solid ${accentGlow}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>📅</div>
                                            <div>
                                                <h2 style={{ margin: 0, fontSize: '1.3rem', letterSpacing: '-0.5px' }}>Active Schedule</h2>
                                                <p style={{ margin: 0, opacity: 0.45, fontSize: '0.78rem', letterSpacing: '1px', textTransform: 'uppercase', fontWeight: 700 }}>Auto-mark pattern</p>
                                            </div>
                                        </div>
                                        <motion.button
                                            whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                                            onClick={() => { setEditingSchedule(!editingSchedule); setScheduleError(''); setScheduleSuccess(''); setDraftSchedules(subject?.schedules.map(s => ({ dayOfWeek: s.dayOfWeek, lecturesCount: s.lecturesCount })) || []); }}
                                            style={{ padding: '9px 22px', background: editingSchedule ? 'rgba(255,42,85,0.1)' : accentAlpha, color: editingSchedule ? '#ff2a55' : accent, border: `1px solid ${editingSchedule ? 'rgba(255,42,85,0.25)' : accentGlow}`, borderRadius: '12px', fontWeight: 800, fontSize: '0.72rem', letterSpacing: '1.5px', textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.2s' }}
                                        >
                                            {editingSchedule ? '✕ Cancel' : '✎ Edit'}
                                        </motion.button>
                                    </div>

                                    {!subject?.schedules || subject.schedules.length === 0 ? (
                                        <div style={{ background: 'rgba(255,255,255,0.015)', border: '1px dashed rgba(255,255,255,0.08)', borderRadius: '20px', padding: '40px', textAlign: 'center' }}>
                                            <p style={{ opacity: 0.4, margin: 0, fontWeight: 700 }}>No schedule configured.<br />Click Edit to add days.</p>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                            {[...subject.schedules].sort((a, b) => a.dayOfWeek - b.dayOfWeek).map((s, i) => (
                                                <motion.div
                                                    key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
                                                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', background: accentAlpha, border: `1px solid ${accentGlow}`, borderRadius: '16px', backdropFilter: 'blur(10px)' }}
                                                >
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                                        <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: accent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 900, color: '#fff', letterSpacing: '1px', boxShadow: `0 4px 16px ${accentGlow}` }}>
                                                            {DAY_SHORT[s.dayOfWeek]}
                                                        </div>
                                                        <span style={{ fontWeight: 800, fontSize: '1rem', letterSpacing: '-0.3px' }}>{DAYS[s.dayOfWeek]}</span>
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.05)', padding: '6px 14px', borderRadius: '100px', border: '1px solid rgba(255,255,255,0.08)' }}>
                                                        <span style={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '1px', opacity: 0.6, textTransform: 'uppercase' }}>{s.lecturesCount} class{s.lecturesCount > 1 ? 'es' : ''}</span>
                                                    </div>
                                                </motion.div>
                                            ))}
                                        </div>
                                    )}

                                    <AnimatePresence>
                                        {scheduleSuccess && (
                                            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                                                style={{ marginTop: '20px', padding: '14px 18px', background: 'rgba(50,215,75,0.08)', border: '1px solid rgba(50,215,75,0.25)', borderRadius: '14px', fontSize: '0.84rem', color: '#32d74b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', backdropFilter: 'blur(10px)' }}
                                            >
                                                <span style={{ fontSize: '1rem' }}>✅</span> {scheduleSuccess}
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.div>

                                {/* Schedule Editor OR Info Panel */}
                                <AnimatePresence mode="wait">
                                    {editingSchedule ? (
                                        <motion.div key="editor" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.35 }} className="glass-panel" style={{ height: 'fit-content' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                                                <h2 style={{ margin: 0, fontSize: '1.3rem', letterSpacing: '-0.5px' }}>Edit Schedule</h2>
                                            </div>
                                            <p style={{ opacity: 0.4, fontSize: '0.8rem', marginBottom: '28px', lineHeight: 1.7, letterSpacing: '0.3px' }}>
                                                Set days + classes per day. Auto-marking activates from <strong style={{ color: '#fff', opacity: 0.8 }}>tomorrow</strong>. Past records are preserved.
                                            </p>

                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
                                                <AnimatePresence>
                                                    {draftSchedules.map((s, index) => (
                                                        <motion.div key={index} initial={{ opacity: 0, height: 0, overflow: 'hidden' }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }}
                                                            style={{ display: 'flex', gap: '10px', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.06)' }}
                                                        >
                                                            <select
                                                                value={s.dayOfWeek}
                                                                onChange={e => { const next = [...draftSchedules]; next[index] = { ...next[index], dayOfWeek: parseInt(e.target.value) }; setDraftSchedules(next); }}
                                                                className="select"
                                                                style={{ flex: 2, padding: '10px 14px', fontSize: '0.9rem' }}
                                                            >
                                                                {DAYS.map((day, i) => <option key={i} value={i} style={{ background: '#1a0a2e', color: '#fff' }}>{day}</option>)}
                                                            </select>

                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.04)', padding: '8px 12px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.07)' }}>
                                                                <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => { const n = [...draftSchedules]; n[index] = { ...n[index], lecturesCount: Math.max(1, n[index].lecturesCount - 1) }; setDraftSchedules(n); }}
                                                                    style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontWeight: 900, cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'inherit' }}>−</motion.button>
                                                                <span style={{ fontWeight: 900, fontSize: '1rem', minWidth: '20px', textAlign: 'center' }}>{s.lecturesCount}</span>
                                                                <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => { const n = [...draftSchedules]; n[index] = { ...n[index], lecturesCount: Math.min(8, n[index].lecturesCount + 1) }; setDraftSchedules(n); }}
                                                                    style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontWeight: 900, cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'inherit' }}>+</motion.button>
                                                            </div>

                                                            <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => setDraftSchedules(draftSchedules.filter((_, i) => i !== index))}
                                                                style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(255,42,85,0.08)', border: '1px solid rgba(255,42,85,0.18)', color: '#ff2a55', fontWeight: 900, cursor: 'pointer', fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontFamily: 'inherit' }}>×</motion.button>
                                                        </motion.div>
                                                    ))}
                                                </AnimatePresence>
                                            </div>

                                            <motion.button type="button" whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}
                                                onClick={addDraftDay} disabled={draftSchedules.length >= 7}
                                                style={{ width: '100%', padding: '13px', background: 'rgba(255,255,255,0.025)', border: '1px dashed rgba(255,255,255,0.12)', borderRadius: '14px', color: 'rgba(255,255,255,0.4)', fontWeight: 800, fontSize: '0.8rem', letterSpacing: '2px', cursor: 'pointer', marginBottom: '16px', textTransform: 'uppercase', fontFamily: 'inherit' }}
                                            >
                                                + Add Day
                                            </motion.button>

                                            <AnimatePresence>
                                                {scheduleError && (
                                                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                                        style={{ marginBottom: '14px', padding: '12px 16px', background: 'rgba(255,42,85,0.08)', border: '1px solid rgba(255,42,85,0.22)', borderRadius: '12px', fontSize: '0.83rem', color: '#ff6b80', fontWeight: 600 }}
                                                    >{scheduleError}</motion.div>
                                                )}
                                            </AnimatePresence>

                                            <motion.button
                                                onClick={handleScheduleSave} disabled={scheduleLoading}
                                                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                                                style={{ width: '100%', padding: '16px', background: `linear-gradient(135deg, ${accent}, rgba(109,40,217,0.8))`, color: '#fff', border: 'none', borderRadius: '14px', fontWeight: 800, fontSize: '0.88rem', letterSpacing: '2px', textTransform: 'uppercase', cursor: 'pointer', opacity: scheduleLoading ? 0.6 : 1, fontFamily: 'inherit', boxShadow: `0 8px 32px ${accentGlow}` }}
                                            >
                                                {scheduleLoading ? 'Saving…' : '✓  Apply New Schedule'}
                                            </motion.button>
                                        </motion.div>
                                    ) : (
                                        <motion.div key="info" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="glass-panel" style={{ height: 'fit-content' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '28px' }}>
                                                <h2 style={{ margin: 0, fontSize: '1.3rem', letterSpacing: '-0.5px' }}>How It Works</h2>
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                                {[
                                                    { icon: '🗓️', title: 'Daily Auto-Hydration', color: accent, desc: 'Each time you open the dashboard, the engine looks back from your tracking start date and auto-marks PRESENT for every scheduled day — both LABs and LECTUREs.' },
                                                    { icon: '⚡', title: 'Incident Override', color: '#ff2a55', desc: 'Log ABSENT, APPROVED LEAVE, or COLLEGE HOLIDAY on the Record Incident tab. This replaces the auto-PRESENT for that specific date.' },
                                                    { icon: '📅', title: 'Schedule Changes', color: '#32d74b', desc: 'Editing the schedule wipes future auto-marks and resets tracking to tomorrow. All past records are preserved — no data is lost.' },
                                                ].map(item => (
                                                    <motion.div key={item.title} whileHover={{ x: 4 }} style={{ display: 'flex', gap: '16px', padding: '18px 20px', background: 'rgba(255,255,255,0.02)', borderRadius: '18px', border: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(10px)', transition: 'border-color 0.2s' }}>
                                                        <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: `${item.color}18`, border: `1px solid ${item.color}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', flexShrink: 0 }}>{item.icon}</div>
                                                        <div>
                                                            <p style={{ margin: '0 0 6px', fontWeight: 800, fontSize: '0.9rem', letterSpacing: '-0.2px' }}>{item.title}</p>
                                                            <p style={{ margin: 0, opacity: 0.45, fontSize: '0.8rem', lineHeight: 1.7 }}>{item.desc}</p>
                                                        </div>
                                                    </motion.div>
                                                ))}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* ── Footer ── */}
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2, duration: 1.5 }}
                    style={{ width: '100%', textAlign: 'center', marginTop: '80px', paddingBottom: '20px' }}
                >
                    <div style={{ display: 'inline-block', padding: '12px 28px', background: 'rgba(255,255,255,0.02)', borderRadius: '100px', border: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(10px)' }}>
                        <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '4px', opacity: 0.3, fontWeight: 700, margin: 0 }}>
                            NEXUS <span style={{ margin: '0 8px', opacity: 0.4 }}>|</span> 24CS109 KASHYAP NASIT
                        </p>
                    </div>
                </motion.div>
            </div>
        </>
    );
}
