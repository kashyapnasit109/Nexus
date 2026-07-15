'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';

// ─── Types ───────────────────────────────────────────────────────────────────
interface SubjectData {
    id: string; name: string; code: string; type: string;
    baseAttended: number; baseTotal: number;
    totalAttended: number; totalTotal: number; percentage: number;
}
interface UserData {
    id: string; name: string; email: string; studentId: string;
    batch?: string; isAdmin: boolean; createdAt: string;
    overallAttendance: number; subjectCount: number; subjects: SubjectData[];
}
interface FeedbackData {
    id: string; name: string; email: string; type: string;
    message: string; status: string; createdAt: string;
    user?: { name: string; studentId: string };
}

// ─── Colour maps ─────────────────────────────────────────────────────────────
const typeColour: Record<string, string> = {
    FEEDBACK: '#6d28d9', COMPLAINT: '#dc2626', QUERY: '#0891b2', BUG: '#d97706',
};
const typeEmoji: Record<string, string> = {
    FEEDBACK: '✦', COMPLAINT: '⚠', QUERY: '?', BUG: '⬡',
};
const statusColour: Record<string, string> = {
    UNREAD: '#ef4444', READ: '#f59e0b', RESOLVED: '#10b981',
};
const pctColour = (p: number) => p >= 75 ? '#10b981' : p >= 60 ? '#f59e0b' : '#ef4444';

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AdminPanel() {
    const router = useRouter();
    const [users, setUsers] = useState<UserData[]>([]);
    const [feedback, setFeedback] = useState<FeedbackData[]>([]);
    const [loading, setLoading] = useState(true);
    const [forbidden, setForbidden] = useState(false);
    const [activeTab, setActiveTab] = useState<'users' | 'feedback'>('users');
    const [feedbackFilter, setFeedbackFilter] = useState<string>('ALL');
    const [expandedUser, setExpandedUser] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [editModal, setEditModal] = useState<{ userId: string; subject: SubjectData } | null>(null);
    const [editValues, setEditValues] = useState({ attended: 0, total: 0 });
    const [saving, setSaving] = useState(false);
    const [clock, setClock] = useState('');
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

    // Live clock
    useEffect(() => {
        const tick = () => setClock(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        tick();
        const t = setInterval(tick, 1000);
        return () => clearInterval(t);
    }, []);

    const loadData = useCallback(async () => {
        try {
            const [uRes, fRes] = await Promise.all([
                fetch('/api/admin/users'),
                fetch('/api/admin/feedback'),
            ]);
            if (uRes.status === 401 || uRes.status === 403) { setForbidden(true); setLoading(false); return; }
            const [uData, fData] = await Promise.all([uRes.json(), fRes.json()]);
            setUsers(uData);
            setFeedback(fData);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }, []);

    useEffect(() => { loadData(); }, [loadData]);

    const openEditModal = (userId: string, subject: SubjectData) => {
        setEditModal({ userId, subject });
        setEditValues({ attended: subject.baseAttended, total: subject.baseTotal });
    };

    const saveAttendance = async () => {
        if (!editModal) return;
        setSaving(true);
        await fetch(`/api/admin/users/${editModal.userId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subjectId: editModal.subject.id, baseAttended: editValues.attended, baseTotal: editValues.total }),
        });
        setSaving(false);
        setEditModal(null);
        loadData();
    };

    const deleteUser = async (userId: string) => {
        await fetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
        setDeleteConfirm(null);
        loadData();
    };

    const updateFeedbackStatus = async (id: string, status: string) => {
        await fetch(`/api/admin/feedback/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
        });
        loadData();
    };

    const deleteFeedback = async (id: string) => {
        await fetch(`/api/admin/feedback/${id}`, { method: 'DELETE' });
        loadData();
    };

    const filteredUsers = users.filter(u =>
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.studentId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase())
    );
    const filteredFeedback = feedbackFilter === 'ALL' ? feedback : feedback.filter(f =>
        feedbackFilter === 'UNREAD' ? f.status === 'UNREAD' : f.type === feedbackFilter
    );
    const unreadCount = feedback.filter(f => f.status === 'UNREAD').length;

    // ─── Forbidden ──────────────────────────────────────────────────────────
    if (forbidden) return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
            <span style={{ fontSize: '4rem' }}>⛔</span>
            <h1 style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '-1px', color: '#ef4444' }}>ACCESS DENIED</h1>
            <p style={{ opacity: 0.5 }}>You do not have admin clearance.</p>
            <button onClick={() => router.push('/')} className="btn" style={{ padding: '12px 32px' }}>Return to Dashboard</button>
        </div>
    );

    // ─── Loading ─────────────────────────────────────────────────────────────
    if (loading) return (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
                style={{ width: 60, height: 60, borderRadius: '50%', border: '3px solid rgba(109,40,217,0.3)', borderTopColor: '#6d28d9' }} />
        </div>
    );

    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '24px', maxWidth: '1400px', margin: '0 auto', width: '100%', gap: '32px' }}>

            {/* ── Header Bar ────────────────────────────────────────────────── */}
            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 12px #10b981', animation: 'pulse 2s infinite' }} />
                        <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '3px', opacity: 0.5, fontWeight: 800 }}>NEXUS CONTROL CENTRE</span>
                    </div>
                    <h1 style={{ fontSize: '3rem', fontWeight: 900, letterSpacing: '-2px', margin: 0, background: 'linear-gradient(135deg, #fff 30%, #6d28d9)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                        ADMIN TERMINAL
                    </h1>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '-1px', fontVariantNumeric: 'tabular-nums', background: 'linear-gradient(to right, #fff, #6d28d9)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{clock}</div>
                    <div style={{ fontSize: '0.75rem', opacity: 0.4, textTransform: 'uppercase', letterSpacing: '2px' }}>IST Live</div>
                </div>
            </motion.div>

            {/* ── Stat Cards ────────────────────────────────────────────────── */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.6 }}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                {[
                    { label: 'Total Users', value: users.length, icon: '⬡', color: '#6d28d9' },
                    { label: 'Avg Attendance', value: `${users.length > 0 ? Math.round(users.reduce((s, u) => s + u.overallAttendance, 0) / users.length) : 0}%`, icon: '◎', color: '#0891b2' },
                    { label: 'Unread Feedback', value: unreadCount, icon: '✉', color: unreadCount > 0 ? '#ef4444' : '#10b981' },
                    { label: 'Total Feedback', value: feedback.length, icon: '✦', color: '#f59e0b' },
                ].map((stat, i) => (
                    <motion.div key={stat.label} whileHover={{ scale: 1.02, y: -2 }}
                        style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${stat.color}30`, borderRadius: '24px', padding: '24px', position: 'relative', overflow: 'hidden', cursor: 'default' }}>
                        <div style={{ position: 'absolute', top: '-20px', right: '-20px', width: '80px', height: '80px', borderRadius: '50%', background: stat.color, filter: 'blur(40px)', opacity: 0.3 }} />
                        <div style={{ fontSize: '1.8rem', marginBottom: '8px' }}>{stat.icon}</div>
                        <div style={{ fontSize: '2.5rem', fontWeight: 900, letterSpacing: '-1px', color: stat.color }}>{stat.value}</div>
                        <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '2px', opacity: 0.5, fontWeight: 700, marginTop: '4px' }}>{stat.label}</div>
                    </motion.div>
                ))}
            </motion.div>

            {/* ── Tab Switcher ──────────────────────────────────────────────── */}
            <div style={{ display: 'flex', gap: '8px' }}>
                {(['users', 'feedback'] as const).map(tab => (
                    <motion.button key={tab} onClick={() => setActiveTab(tab)} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                        style={{ padding: '10px 28px', borderRadius: '100px', border: activeTab === tab ? '1px solid #6d28d9' : '1px solid rgba(255,255,255,0.1)', background: activeTab === tab ? '#6d28d920' : 'transparent', color: activeTab === tab ? '#c4b5fd' : 'rgba(255,255,255,0.5)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', fontSize: '0.8rem', cursor: 'pointer', fontFamily: 'inherit', position: 'relative' }}>
                        {tab === 'users' ? `USER REGISTRY (${users.length})` : `FEEDBACK INBOX ${unreadCount > 0 ? `(${unreadCount} NEW)` : ''}`}
                        {tab === 'feedback' && unreadCount > 0 && (
                            <span style={{ position: 'absolute', top: '-4px', right: '-4px', width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444', boxShadow: '0 0 8px #ef4444' }} />
                        )}
                    </motion.button>
                ))}
            </div>

            <AnimatePresence mode="wait">
                {/* ── USERS TAB ────────────────────────────────────────────── */}
                {activeTab === 'users' && (
                    <motion.div key="users" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.3 }}
                        style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {/* Search */}
                        <input className="input" placeholder="🔍  Search by name, student ID, or email…" value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            style={{ maxWidth: '480px', background: 'rgba(255,255,255,0.04)' }} />

                        {filteredUsers.map((user, idx) => (
                            <motion.div key={user.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
                                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '20px', overflow: 'hidden' }}>
                                {/* User row */}
                                <div onClick={() => setExpandedUser(expandedUser === user.id ? null : user.id)}
                                    style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', gap: '20px', cursor: 'pointer', transition: 'background 0.2s' }}
                                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(109,40,217,0.06)')}
                                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                                    {/* Avatar */}
                                    <div style={{ width: 44, height: 44, borderRadius: '50%', background: `conic-gradient(#6d28d9, #0891b2)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1rem', flexShrink: 0 }}>
                                        {user.name.substring(0, 2).toUpperCase()}
                                    </div>
                                    {/* Info */}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '2px' }}>
                                            <span style={{ fontWeight: 800, fontSize: '1rem' }}>{user.name}</span>
                                            {user.isAdmin && <span style={{ fontSize: '0.65rem', letterSpacing: '1px', background: '#6d28d920', border: '1px solid #6d28d9', color: '#c4b5fd', borderRadius: '100px', padding: '2px 8px', fontWeight: 800 }}>ADMIN</span>}
                                        </div>
                                        <div style={{ fontSize: '0.8rem', opacity: 0.5 }}>{user.studentId} · {user.email} {user.batch ? `· ${user.batch}` : ''}</div>
                                    </div>
                                    {/* Attendance pill */}
                                    <div style={{ textAlign: 'center', flexShrink: 0 }}>
                                        <div style={{ fontSize: '1.8rem', fontWeight: 900, color: pctColour(user.overallAttendance), lineHeight: 1 }}>{user.overallAttendance}%</div>
                                        <div style={{ fontSize: '0.65rem', opacity: 0.4, textTransform: 'uppercase', letterSpacing: '1px' }}>{user.subjectCount} subjects</div>
                                    </div>
                                    {/* Chevron */}
                                    <motion.span animate={{ rotate: expandedUser === user.id ? 180 : 0 }} style={{ opacity: 0.4, fontSize: '1rem', flexShrink: 0 }}>▼</motion.span>
                                    {/* Delete btn */}
                                    <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                                        onClick={e => { e.stopPropagation(); setDeleteConfirm(user.id); }}
                                        style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', padding: '6px 10px', color: '#ef4444', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 800, fontFamily: 'inherit' }}>
                                        DEL
                                    </motion.button>
                                </div>

                                {/* Expanded subjects */}
                                <AnimatePresence>
                                    {expandedUser === user.id && (
                                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }}
                                            style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '0 24px 20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '12px', marginTop: '16px' }}>
                                            {user.subjects.length === 0 && <p style={{ opacity: 0.4, fontSize: '0.85rem', gridColumn: '1/-1' }}>No subjects registered.</p>}
                                            {user.subjects.map(sub => (
                                                <motion.div key={sub.id} whileHover={{ scale: 1.01 }}
                                                    style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${pctColour(sub.percentage)}30`, borderRadius: '16px', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <div>
                                                            <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>{sub.name}</span>
                                                            <span style={{ marginLeft: '8px', fontSize: '0.7rem', opacity: 0.4 }}>{sub.code}</span>
                                                        </div>
                                                        <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '1px', background: sub.type === 'LAB' ? 'rgba(8,145,178,0.15)' : 'rgba(109,40,217,0.15)', color: sub.type === 'LAB' ? '#38bdf8' : '#c4b5fd', border: `1px solid ${sub.type === 'LAB' ? '#0891b230' : '#6d28d930'}`, borderRadius: '100px', padding: '2px 8px', fontWeight: 800 }}>{sub.type}</span>
                                                    </div>
                                                    {/* Attendance bar */}
                                                    <div style={{ height: '4px', background: 'rgba(255,255,255,0.08)', borderRadius: '2px', overflow: 'hidden' }}>
                                                        <div style={{ height: '100%', width: `${sub.percentage}%`, background: pctColour(sub.percentage), transition: 'width 0.6s ease', borderRadius: '2px' }} />
                                                    </div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <span style={{ fontSize: '0.8rem', color: pctColour(sub.percentage), fontWeight: 800 }}>{sub.percentage}% ({sub.totalAttended}/{sub.totalTotal})</span>
                                                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                                                            onClick={() => openEditModal(user.id, sub)}
                                                            style={{ background: 'rgba(109,40,217,0.15)', border: '1px solid #6d28d940', borderRadius: '8px', padding: '4px 12px', color: '#c4b5fd', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 800, fontFamily: 'inherit', letterSpacing: '0.5px' }}>
                                                            EDIT
                                                        </motion.button>
                                                    </div>
                                                </motion.div>
                                            ))}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </motion.div>
                        ))}
                        {filteredUsers.length === 0 && <p style={{ opacity: 0.4, textAlign: 'center', marginTop: '40px' }}>No users found.</p>}
                    </motion.div>
                )}

                {/* ── FEEDBACK TAB ────────────────────────────────────────── */}
                {activeTab === 'feedback' && (
                    <motion.div key="feedback" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.3 }}
                        style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {/* Filter pills */}
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {['ALL', 'UNREAD', 'FEEDBACK', 'COMPLAINT', 'QUERY', 'BUG'].map(f => (
                                <motion.button key={f} onClick={() => setFeedbackFilter(f)} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
                                    style={{ padding: '6px 18px', borderRadius: '100px', border: `1px solid ${feedbackFilter === f ? (typeColour[f] || '#fff') : 'rgba(255,255,255,0.1)'}`, background: feedbackFilter === f ? `${typeColour[f] || '#ffffff'}18` : 'transparent', color: feedbackFilter === f ? '#fff' : 'rgba(255,255,255,0.5)', fontSize: '0.75rem', fontWeight: 800, letterSpacing: '1px', cursor: 'pointer', fontFamily: 'inherit', textTransform: 'uppercase' }}>
                                    {typeEmoji[f] || '◎'} {f}
                                </motion.button>
                            ))}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
                            {filteredFeedback.map((fb, idx) => (
                                <motion.div key={fb.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
                                    style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${fb.status === 'UNREAD' ? `${typeColour[fb.type]}50` : 'rgba(255,255,255,0.08)'}`, borderRadius: '20px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px', position: 'relative', overflow: 'hidden' }}>
                                    {fb.status === 'UNREAD' && <div style={{ position: 'absolute', top: 0, right: 0, width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444', margin: '12px', boxShadow: '0 0 10px #ef4444' }} />}
                                    {/* Header */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <div>
                                            <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '1px', background: `${typeColour[fb.type]}20`, color: typeColour[fb.type], border: `1px solid ${typeColour[fb.type]}40`, borderRadius: '100px', padding: '2px 10px', fontWeight: 800 }}>{typeEmoji[fb.type]} {fb.type}</span>
                                            <div style={{ marginTop: '8px', fontWeight: 800 }}>{fb.name}</div>
                                            <div style={{ fontSize: '0.78rem', opacity: 0.5 }}>{fb.email} {fb.user ? `· ${fb.user.studentId}` : '· public'}</div>
                                        </div>
                                        <span style={{ fontSize: '0.65rem', color: statusColour[fb.status], fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>{fb.status}</span>
                                    </div>
                                    {/* Message */}
                                    <p style={{ fontSize: '0.85rem', lineHeight: 1.6, opacity: 0.8, margin: 0, borderLeft: `3px solid ${typeColour[fb.type]}`, paddingLeft: '12px' }}>{fb.message}</p>
                                    {/* Timestamp */}
                                    <div style={{ fontSize: '0.72rem', opacity: 0.35 }}>
                                        {new Date(fb.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                    {/* Actions */}
                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                        {fb.status !== 'READ' && (
                                            <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => updateFeedbackStatus(fb.id, 'READ')}
                                                style={{ padding: '5px 14px', borderRadius: '8px', border: '1px solid rgba(245,158,11,0.3)', background: 'rgba(245,158,11,0.1)', color: '#f59e0b', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>MARK READ</motion.button>
                                        )}
                                        {fb.status !== 'RESOLVED' && (
                                            <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => updateFeedbackStatus(fb.id, 'RESOLVED')}
                                                style={{ padding: '5px 14px', borderRadius: '8px', border: '1px solid rgba(16,185,129,0.3)', background: 'rgba(16,185,129,0.1)', color: '#10b981', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>RESOLVE</motion.button>
                                        )}
                                        <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => deleteFeedback(fb.id)}
                                            style={{ padding: '5px 14px', borderRadius: '8px', border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.1)', color: '#ef4444', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>DELETE</motion.button>
                                    </div>
                                </motion.div>
                            ))}
                            {filteredFeedback.length === 0 && <p style={{ opacity: 0.4, textAlign: 'center', gridColumn: '1/-1', marginTop: '40px' }}>No feedback in this category.</p>}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── Edit Attendance Modal ─────────────────────────────────────── */}
            <AnimatePresence>
                {editModal && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, backdropFilter: 'blur(10px)' }}
                        onClick={() => setEditModal(null)}>
                        <motion.div initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }} onClick={e => e.stopPropagation()}
                            style={{ background: 'rgba(15,10,25,0.95)', border: '1px solid rgba(109,40,217,0.4)', borderRadius: '24px', padding: '40px', width: '100%', maxWidth: '420px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
                            <div>
                                <p style={{ opacity: 0.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '3px', marginBottom: '8px' }}>ATTENDANCE OVERRIDE</p>
                                <h2 style={{ fontSize: '1.5rem', fontWeight: 900, letterSpacing: '-0.5px', margin: 0 }}>{editModal.subject.name}</h2>
                                <p style={{ opacity: 0.4, fontSize: '0.8rem', margin: '4px 0 0' }}>{editModal.subject.code} · {editModal.subject.type}</p>
                            </div>
                            {[{ label: 'Classes Attended (Base)', key: 'attended' as const, max: 999 }, { label: 'Total Classes (Base)', key: 'total' as const, max: 999 }].map(field => (
                                <div key={field.key}>
                                    <label style={{ display: 'block', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.5, marginBottom: '8px', fontWeight: 800 }}>{field.label}</label>
                                    <input type="number" min={0} max={field.max} className="input" value={editValues[field.key]}
                                        onChange={e => setEditValues(v => ({ ...v, [field.key]: parseInt(e.target.value) || 0 }))} />
                                </div>
                            ))}
                            <div style={{ display: 'flex', gap: '12px' }}>
                                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={saveAttendance} disabled={saving}
                                    className="btn btn-primary" style={{ flex: 1, padding: '14px' }}>
                                    {saving ? 'SAVING…' : 'CONFIRM OVERRIDE'}
                                </motion.button>
                                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={() => setEditModal(null)}
                                    style={{ padding: '14px 20px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: '#fff', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800 }}>
                                    CANCEL
                                </motion.button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── Delete Confirm Modal ──────────────────────────────────────── */}
            <AnimatePresence>
                {deleteConfirm && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, backdropFilter: 'blur(10px)' }}
                        onClick={() => setDeleteConfirm(null)}>
                        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} onClick={e => e.stopPropagation()}
                            style={{ background: 'rgba(15,10,25,0.95)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: '24px', padding: '40px', maxWidth: '400px', width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '20px', alignItems: 'center' }}>
                            <div style={{ fontSize: '3rem' }}>⚠</div>
                            <h2 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#ef4444', margin: 0 }}>DELETE USER?</h2>
                            <p style={{ opacity: 0.6, lineHeight: 1.6, margin: 0 }}>This will permanently delete the user and all their attendance data. This action cannot be undone.</p>
                            <div style={{ display: 'flex', gap: '12px', width: '100%' }}>
                                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={() => deleteUser(deleteConfirm)}
                                    className="btn btn-danger" style={{ flex: 1, padding: '14px' }}>OBLITERATE</motion.button>
                                <motion.button whileHover={{ scale: 1.02 }} onClick={() => setDeleteConfirm(null)}
                                    style={{ padding: '14px 20px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: '#fff', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800 }}>CANCEL</motion.button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Bottom spacer for nav dock */}
            <div style={{ height: '100px' }} />
        </div>
    );
}
