'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDraggable, useDroppable, DndContext, DragEndEvent, DragOverlay, DragStartEvent, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Link from 'next/link';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_SHORT = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

interface SlotCard {
    uid: string;
    subjectId: string;
    subjectName: string;
    subjectCode: string;
    subjectType: 'LECTURE' | 'LAB';
    dayOfWeek: number; // 1=Mon … 6=Sat
    periodsCount: number;
}

function uid() { return Math.random().toString(36).slice(2, 10); }

// ─── Sortable Slot ───────────────────────────────────────────────────────────
function SortableSlot({ slot, onDelete, isDragOverlay = false }: {
    slot: SlotCard; onDelete: () => void; isDragOverlay?: boolean;
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: slot.uid, data: { slot },
    });

    const isLab = slot.subjectType === 'LAB';
    const accent = isLab ? { bg: 'rgba(8,145,178,0.15)', border: 'rgba(8,145,178,0.3)', glow: '#0891b2', label: '#67e8f9' }
        : { bg: 'rgba(109,40,217,0.15)', border: 'rgba(109,40,217,0.3)', glow: '#6d28d9', label: '#c4b5fd' };

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        display: 'flex', alignItems: 'center', gap: '6px',
        padding: '12px 14px', borderRadius: '14px',
        background: accent.bg,
        border: `1px solid ${accent.border}`,
        marginBottom: '10px',
        boxShadow: isDragOverlay ? `0 8px 32px ${accent.glow}40` : `0 2px 8px rgba(0,0,0,0.3)`,
        userSelect: 'none' as any, touchAction: 'none' as any,
        opacity: isDragging ? 0.3 : 1,
        backdropFilter: 'blur(10px)'
    };

    return (
        <motion.div ref={setNodeRef} style={style} {...attributes}>
            <div {...listeners} style={{ cursor: 'grab', fontSize: '1rem', opacity: 0.3, padding: '0 4px', flexShrink: 0 }}>⠿</div>
            <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 800, fontSize: '0.85rem', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {slot.subjectName}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                    <span style={{ fontSize: '0.6rem', fontWeight: 900, letterSpacing: '1px', color: accent.label, textTransform: 'uppercase' }}>
                        {slot.subjectType}
                    </span>
                    <span style={{ width: '3px', height: '3px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }} />
                    <span style={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.4)', fontWeight: 800 }}>
                        {slot.periodsCount}P
                    </span>
                </div>
            </div>
            <button
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.3)', cursor: 'pointer', fontSize: '1rem', padding: '4px', lineHeight: 1, flexShrink: 0 }}>
                ✕
            </button>
        </motion.div>
    );
}

// Simple placeholder for Overlay
function DraggableSlotOverlay({ slot }: { slot: SlotCard }) {
    const isLab = slot.subjectType === 'LAB';
    const accent = isLab ? { bg: 'rgba(8,145,178,0.25)', border: 'rgba(8,145,178,0.4)', glow: '#0891b2' }
        : { bg: 'rgba(109,40,217,0.25)', border: 'rgba(109,40,217,0.4)', glow: '#6d28d9' };

    return (
        <div style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            padding: '12px 14px', borderRadius: '14px',
            background: accent.bg, border: `1px solid ${accent.border}`,
            boxShadow: `0 15px 45px ${accent.glow}50`, color: '#fff'
        }}>
            <span style={{ opacity: 0.4 }}>⠿</span>
            <div style={{ flex: 1 }}>
                <p style={{ margin: 0, fontWeight: 800, fontSize: '0.85rem' }}>{slot.subjectName}</p>
                <p style={{ margin: 0, fontSize: '0.6rem', opacity: 0.5 }}>{slot.subjectType}</p>
            </div>
        </div>
    );
}

