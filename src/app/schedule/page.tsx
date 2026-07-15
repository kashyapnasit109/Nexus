'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { MotionDiv, MotionButton, fadeIn, staggerContainer } from '@/components/Motion';

export default function SchedulePage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        code: '',
        type: 'LECTURE',
        baseAttended: 0,
        baseTotal: 0,
        schedules: [
            { dayOfWeek: 1, lecturesCount: 1 }
        ]
    });

    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const handleAddSchedule = () => {
        setFormData({
            ...formData,
            schedules: [...formData.schedules, { dayOfWeek: 1, lecturesCount: 1 }]
        });
    };

    const handleScheduleChange = (index: number, field: string, value: number) => {
        const newSchedules = [...formData.schedules];
        newSchedules[index] = { ...newSchedules[index], [field]: value };
        setFormData({ ...formData, schedules: newSchedules });
    };

    const removeSchedule = (index: number) => {
        const newSchedules = formData.schedules.filter((_, i) => i !== index);
        setFormData({ ...formData, schedules: newSchedules });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await fetch('/api/subjects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            if (res.ok) {
                router.push('/');
            } else {
                alert('Failed to save subject schedule');
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="page-container">
            <MotionDiv initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }}>
                <Link href="/" style={{ opacity: 0.8, marginBottom: '20px', display: 'inline-block', fontSize: '1.1rem' }}>
                    &larr; Back to Dashboard
                </Link>
                <h1 style={{ marginBottom: '32px', fontSize: '2.5rem' }}>Setup Subject Tracking</h1>
            </MotionDiv>

            {/* ── AI Quick-Setup Banner ───────────────────────────────────── */}
            <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                style={{
                    maxWidth: '700px', margin: '0 auto 28px',
                    background: 'linear-gradient(135deg, rgba(109,40,217,0.15), rgba(8,145,178,0.10))',
                    border: '1px solid rgba(109,40,217,0.4)', borderRadius: '20px', padding: '20px 24px',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px',
                    boxShadow: '0 0 30px rgba(109,40,217,0.15)',
                }}>
                <div>
                    <p style={{ fontWeight: 900, fontSize: '1rem', margin: '0 0 4px', letterSpacing: '-0.3px' }}>
                        ✦ AI Attendance Import
                    </p>
                    <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.6, lineHeight: 1.5 }}>
                        Upload your attendance screenshot & timetable photo — Gemini reads everything automatically.
                    </p>
                </div>
                <Link href="/setup" style={{ textDecoration: 'none', flexShrink: 0 }}>
                    <MotionButton whileHover={{ scale: 1.04, boxShadow: '0 8px 30px rgba(109,40,217,0.5)' }} whileTap={{ scale: 0.96 }}
                        style={{ padding: '11px 22px', border: '1px solid rgba(109,40,217,0.6)', background: 'rgba(109,40,217,0.25)', borderRadius: '12px', color: '#c4b5fd', fontWeight: 900, fontSize: '0.8rem', cursor: 'pointer', fontFamily: 'inherit', textTransform: 'uppercase', letterSpacing: '1px' }}>
                        USE AI WIZARD →
                    </MotionButton>
                </Link>
            </MotionDiv>

            <MotionDiv variants={staggerContainer} initial="hidden" animate="visible" className="glass-panel" style={{ maxWidth: '700px', margin: '0 auto', padding: '40px' }}>
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>

                    <MotionDiv variants={fadeIn} style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                        <div style={{ flex: 2, minWidth: '200px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', opacity: 0.9, fontWeight: 500 }}>Subject Name</label>
                            <input
                                required
                                className="input"
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                placeholder="Data Structures"
                            />
                        </div>
                        <div style={{ flex: 1, minWidth: '120px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', opacity: 0.9, fontWeight: 500 }}>Subject Code</label>
                            <input
                                required
                                className="input"
                                value={formData.code}
                                onChange={e => setFormData({ ...formData, code: e.target.value })}
                                placeholder="CS201"
                            />
                        </div>
                        <div style={{ flex: 1, minWidth: '120px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', opacity: 0.9, fontWeight: 500 }}>Type</label>
                            <select
                                className="select"
                                value={formData.type}
                                onChange={e => setFormData({ ...formData, type: e.target.value })}
                            >
                                <option value="LECTURE" style={{ color: '#000' }}>Lecture</option>
                                <option value="LAB" style={{ color: '#000' }}>Lab</option>
                            </select>
                        </div>
                    </MotionDiv>

                    <MotionDiv variants={fadeIn}>
                        <h3 style={{ marginBottom: '16px', fontSize: '1.2rem', color: 'var(--accent)' }}>Current Base Attendance</h3>
                        <p style={{ opacity: 0.7, fontSize: '0.9rem', marginBottom: '16px' }}>Enter your current attendance up to today. We will automatically track classes from tomorrow onwards.</p>
                        <div style={{ display: 'flex', gap: '20px' }}>
                            <div style={{ flex: 1 }}>
                                <label style={{ display: 'block', marginBottom: '8px', opacity: 0.9 }}>Attended Lectures/Labs</label>
                                <input
                                    type="number" min="0" required className="input"
                                    value={formData.baseAttended}
                                    onChange={e => setFormData({ ...formData, baseAttended: parseInt(e.target.value) })}
                                />
                            </div>
                            <div style={{ flex: 1 }}>
                                <label style={{ display: 'block', marginBottom: '8px', opacity: 0.9 }}>Total Conducted</label>
                                <input
                                    type="number" min="0" required className="input"
                                    value={formData.baseTotal}
                                    onChange={e => setFormData({ ...formData, baseTotal: parseInt(e.target.value) })}
                                />
                            </div>
                        </div>
                    </MotionDiv>

                    <MotionDiv variants={fadeIn} style={{ background: 'rgba(255,255,255,0.02)', padding: '24px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <h3 style={{ margin: 0, fontSize: '1.2rem' }}>Weekly Schedule Pattern</h3>
                            <MotionButton whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} type="button" onClick={handleAddSchedule} className="btn" style={{ padding: '8px 16px', fontSize: '0.9rem' }}>
                                + Add Specific Day
                            </MotionButton>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {formData.schedules.map((sch, i) => (
                                <MotionDiv initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key={i} style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                                    <select
                                        className="select"
                                        style={{ flex: 2 }}
                                        value={sch.dayOfWeek}
                                        onChange={(e) => handleScheduleChange(i, 'dayOfWeek', parseInt(e.target.value))}
                                    >
                                        {days.map((day, idx) => (
                                            <option key={idx} value={idx} style={{ color: '#000' }}>{day}</option>
                                        ))}
                                    </select>

                                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <input
                                            type="number" min="1" max="10" className="input"
                                            value={sch.lecturesCount}
                                            onChange={(e) => handleScheduleChange(i, 'lecturesCount', parseInt(e.target.value))}
                                        />
                                        <span style={{ opacity: 0.6, fontSize: '0.9rem' }}>Count</span>
                                    </div>

                                    {formData.schedules.length > 1 && (
                                        <MotionButton whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} type="button" onClick={() => removeSchedule(i)} className="btn btn-danger" style={{ padding: '8px 16px', borderRadius: '50%' }}>
                                            &times;
                                        </MotionButton>
                                    )}
                                </MotionDiv>
                            ))}
                        </div>
                    </MotionDiv>

                    <MotionDiv variants={fadeIn} style={{ marginTop: '16px' }}>
                        <MotionButton whileHover={{ scale: 1.02, boxShadow: '0 0 20px rgba(56, 189, 248, 0.4)' }} whileTap={{ scale: 0.98 }} type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '16px', fontSize: '1.1rem' }}>
                            {loading ? 'Initializing Dynamic Tracker...' : 'Start Tracking Subject'}
                        </MotionButton>
                    </MotionDiv>
                </form>
            </MotionDiv>
        </div>
    );
}
