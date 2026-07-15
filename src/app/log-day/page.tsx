'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { MotionDiv, MotionButton, fadeIn, staggerContainer } from '@/components/Motion';

export default function LogDayPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [formData, setFormData] = useState({
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        type: 'ABSENT',
        notes: ''
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');
        if (new Date(formData.endDate) < new Date(formData.startDate)) {
            setError('End Date cannot be before Start Date.');
            setLoading(false);
            return;
        }

        try {
            const res = await fetch('/api/attendance/day-bunk', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            const data = await res.json();

            if (res.ok) {
                setSuccess(data.message || 'Successfully logged full day event.');
                setTimeout(() => {
                    router.push('/');
                    router.refresh();
                }, 2000);
            } else {
                setError(data.error || 'Failed to log day event');
            }
        } catch (err) {
            console.error(err);
            setError('A network error occurred.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: '40px 24px',
            position: 'relative',
            width: '100%',
            maxWidth: '1400px',
            margin: '0 auto'
        }}>
            <MotionDiv initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }}>
                <Link href="/" style={{ opacity: 0.5, marginBottom: '20px', display: 'inline-block', fontSize: '1.2rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '4px', textDecoration: 'none', transition: 'all 0.3s' }} onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')} onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.5')}>
                    &larr; BACK TO NEXUS
                </Link>
                <h1 style={{ marginBottom: '40px', fontSize: '3.5rem', fontWeight: 900, letterSpacing: '-2px', textTransform: 'uppercase', background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>GLOBAL OVERRIDE</h1>
                <p style={{ opacity: 0.7, fontSize: '1.1rem', maxWidth: '600px', marginBottom: '40px', lineHeight: 1.6 }}>Record a full day event. The system will automatically calculate missed lectures/labs based on your weekly schedule for the selected date.</p>
            </MotionDiv>

            <MotionDiv variants={staggerContainer} initial="hidden" animate="visible" className="glass-panel" style={{ maxWidth: '600px' }}>
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

                    {error && (
                        <div style={{ padding: '12px', background: 'rgba(220, 38, 38, 0.1)', borderLeft: '4px solid var(--danger)', color: '#f8fafc', fontSize: '0.9rem' }}>
                            {error}
                        </div>
                    )}
                    {success && (
                        <div style={{ padding: '12px', background: 'rgba(74, 222, 128, 0.1)', borderLeft: '4px solid #4ade80', color: '#f8fafc', fontSize: '0.9rem' }}>
                            {success} Redirecting...
                        </div>
                    )}

                    <div style={{ display: 'flex', gap: '16px' }}>
                        <MotionDiv variants={fadeIn} style={{ flex: 1 }}>
                            <label style={{ display: 'block', marginBottom: '8px', opacity: 0.9, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px', fontSize: '0.8rem' }}>Start Date</label>
                            <input
                                type="date" required className="input"
                                value={formData.startDate}
                                onChange={e => setFormData({ ...formData, startDate: e.target.value })}
                                style={{ colorScheme: 'dark', width: '100%' }}
                            />
                        </MotionDiv>

                        <MotionDiv variants={fadeIn} style={{ flex: 1 }}>
                            <label style={{ display: 'block', marginBottom: '8px', opacity: 0.9, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px', fontSize: '0.8rem' }}>End Date (Optional)</label>
                            <input
                                type="date" required className="input"
                                value={formData.endDate}
                                min={formData.startDate}
                                onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                                style={{ colorScheme: 'dark', width: '100%' }}
                            />
                        </MotionDiv>
                    </div>

                    <MotionDiv variants={fadeIn}>
                        <label style={{ display: 'block', marginBottom: '8px', opacity: 0.9, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px', fontSize: '0.8rem' }}>Type Classification</label>
                        <select
                            className="select"
                            value={formData.type}
                            onChange={e => setFormData({ ...formData, type: e.target.value })}
                        >
                            <option value="ABSENT" style={{ color: '#000' }}>Unexcused Bunk (Full Day)</option>
                            <option value="LEAVE" style={{ color: '#000' }}>Approved Leave (Medical/Fest)</option>
                            <option value="HOLIDAY" style={{ color: '#000' }}>College Holiday</option>
                        </select>
                    </MotionDiv>

                    <MotionDiv variants={fadeIn}>
                        <label style={{ display: 'block', marginBottom: '8px', opacity: 0.9, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px', fontSize: '0.8rem' }}>Notes (Optional)</label>
                        <input
                            className="input"
                            value={formData.notes}
                            onChange={e => setFormData({ ...formData, notes: e.target.value })}
                            placeholder="E.g. Sick, Tech Fest, Heavy Rain"
                        />
                    </MotionDiv>

                    <MotionDiv variants={fadeIn} style={{ marginTop: '16px' }}>
                        <MotionButton whileHover={{ scale: 1.02, boxShadow: '0 0 20px rgba(225, 29, 72, 0.4)' }} whileTap={{ scale: 0.98 }} type="submit" className="btn btn-danger" disabled={loading} style={{ width: '100%', padding: '16px', fontSize: '1.1rem', background: '#e11d48', borderColor: '#e11d48' }}>
                            {loading ? 'Processing Trajectories...' : 'Execute Global Bunk'}
                        </MotionButton>
                    </MotionDiv>
                </form>
            </MotionDiv>

            {/* Nexus Signature Footer */}
            <MotionDiv
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1, duration: 1.5 }}
                style={{ width: '100%', textAlign: 'center', marginTop: 'auto', paddingTop: '60px', paddingBottom: '20px' }}
            >
                <div style={{ display: 'inline-block', padding: '12px 24px', background: 'rgba(255,255,255,0.02)', borderRadius: '100px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <p style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '4px', opacity: 0.4, fontWeight: 700, margin: 0 }}>
                        NEXUS <span style={{ opacity: 0.5, margin: '0 8px' }}>|</span> COMMANDER TERMINAL
                    </p>
                </div>
            </MotionDiv>
        </div>
    );
}