// ─── Day Column ───────────────────────────────────────────────────────────────
function DayColumn({ dayIndex, slots, onDelete, isOver }: {
    dayIndex: number; slots: SlotCard[]; onDelete: (uid: string) => void; isOver: boolean;
}) {
    const { setNodeRef } = useDroppable({ id: `day-${dayIndex + 1}` });
    const lectureCount = slots.filter(s => s.subjectType === 'LECTURE').length;
    const labCount = slots.filter(s => s.subjectType === 'LAB').length;

    return (
        <div ref={setNodeRef} className="schedule-day-col"
            style={{
                flex: 1, minWidth: '160px', display: 'flex', flexDirection: 'column',
                borderRadius: '24px',
                background: isOver
                    ? 'linear-gradient(180deg, rgba(109,40,217,0.1), rgba(15,23,42,0.6))'
                    : 'rgba(15,23,42,0.4)',
                border: `1px solid ${isOver ? 'rgba(109,40,217,0.4)' : 'rgba(255,255,255,0.06)'}`,
                boxShadow: isOver ? '0 0 40px rgba(109,40,217,0.1)' : 'none',
                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                minHeight: '400px',
            }}>
            {/* Day Header */}
            <div style={{
                padding: '20px 16px',
                borderBottom: '1px solid rgba(255,255,255,0.06)',
                background: 'rgba(255,255,255,0.01)',
                borderRadius: '24px 24px 0 0',
                textAlign: 'center'
            }}>
                <p style={{ margin: 0, fontSize: '0.65rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '3px', color: isOver ? '#c4b5fd' : 'rgba(255,255,255,0.2)' }}>
                    {DAY_SHORT[dayIndex]}
                </p>
                {slots.length > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginTop: '10px' }}>
                        {lectureCount > 0 && <span style={{ fontSize: '0.55rem', background: 'rgba(109,40,217,0.15)', color: '#c4b5fd', padding: '2px 8px', borderRadius: '100px', fontWeight: 900 }}>{lectureCount}L</span>}
                        {labCount > 0 && <span style={{ fontSize: '0.55rem', background: 'rgba(8,145,178,0.15)', color: '#67e8f9', padding: '2px 8px', borderRadius: '100px', fontWeight: 900 }}>{labCount}B</span>}
                    </div>
                )}
            </div>
            {/* Sortable Slots */}
            <div style={{ padding: '16px', flex: 1 }}>
                <SortableContext items={slots.map(s => s.uid)} strategy={verticalListSortingStrategy}>
                    <AnimatePresence>
                        {slots.map(slot => (
                            <SortableSlot key={slot.uid} slot={slot} onDelete={() => onDelete(slot.uid)} />
                        ))}
                    </AnimatePresence>
                </SortableContext>
                {slots.length === 0 && (
                    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.1 }}>
                        <span style={{ fontSize: '0.6rem', fontWeight: 900, letterSpacing: '2px' }}>DROP</span>
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function MySchedulePage() {
    const [slots, setSlots] = useState<SlotCard[]>([]);
    const [subjects, setSubjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [error, setError] = useState('');
    const [saveMsg, setSaveMsg] = useState('');
    const [overId, setOverId] = useState<string | null>(null);
    const [activeSlot, setActiveSlot] = useState<SlotCard | null>(null);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        })
    );

    // Add modal state
    const [showAdd, setShowAdd] = useState(false);
    const [addForm, setAddForm] = useState({ subjectId: '', dayOfWeek: 1, type: 'LECTURE', periodsCount: 1 });

    useEffect(() => {
        fetch('/api/subjects')
            .then(r => r.json())
            .then((data: any[]) => {
                setSubjects(data);
                const initial: SlotCard[] = [];
                data.forEach(sub => {
                    (sub.schedules || []).forEach((sch: any) => {
                        initial.push({
                            uid: uid(), subjectId: sub.id,
                            subjectName: sub.name, subjectCode: sub.code,
                            subjectType: sub.type,
                            dayOfWeek: sch.dayOfWeek, periodsCount: sch.lecturesCount,
                        });
                    });
                });
                setSlots(initial);
            })
            .catch(e => setError('Failed to load schedule'))
            .finally(() => setLoading(false));
    }, []);

    function handleDragStart(e: DragStartEvent) {
        setActiveSlot(e.active.data.current?.slot ?? null);
    }

    function handleDragEnd(e: DragEndEvent) {
        setActiveSlot(null); setOverId(null);
        const { active, over } = e;
        if (!over) return;

        const activeId = String(active.id);
        const overId = String(over.id);

        const activeItem = slots.find(s => s.uid === activeId);
        if (!activeItem) return;

        // CASE 1: Dropped directly onto a Day Column
        if (overId.startsWith('day-')) {
            const targetDay = parseInt(overId.replace('day-', ''));
            if (activeItem.dayOfWeek !== targetDay) {
                setSlots(prev => prev.map(s => s.uid === activeId ? { ...s, dayOfWeek: targetDay } : s));
                setDirty(true);
            }
            return;
        }

        // CASE 2: Dropped onto another item
        const overItem = slots.find(s => s.uid === overId);
        if (overItem) {
            const oldIndex = slots.findIndex(s => s.uid === activeId);
            const newIndex = slots.findIndex(s => s.uid === overId);

            if (activeId !== overId) {
                if (activeItem.dayOfWeek !== overItem.dayOfWeek) {
                    setSlots(prev => {
                        const newArr = [...prev];
                        newArr[oldIndex] = { ...newArr[oldIndex], dayOfWeek: overItem.dayOfWeek };
                        return arrayMove(newArr, oldIndex, newIndex);
                    });
                } else {
                    setSlots(prev => arrayMove(prev, oldIndex, newIndex));
                }
                setDirty(true);
            }
        }
    }

    function handleDelete(slotUid: string) {
        setSlots(prev => prev.filter(s => s.uid !== slotUid));
        setDirty(true);
    }

    function handleAddSlot() {
        const sub = subjects.find(s => s.id === addForm.subjectId);
        if (!sub) return;
        setSlots(prev => [
            ...prev,
            {
                uid: uid(), subjectId: sub.id, subjectName: sub.name, subjectCode: sub.code,
                subjectType: addForm.type as 'LECTURE' | 'LAB',
                dayOfWeek: addForm.dayOfWeek, periodsCount: addForm.periodsCount,
            }
        ]);
        setDirty(true); setShowAdd(false);
    }

    async function handleSave() {
        setSaving(true); setSaveMsg('');
        try {
            // Group slots by subjectId → build schedule entries with 'order'
            const bySubject = new Map<string, { dayOfWeek: number; lecturesCount: number; order: number }[]>();

            // Re-calculate orders for each day
            const sortedByDay = [...slots].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
            const finalSlots = sortedByDay.map((s, i) => ({ ...s, order: i }));

            finalSlots.forEach((s, idx) => {
                if (!bySubject.has(s.subjectId)) bySubject.set(s.subjectId, []);
                bySubject.get(s.subjectId)!.push({ dayOfWeek: s.dayOfWeek, lecturesCount: s.periodsCount, order: idx });
            });

            const results = await Promise.all(
                [...bySubject.entries()].map(([subjectId, schedules]) =>
                    fetch('/api/subjects/schedule', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ subjectId, schedules }),
                    })
                )
            );
            if (results.every(r => r.ok)) {
                setDirty(false); setSaveMsg('✓ Persistent Sync Successful');
                setTimeout(() => setSaveMsg(''), 3000);
            } else {
                setSaveMsg('Sync Interrupted');
            }
        } catch { setSaveMsg('System Offline'); }
        finally { setSaving(false); }
    }

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
                style={{ width: '48px', height: '48px', border: '3px solid rgba(255,255,255,0.1)', borderTopColor: '#6d28d9', borderRadius: '50%' }} />
        </div>
    );

    return (
        <div className="page-container" style={{ paddingTop: '40px', paddingBottom: '140px' }}>

            {/* Header */}
            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}
                style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', marginBottom: '40px' }}>
                <div>
                    <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', marginBottom: '12px' }}>
                        ← BACK
                    </Link>
                    <h1 style={{ margin: 0, fontSize: 'clamp(2rem, 6vw, 4rem)', fontWeight: 900, letterSpacing: '-2px', background: 'linear-gradient(135deg, #fff 0%, rgba(255,255,255,0.5) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                        WEEKLY SCHEDULE
                    </h1>
                    <p style={{ margin: '8px 0 0', fontSize: '0.8rem', color: 'rgba(255,255,255,0.3)', fontWeight: 600, letterSpacing: '1px' }}>
                        Drag slots between days · Tap ✕ to delete · Tap + to add
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <motion.button
                        whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
                        onClick={() => setShowAdd(true)}
                        style={{ padding: '10px 20px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.05)', color: '#fff', cursor: 'pointer', fontWeight: 800, fontSize: '0.78rem', fontFamily: 'inherit', letterSpacing: '1px', textTransform: 'uppercase' }}>
                        + ADD SLOT
                    </motion.button>
                    <AnimatePresence>
                        {dirty && (
                            <motion.button
                                initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
                                whileHover={{ scale: 1.04, boxShadow: '0 8px 30px rgba(109,40,217,0.5)' }} whileTap={{ scale: 0.96 }}
                                onClick={handleSave} disabled={saving}
                                style={{ padding: '10px 24px', borderRadius: '14px', border: 'none', background: 'linear-gradient(135deg, #6d28d9, #3b82f6)', color: '#fff', cursor: 'pointer', fontWeight: 800, fontSize: '0.78rem', fontFamily: 'inherit', letterSpacing: '1px', textTransform: 'uppercase' }}>
                                {saving ? '⏳ SAVING…' : '💾 SAVE CHANGES'}
                            </motion.button>
                        )}
                    </AnimatePresence>
                    {saveMsg && <span style={{ fontSize: '0.72rem', color: '#86efac', fontWeight: 700 }}>{saveMsg}</span>}
                </div>
            </motion.div>

            {error && (
                <div style={{ padding: '12px 18px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '12px', color: '#f87171', fontSize: '0.82rem', marginBottom: '20px', fontWeight: 700 }}>
                    ⚠ {error}
                </div>
            )}

            {/* ─── Week Grid ─── */}
            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragOver={e => setOverId(e.over ? String(e.over.id) : null)}
                onDragEnd={handleDragEnd}
                onDragCancel={() => { setActiveSlot(null); setOverId(null); }}
            >
                <motion.div
                    initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.8 }}
                    className="schedule-week-grid"
                    style={{ display: 'flex', gap: '10px', width: '100%' }}
                >
                    {DAYS.map((_, i) => (
                        <DayColumn
                            key={i} dayIndex={i}
                            slots={slots.filter(s => s.dayOfWeek === i + 1)}
                            onDelete={handleDelete}
                            isOver={overId === `day-${i + 1}`}
                        />
                    ))}
                </motion.div>

                <DragOverlay>
                    {activeSlot && (
                        <DraggableSlotOverlay slot={activeSlot} />
                    )}
                </DragOverlay>
            </DndContext>

            {/* Legend */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
                style={{ display: 'flex', gap: '16px', marginTop: '24px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.65rem', color: 'rgba(255,255,255,0.3)', fontWeight: 700 }}>
                    <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '4px', background: 'rgba(109,40,217,0.4)', border: '1px solid rgba(109,40,217,0.6)' }} />
                    LECTURE
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.65rem', color: 'rgba(255,255,255,0.3)', fontWeight: 700 }}>
                    <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '4px', background: 'rgba(8,145,178,0.4)', border: '1px solid rgba(8,145,178,0.6)' }} />
                    LAB
                </span>
                <span style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.2)', fontWeight: 600 }}>· Drag the ⠿ handle to reorder</span>
            </motion.div>

            {/* ─── Add Slot Modal ─── */}
            <AnimatePresence>
                {showAdd && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        onClick={() => setShowAdd(false)}
                        style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(12px)', zIndex: 9000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
                        <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            onClick={e => e.stopPropagation()}
                            style={{ width: '100%', maxWidth: '440px', background: 'rgba(12,8,24,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '28px', padding: '32px', boxShadow: '0 40px 100px rgba(0,0,0,0.8)' }}>
                            <h2 style={{ margin: '0 0 24px', fontSize: '1.3rem', fontWeight: 900, letterSpacing: '-0.5px' }}>ADD SCHEDULE SLOT</h2>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                <div>
                                    <label style={{ fontSize: '0.6rem', letterSpacing: '2px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', fontWeight: 800, display: 'block', marginBottom: '6px' }}>SUBJECT</label>
                                    <select className="select" value={addForm.subjectId} onChange={e => setAddForm(f => ({ ...f, subjectId: e.target.value }))}>
                                        <option value="">Select subject…</option>
                                        {subjects.map(s => <option key={s.id} value={s.id}>{s.name} — {s.code} ({s.type})</option>)}
                                    </select>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                    <div>
                                        <label style={{ fontSize: '0.6rem', letterSpacing: '2px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', fontWeight: 800, display: 'block', marginBottom: '6px' }}>DAY</label>
                                        <select className="select" value={addForm.dayOfWeek} onChange={e => setAddForm(f => ({ ...f, dayOfWeek: +e.target.value }))}>
                                            {DAYS.map((d, i) => <option key={i} value={i + 1}>{d}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ fontSize: '0.6rem', letterSpacing: '2px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', fontWeight: 800, display: 'block', marginBottom: '6px' }}>PERIODS</label>
                                        <select className="select" value={addForm.periodsCount} onChange={e => setAddForm(f => ({ ...f, periodsCount: +e.target.value }))}>
                                            {[1, 2, 3, 4].map(n => <option key={n} value={n}>{n}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                                    <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                                        onClick={() => setShowAdd(false)}
                                        style={{ flex: 1, padding: '12px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontWeight: 800, fontFamily: 'inherit', fontSize: '0.78rem' }}>
                                        CANCEL
                                    </motion.button>
                                    <motion.button whileHover={{ scale: 1.03, boxShadow: '0 8px 30px rgba(109,40,217,0.5)' }} whileTap={{ scale: 0.97 }}
                                        onClick={handleAddSlot} disabled={!addForm.subjectId}
                                        style={{ flex: 1, padding: '12px', borderRadius: '14px', border: 'none', background: 'linear-gradient(135deg, #6d28d9, #3b82f6)', color: '#fff', cursor: addForm.subjectId ? 'pointer' : 'not-allowed', fontWeight: 800, fontFamily: 'inherit', fontSize: '0.78rem', opacity: addForm.subjectId ? 1 : 0.5 }}>
                                        ADD SLOT
                                    </motion.button>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
