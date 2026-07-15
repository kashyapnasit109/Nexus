"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';

const GOOGLE_CLIENT_ID = '724129530943-9s1sl6in4oqivu5rffbt8p2mvtve6si9.apps.googleusercontent.com';

// ─── Inner form — must be inside GoogleOAuthProvider to use useGoogleLogin ───
function LoginForm() {
    const router = useRouter();
    const [studentId, setStudentId] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [googleHint, setGoogleHint] = useState('');
    const [loading, setLoading] = useState(false);

    // Programmatically callable Google Sign-In (implicit flow)
    const triggerGoogleLogin = useGoogleLogin({
        onSuccess: async (tokenResponse) => {
            setLoading(true);
            setError('');
            setGoogleHint('');
            try {
                // Get user info from Google
                const userInfo = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                    headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                }).then(r => r.json());

                // Send to our backend — passing access token + userInfo for verification
                const res = await fetch('/api/auth/google-login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        idToken: tokenResponse.access_token,
                        accessToken: true,
                        email: userInfo.email,
                        sub: userInfo.sub,
                        name: userInfo.name,
                    }),
                });
                const data = await res.json();
                if (res.ok && data.success) {
                    if (data.isNew || data.user?.studentId?.startsWith('PENDING_')) {
                        router.push('/profile');
                    } else {
                        router.push('/');
                    }
                    router.refresh();
                } else {
                    setError(data.error || 'Google login failed. Please try again.');
                }
            } catch {
                setError('Google authentication failed. Please try again.');
            } finally {
                setLoading(false);
            }
        },
        onError: () => {
            setError('Google Sign-In was cancelled or failed. Please try again.');
            setLoading(false);
        },
        flow: 'implicit',
    });

    // Standard Google credential (id_token) flow via the one-tap / button popup
    const handleGoogleCredential = async (credential: string) => {
        setLoading(true);
        setError('');
        setGoogleHint('');
        try {
            const res = await fetch('/api/auth/google-login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken: credential }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                if (data.isNew || data.user?.studentId?.startsWith('PENDING_')) {
                    router.push('/profile');
                } else {
                    router.push('/');
                }
                router.refresh();
            } else {
                setError(data.details ? `${data.error}: ${data.details}` : data.error || 'Google login failed');
            }
        } catch {
            setError('Network error during Google authentication.');
        } finally {
            setLoading(false);
        }
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setGoogleHint('');

        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studentId, password }),
            });

            const data = await res.json();

            if (res.ok && data.success) {
                // Normal password login success
                router.push('/');
                router.refresh();
            } else if (res.ok && data.isGoogleAccount) {
                // Account is Google-linked — auto-trigger Google popup seamlessly
                setGoogleHint('✦  Google account detected — opening Sign-In…');
                setLoading(false);
                setTimeout(() => triggerGoogleLogin(), 400);
            } else {
                setError(data.details ? `${data.error}: ${data.details}` : data.error || 'Failed to login');
                setLoading(false);
            }
        } catch {
            setError('Network error occurred.');
            setLoading(false);
        }
    };

    return (
        <div style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '24px',
            position: 'relative',
            width: '100%',
        }}>
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.8 }}
                className="glass-panel"
                style={{
                    width: '100%',
                    maxWidth: '450px',
                    padding: '50px 40px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '24px',
                    position: 'relative',
                    zIndex: 10,
                    overflow: 'hidden',
                    background: 'rgba(15, 10, 25, 0.6)',
                    backdropFilter: 'blur(60px)',
                    WebkitBackdropFilter: 'blur(60px)',
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '32px',
                    boxShadow: '0 40px 100px -20px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.1)',
                }}
            >
                {/* Visual depth glows */}
                <div style={{ position: 'absolute', top: 0, left: '20%', width: '60%', height: '1px', background: 'linear-gradient(90deg, transparent, rgba(109,40,217,0.8), transparent)', boxShadow: '0 0 30px 2px rgba(109,40,217,0.4)', zIndex: 1 }} />
                <div style={{ position: 'absolute', top: '-50px', right: '-50px', width: '200px', height: '200px', background: 'var(--accent)', filter: 'blur(100px)', opacity: 0.2, zIndex: -1, borderRadius: '50%' }} />

                <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                    <p style={{ opacity: 0.5, letterSpacing: '4px', textTransform: 'uppercase', fontSize: '0.9rem', fontWeight: 800, marginBottom: '8px' }}>NEXUS PORTAL</p>
                    <h1 style={{ fontSize: '3rem', fontWeight: 900, letterSpacing: '-2px', margin: 0, background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>SYSTEM LOGIN</h1>
                </div>

                {error && (
                    <div style={{ padding: '12px', background: 'rgba(220,38,38,0.1)', borderLeft: '4px solid var(--danger)', color: '#f8fafc', fontSize: '0.9rem', borderRadius: '8px' }}>
                        {error}
                    </div>
                )}

                {googleHint && (
                    <div style={{ padding: '12px', background: 'rgba(109,40,217,0.12)', borderLeft: '4px solid #6d28d9', color: '#c4b5fd', fontSize: '0.88rem', borderRadius: '8px', fontWeight: 600 }}>
                        {googleHint}
                    </div>
                )}

                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'relative', zIndex: 20 }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.7, marginBottom: '8px' }}>Student ID / Email</label>
                        <input
                            type="text"
                            required
                            className="input"
                            value={studentId}
                            onChange={(e) => setStudentId(e.target.value)}
                            placeholder="e.g. 24CS109 / example@mail.com"
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.7, marginBottom: '8px' }}>Password</label>
                        <div style={{ position: 'relative' }}>
                            <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                className="input"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                style={{ paddingRight: '40px' }}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.7, transition: 'opacity 0.2s' }}
                                onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                                onMouseLeave={e => (e.currentTarget.style.opacity = '0.7')}
                            >
                                {showPassword ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                                )}
                            </button>
                        </div>
                        <div style={{ textAlign: 'right', marginTop: '8px' }}>
                            <Link href="/forgot-password" style={{ fontSize: '0.8rem', color: '#94a3b8', textDecoration: 'underline', fontWeight: 500 }}>
                                Forgot Password?
                            </Link>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn"
                        disabled={loading}
                        style={{
                            width: '100%', padding: '18px',
                            background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                            borderRadius: '16px', cursor: loading ? 'wait' : 'pointer', color: '#fff',
                            fontWeight: 800, letterSpacing: '2px', textTransform: 'uppercase',
                            transition: 'all 0.3s ease', display: 'flex', justifyContent: 'center',
                            alignItems: 'center', fontSize: '1rem', marginTop: '12px', opacity: loading ? 0.7 : 1,
                        }}
                    >
                        {loading ? 'AUTHENTICATING...' : 'SECURE LOGIN'}
                    </button>
                </form>

                {/* ── Divider ── */}
                <div style={{ display: 'flex', alignItems: 'center', opacity: 0.5 }}>
                    <div style={{ flex: 1, height: '1px', background: '#fff' }} />
                    <span style={{ margin: '0 16px', fontSize: '0.8rem', letterSpacing: '2px' }}>OR</span>
                    <div style={{ flex: 1, height: '1px', background: '#fff' }} />
                </div>

                {/* ── Custom Google Sign-In button using the programmatic hook ── */}
                <motion.button
                    type="button"
                    onClick={() => triggerGoogleLogin()}
                    disabled={loading}
                    whileHover={{ scale: 1.02, boxShadow: '0 8px 30px rgba(109,40,217,0.3)' }}
                    whileTap={{ scale: 0.97 }}
                    style={{
                        width: '100%', padding: '14px 20px', display: 'flex', alignItems: 'center',
                        justifyContent: 'center', gap: '12px', background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.12)', borderRadius: '16px', cursor: loading ? 'wait' : 'pointer',
                        color: '#fff', fontWeight: 700, fontSize: '0.92rem', letterSpacing: '0.5px',
                        fontFamily: 'inherit', transition: 'all 0.3s', opacity: loading ? 0.6 : 1,
                    }}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    Sign in with Google
                </motion.button>

                <div style={{ textAlign: 'center', marginTop: '8px', fontSize: '0.9rem', opacity: 0.6, fontWeight: 500 }}>
                    New Student? <Link href="/register" style={{ color: '#fff', textDecoration: 'underline', fontWeight: 700 }}>Initialize Profile</Link>
                </div>
            </motion.div>

            {/* Nexus Signature Footer */}
            <motion.div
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
            </motion.div>
        </div>
    );
}

// ─── Outer wrapper — provides Google context ───────────────────────────────
export default function LoginPage() {
    return (
        <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
            <LoginForm />
        </GoogleOAuthProvider>
    );
}
