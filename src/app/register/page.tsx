"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';

export default function RegisterPage() {
    const router = useRouter();
    const [formData, setFormData] = useState({
        name: '',
        studentId: '',
        email: '',
        batch: '',
        password: ''
    });
    const [showPassword, setShowPassword] = useState(false);
    const [googleToken, setGoogleToken] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const url = googleToken ? '/api/auth/google-register' : '/api/auth/register';
            const payload = googleToken ? { ...formData, idToken: googleToken } : formData;

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                const data = await res.json();
                if (data.isNew || data.user?.studentId?.startsWith('PENDING_')) {
                    router.push('/profile');
                } else {
                    router.push('/');
                }
                router.refresh();
            } else {
                const data = await res.json();
                setError(data.details ? `${data.error}: ${data.details}` : data.error || 'Registration failed');
            }
        } catch (err) {
            setError('Network error occurred.');
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleSuccess = async (credentialResponse: any) => {
        setLoading(true);
        setError('');

        try {
            const res = await fetch('/api/auth/google-login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken: credentialResponse.credential })
            });

            if (res.ok) {
                const data = await res.json();
                if (data.isNew || data.user?.studentId?.startsWith('PENDING_')) {
                    router.push('/profile');
                } else {
                    router.push('/');
                }
                router.refresh();
            } else {
                const data = await res.json();
                setError(data.details ? `${data.error}: ${data.details}` : data.error || 'Google login failed');
            }
        } catch (err) {
            setError('Network error occurred during Google authentication.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <GoogleOAuthProvider clientId="724129530943-9s1sl6in4oqivu5rffbt8p2mvtve6si9.apps.googleusercontent.com">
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
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5 }}
                    className="glass-panel"
                    style={{
                        width: '100%',
                        maxWidth: '500px',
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
                        boxShadow: '0 40px 100px -20px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.1)'
                    }}
                >
                    {/* Visual Depth Glows */}
                    <div style={{ position: 'absolute', top: 0, left: '20%', width: '60%', height: '1px', background: 'linear-gradient(90deg, transparent, rgba(59, 130, 246, 0.8), transparent)', boxShadow: '0 0 30px 2px rgba(59, 130, 246, 0.4)', zIndex: 1 }} />
                    <div style={{ position: 'absolute', top: '-50px', left: '-50px', width: '200px', height: '200px', background: 'var(--accent-secondary)', filter: 'blur(100px)', opacity: 0.15, zIndex: -1, borderRadius: '50%' }} />

                    <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                        <p style={{ opacity: 0.5, letterSpacing: '4px', textTransform: 'uppercase', fontSize: '0.9rem', fontWeight: 800, marginBottom: '8px' }}>NEXUS SYSTEM</p>
                        <h1 style={{ fontSize: '3rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-2px', margin: 0, background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>INITIALIZATION</h1>
                    </div>

                    {error && (
                        <div style={{ padding: '12px', background: 'rgba(220, 38, 38, 0.1)', borderLeft: '4px solid var(--danger)', color: '#f8fafc', fontSize: '0.9rem' }}>
                            {error}
                        </div>
                    )}

                    {/* Moved Google OAuth block to bottom */}

                    {googleToken && (
                        <div style={{ padding: '12px', background: 'rgba(16, 185, 129, 0.1)', borderLeft: '4px solid #10b981', color: '#f8fafc', fontSize: '0.9rem', marginBottom: '16px' }}>
                            ✓ Google profile linked. Complete your Nexus profile below.
                        </div>
                    )}

                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'relative', zIndex: 20 }}>
                        {!googleToken && (
                            <>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.7, marginBottom: '8px' }}>Full Name</label>
                                    <input
                                        type="text"
                                        required={!googleToken}
                                        className="input"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="e.g. John Doe"
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.7, marginBottom: '8px' }}>Email Address</label>
                                    <input
                                        type="email"
                                        required={!googleToken}
                                        className="input"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="e.g. projectwim25@gmail.com"
                                    />
                                </div>
                            </>
                        )}

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.7, marginBottom: '8px' }}>Student ID</label>
                                <input
                                    type="text"
                                    required
                                    className="input"
                                    value={formData.studentId}
                                    onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                                    placeholder="24CS109"
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.7, marginBottom: '8px' }}>Batch</label>
                                <input
                                    type="text"
                                    className="input"
                                    value={formData.batch}
                                    onChange={(e) => setFormData({ ...formData, batch: e.target.value })}
                                    placeholder="B1"
                                />
                            </div>
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.7, marginBottom: '8px' }}>Secure Password</label>
                            <div style={{ position: 'relative' }}>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    required
                                    className="input"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    placeholder="••••••••"
                                    style={{ paddingRight: '40px' }}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    style={{
                                        position: 'absolute',
                                        right: '12px',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        background: 'none',
                                        border: 'none',
                                        color: '#94a3b8',
                                        cursor: 'pointer',
                                        padding: '4px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        opacity: 0.7,
                                        transition: 'opacity 0.2s',
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                                    onMouseLeave={(e) => e.currentTarget.style.opacity = '0.7'}
                                >
                                    {showPassword ? (
                                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                                    ) : (
                                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                                    )}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="btn"
                            disabled={loading}
                            style={{
                                width: '100%',
                                padding: '16px',
                                fontSize: '1rem',
                                marginTop: '12px',
                                opacity: loading ? 0.7 : 1
                            }}
                        >
                            {loading ? 'PROCESSING...' : (googleToken ? 'FINALIZE LINKING' : 'INITIALIZE')}
                        </button>
                    </form>

                    {!googleToken && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
                        <>
                            <div style={{ display: 'flex', alignItems: 'center', margin: '8px 0', opacity: 0.5 }}>
                                <div style={{ flex: 1, height: '1px', background: '#fff' }} />
                                <span style={{ margin: '0 16px', fontSize: '0.8rem', letterSpacing: '2px' }}>OR</span>
                                <div style={{ flex: 1, height: '1px', background: '#fff' }} />
                            </div>

                            <div style={{ width: '100%', display: 'flex', justifyContent: 'center', zIndex: 20 }}>
                                <GoogleLogin
                                    onSuccess={handleGoogleSuccess}
                                    onError={() => setError('Google Authentication Failed')}
                                    useOneTap={true}
                                    auto_select={true}
                                    theme="filled_black"
                                    type="standard"
                                    size="large"
                                    text="signup_with"
                                    shape="rectangular"
                                />
                            </div>
                        </>
                    )}

                    <div style={{ textAlign: 'center', marginTop: '24px', fontSize: '0.9rem', opacity: 0.6, fontWeight: 500 }}>
                        Existing Student? <Link href="/login" style={{ color: '#fff', textDecoration: 'underline', fontWeight: 700 }}>Access Terminal</Link>
                    </div>
                </motion.div>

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
        </GoogleOAuthProvider>
    );
}
