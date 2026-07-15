'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import ActivityRing from './ActivityRing';

export default function TrajectorySimulator({
    subjectName,
    currentAttended,
    currentConducted,
    targetPercentage,
    onClose
}: {
    subjectName: string;
    currentAttended: number;
    currentConducted: number;
    targetPercentage: number;
    onClose: () => void;
}) {
    const [upcomingClasses, setUpcomingClasses] = useState(5);
    const [plannedBunks, setPlannedBunks] = useState(0);

    // Projected Math
    const projectedConducted = currentConducted + upcomingClasses;
    const projectedAttended = currentAttended + (upcomingClasses - plannedBunks);
    const projectedPercentage = (projectedAttended / projectedConducted) * 100;

    const isSafe = projectedPercentage >= targetPercentage;
    const isWarning = projectedPercentage >= targetPercentage - 5 && !isSafe;
    const statusColor = isSafe ? '#32d74b' : isWarning ? '#ffd60a' : '#ff2a55';
    const statusText = isSafe ? 'SAFE BUFFER' : isWarning ? 'WARNING ZONE' : 'RISK ZONE';

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="simulator-overlay"
            style={{
                position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
                background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(20px)',
                zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}
            onClick={onClose}
        >
            <motion.div
                initial={{ scale: 0.9, y: 50 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                style={{
                    background: 'rgba(20, 10, 40, 0.7)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '32px',
                    padding: '40px',
                    width: '90%',
                    maxWidth: '500px',
                    boxShadow: '0 40px 80px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.2)'
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                    <div>
                        <p style={{ opacity: 0.5, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '2px', margin: 0 }}>Projecting Trajectory</p>
                        <h2 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 900 }}>{subjectName}</h2>
                    </div>
                    <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', width: '36px', height: '36px', borderRadius: '50%', cursor: 'pointer', fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        ×
                    </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
                    <div style={{ flex: 1 }}>
                        <motion.h1
                            animate={{ color: statusColor }}
                            transition={{ duration: 0.5 }}
                            style={{ fontSize: '3rem', margin: 0, fontWeight: 900, textShadow: `0 0 30px ${statusColor}60` }}
                        >
                            {statusText}
                        </motion.h1>
                        <p style={{ margin: 0, opacity: 0.6, fontSize: '0.9rem' }}>Target: {targetPercentage}%</p>
                    </div>

                    <div style={{ width: '120px', height: '120px', flexShrink: 0 }}>
                        <ActivityRing
                            percentage={projectedPercentage}
                            color={statusColor}
                            size={120}
                            strokeWidth={10}
                            target={targetPercentage}
                        />
                    </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                            <label style={{ fontSize: '0.9rem', fontWeight: 600, opacity: 0.8 }}>Upcoming Classes to Project</label>
                            <span style={{ fontWeight: 900, color: 'var(--accent-secondary)' }}>{upcomingClasses}</span>
                        </div>
                        <input
                            type="range"
                            min="1"
                            max="20"
                            value={upcomingClasses}
                            onChange={(e) => {
                                const val = parseInt(e.target.value);
                                setUpcomingClasses(val);
                                if (plannedBunks > val) setPlannedBunks(val);
                            }}
                            style={{ width: '100%', accentColor: 'var(--accent-secondary)' }}
                        />
                    </div>

                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                            <label style={{ fontSize: '0.9rem', fontWeight: 600, opacity: 0.8 }}>Projected Bunks</label>
                            <span style={{ fontWeight: 900, color: 'var(--danger)' }}>{plannedBunks}</span>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max={upcomingClasses}
                            value={plannedBunks}
                            onChange={(e) => setPlannedBunks(parseInt(e.target.value))}
                            style={{ width: '100%', accentColor: 'var(--danger)' }}
                        />
                    </div>
                </div>

                <div style={{ marginTop: '30px', padding: '16px', background: 'rgba(0,0,0,0.3)', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)', fontSize: '0.85rem', opacity: 0.8, lineHeight: 1.5 }}>
                    <p style={{ margin: 0 }}>
                        If there are <strong>{upcomingClasses}</strong> more classes and you bunk <strong>{plannedBunks}</strong> of them, your attended total shifts to {projectedAttended} out of {projectedConducted}.
                        This results in a final trajectory of <strong>{projectedPercentage.toFixed(1)}%</strong>.
                    </p>
                </div>

            </motion.div>
        </motion.div>
    );
}
