'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { calculateBunkIntelligence, SubjectStats, ScheduleSlot, BunkSuggestion } from '@/lib/bunkIntelligence';

interface Props {
    subjects: SubjectStats[];
    schedules: ScheduleSlot[];
}

export default function BunkIntelligenceDashboard({ subjects, schedules }: Props) {
    const suggestions = calculateBunkIntelligence(subjects, schedules);

    if (suggestions.length === 0) return null;

    const bestToBunk = [...suggestions].sort((a, b) => b.utilityScore - a.utilityScore)[0];
    const avoidBunking = [...suggestions].sort((a, b) => a.utilityScore - b.utilityScore)[0];

    const getRiskColor = (level: string) => {
        if (level === 'HIGH') return '#ff3b30';
        if (level === 'MEDIUM') return '#ffcc00';
        return '#34c759';
    };

    const getRiskGlow = (level: string) => {
        if (level === 'HIGH') return 'rgba(255, 59, 48, 0.4)';
        if (level === 'MEDIUM') return 'rgba(255, 204, 0, 0.4)';
        return 'rgba(52, 199, 89, 0.4)';
    };

    return (
        <section style={{ padding: '0 0 100px 0' }}>
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                style={{ marginBottom: '60px' }}
            >
                {/* Mathematical Logic Header */}
                <div style={{ background: 'rgba(109, 40, 217, 0.05)', padding: '32px', borderRadius: '32px', border: '1px solid rgba(109, 40, 217, 0.2)', marginBottom: '48px', position: 'relative', overflow: 'hidden' }}>
                    {/* Interior Scanlines */}
                    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(rgba(139, 92, 246, 0.03) 1px, transparent 1px)', backgroundSize: '100% 4px', pointerEvents: 'none' }} />

                    <p style={{ margin: '0 0 20px', fontSize: '0.75rem', fontWeight: 900, letterSpacing: '4px', opacity: 0.5, textTransform: 'uppercase' }}>Intelligence Vector Matrix v4.2.0</p>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '32px', fontSize: '0.9rem', position: 'relative', zIndex: 2 }}>
                        <div>
                            <span style={{ color: '#ff3b30', fontWeight: 900, letterSpacing: '1px', textTransform: 'uppercase', fontSize: '0.7rem' }}>Critical Deficit</span>
                            <p style={{ margin: '8px 0', opacity: 0.6, lineHeight: 1.5 }}>Penalty multiplier (5.0x) applied to sub-70% subjects.</p>
                        </div>
                        <div>
                            <span style={{ color: '#ffcc00', fontWeight: 900, letterSpacing: '1px', textTransform: 'uppercase', fontSize: '0.7rem' }}>Stabilization Required</span>
                            <p style={{ margin: '8px 0', opacity: 0.6, lineHeight: 1.5 }}>Standard weight (3.0x) for subjects in breach of 75%.</p>
                        </div>
                        <div>
                            <span style={{ color: '#34c759', fontWeight: 900, letterSpacing: '1px', textTransform: 'uppercase', fontSize: '0.7rem' }}>Optimal Window</span>
                            <p style={{ margin: '8px 0', opacity: 0.6, lineHeight: 1.5 }}>Inverse utility gain from safe margins surpassing 85%.</p>
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* Smart Suggestions Cards */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                gap: '24px',
                marginBottom: '60px'
            }}>
                {/* Optimal Window Card */}
                <motion.div
                    whileHover={{ scale: 1.02 }}
                    style={{
                        background: 'linear-gradient(135deg, rgba(52, 199, 89, 0.08), rgba(0,0,0,0.6))',
                        border: '1px solid rgba(52, 199, 89, 0.3)',
                        borderRadius: '40px',
                        padding: '48px',
                        position: 'relative',
                        overflow: 'hidden',
                        boxShadow: '0 30px 60px rgba(0,0,0,0.5), inset 0 0 40px rgba(52, 199, 89, 0.05)'
                    }}
                >
                    <div style={{ position: 'absolute', top: '24px', right: '32px', fontSize: '0.6rem', opacity: 0.3, fontWeight: 900, letterSpacing: '4px', textTransform: 'uppercase' }}>Optimal Stabilization</div>
                    <p style={{ color: '#34c759', fontWeight: 900, fontSize: '0.7rem', letterSpacing: '4px', marginBottom: '20px', textTransform: 'uppercase' }}>✦ Recommended Window</p>
                    <h3 style={{ fontSize: 'clamp(2.5rem, 8vw, 4rem)', margin: '0 0 16px', fontWeight: 900, letterSpacing: '-2px', color: '#fff', lineHeight: 1, wordBreak: 'break-word' }}>{bestToBunk.dayName}</h3>
                    <p style={{ fontSize: '1.1rem', opacity: 0.7, lineHeight: 1.7 }}>
                        High utility availability detected. Trajectory compression limited to <span style={{ color: '#34c759', fontWeight: 900 }}>-{bestToBunk.trajectoryImpact.toFixed(2)}%</span>. Perfect for a mental recovery vector.
                    </p>
                    <div style={{ marginTop: '32px', opacity: 0.5, fontSize: '0.8rem', fontWeight: 800, letterSpacing: '1px', textTransform: 'uppercase' }}>
                        Active Vectors: {bestToBunk.subjects.join(' / ')}
                    </div>
                </motion.div>

                {/* Warning / Risk Card */}
                <motion.div
                    whileHover={{ scale: 1.02 }}
                    style={{
                        background: 'linear-gradient(135deg, rgba(255, 59, 48, 0.05), rgba(0,0,0,0.4))',
                        border: '1px solid rgba(255, 59, 48, 0.2)',
                        borderRadius: '32px',
                        padding: '40px',
                        position: 'relative',
                        overflow: 'hidden'
                    }}
                >
                    <div style={{ position: 'absolute', top: '24px', right: '24px', fontSize: '0.7rem', opacity: 0.3, fontWeight: 900, letterSpacing: '2px' }}>Risk Detection</div>
                    <p style={{ color: '#ff3b30', fontWeight: 900, fontSize: '0.7rem', letterSpacing: '3px', marginBottom: '16px', textTransform: 'uppercase' }}>⚠️ Access Warning</p>
                    <h3 style={{ fontSize: 'clamp(2.5rem, 8vw, 4rem)', margin: '0 0 12px', fontWeight: 900, letterSpacing: '-2px', color: '#fff', lineHeight: 1, wordBreak: 'break-word' }}>{avoidBunking.dayName}</h3>
                    <p style={{ fontSize: '1rem', opacity: 0.7, lineHeight: 1.6 }}>
                        Critical integration day. Bunking this vector will drop your global trajectory by <span style={{ color: '#ff3b30', fontWeight: 800 }}>-{avoidBunking.trajectoryImpact.toFixed(2)}%</span>. Do not breach.
                    </p>
                    <div style={{ marginTop: '24px', opacity: 0.4, fontSize: '0.75rem', fontWeight: 700 }}>
                        Core Subjects: {avoidBunking.subjects.join(' / ')}
                    </div>
                </motion.div>
            </div>

            {/* Day Analysis Strip */}
            <h4 style={{ fontSize: '0.9rem', fontWeight: 900, marginBottom: '32px', letterSpacing: '4px', textTransform: 'uppercase', opacity: 0.4 }}>Daily Trajectory Impacts</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '16px' }}>
                {suggestions.map((day) => (
                    <motion.div
                        key={day.dayOfWeek}
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        style={{
                            background: 'rgba(255,255,255,0.03)',
                            borderRadius: '28px',
                            padding: '32px 20px',
                            border: `1px solid ${day.riskLevel === 'HIGH' ? 'rgba(255, 59, 48, 0.2)' : 'rgba(255,255,255,0.08)'}`,
                            textAlign: 'center',
                            position: 'relative',
                            overflow: 'hidden'
                        }}
                    >
                        <p style={{ fontSize: '0.7rem', fontWeight: 900, opacity: 0.5, marginBottom: '16px', letterSpacing: '2px' }}>{day.dayName.toUpperCase()}</p>
                        <div style={{ margin: '0 auto 20px', position: 'relative', width: '70px', height: '70px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <svg width="70" height="70" viewBox="0 0 100 100">
                                <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="10" />
                                <motion.circle
                                    cx="50" cy="50" r="45" fill="none"
                                    stroke={getRiskColor(day.riskLevel)}
                                    strokeWidth="10"
                                    strokeDasharray="283"
                                    strokeDashoffset={283 - (283 * day.utilityScore / 100)}
                                    strokeLinecap="round"
                                />
                            </svg>
                            <span style={{ position: 'absolute', fontSize: '1.2rem', fontWeight: 900, color: '#fff' }}>{Math.round(day.utilityScore)}</span>
                        </div>
                        <div style={{ fontSize: 'clamp(0.8rem, 2vw, 1rem)', fontWeight: 900, color: getRiskColor(day.riskLevel), letterSpacing: '-0.5px' }}>-{day.trajectoryImpact.toFixed(1)}%</div>
                        <p style={{ fontSize: '0.65rem', opacity: 0.4, marginTop: '12px', fontWeight: 700, lineHeight: 1.4, textTransform: 'uppercase', letterSpacing: '0.5px', wordBreak: 'break-word' }}>{day.reason}</p>
                    </motion.div>
                ))}
            </div>

            <div style={{ marginTop: '48px', padding: '24px', background: 'rgba(255,255,255,0.02)', borderRadius: '24px', border: '1px dotted rgba(255,255,255,0.1)' }}>
                <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.5, lineHeight: 1.6, textAlign: 'center' }}>
                    *Mathematical accuracy confirmed. Trajectory impacts are calculated based on your specific global modular weightage and current safety margins.
                </p>
            </div>
        </section>
    );
}
