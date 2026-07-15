'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { MotionDiv, MotionButton, fadeIn, staggerContainer } from '@/components/Motion';

export default function ProfilePage() {
    const router = useRouter();
    const [formData, setFormData] = useState({ name: '', batch: '', studentId: '' });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [hasGoogleId, setHasGoogleId] = useState(false);
    const [newPassword, setNewPassword] = useState('');
    const [passwordMsg, setPasswordMsg] = useState('');

    useEffect(() => {
        async function loadProfile() {
            try {
                const res = await fetch('/api/user');
                const user = await res.json();

                if (!user?.studentId) {
                    router.push('/login');
                    return;
                }

                setFormData({
                    name: user.name || '',
                    batch: user.batch || '',
                    studentId: user.studentId || ''
                });
                setHasGoogleId(!!user.hasGoogleId);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        }
        loadProfile();
    }, [router]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setPasswordMsg('');
        try {
            const payload: any = { ...formData };
            if (hasGoogleId && newPassword.trim().length >= 6) {
                payload.password = newPassword.trim();
            }
            const res = await fetch('/api/user', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                if (hasGoogleId && newPassword.trim().length >= 6) {
                    setPasswordMsg('✓ Password saved! You can now log in manually.');
                    setNewPassword('');
                }
                router.push('/');
            } else {
                const data = await res.json();
                alert(data.error || 'Failed to sync profile');
            }
        } catch (e) {
            console.error(e);
            alert('Network error occurred.');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="page-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1 }}>
                <MotionDiv animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: "linear" }} style={{ width: '50px', height: '50px', border: '4px solid var(--glass-border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
            </div>
        );
    }

    return (
        <div style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '24px',
            position: 'relative',
            width: '100%'
        }}>
            <MotionDiv
                initial={{ opacity: 0, scale: 0.95, rotateX: 10 }}
                animate={{ opacity: 1, scale: 1, rotateX: 0 }}
                transition={{ duration: 0.6, type: 'spring' }}
                className="glass-panel"
                style={{
                    maxWidth: '550px',
                    width: '100%',
                    padding: '50px',
                    transformStyle: 'preserve-3d',
                    perspective: '1000px',
                    position: 'relative',
                    overflow: 'hidden'
                }}
            >
                {/* Visual Depth Orb */}
                <div style={{ position: 'absolute', top: '-10%', right: '-10%', width: '250px', height: '250px', background: 'var(--accent)', filter: 'blur(90px)', opacity: 0.15, zIndex: -1, borderRadius: '50%' }} />

                <MotionDiv variants={staggerContainer} initial="hidden" animate="visible" style={{ position: 'relative', zIndex: 10 }}>
                    <MotionDiv variants={fadeIn} style={{ marginBottom: '40px', position: 'relative' }}>
                        <Link href="/" style={{ position: 'absolute', top: 0, left: '-20px', opacity: 0.5, fontSize: '1.5rem', textDecoration: 'none', transition: 'all 0.3s' }} onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')} onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.5')}>
                            &larr;
                        </Link>
                        <div style={{ position: 'absolute', top: '-10px', right: '-10px' }}>
                            <MotionButton
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={async () => {
                                    setSaving(true);
                                    await fetch('/api/auth/logout', { method: 'POST' });
                                    router.push('/login');
                                    router.refresh();
                                }}
                                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', padding: '8px 16px', borderRadius: '100px', color: '#fff', fontSize: '0.8rem', cursor: 'pointer', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '1px' }}
                            >
                                Disconnect
                            </MotionButton>
                        </div>
                        <h1 style={{ fontSize: '3rem', fontWeight: 900, letterSpacing: '-2px', marginBottom: '8px', textAlign: 'center', background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>PROFILE</h1>
                        <p style={{ opacity: 0.5, letterSpacing: '2px', textTransform: 'uppercase', fontSize: '0.8rem', textAlign: 'center', fontWeight: 700 }}>IDENTITY TERMINAL</p>
                    </MotionDiv>

                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                        <MotionDiv variants={fadeIn}>
                            <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.5, marginBottom: '8px', fontWeight: 700 }}>Full Name</label>
                            <input
                                required
                                className="input"
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                            />
                        </MotionDiv>

                        <MotionDiv variants={fadeIn} style={{ display: 'flex', gap: '20px' }}>
                            <div style={{ flex: 1 }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.5, marginBottom: '8px', fontWeight: 700 }}>Registry ID</label>
                                <input
                                    required
                                    className="input"
                                    value={formData.studentId}
                                    onChange={e => setFormData({ ...formData, studentId: e.target.value })}
                                />
                            </div>
                            <div style={{ flex: 1 }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.5, marginBottom: '8px', fontWeight: 700 }}>Sector Batch</label>
                                <input
                                    required
                                    className="input"
                                    value={formData.batch}
                                    onChange={e => setFormData({ ...formData, batch: e.target.value })}
                                />
                            </div>
                        </MotionDiv>

                        <MotionDiv variants={fadeIn} style={{ marginTop: '24px' }}>
                            <MotionButton
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                type="submit"
                                className="btn btn-primary"
                                style={{ width: '100%', fontSize: '1rem', padding: '16px' }}
                                disabled={saving}
                            >
                                {saving ? 'SYNCING...' : 'UPDATE ARCHIVE'}
                            </MotionButton>
                        </MotionDiv>

                        {/* ── Google users: set a manual password ── */}
                        {hasGoogleId && (
                            <MotionDiv variants={fadeIn} style={{ marginTop: '8px', paddingTop: '24px', borderTop: '1px solid rgba(109,40,217,0.2)' }}>
                                <p style={{ opacity: 0.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '2px', fontWeight: 800, marginBottom: '12px' }}>Set Manual Login Password</p>
                                <p style={{ opacity: 0.4, fontSize: '0.82rem', lineHeight: 1.6, marginBottom: '16px' }}>You signed up with Google. Set a password below to also enable email/Student ID login.</p>
                                <input
                                    type="password"
                                    className="input"
                                    value={newPassword}
                                    onChange={e => setNewPassword(e.target.value)}
                                    placeholder="New password (min 6 chars)"
                                    minLength={6}
                                    style={{ marginBottom: '8px' }}
                                />
                                {passwordMsg && <p style={{ color: '#32d74b', fontSize: '0.82rem', marginTop: '6px', fontWeight: 700 }}>{passwordMsg}</p>}
                                <p style={{ opacity: 0.3, fontSize: '0.75rem', marginTop: '6px' }}>Password will be saved when you click Update Archive above.</p>
                            </MotionDiv>
                        )}
                    </form>

                    <MotionDiv variants={fadeIn} style={{ marginTop: '48px', paddingTop: '32px', borderTop: '1px solid rgba(225, 29, 72, 0.2)' }}>
                        <h3 style={{ color: 'var(--danger)', marginBottom: '12px', fontSize: '1.2rem', textShadow: '0 0 20px rgba(225, 29, 72, 0.4)' }}>CRITICAL OPERATION ZONE</h3>
                        <p style={{ opacity: 0.5, fontSize: '0.8rem', marginBottom: '24px', lineHeight: 1.6, fontWeight: 500 }}>
                            Wiping the profile permanently obliterates all tracked trajectories, histories, and metadata. This action cascades across all subsystems.
                        </p>
                        <MotionButton
                            whileHover={{ backgroundColor: 'rgba(225, 29, 72, 0.15)', color: '#fff', borderColor: 'var(--danger)', boxShadow: '0 0 30px rgba(225, 29, 72, 0.4)' }}
                            whileTap={{ scale: 0.95 }}
                            onClick={async () => {
                                if (confirm("Are you absolutely sure you want to completely erase your profile and all attendance history?")) {
                                    setSaving(true);
                                    await fetch('/api/user', { method: 'DELETE' });
                                    router.push('/login');
                                    router.refresh();
                                }
                            }}
                            className="btn btn-danger"
                            style={{ width: '100%', fontSize: '0.9rem', opacity: 0.9, padding: '16px' }}
                            disabled={saving}
                        >
                            OBLITERATE PROFILE
                        </MotionButton>
                    </MotionDiv>
                </MotionDiv>
            </MotionDiv>

            {/* Nexus Signature Footer Pinned by CSS Flow */}
            <MotionDiv
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1, duration: 1.5 }}
                style={{ width: '100%', textAlign: 'center', marginTop: 'auto', paddingTop: '60px', paddingBottom: '20px' }}
            >
                <div style={{ display: 'inline-block', padding: '12px 24px', background: 'rgba(255,255,255,0.02)', borderRadius: '100px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <p style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '4px', opacity: 0.4, fontWeight: 700, margin: 0 }}>
                        NEXUS <span style={{ opacity: 0.5, margin: '0 8px' }}>|</span> 24CS109 KASHYAP NASIT
                    </p>
                </div>
            </MotionDiv>
        </div>
    );
}
