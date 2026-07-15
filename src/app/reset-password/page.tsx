"use client";

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';

function ResetPasswordForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get('token');

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setMessage('');

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            setLoading(false);
            return;
        }

        if (!token) {
            setError('Invalid or missing security token');
            setLoading(false);
            return;
        }

        try {
            const res = await fetch('/api/auth/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, newPassword: password })
            });

            const data = await res.json();

            if (res.ok) {
                setMessage(data.message || 'Password reset successfully.');
                setTimeout(() => router.push('/login'), 2000);
            } else {
                setError(data.details ? `${data.error}: ${data.details}` : data.error || 'Failed to reset password');
            }
        } catch (err) {
            setError('Network error occurred.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'relative', zIndex: 20 }}>
            {error && (
                <div style={{ padding: '12px', background: 'rgba(220, 38, 38, 0.1)', borderLeft: '4px solid var(--danger)', color: '#f8fafc', fontSize: '0.9rem' }}>
                    {error}
                </div>
            )}

            {message && (
                <div style={{ padding: '12px', background: 'rgba(16, 185, 129, 0.1)', borderLeft: '4px solid #10b981', color: '#f8fafc', fontSize: '0.9rem' }}>
                    {message}
                </div>
            )}

            <div>
                <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.7, marginBottom: '8px' }}>New Terminal Password</label>
                <input
                    type="password"
                    required
                    className="input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                />
            </div>

            <div>
                <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.7, marginBottom: '8px' }}>Confirm Password</label>
                <input
                    type="password"
                    required
                    className="input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                />
            </div>

            <button
                type="submit"
                className="btn"
                disabled={loading || !token || !!message}
                style={{
                    width: '100%',
                    padding: '16px',
                    fontSize: '1rem',
                    marginTop: '12px',
                    opacity: (loading || !token || message) ? 0.7 : 1,
                    backgroundColor: 'var(--danger)'
                }}
            >
                {loading ? 'UPDATING...' : (message ? 'SECURED' : 'OVERRIDE PROTOCOL (CONFIRM)')}
            </button>
        </form>
    );
}

export default function ResetPasswordPage() {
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
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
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
                    overflow: 'hidden'
                }}
            >
                <div style={{ position: 'absolute', top: '-50px', left: '-50px', width: '200px', height: '200px', background: 'var(--danger)', filter: 'blur(80px)', opacity: 0.2, zIndex: -1, borderRadius: '50%' }} />

                <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                    <p style={{ opacity: 0.5, letterSpacing: '4px', textTransform: 'uppercase', fontSize: '0.9rem', fontWeight: 800, marginBottom: '8px' }}>NEXUS SYSTEM</p>
                    <h1 style={{ fontSize: '2.5rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-1px', margin: 0, background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>MANUAL OVERRIDE</h1>
                </div>

                <Suspense fallback={<div style={{ color: 'white' }}>Establishing securely encrypted link...</div>}>
                    <ResetPasswordForm />
                </Suspense>

                <div style={{ textAlign: 'center', marginTop: '24px', fontSize: '0.9rem', opacity: 0.6, fontWeight: 500 }}>
                    Abort & Return to <Link href="/login" style={{ color: '#fff', textDecoration: 'underline', fontWeight: 700 }}>Secure Login</Link>
                </div>
            </motion.div>
        </div>
    );
}
