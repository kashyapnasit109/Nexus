'use client';

import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { TiltCard } from '@/components/Motion';
import ActivityRing from '@/components/ActivityRing';
import SpatialCard from '@/components/SpatialCard';
import MagneticButton from '@/components/MagneticButton';
import BunkIntelligenceDashboard from '@/components/BunkIntelligenceDashboard';

/** Renders children directly at document.body, escaping any CSS transform context. */
function ModalPortal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); return () => setMounted(false); }, []);
  if (!mounted) return null;
  return createPortal(children, document.body);
}

type AttendanceData = {
  id: string;
  name: string;
  code: string;
  type: string;
  requiredOverall: number;
  totalExpected: number;
  attended: number;
  totalAbsentLectures: number;
  percentage: number;
  safeBunksRemaining: number;
  exactClassesNeededToReachTarget: number;
};

type UserProfile = {
  name: string;
  batch: string;
  studentId: string;
};

function SubjectConsole({ subject, onDelete, onUpdate }: { subject: AttendanceData; onDelete: (id: string) => void; onUpdate: () => void }) {
  const [simulatedSkips, setSimulatedSkips] = useState(0);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showRecalibrate, setShowRecalibrate] = useState(false);
  const [recalAttended, setRecalAttended] = useState(subject.attended);
  const [recalTotal, setRecalTotal] = useState(subject.totalExpected);
  const [recalLoading, setRecalLoading] = useState(false);
  const [recalError, setRecalError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const handleDelete = async () => {
    setDeleteLoading(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/subjects?id=${subject.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setDeleteError(json.error || 'Failed to delete. Please try again.');
        return;
      }
      // Success — remove instantly from UI then sync server state
      setShowDelete(false);
      onDelete(subject.id);
    } catch {
      setDeleteError('Network error. Please check connection.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleRecalibrate = async () => {
    setRecalLoading(true);
    setRecalError('');
    try {
      const res = await fetch('/api/subjects/recalibrate', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectId: subject.id, baseAttended: recalAttended, baseTotal: recalTotal }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setRecalError(json.error || 'Recalibration failed. Please try again.');
        return;
      }
      // Success — close modal THEN silently refresh data
      setShowRecalibrate(false);
      onUpdate();
    } catch {
      setRecalError('Network error. Please check connection.');
    } finally {
      setRecalLoading(false);
    }
  };

  const currentAttended = subject.attended;
  const currentExpected = subject.totalExpected;
  const simulatedExpected = currentExpected + simulatedSkips;
  const simulatedPercentage = simulatedExpected === 0 ? 100 : (currentAttended / simulatedExpected) * 100;

  const isSafe = simulatedPercentage >= subject.requiredOverall;
  const isWarning = simulatedPercentage >= subject.requiredOverall - 5 && !isSafe;
  const barColor = isSafe ? '#32d74b' : isWarning ? '#ffd60a' : '#ff2a55';
  const barGlow = isSafe ? 'rgba(50, 215, 75, 0.4)' : isWarning ? 'rgba(255, 214, 10, 0.4)' : 'rgba(255, 42, 85, 0.4)';

  const targetFraction = subject.requiredOverall / 100;
  let simulatedSafeBunksRemaining = 0;
  let simulatedExactClassesNeeded = 0;

  if (simulatedPercentage < subject.requiredOverall) {
    simulatedExactClassesNeeded = Math.ceil(((targetFraction * simulatedExpected) - currentAttended) / (1 - targetFraction));
  } else {
    simulatedSafeBunksRemaining = Math.floor((currentAttended / targetFraction) - simulatedExpected);
  }

  simulatedSafeBunksRemaining = Math.max(0, simulatedSafeBunksRemaining);
  simulatedExactClassesNeeded = Math.max(0, simulatedExactClassesNeeded);

  return (
    <>
      <SpatialCard
        style={{
          background: 'rgba(15, 10, 25, 0.4)',
          backdropFilter: 'blur(40px)',
          WebkitBackdropFilter: 'blur(40px)',
          border: '1px solid rgba(255, 255, 255, 0.05)',
          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
          padding: '24px', // Reduced padding for mobile better fit
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minHeight: '400px', // Slightly shorter for mobile density
          boxShadow: `0 20px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1), inset 0 0 40px ${isSafe ? 'rgba(50,215,75,0.03)' : 'rgba(255,42,85,0.03)'}`,
        }}
      >
        {/* Dynamic Top Glow */}
        <div style={{ position: 'absolute', top: 0, left: '20%', width: '60%', height: '1px', background: `linear-gradient(90deg, transparent, ${barColor}, transparent)`, boxShadow: `0 0 20px 2px ${barGlow}`, zIndex: 1 }} />

        {/* Elite Metadata HUD */}
        <div style={{ position: 'absolute', top: 'clamp(8px, 2vw, 12px)', right: 'clamp(8px, 2vw, 16px)', fontSize: 'clamp(0.4rem, 1vw, 0.5rem)', opacity: 0.2, fontWeight: 800, letterSpacing: '2px', zIndex: 2, fontFamily: 'monospace' }}>
          T:{new Date().getTime().toString().slice(-6)} // 34.001
        </div>
        <div style={{ position: 'absolute', bottom: 'clamp(8px, 2vw, 12px)', right: 'clamp(8px, 2vw, 16px)', fontSize: 'clamp(0.4rem, 1vw, 0.5rem)', opacity: 0.15, fontWeight: 800, letterSpacing: '1px', zIndex: 2, fontFamily: 'monospace' }}>
          COORD: {Math.floor(Math.random() * 100)}.{Math.floor(Math.random() * 100)}
        </div>

        <div style={{ position: 'relative', zIndex: 2 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
            <div>
              <div style={{ display: 'inline-block', padding: '6px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '100px', fontSize: '0.7rem', fontWeight: 800, letterSpacing: '2px', color: '#fff', marginBottom: '16px', textTransform: 'uppercase' }}>
                {subject.type}
              </div>
              <h3 style={{ margin: 0, fontSize: 'clamp(1.4rem, 4vw, 1.8rem)', fontWeight: 900, letterSpacing: '-0.5px', lineHeight: 1.1, color: '#fff' }}>{subject.name}</h3>
              <p style={{ margin: '8px 0 0 0', fontSize: '0.75rem', opacity: 0.5, letterSpacing: '2px', textTransform: 'uppercase', fontWeight: 700 }}>{subject.code}</p>
            </div>
            <div style={{ background: isSafe ? 'rgba(50,215,75,0.1)' : 'rgba(255,42,85,0.1)', border: `1px solid ${isSafe ? 'rgba(50,215,75,0.3)' : 'rgba(255,42,85,0.3)'}`, width: '56px', height: '56px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 20px ${isSafe ? 'rgba(50,215,75,0.2)' : 'rgba(255,42,85,0.2)'}` }}>
              <span style={{ fontSize: '1.2rem', fontWeight: 900, color: barColor }}>{Math.round(simulatedPercentage)}%</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '20px', marginBottom: '32px' }}>
            <div style={{ flex: 1, background: 'rgba(0,0,0,0.3)', padding: '16px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.03)' }}>
              <p style={{ margin: 0, opacity: 0.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700, marginBottom: '8px' }}>Attended</p>
              <p style={{ margin: 0, fontSize: '1.8rem', fontWeight: 900 }}>{subject.attended} <span style={{ opacity: 0.4, fontSize: '1rem' }}>/ {simulatedExpected}</span></p>
            </div>

            <div style={{ flex: 1, background: 'rgba(0,0,0,0.3)', padding: '16px', borderRadius: '16px', border: `1px solid ${isSafe ? 'rgba(50,215,75,0.1)' : 'rgba(255,42,85,0.1)'}` }}>
              <p style={{ margin: 0, opacity: 0.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700, marginBottom: '8px' }}>Trajectory</p>
              {isSafe ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '1.8rem', fontWeight: 900, color: '#32d74b' }}>+{simulatedSafeBunksRemaining}</span>
                  <span style={{ fontSize: '0.7rem', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700, color: '#32d74b' }}>Bunks<br />Safe</span>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '1.8rem', fontWeight: 900, color: '#ff2a55' }}>{simulatedExactClassesNeeded}</span>
                  <span style={{ fontSize: '0.7rem', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700, color: '#ff2a55' }}>Classes<br />Needed</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ position: 'relative', zIndex: 2, marginTop: 'auto' }}>

          {/* Simulation Engine Header */}
          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '20px 20px 16px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.05)', marginBottom: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '14px', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', opacity: 0.7, textTransform: 'uppercase', letterSpacing: '2px', fontWeight: 800 }}>Simulation Engine</span>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: barColor, letterSpacing: '1px' }}>
                {simulatedSkips > 0 ? `+${simulatedSkips} Skips Applied` : 'Live Stream'}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max={Math.max(subject.safeBunksRemaining + 3, 10)}
              value={simulatedSkips}
              onChange={(e) => setSimulatedSkips(parseInt(e.target.value))}
              style={{ width: '100%', accentColor: barColor, cursor: 'grab', display: 'block' }}
            />
          </div>

          {/* Primary Actions */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
            <Link href={`/subject/${subject.id}`} style={{ flex: 1, display: 'block' }}>
              <MagneticButton
                style={{ width: '100%', fontSize: '0.9rem', padding: '16px', background: 'rgba(255,255,255,0.05)', color: '#fff', borderRadius: '14px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '2px', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
              >
                Gateway
              </MagneticButton>
            </Link>
            <MagneticButton
              onClick={() => setShowAnalytics(true)}
              style={{ width: '60px', padding: '16px', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', borderRadius: '14px', border: '1px solid rgba(59, 130, 246, 0.3)', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '1.2rem' }}
            >
              📊
            </MagneticButton>
          </div>

          {/* Management Actions */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <MagneticButton
              onClick={() => { setRecalAttended(subject.attended); setRecalTotal(subject.totalExpected); setRecalError(''); setShowRecalibrate(true); }}
              style={{ flex: 1, padding: '16px', background: 'rgba(245, 158, 11, 0.07)', color: '#f59e0b', borderRadius: '14px', border: '1px solid rgba(245, 158, 11, 0.2)', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '0.9rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '2px', cursor: 'pointer' }}
            >
              Recalibrate
            </MagneticButton>
            <MagneticButton
              onClick={() => { setDeleteError(''); setShowDelete(true); }}
              style={{ width: '60px', padding: '16px', background: 'rgba(255, 42, 85, 0.07)', color: '#ff2a55', borderRadius: '14px', border: '1px solid rgba(255, 42, 85, 0.2)', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '1.2rem', cursor: 'pointer' }}
            >
              🗑️
            </MagneticButton>
          </div>

        </div>
      </SpatialCard>

      {/* Predictive Analytics Logic Modal */}
      <ModalPortal>
        <AnimatePresence>
          {showAnalytics && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAnalytics(false)}
              style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.8)', zIndex: 99999, display: 'flex', justifyContent: 'center', alignItems: 'center', backdropFilter: 'blur(20px)', padding: '20px' }}
            >
              <motion.div
                initial={{ scale: 0.9, y: 50 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 50 }}
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: 'rgba(10, 5, 20, 0.95)',
                  backdropFilter: 'blur(40px)',
                  border: '1px solid rgba(109, 40, 217, 0.4)',
                  borderRadius: '40px',
                  padding: '60px 40px',
                  maxWidth: '540px',
                  width: '100%',
                  boxShadow: '0 40px 120px rgba(0,0,0,0.9), inset 0 0 80px rgba(109, 40, 217, 0.05)',
                  position: 'relative',
                  overflow: 'hidden'
                }}
              >
                {/* Holographic Scanline Effect */}
                <motion.div
                  animate={{ y: ['0%', '1000%'] }}
                  transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '10%', background: 'linear-gradient(180deg, transparent, rgba(139, 92, 246, 0.03), transparent)', pointerEvents: 'none', zIndex: 5 }}
                />

                <div style={{ position: 'relative', zIndex: 10 }}>
                  <h2 style={{ fontSize: 'clamp(1.5rem, 6vw, 2.5rem)', fontWeight: 900, marginBottom: '8px', color: '#fff', letterSpacing: '-1.5px', textTransform: 'uppercase' }}>Predictive Analytics</h2>
                  <p style={{ opacity: 0.5, fontSize: 'clamp(0.6rem, 1.5vw, 0.8rem)', letterSpacing: 'clamp(1px, 1vw, 3px)', textTransform: 'uppercase', marginBottom: 'clamp(20px, 4vw, 40px)', fontWeight: 800 }}>Engine Simulation Matrix — {subject.name}</p>

                  <div style={{ background: 'rgba(255,255,255,0.03)', padding: '24px', borderRadius: '20px', marginBottom: '24px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <span style={{ color: '#fff', opacity: 0.7 }}>Base Attend / Target</span>
                      <span style={{ fontWeight: 800, color: '#fff' }}>{subject.attended} / {subject.totalExpected}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <span style={{ color: '#fff', opacity: 0.7 }}>Simulated Skips Pending</span>
                      <span style={{ fontWeight: 800, color: '#ffd60a' }}>+ {simulatedSkips}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#fff', opacity: 0.7 }}>New Yield Timeline</span>
                      <span style={{ fontWeight: 800, color: '#fff' }}>{subject.attended} / {simulatedExpected}</span>
                    </div>
                  </div>

                  <div style={{
                    padding: '32px',
                    borderRadius: '24px',
                    background: isSafe ? 'rgba(50, 215, 75, 0.05)' : 'rgba(255, 42, 85, 0.05)',
                    border: `1px solid ${isSafe ? 'rgba(50, 215, 75, 0.2)' : 'rgba(255, 42, 85, 0.2)'}`,
                    position: 'relative',
                    overflow: 'hidden'
                  }}>
                    {/* Energy Pulse Glow */}
                    <motion.div
                      animate={{ opacity: [0.3, 0.6, 0.3] }}
                      transition={{ duration: 4, repeat: Infinity }}
                      style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at center, ${barGlow} 0%, transparent 70%)`, pointerEvents: 'none' }}
                    />

                    <div style={{ position: 'relative', zIndex: 2 }}>
                      {isSafe ? (
                        <>
                          <h3 style={{ color: '#32d74b', fontSize: '1rem', fontWeight: 900, marginBottom: '12px', letterSpacing: '1px', textTransform: 'uppercase' }}>Surplus Available</h3>
                          <p style={{ fontSize: '1rem', color: '#fff', opacity: 0.7, lineHeight: 1.6, margin: 0 }}>
                            Mathematical verification indicates a <strong>+{simulatedSafeBunksRemaining}</strong> buffer remains before safety factor breach.
                          </p>
                        </>
                      ) : (
                        <>
                          <h3 style={{ color: '#ff2a55', fontSize: '1rem', fontWeight: 900, marginBottom: '12px', letterSpacing: '1px', textTransform: 'uppercase' }}>Deficit Imminent</h3>
                          <p style={{ fontSize: '1rem', color: '#fff', opacity: 0.7, lineHeight: 1.6, margin: 0 }}>
                            Engine dictates exactly <strong>{simulatedExactClassesNeeded}</strong> present duties are mandatory to restore subject stability.
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => setShowAnalytics(false)}
                    style={{
                      width: '100%',
                      padding: '20px',
                      background: 'rgba(255,255,255,0.05)',
                      color: '#fff',
                      borderRadius: '20px',
                      marginTop: '32px',
                      fontWeight: 900,
                      letterSpacing: '3px',
                      outline: 'none',
                      border: '1px solid rgba(255,255,255,0.1)',
                      cursor: 'pointer',
                      transition: 'all 0.3s ease',
                      textTransform: 'uppercase',
                      fontSize: '0.8rem'
                    }}
                    onMouseEnter={(e) => { (e.target as any).style.background = 'rgba(255,255,255,0.1)'; (e.target as any).style.border = '1px solid rgba(255,255,255,0.2)'; }}
                    onMouseLeave={(e) => { (e.target as any).style.background = 'rgba(255,255,255,0.05)'; (e.target as any).style.border = '1px solid rgba(255,255,255,0.1)'; }}
                  >
                    Terminate Interface
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>

      {/* ── Delete Confirmation Modal ── */}
      <ModalPortal>
        <AnimatePresence>
          {showDelete && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowDelete(false)}
              style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.85)', zIndex: 99999, display: 'flex', justifyContent: 'center', alignItems: 'center', backdropFilter: 'blur(24px)', padding: '20px' }}
            >
              <motion.div
                initial={{ scale: 0.9, y: 40 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 40 }}
                onClick={(e) => e.stopPropagation()}
                style={{ background: '#0f0509', border: '1px solid rgba(255,42,85,0.3)', borderRadius: '28px', padding: '40px', maxWidth: '440px', width: '100%', boxShadow: '0 40px 80px rgba(0,0,0,0.9), inset 0 0 60px rgba(255,42,85,0.05)' }}
              >
                <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(255,42,85,0.1)', border: '1px solid rgba(255,42,85,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px', fontSize: '1.6rem' }}>🗑️</div>
                <h2 style={{ fontSize: '1.8rem', fontWeight: 900, color: '#fff', letterSpacing: '-0.5px', marginBottom: '8px' }}>Remove Module</h2>
                <p style={{ opacity: 0.55, fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '32px' }}>Permanently delete <strong style={{ color: '#fff', opacity: 1 }}>{subject.name}</strong> ({subject.code}) and all its linked attendance records? This action is irreversible.</p>
                {deleteError && (
                  <div style={{ marginBottom: '16px', padding: '12px 16px', background: 'rgba(255,42,85,0.1)', border: '1px solid rgba(255,42,85,0.3)', borderRadius: '12px', fontSize: '0.85rem', color: '#ff2a55', fontWeight: 600 }}>
                    {deleteError}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    onClick={() => setShowDelete(false)}
                    style={{ flex: 1, padding: '14px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '14px', fontWeight: 800, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '1.5px', cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDelete}
                    disabled={deleteLoading}
                    style={{ flex: 1, padding: '14px', background: 'rgba(255,42,85,0.15)', color: '#ff2a55', border: '1px solid rgba(255,42,85,0.4)', borderRadius: '14px', fontWeight: 800, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '1.5px', cursor: 'pointer', opacity: deleteLoading ? 0.6 : 1 }}
                  >
                    {deleteLoading ? 'Removing...' : 'Confirm Delete'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>

      {/* ── Recalibrate Attendance Modal ── */}
      <ModalPortal>
        <AnimatePresence>
          {showRecalibrate && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowRecalibrate(false)}
              style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.85)', zIndex: 99999, display: 'flex', justifyContent: 'center', alignItems: 'center', backdropFilter: 'blur(24px)', padding: '20px' }}
            >
              <motion.div
                initial={{ scale: 0.9, y: 40 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 40 }}
                onClick={(e) => e.stopPropagation()}
                style={{ background: '#0a0b05', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '28px', padding: '40px', maxWidth: '460px', width: '100%', boxShadow: '0 40px 80px rgba(0,0,0,0.9), inset 0 0 60px rgba(245,158,11,0.04)' }}
              >
                <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px', fontSize: '1.6rem' }}>✏️</div>
                <h2 style={{ fontSize: '1.8rem', fontWeight: 900, color: '#fff', letterSpacing: '-0.5px', marginBottom: '4px' }}>Recalibrate Attendance</h2>
                <p style={{ opacity: 0.55, fontSize: '0.9rem', marginBottom: '32px' }}>{subject.name} — {subject.code}</p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '32px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px', opacity: 0.6, marginBottom: '8px', fontWeight: 700 }}>Classes Attended</label>
                    <input
                      type="number"
                      min="0"
                      value={recalAttended}
                      onChange={(e) => setRecalAttended(Math.max(0, parseInt(e.target.value) || 0))}
                      className="input"
                      style={{ textAlign: 'center', fontSize: '1.4rem', fontWeight: 900 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px', opacity: 0.6, marginBottom: '8px', fontWeight: 700 }}>Total Classes Held</label>
                    <input
                      type="number"
                      min="0"
                      value={recalTotal}
                      onChange={(e) => setRecalTotal(Math.max(0, parseInt(e.target.value) || 0))}
                      className="input"
                      style={{ textAlign: 'center', fontSize: '1.4rem', fontWeight: 900 }}
                    />
                  </div>
                  <div style={{ padding: '16px', background: 'rgba(255,255,255,0.04)', borderRadius: '14px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <span style={{ opacity: 0.5, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700 }}>Projected Percentage</span>
                    <p style={{ margin: '4px 0 0', fontSize: '2rem', fontWeight: 900, color: recalTotal === 0 ? '#fff' : (recalAttended / recalTotal * 100) >= 70 ? '#32d74b' : '#ff2a55' }}>
                      {recalTotal === 0 ? '—' : `${(recalAttended / recalTotal * 100).toFixed(1)}%`}
                    </p>
                  </div>
                </div>

                {recalError && (
                  <div style={{ marginBottom: '16px', padding: '12px 16px', background: 'rgba(255,42,85,0.1)', border: '1px solid rgba(255,42,85,0.3)', borderRadius: '12px', fontSize: '0.85rem', color: '#ff2a55', fontWeight: 600 }}>
                    {recalError}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    onClick={() => setShowRecalibrate(false)}
                    style={{ flex: 1, padding: '14px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '14px', fontWeight: 800, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '1.5px', cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleRecalibrate}
                    disabled={recalLoading}
                    style={{ flex: 1, padding: '14px', background: 'rgba(245,158,11,0.15)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.4)', borderRadius: '14px', fontWeight: 800, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '1.5px', cursor: 'pointer', opacity: recalLoading ? 0.6 : 1 }}
                  >
                    {recalLoading ? 'Applying...' : 'Apply Override'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>
    </>
  );
}

export default function Home() {
  const router = useRouter();
  const [data, setData] = useState<AttendanceData[] | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSubject, setModalSubject] = useState<'RECOVERY' | 'BUNK' | 'STATS' | null>(null);

  const [schedules, setSchedules] = useState<any[]>([]);
  const [rawData, setRawData] = useState<any>(null);

  // Parallax Scroller logic
  const { scrollYProgress } = useScroll();
  const parallaxY = useTransform(scrollYProgress, [0, 1], [0, -100]);

  /** Initial load — shows the full-page spinner */
  const fetchData = async () => {
    try {
      const res = await fetch('/api/attendance');
      const json = await res.json();
      if (!json.user?.studentId) {
        router.push('/onboarding');
        return;
      }
      setProfile(json.user);
      setData(json.attendance || []);
      setSchedules(json.schedules || []);
      setRawData(json);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  /** Silent background refresh — cards stay visible, numbers swap in-place */
  const refreshData = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/attendance');
      const json = await res.json();
      if (json.attendance) {
        setData(json.attendance);
        setSchedules(json.schedules || []);
      }
    } catch (e) {
      console.error('Refresh error:', e);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [router]);

  /** Instant optimistic delete, then silent refresh to sync global % */
  const handleDelete = (id: string) => {
    setData(prev => prev ? prev.filter(s => s.id !== id) : prev);
    // Trigger background sync so server-side global aggregation also aligns
    refreshData();
  };

  /** Silent in-place refresh after recalibration */
  const handleUpdate = () => {
    refreshData();
  };

  if (loading) {
    return (
      <div className="page-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: "linear" }} style={{ width: '50px', height: '50px', border: '4px solid rgba(255,255,255,0.1)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
      </div>
    );
  }

  const lectures = data?.filter(d => d.type === 'LECTURE') || [];
  const labs = data?.filter(d => d.type === 'LAB') || [];

  const allSubjects = data || [];
  const totalAttended = allSubjects.reduce((acc, curr) => acc + curr.attended, 0);
  const totalExpected = allSubjects.reduce((acc, curr) => acc + curr.totalExpected, 0);
  const overallPercentage = totalExpected === 0 ? 100 : (totalAttended / totalExpected) * 100;

  // Bunk calculator math (75% global threshold)
  const safeBunks = overallPercentage >= 75
    ? Math.floor((totalAttended - 0.75 * totalExpected) / 0.75)
    : 0;
  const classesNeededForSafety = overallPercentage < 75
    ? Math.ceil((0.75 * totalExpected - totalAttended) / 0.25)
    : 0;


  // Staggered Text Animation Variables
  const titleText = "NEXUS COMMAND".split("");

  return (
    <div className="page-container" style={{ position: 'relative', zIndex: 1 }}>

      {/* Cinematic Hero */}
      <motion.div
        style={{
          minHeight: '60vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          textAlign: 'center',
          padding: '100px 20px',
          position: 'relative'
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.5 }}
      >
        {/* Floating Abstract Orb behind text */}
        <motion.div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            width: '300px',
            height: '300px',
            marginLeft: '-150px',
            marginTop: '-150px',
            background: 'radial-gradient(circle, rgba(109, 40, 217, 0.4) 0%, transparent 70%)',
            filter: 'blur(40px)',
            borderRadius: '50%',
            zIndex: -1
          }}
          animate={{
            scale: [1, 1.2, 1],
            rotate: [0, 90, 180, 270, 360],
          }}
          transition={{
            duration: 20,
            ease: "linear",
            repeat: Infinity
          }}
        />

        <div style={{ overflow: 'hidden', display: 'flex', justifyContent: 'center' }}>
          {titleText.map((char, index) => (
            <motion.span
              key={index}
              initial={{ y: 100, opacity: 0, rotateX: -90 }}
              animate={{ y: 0, opacity: 1, rotateX: 0 }}
              transition={{
                duration: 1,
                ease: [0.175, 0.885, 0.32, 1.275],
                delay: index * 0.05
              }}
              style={{
                fontSize: 'clamp(3rem, 8vw, 7rem)',
                fontWeight: 900,
                letterSpacing: '-2px',
                // The space character needs width to push next letters
                marginRight: char === " " ? "2vw" : "0",
                display: 'inline-block',
                background: 'linear-gradient(135deg, #fff, #9ca3af)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                textShadow: '0 20px 40px rgba(0,0,0,0.5)'
              }}
            >
              {char}
            </motion.span>
          ))}
        </div>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 0.6, y: 0 }}
          transition={{ delay: 1, duration: 1 }}
          style={{ fontSize: '1.2rem', letterSpacing: '4px', textTransform: 'uppercase', fontWeight: 700, marginTop: '20px' }}>
          Welcome Back, {profile?.name ? profile.name.split(' ')[0] : 'Commander'}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.2, type: 'spring' }}
          style={{ display: 'flex', gap: '20px', marginTop: '40px' }}>
          <Link href="/schedule">
            <motion.button
              whileHover={{ scale: 1.05, boxShadow: '0 0 30px rgba(109,40,217,0.5)' }}
              whileTap={{ scale: 0.95 }}
              style={{ padding: '16px 32px', fontSize: '1rem', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: '100px', cursor: 'pointer', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>
              System Config
            </motion.button>
          </Link>
          <Link href="/log-day">
            <motion.button
              whileHover={{ scale: 1.05, backgroundColor: 'rgba(255,255,255,0.08)' }}
              whileTap={{ scale: 0.95 }}
              style={{ padding: '16px 32px', fontSize: '1rem', background: 'rgba(255, 255, 255, 0.03)', color: '#fff', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '100px', cursor: 'pointer', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>
              Mark Full Day
            </motion.button>
          </Link>
          <Link href="/profile" style={{ textDecoration: 'none' }}>
            <motion.div
              whileHover={{ scale: 1.05, background: 'rgba(255,255,255,0.1)' }}
              whileTap={{ scale: 0.95 }}
              style={{ padding: '16px 32px', background: 'rgba(255,255,255,0.05)', borderRadius: '100px', cursor: 'pointer', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(20px)', color: '#fff' }}
            >
              <span style={{ opacity: 0.5, fontSize: '0.8rem', marginRight: '8px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700 }}>ID</span>
              <strong style={{ fontSize: '1.1rem', fontWeight: 800, letterSpacing: '1px' }}>{profile?.studentId || 'XXXXXX'}</strong>
            </motion.div>
          </Link>
        </motion.div>
      </motion.div >

      {/* Global Orbital Score — Ultra Premium V4 */}
      {
        data && data.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            style={{
              marginBottom: '120px',
              marginTop: '40px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '100px 24px',
              position: 'relative',
              zIndex: 10,
              background: 'radial-gradient(circle at center, rgba(109, 40, 217, 0.08) 0%, transparent 70%)',
              overflow: 'hidden'
            }}
          >
            {/* Massive Orbital Rings */}
            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '100%', height: '100%', pointerEvents: 'none', zIndex: -1 }}>
              {[600, 800, 1000].map((size, i) => (
                <motion.div
                  key={i}
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    width: size,
                    height: size,
                    marginLeft: -size / 2,
                    marginTop: -size / 2,
                    border: '1px solid rgba(139, 92, 246, 0.1)',
                    borderRadius: '50%',
                  }}
                  animate={{ rotate: 360 }}
                  transition={{ duration: 30 + i * 10, repeat: Infinity, ease: "linear" }}
                />
              ))}
            </div>

            {/* Giant Central Score */}
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              whileInView={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 20, stiffness: 100 }}
              style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginBottom: '60px' }}
            >
              <div style={{ position: 'relative' }}>
                <h1 style={{
                  fontSize: 'clamp(6rem, 20vw, 12rem)',
                  margin: 0,
                  fontWeight: 900,
                  letterSpacing: '-8px',
                  lineHeight: 0.8,
                  textAlign: 'center',
                  background: 'linear-gradient(180deg, #fff 0%, rgba(255,255,255,0.4) 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: 'drop-shadow(0 0 30px rgba(109, 40, 217, 0.3))'
                }}>
                  {overallPercentage.toFixed(1)}
                </h1>
                <span style={{
                  position: 'absolute',
                  top: '10%',
                  right: '-15%',
                  fontSize: 'clamp(2rem, 5vw, 4rem)',
                  fontWeight: 900,
                  opacity: 0.5,
                  color: '#fff'
                }}>%</span>
              </div>
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: '100%' }}
                transition={{ delay: 0.5, duration: 1 }}
                style={{ height: '2px', background: 'linear-gradient(90deg, transparent, #6d28d9, transparent)', marginTop: '20px', width: '200px' }}
              />
              <p style={{ opacity: 0.4, textTransform: 'uppercase', letterSpacing: '8px', fontSize: '0.8rem', marginTop: '20px', fontWeight: 800 }}>Global System Trajectory</p>
            </motion.div>

            {/* Premium Detail Cards — Elite Flash Cards */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '24px',
              maxWidth: '1100px',
              width: '100%',
              perspective: '1000px'
            }}>
              {/* Recovery Path Flash Card */}
              <SpatialCard
                onClick={() => { setModalSubject('RECOVERY'); setModalOpen(true); }}
                style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  padding: '40px',
                  borderRadius: '32px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  minHeight: '280px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', paddingBottom: '12px' }}>
                  <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 900, letterSpacing: '4px', opacity: 0.5, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                    {overallPercentage >= 75 ? 'Safety Margin' : 'Recovery Path'}
                  </p>
                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: overallPercentage >= 75 ? '#10b981' : '#ef4444', boxShadow: `0 0 20px ${overallPercentage >= 75 ? '#10b981' : '#ef4444'}` }} />
                </div>
                <div>
                  <h2 style={{ fontSize: '4rem', margin: '20px 0 0', lineHeight: 1, color: overallPercentage >= 75 ? '#10b981' : '#ef4444' }}>
                    {overallPercentage >= 75 ? safeBunks : rawData?.stats?.recoveryDaysNeeded || 0}
                  </h2>
                  <p style={{ margin: '12px 0 0', opacity: 0.5, fontSize: '0.9rem', fontWeight: 600 }}>
                    {overallPercentage >= 75 ? 'lectures available to skip' : 'full days to reach 75%'}
                  </p>
                </div>
                <div style={{ fontSize: '0.65rem', opacity: 0.4, fontWeight: 800, letterSpacing: '2px' }}>System Stabilization ↗</div>
              </SpatialCard>

              {/* Stats Card */}
              <SpatialCard
                onClick={() => { setModalSubject('STATS'); setModalOpen(true); }}
                style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  padding: '40px',
                  borderRadius: '32px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  minHeight: '280px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}>
                <p style={{ margin: '0 0 32px', fontSize: '0.75rem', fontWeight: 900, letterSpacing: '4px', opacity: 0.5, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Vector Statistics</p>
                <div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                    <h2 style={{ fontSize: '4rem', margin: 0, lineHeight: 1 }}>{totalAttended}</h2>
                    <span style={{ fontSize: '1.5rem', opacity: 0.2, fontWeight: 900 }}>/ {totalExpected}</span>
                  </div>
                  <p style={{ margin: '12px 0 0', opacity: 0.5, fontSize: '0.9rem', fontWeight: 600 }}>Total successful integrations</p>
                </div>
                <div style={{ fontSize: '0.65rem', opacity: 0.4, fontWeight: 800, letterSpacing: '2px' }}>Audit Logs ↗</div>
              </SpatialCard>

              {/* Bunk Intelligence Modal Trigger Card */}
              <SpatialCard
                onClick={() => { setModalSubject('BUNK'); setModalOpen(true); }}
                style={{
                  background: 'rgba(109, 40, 217, 0.05)',
                  border: '1px solid rgba(109, 40, 217, 0.1)',
                  padding: '40px',
                  borderRadius: '32px',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  minHeight: '280px'
                }}>
                <div>
                  <p style={{ margin: '0 0 24px', fontSize: '0.75rem', fontWeight: 900, letterSpacing: '4px', opacity: 0.5, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Intelligence Forecast</p>
                  <h3 style={{ fontSize: '1.4rem', margin: 0, fontWeight: 900, letterSpacing: '-0.5px', lineHeight: 1.3 }}>Weekly<br />Recommendation</h3>
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: '0.9rem', opacity: 0.6 }}>Predicting trajectory impacts for every scheduled slot.</p>
                  <div style={{ marginTop: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ padding: '4px 10px', borderRadius: '100px', background: 'rgba(109,40,217,0.15)', color: '#c4b5fd', fontSize: '0.6rem', fontWeight: 800, letterSpacing: '1px' }}>PREDICTIVE</div>
                    <div style={{ padding: '4px 10px', borderRadius: '100px', background: 'rgba(16,185,129,0.1)', color: '#10b981', fontSize: '0.6rem', fontWeight: 800, letterSpacing: '1px' }}>LIVE SYNC</div>
                  </div>
                </div>
                <div style={{ fontSize: '0.65rem', color: '#c4b5fd', fontWeight: 800, letterSpacing: '2px' }}>Analyze Upcoming Week ↗</div>
              </SpatialCard>
            </div>
          </motion.div>
        )
      }

      {/* Cinematic Modal System */}
      <ModalPortal>
        <AnimatePresence>
          {modalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{
                position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
                background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)',
                zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px'
              }}
              onClick={() => setModalOpen(false)}
            >
              <motion.div
                initial={{ scale: 0.9, y: 40, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.9, y: 40, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                style={{
                  maxWidth: '1000px', width: '100%', background: 'rgba(10, 5, 20, 0.98)',
                  backdropFilter: 'blur(60px)',
                  border: '1px solid rgba(139, 92, 246, 0.4)', borderRadius: '40px',
                  padding: '80px 60px', position: 'relative', overflow: 'hidden', maxHeight: '92vh', overflowY: 'auto',
                  boxShadow: '0 60px 150px rgba(0,0,0,1), inset 0 0 100px rgba(139, 92, 246, 0.05)'
                }}
                className="no-scrollbar"
              >
                {/* Global Modal Scanline */}
                <motion.div
                  animate={{ y: ['0%', '1000%'] }}
                  transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '5px', background: 'linear-gradient(180deg, transparent, rgba(139, 92, 246, 0.05), transparent)', pointerEvents: 'none', zIndex: 5 }}
                />

                <div style={{ position: 'absolute', top: '30px', left: '60px', display: 'flex', gap: '20px', zIndex: 10 }}>
                  <div style={{ fontSize: '0.6rem', opacity: 0.3, letterSpacing: '4px', fontWeight: 900, textTransform: 'uppercase' }}>Nexus OS // v4.2</div>
                  <div style={{ fontSize: '0.6rem', opacity: 0.2, letterSpacing: '2px', fontWeight: 900, textTransform: 'uppercase' }}>Encrypted Bio-Sync Active</div>
                </div>

                <div style={{ position: 'absolute', top: '30px', right: '30px', zIndex: 10 }}>
                  <button onClick={() => setModalOpen(false)} style={{ background: 'none', border: 'none', color: '#fff', fontSize: '2rem', cursor: 'pointer', opacity: 0.5 }}>×</button>
                </div>

                {modalSubject === 'BUNK' && (
                  <div style={{ padding: '0', position: 'relative', zIndex: 10 }}>
                    <div style={{ textAlign: 'left', marginBottom: 'clamp(40px, 8vw, 80px)' }}>
                      <h2 style={{ fontSize: 'clamp(2rem, 10vw, 4rem)', fontWeight: 900, marginBottom: '12px', letterSpacing: '-3px', background: 'linear-gradient(180deg, #fff 0%, rgba(255,255,255,0.5) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Intelligence Forecast</h2>
                      <p style={{ opacity: 0.5, letterSpacing: 'clamp(4px, 1vw, 8px)', textTransform: 'uppercase', fontSize: 'clamp(0.6rem, 1.5vw, 0.8rem)', fontWeight: 900 }}>V4 Predictive Vector Simulation</p>
                    </div>

                    <BunkIntelligenceDashboard
                      subjects={data?.map((s: any) => ({
                        id: s.id, name: s.name, code: s.code, type: s.type,
                        attended: s.attended, total: s.totalExpected, pct: s.percentage
                      })) || []}
                      schedules={rawData?.schedules || []}
                    />
                  </div>
                )}

                {modalSubject === 'RECOVERY' && (
                  <div style={{ padding: '0', position: 'relative', zIndex: 10 }}>
                    <div style={{ textAlign: 'left', marginBottom: 'clamp(40px, 8vw, 80px)' }}>
                      <h2 style={{ fontSize: 'clamp(2rem, 10vw, 4rem)', fontWeight: 900, marginBottom: '12px', letterSpacing: '-3px', background: 'linear-gradient(180deg, #fff 0%, rgba(255,255,255,0.5) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Trajectory Stabilization</h2>
                      <p style={{ opacity: 0.5, letterSpacing: 'clamp(4px, 1.5vw, 8px)', textTransform: 'uppercase', fontSize: 'clamp(0.6rem, 1.5vw, 0.8rem)', fontWeight: 900 }}>Vector Recovery Matrix v4.2.0</p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px', marginBottom: '60px' }}>
                      <div style={{ padding: '48px 32px', background: 'linear-gradient(135deg, rgba(109, 40, 217, 0.1), rgba(0,0,0,0.4))', borderRadius: '32px', border: '1px solid rgba(109, 40, 217, 0.2)', textAlign: 'center' }}>
                        <p style={{ fontSize: '0.7rem', opacity: 0.5, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '20px' }}>Critical Days Needed</p>
                        <h3 style={{ fontSize: '6rem', margin: 0, color: '#8b5cf6', fontWeight: 900, lineHeight: 1 }}>{rawData?.stats?.recoveryDaysNeeded || 0}</h3>
                        <p style={{ fontSize: '0.9rem', opacity: 0.6, marginTop: '20px', fontWeight: 600 }}>Consecutive full-day attendance</p>
                      </div>
                      <div style={{ padding: '48px 32px', background: 'linear-gradient(135deg, rgba(8, 145, 178, 0.1), rgba(0,0,0,0.4))', borderRadius: '32px', border: '1px solid rgba(8, 145, 178, 0.2)', textAlign: 'center' }}>
                        <p style={{ fontSize: '0.7rem', opacity: 0.5, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '20px' }}>Integration Threshold</p>
                        <h3 style={{ fontSize: '6rem', margin: 0, color: '#06b6d4', fontWeight: 900, lineHeight: 1 }}>{rawData?.stats?.recoveryLecturesNeeded || 0}</h3>
                        <p style={{ fontSize: '0.9rem', opacity: 0.6, marginTop: '20px', fontWeight: 600 }}>Individual lecture units required</p>
                      </div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.02)', padding: '40px', borderRadius: '32px', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <h4 style={{ fontSize: '1rem', fontWeight: 900, marginBottom: '24px', letterSpacing: '2px', textTransform: 'uppercase', opacity: 0.7 }}>Mathematical Breakdown</h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
                          <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, flexShrink: 0 }}>01</div>
                          <div>
                            <p style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem' }}>Active Weekly Simulation</p>
                            <p style={{ margin: '4px 0 0', opacity: 0.5, fontSize: '0.9rem', lineHeight: 1.5 }}>
                              The system iterates through your specific {rawData?.schedules?.length || 0} weekly schedule slots chronologically until the global 75.0% threshold is reached.
                            </p>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
                          <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'rgba(6, 182, 212, 0.1)', color: '#06b6d4', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, flexShrink: 0 }}>02</div>
                          <div>
                            <p style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem' }}>Variable Density Calculation</p>
                            <p style={{ margin: '4px 0 0', opacity: 0.5, fontSize: '0.9rem', lineHeight: 1.5 }}>
                              Recovery accounts for lecture density variations (some days have 6+ slots, others have 2). The "Days Needed" is a smart count of full schedule loops required.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <p style={{ marginTop: '40px', fontSize: '0.8rem', opacity: 0.3, textAlign: 'center', fontStyle: 'italic' }}>
                      *Trajectory will stabilize at the 75.0% mark upon successful completion of the stabilization vectors.
                    </p>
                  </div>
                )}

                {modalSubject === 'STATS' && (
                  <div style={{ position: 'relative', zIndex: 10 }}>
                    <h2 style={{ fontSize: 'clamp(2rem, 8vw, 3.5rem)', fontWeight: 900, marginBottom: '12px', letterSpacing: '-2px', background: 'linear-gradient(180deg, #fff 0%, rgba(255,255,255,0.5) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>System Audit Logs</h2>
                    <p style={{ opacity: 0.5, marginBottom: 'clamp(30px, 6vw, 60px)', textTransform: 'uppercase', letterSpacing: 'clamp(2px, 0.5vw, 4px)', fontSize: 'clamp(0.6rem, 1.5vw, 0.8rem)', fontWeight: 900 }}>Hardware-Level Integration Stream</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {data?.map((s: any) => (
                        <div key={s.id} style={{ padding: '24px', background: 'rgba(255,255,255,0.03)', borderRadius: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid rgba(255,255,255,0.05)' }}>
                          <div>
                            <p style={{ margin: 0, fontWeight: 800, fontSize: '1.2rem', color: '#fff' }}>{s.name}</p>
                            <p style={{ margin: '4px 0 0', fontSize: '0.75rem', opacity: 0.4, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700 }}>{s.code.replace(/_/g, ' ')} · {s.attended}/{s.totalExpected} Classes</p>
                          </div>
                          <div style={{ fontSize: '1.2rem', fontWeight: 900, color: s.percentage >= 75 ? '#10b981' : '#ef4444' }}>
                            {s.percentage.toFixed(1)}%
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>

      {/* Content Scroller */}
      {
        (!data || data.length === 0) ? (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease: "easeOut" }} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '100px auto', maxWidth: '800px', width: '100%' }}>

            <div style={{ background: 'rgba(10, 5, 20, 0.6)', backdropFilter: 'blur(60px)', border: '1px solid rgba(255, 255, 255, 0.05)', borderRadius: '32px', padding: '80px 40px', width: '100%', boxShadow: '0 40px 100px -20px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.1)', position: 'relative', overflow: 'hidden' }}>

              {/* Animated Glow Behind Text */}
              <motion.div animate={{ opacity: [0.3, 0.6, 0.3] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} style={{ position: 'absolute', top: '20%', left: '50%', transform: 'translate(-50%, -50%)', width: '300px', height: '100px', background: 'var(--accent-glow)', filter: 'blur(100px)', zIndex: 0 }} />

              <div style={{ position: 'relative', zIndex: 10, textAlign: 'center' }}>
                <h2 style={{ fontSize: '4.5rem', fontWeight: 900, letterSpacing: '-2px', margin: 0, background: 'linear-gradient(180deg, #fff 0%, rgba(255,255,255,0.5) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>GRID OFFLINE</h2>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginTop: '24px', marginBottom: '48px' }}>
                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ff2a55', boxShadow: '0 0 20px #ff2a55' }} />
                  <p style={{ margin: 0, fontSize: '1.2rem', letterSpacing: '4px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>Awaiting Curriculum Vectors</p>
                </div>

                <Link href="/schedule">
                  <motion.button
                    whileHover={{ scale: 1.05, backgroundColor: 'rgba(255,255,255,0.15)', boxShadow: '0 20px 40px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.2)' }}
                    whileTap={{ scale: 0.95 }}
                    style={{ position: 'relative', overflow: 'hidden', padding: '24px 56px', fontSize: '1.2rem', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '100px', cursor: 'pointer', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '2px', backdropFilter: 'blur(20px)', transition: 'all 0.3s ease' }}
                  >
                    <span style={{ position: 'relative', zIndex: 2 }}>Boot Sequence</span>
                    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)', zIndex: 1 }} />
                  </motion.button>
                </Link>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div style={{ display: 'flex', flexDirection: 'column', gap: '80px', y: parallaxY }}>

            {/* LECTURES SECTION */}
            {lectures.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 60 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "0px 0px -100px 0px" }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginBottom: '40px' }}>
                  <h2 style={{ margin: 0, fontSize: '2.5rem', fontWeight: 900, letterSpacing: '-1px' }}>Theory Modules</h2>
                  <div style={{ height: '1px', flex: 1, background: 'linear-gradient(to right, rgba(255,255,255,0.2), transparent)' }} />
                  <span style={{ opacity: 0.6, fontSize: '1rem', letterSpacing: '2px', textTransform: 'uppercase', fontWeight: 700 }}>Requires 70%</span>
                </div>
                <div className="grid">
                  {lectures.map((sub) => <SubjectConsole key={sub.id} subject={sub} onDelete={handleDelete} onUpdate={handleUpdate} />)}
                </div>
              </motion.div>
            )}

            {/* LABS SECTION */}
            {labs.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 60 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "0px 0px -100px 0px" }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginBottom: '40px' }}>
                  <h2 style={{ margin: 0, fontSize: '2.5rem', fontWeight: 900, letterSpacing: '-1px' }}>Practical Vectors</h2>
                  <div style={{ height: '1px', flex: 1, background: 'linear-gradient(to right, rgba(255,255,255,0.2), transparent)' }} />
                  <span style={{ opacity: 0.6, fontSize: '1rem', letterSpacing: '2px', textTransform: 'uppercase', fontWeight: 700 }}>Requires 70%</span>
                </div>
                <div className="grid">
                  {labs.map((sub) => <SubjectConsole key={sub.id} subject={sub} onDelete={handleDelete} onUpdate={handleUpdate} />)}
                </div>
              </motion.div>
            )}

          </motion.div>
        )
      }

      {/* Nexus Signature Footer */}
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 2 }}
        style={{ width: '100%', textAlign: 'center', marginTop: '100px', paddingTop: '60px', paddingBottom: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}
      >
        <Link href="/about">
          <motion.div whileHover={{ scale: 1.04, boxShadow: '0 12px 40px rgba(109,40,217,0.25)' }} whileTap={{ scale: 0.97 }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', padding: '12px 28px', background: 'rgba(109,40,217,0.08)', border: '1px solid rgba(109,40,217,0.2)', borderRadius: '100px', backdropFilter: 'blur(20px)', cursor: 'pointer' }}>
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 8, ease: 'linear' }}
              style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#6d28d9', boxShadow: '0 0 8px rgba(109,40,217,0.8)' }} />
            <span style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '3px', textTransform: 'uppercase', color: '#a78bfa' }}>About Nexus</span>
          </motion.div>
        </Link>
        <div style={{ display: 'inline-block', padding: '14px 32px', background: 'rgba(255,255,255,0.02)', borderRadius: '100px', border: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(20px)' }}>
          <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '6px', opacity: 0.25, fontWeight: 700, margin: 0 }}>
            NEXUS COMMAND <span style={{ opacity: 0.5, margin: '0 12px' }}>|</span> ORBITAL ENGINE V3
          </p>
        </div>
      </motion.div>

    </div >
  );
}
