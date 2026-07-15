'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

const TYPES = [
    { key: 'FEEDBACK', label: 'Feedback', emoji: '✦', color: '#6d28d9', desc: 'Share thoughts or suggestions' },
    { key: 'QUERY', label: 'Query', emoji: '?', color: '#0891b2', desc: 'Ask a question or doubt' },
    { key: 'COMPLAINT', label: 'Complaint', emoji: '⚠', color: '#dc2626', desc: 'Report an issue or problem' },
    { key: 'BUG', label: 'Bug Report', emoji: '⬡', color: '#d97706', desc: 'Report a technical bug' },
];

export default function FeedbackPage() {
    const [selectedType, setSelectedType] = useState('FEEDBACK');
    const [formData, setFormData] = useState({ name: '', email: '', message: '' });
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState('');

    const activeType = TYPES.find(t => t.key === selectedType)!;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...formData, type: selectedType }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setSuccess(true);
            } else {
                setError(data.error || 'Failed to submit. Please try again.');
            }
        } catch {
            setError('Network error. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const colorMap: Record<string, string> = {
        FEEDBACK: 'rgba(109,40,217,',
        QUERY: 'rgba(8,145,178,',
        COMPLAINT: 'rgba(220,38,38,',
        BUG: 'rgba(217,119,6,',
    };
    const glowColor = colorMap[selectedType] || 'rgba(109,40,217,';

    return (
        <div style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            justifyContent: 'center', alignItems: 'center',
            padding: '40px 24px', width: '100%', position: 'relative', overflow: 'hidden',
        }}>
            {/* Ambient background glow — no gradient text issues, purely decorative blur circles */}
            <div style={{
                position: 'fixed', bottom: '10%', right: '-10%',
                width: '500px', height: '500px', borderRadius: '50%',
                background: `${glowColor}0.08)`,
                filter: 'blur(80px)', pointerEvents: 'none', zIndex: 0,
                transition: 'background 0.8s ease',
            }} />
            <div style={{
                position: 'fixed', top: '5%', left: '-5%',
                width: '400px', height: '400px', borderRadius: '50%',
                background: `${glowColor}0.05)`,
                filter: 'blur(100px)', pointerEvents: 'none', zIndex: 0,
                transition: 'background 0.8s ease',
            }} />

            <motion.div
                initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6 }}
                style={{ width: '100%', maxWidth: '580px', position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '28px' }}
            >
                {/* ── Header ─────────────────────────────────────────────── */}
                <div style={{ textAlign: 'center' }}>
                    <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 0.45, y: 0 }} transition={{ delay: 0.15 }}
                        style={{ fontSize: '0.73rem', letterSpacing: '4px', textTransform: 'uppercase', fontWeight: 800, marginBottom: '14px', color: '#fff' }}>
                        NEXUS SYSTEM
                    </motion.p>
                    {/* Title — solid white to avoid gradient-bg-clip white-box bug */}
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
                        <h1 style={{ fontSize: '3.8rem', fontWeight: 900, letterSpacing: '-2.5px', margin: 0, color: '#fff', lineHeight: 1.05 }}>
                            FEEDBACK
                        </h1>
                        <h1 style={{
                            fontSize: '3.8rem', fontWeight: 900, letterSpacing: '-2.5px', margin: 0,
                            color: activeType.color, lineHeight: 1.05,
                            transition: 'color 0.5s ease',
                            textShadow: `0 0 40px ${activeType.color}80`,
                        }}>
                            PORTAL
                        </h1>
                    </motion.div>
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.45 }} transition={{ delay: 0.4 }}
                        style={{ fontSize: '0.85rem', marginTop: '14px', lineHeight: 1.7, color: '#fff' }}>
                        Share feedback · raise queries · report issues · bug reports<br />— all delivered directly to the admin.
                    </motion.p>
                </div>

                <AnimatePresence mode="wait">
                    {success ? (
                        /* ── Success State ────────────────────────────────── */
                        <motion.div key="success"
                            initial={{ opacity: 0, scale: 0.9, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.4 }}
                            style={{
                                textAlign: 'center', padding: '56px 40px',
                                background: 'rgba(16,185,129,0.06)',
                                border: '1px solid rgba(16,185,129,0.25)',
                                borderRadius: '28px',
                                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '18px',
                            }}>
                            <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }}
                                transition={{ delay: 0.1, type: 'spring', stiffness: 350 }}
                                style={{
                                    fontSize: '2.5rem', background: 'rgba(16,185,129,0.18)',
                                    borderRadius: '50%', width: '80px', height: '80px',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    border: '1px solid rgba(16,185,129,0.35)',
                                    boxShadow: '0 0 40px rgba(16,185,129,0.3)',
                                }}>✓</motion.div>
                            <h2 style={{ fontSize: '2rem', fontWeight: 900, color: '#10b981', margin: 0, letterSpacing: '-1px' }}>TRANSMITTED!</h2>
                            <p style={{ color: 'rgba(255,255,255,0.6)', lineHeight: 1.7, margin: 0, maxWidth: '320px' }}>
                                Your {activeType.label.toLowerCase()} has been received by the admin. You may receive a response via email.
                            </p>
                            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                                <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                                    onClick={() => { setSuccess(false); setFormData({ name: '', email: '', message: '' }); }}
                                    style={{ padding: '12px 24px', borderRadius: '12px', border: '1px solid rgba(16,185,129,0.4)', background: 'rgba(16,185,129,0.12)', color: '#10b981', cursor: 'pointer', fontWeight: 800, fontFamily: 'inherit', fontSize: '0.82rem', letterSpacing: '1px' }}>
                                    SEND ANOTHER
                                </motion.button>
                                <Link href="/" style={{ textDecoration: 'none' }}>
                                    <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                                        style={{ padding: '12px 24px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.12)', background: 'transparent', color: '#fff', cursor: 'pointer', fontWeight: 800, fontFamily: 'inherit', fontSize: '0.82rem', letterSpacing: '1px' }}>
                                        DASHBOARD
                                    </motion.button>
                                </Link>
                            </div>
                        </motion.div>
                    ) : (
                        /* ── Main Form ────────────────────────────────────── */
                        <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            style={{
                                background: 'rgba(255,255,255,0.03)',
                                border: '1px solid rgba(255,255,255,0.09)',
                                borderRadius: '28px', padding: '36px',
                                display: 'flex', flexDirection: 'column', gap: '28px',
                                position: 'relative', overflow: 'hidden',
                            }}>
                            {/* Accent line top */}
                            <div style={{
                                position: 'absolute', top: 0, left: '20%', width: '60%', height: '1px',
                                background: `linear-gradient(90deg, transparent, ${activeType.color}cc, transparent)`,
                                boxShadow: `0 0 16px 1px ${activeType.color}80`,
                                transition: 'all 0.5s ease',
                            }} />

                            {/* ── Type Selector ─────────────────────────── */}
                            <div>
                                <p style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '3px', color: 'rgba(255,255,255,0.4)', fontWeight: 800, marginBottom: '14px' }}>
                                    TYPE OF SUBMISSION
                                </p>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                                    {TYPES.map(t => (
                                        <motion.button key={t.key} onClick={() => setSelectedType(t.key)}
                                            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                                            style={{
                                                padding: '16px 18px', borderRadius: '16px',
                                                border: `1px solid ${selectedType === t.key ? t.color : 'rgba(255,255,255,0.08)'}`,
                                                background: selectedType === t.key
                                                    ? `${colorMap[t.key]}0.12)`
                                                    : 'rgba(255,255,255,0.02)',
                                                color: selectedType === t.key ? '#fff' : 'rgba(255,255,255,0.45)',
                                                cursor: 'pointer', fontFamily: 'inherit',
                                                textAlign: 'left', transition: 'all 0.25s',
                                                boxShadow: selectedType === t.key ? `0 0 20px ${t.color}30` : 'none',
                                            }}>
                                            <div style={{ fontSize: '1.4rem', marginBottom: '6px', opacity: selectedType === t.key ? 1 : 0.6 }}>{t.emoji}</div>
                                            <div style={{ fontWeight: 800, fontSize: '0.9rem', marginBottom: '3px' }}>{t.label}</div>
                                            <div style={{ fontSize: '0.7rem', opacity: 0.5, lineHeight: 1.4 }}>{t.desc}</div>
                                        </motion.button>
                                    ))}
                                </div>
                            </div>

                            {/* ── Error ─────────────────────────────────── */}
                            {error && (
                                <div style={{ padding: '12px 16px', background: 'rgba(220,38,38,0.1)', borderLeft: '3px solid #dc2626', color: '#fca5a5', fontSize: '0.85rem', borderRadius: '8px' }}>
                                    {error}
                                </div>
                            )}

                            {/* ── Form fields ───────────────────────────── */}
                            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '2px', color: 'rgba(255,255,255,0.4)', fontWeight: 800, marginBottom: '8px' }}>Your Name</label>
                                        <input required className="input" value={formData.name}
                                            onChange={e => setFormData(v => ({ ...v, name: e.target.value }))}
                                            placeholder="e.g. Kashyap Nasit" />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '2px', color: 'rgba(255,255,255,0.4)', fontWeight: 800, marginBottom: '8px' }}>Email Address</label>
                                        <input required type="email" className="input" value={formData.email}
                                            onChange={e => setFormData(v => ({ ...v, email: e.target.value }))}
                                            placeholder="you@example.com" />
                                    </div>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '2px', color: 'rgba(255,255,255,0.4)', fontWeight: 800, marginBottom: '8px' }}>
                                        {activeType.emoji} Message
                                    </label>
                                    <textarea required className="input" value={formData.message}
                                        onChange={e => setFormData(v => ({ ...v, message: e.target.value }))}
                                        placeholder={`Describe your ${activeType.label.toLowerCase()} in detail…`}
                                        rows={5}
                                        style={{ resize: 'vertical', minHeight: '130px', fontFamily: 'inherit', lineHeight: 1.7 }} />
                                </div>

                                <motion.button type="submit" disabled={loading}
                                    whileHover={loading ? {} : { scale: 1.02, boxShadow: `0 10px 40px ${activeType.color}40` }}
                                    whileTap={{ scale: 0.97 }}
                                    style={{
                                        padding: '17px', borderRadius: '16px',
                                        border: `1px solid ${activeType.color}60`,
                                        background: `${colorMap[selectedType]}0.18)`,
                                        color: '#fff', fontWeight: 900,
                                        fontSize: '0.85rem', letterSpacing: '3px',
                                        textTransform: 'uppercase', cursor: loading ? 'wait' : 'pointer',
                                        fontFamily: 'inherit', opacity: loading ? 0.7 : 1,
                                        transition: 'all 0.3s',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                                    }}>
                                    {loading ? (
                                        <><span style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} /> TRANSMITTING…</>
                                    ) : (
                                        <>{activeType.emoji} TRANSMIT {activeType.label.toUpperCase()}</>
                                    )}
                                </motion.button>
                            </form>
                        </motion.div>
                    )}
                </AnimatePresence>

                <p style={{ textAlign: 'center', color: 'rgba(255,255,255,0.25)', fontSize: '0.73rem', margin: 0 }}>
                    Sent directly to the Nexus admin · Response may arrive via email
                </p>
                <div style={{ height: '90px' }} />
            </motion.div>
        </div>
    );
}
