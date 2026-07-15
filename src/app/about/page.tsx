'use client';

import { useRef, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useScroll, useTransform, useInView, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';

const NexusBackground = dynamic(() => import('@/components/NexusBackground'), { ssr: false });

/* ─── Reusable scroll-reveal wrapper ─── */
function Reveal({ children, delay = 0, direction = 'up' }: { children: React.ReactNode; delay?: number; direction?: 'up' | 'left' | 'right' | 'none' }) {
    const ref = useRef(null);
    const inView = useInView(ref, { once: true, margin: '-80px' });
    const variants = {
        hidden: { opacity: 0, y: direction === 'up' ? 50 : 0, x: direction === 'left' ? -60 : direction === 'right' ? 60 : 0, scale: direction === 'none' ? 0.95 : 1 },
        visible: { opacity: 1, y: 0, x: 0, scale: 1 },
    };
    return (
        <motion.div ref={ref} variants={variants} initial="hidden" animate={inView ? 'visible' : 'hidden'}
            transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}>
            {children}
        </motion.div>
    );
}

/* ─── Animated counter ─── */
function Counter({ to, suffix = '', duration = 2 }: { to: number; suffix?: string; duration?: number }) {
    const ref = useRef(null);
    const inView = useInView(ref, { once: true });
    const [count, setCount] = useState(0);
    useEffect(() => {
        if (!inView) return;
        let start = 0;
        const step = to / (duration * 60);
        const timer = setInterval(() => {
            start += step;
            if (start >= to) { setCount(to); clearInterval(timer); }
            else setCount(Math.floor(start));
        }, 1000 / 60);
        return () => clearInterval(timer);
    }, [inView, to, duration]);
    return <span ref={ref}>{count}{suffix}</span>;
}

/* ─── Animated gradient text ─── */
const GradText = ({ children, gradient }: { children: React.ReactNode; gradient: string }) => (
    <span style={{ background: gradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
        {children}
    </span>
);

const FEATURES = [
    {
        icon: '🔮',
        title: 'Predictive Trajectory Engine',
        desc: 'Real-time mathematical simulation calculates exactly how many classes you can safely miss before breaching the 70% threshold — and how many consecutive sessions you need to recover.',
        accent: '#6d28d9',
        glow: 'rgba(109,40,217,0.3)',
    },
    {
        icon: '⚡',
        title: 'Intelligent Auto-Hydration',
        desc: 'Every time you open the dashboard, the system scans your timetable from your tracking start date to today and auto-marks PRESENT for every scheduled day you haven\'t yet recorded.',
        accent: '#3b82f6',
        glow: 'rgba(59,130,246,0.3)',
    },
    {
        icon: '🗓️',
        title: 'Smart Schedule Management',
        desc: 'Configure per-subject timetables for both lectures and labs with per-day class counts. Update them anytime and the system recalibrates automatically from the next day.',
        accent: '#8b5cf6',
        glow: 'rgba(139,92,246,0.3)',
    },
    {
        icon: '🛰️',
        title: 'Recalibration Protocol',
        desc: 'Starting mid-semester? Already have attendance recorded elsewhere? Set your real baseline numbers and the system picks up seamlessly from that point forward — no data loss.',
        accent: '#f59e0b',
        glow: 'rgba(245,158,11,0.3)',
    },
    {
        icon: '🏥',
        title: 'Leave & Holiday Override',
        desc: 'Medical leaves, college fests, institutional holidays — log the reason and the engine accounts for each classification differently in your attendance calculation.',
        accent: '#32d74b',
        glow: 'rgba(50,215,75,0.3)',
    },
    {
        icon: '🔐',
        title: 'Zero-Trust Security',
        desc: 'Every API endpoint verifies your JWT token and ensures your data is strictly scoped to your user ID. Google OAuth + email/password with bcrypt. Your records never leak.',
        accent: '#ff2a55',
        glow: 'rgba(255,42,85,0.3)',
    },
];

const ARCH = [
    { step: '01', title: 'Schedule Config', desc: 'You define which days your subject runs and how many classes per day — once, at setup.' },
    { step: '02', title: 'Auto-Hydration', desc: 'On each dashboard visit, the engine fills in all past scheduled days as PRESENT automatically.' },
    { step: '03', title: 'Incident Override', desc: 'Log any ABSENT, LEAVE, or HOLIDAY to replace the auto-present with the correct record.' },
    { step: '04', title: 'Math Engine', desc: 'The system calculates your live %, safe bunks remaining, and classes-to-recover in real time.' },
    { step: '05', title: 'Recalibrate', desc: 'Reset base values anytime to align with your college portal. The engine picks up from tomorrow.' },
];

export default function AboutPage() {
    const containerRef = useRef(null);
    const { scrollYProgress } = useScroll({ target: containerRef });
    const heroY = useTransform(scrollYProgress, [0, 0.3], [0, -120]);
    const heroOpacity = useTransform(scrollYProgress, [0, 0.25], [1, 0]);

    return (
        <>
            <NexusBackground />
            <div className="orbital-sphere-1" />
            <div className="orbital-sphere-2" />

            <div ref={containerRef} style={{ width: '100%', overflowX: 'hidden' }}>

                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                {/*  HERO                                     */}
                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                <motion.section style={{ y: heroY, opacity: heroOpacity, minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 24px', position: 'relative' }}>
                    {/* Back link */}
                    <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} style={{ position: 'absolute', top: '40px', left: '32px' }}>
                        <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', opacity: 0.45, fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '3px', textDecoration: 'none', transition: 'opacity 0.2s' }} onMouseEnter={e => (e.currentTarget.style.opacity = '1')} onMouseLeave={e => (e.currentTarget.style.opacity = '0.45')}>
                            ← Nexus
                        </Link>
                    </motion.div>

                    {/* Live pill */}
                    <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, type: 'spring', bounce: 0.5 }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', padding: '8px 20px', background: 'rgba(109,40,217,0.08)', border: '1px solid rgba(109,40,217,0.25)', borderRadius: '100px', marginBottom: '48px', backdropFilter: 'blur(20px)' }}>
                        <motion.div animate={{ scale: [1, 1.4, 1] }} transition={{ repeat: Infinity, duration: 2 }} style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#6d28d9', boxShadow: '0 0 12px rgba(109,40,217,0.8)' }} />
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '3px', textTransform: 'uppercase', color: '#a78bfa' }}>Open-source · Fully Autonomous · Real-Time</span>
                    </motion.div>

                    {/* Main title — character stagger */}
                    <div style={{ overflow: 'hidden', marginBottom: '8px' }}>
                        {'NEXUS'.split('').map((char, i) => (
                            <motion.span key={i} initial={{ y: 120, opacity: 0, rotateX: -90 }} animate={{ y: 0, opacity: 1, rotateX: 0 }}
                                transition={{ duration: 1.1, delay: 0.4 + i * 0.08, ease: [0.175, 0.885, 0.32, 1.275] }}
                                style={{ display: 'inline-block', fontSize: 'clamp(6rem, 18vw, 14rem)', fontWeight: 900, letterSpacing: '-8px', lineHeight: 0.85, background: 'linear-gradient(135deg, #fff 20%, rgba(255,255,255,0.3) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                                {char}
                            </motion.span>
                        ))}
                    </div>

                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1, duration: 0.8 }}>
                        <p style={{ fontSize: 'clamp(1rem, 2.5vw, 1.5rem)', opacity: 0.45, fontWeight: 700, letterSpacing: '6px', textTransform: 'uppercase', marginBottom: '40px', maxWidth: '600px', margin: '0 auto 40px' }}>
                            Attendance Intelligence System
                        </p>
                    </motion.div>

                    <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.9 }}
                        style={{ maxWidth: '680px', fontSize: 'clamp(1rem, 1.8vw, 1.25rem)', lineHeight: 1.8, opacity: 0.6, marginBottom: '56px', fontWeight: 400 }}>
                        The attendance tracker that thinks <em>ahead of you</em> — autonomous scheduling, predictive maths, and real-time trajectory intelligence built for the modern engineering student.
                    </motion.p>

                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }} style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <Link href="/">
                            <motion.button whileHover={{ scale: 1.04, boxShadow: '0 20px 60px rgba(109,40,217,0.5)' }} whileTap={{ scale: 0.97 }}
                                style={{ padding: '16px 40px', background: 'linear-gradient(135deg, #6d28d9, #3b82f6)', color: '#fff', border: 'none', borderRadius: '100px', fontWeight: 800, fontSize: '0.9rem', letterSpacing: '2px', textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit' }}>
                                Launch Nexus →
                            </motion.button>
                        </Link>
                        <motion.a href="#features" whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                            style={{ display: 'inline-block', padding: '16px 40px', background: 'rgba(255,255,255,0.04)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '100px', fontWeight: 800, fontSize: '0.9rem', letterSpacing: '2px', textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'none', backdropFilter: 'blur(10px)' }}>
                            Learn More ↓
                        </motion.a>
                    </motion.div>

                    {/* Scroll cue */}
                    <motion.div animate={{ y: [0, 10, 0] }} transition={{ repeat: Infinity, duration: 2.5 }} style={{ position: 'absolute', bottom: '40px', left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', opacity: 0.3 }}>
                        <div style={{ width: '1px', height: '60px', background: 'linear-gradient(to bottom, transparent, rgba(255,255,255,0.6))' }} />
                        <span style={{ fontSize: '0.65rem', letterSpacing: '3px', fontWeight: 800, textTransform: 'uppercase' }}>Scroll</span>
                    </motion.div>
                </motion.section>

                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                {/*  STATS BAR                                */}
                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                <section style={{ padding: '80px 24px', borderTop: '1px solid rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.05)', background: 'rgba(255,255,255,0.01)', backdropFilter: 'blur(40px)' }}>
                    <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '40px', textAlign: 'center' }}>
                        {[
                            { label: 'Attendance Threshold', value: 70, suffix: '%', desc: 'Target maintained per subject' },
                            { label: 'Auto-Mark Accuracy', value: 100, suffix: '%', desc: 'Past scheduled days covered' },
                            { label: 'Supported Types', value: 2, suffix: '', desc: 'Lectures & Labs tracked' },
                            { label: 'Real-Time Engine', value: 0, suffix: 'ms delay', desc: 'Math computed on every load' },
                        ].map((stat, i) => (
                            <Reveal key={stat.label} delay={i * 0.1}>
                                <div>
                                    <div style={{ fontSize: 'clamp(2.5rem, 5vw, 4rem)', fontWeight: 900, letterSpacing: '-3px', background: 'linear-gradient(135deg, #fff, rgba(255,255,255,0.5))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', lineHeight: 1 }}>
                                        {stat.value === 0 ? '~0' : <Counter to={stat.value} suffix={stat.suffix} />}
                                    </div>
                                    <p style={{ margin: '8px 0 4px', fontWeight: 800, fontSize: '0.7rem', letterSpacing: '2px', textTransform: 'uppercase', opacity: 0.5 }}>{stat.label}</p>
                                    <p style={{ margin: 0, fontSize: '0.78rem', opacity: 0.35 }}>{stat.desc}</p>
                                </div>
                            </Reveal>
                        ))}
                    </div>
                </section>

                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                {/*  THE PROBLEM                              */}
                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                <section style={{ padding: '140px 24px', maxWidth: '900px', margin: '0 auto', textAlign: 'center' }}>
                    <Reveal>
                        <p style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '4px', textTransform: 'uppercase', color: '#6d28d9', marginBottom: '24px' }}>The Problem</p>
                    </Reveal>
                    <Reveal delay={0.1}>
                        <h2 style={{ fontSize: 'clamp(2.4rem, 5vw, 4.5rem)', fontWeight: 900, letterSpacing: '-3px', lineHeight: 1.1, marginBottom: '40px' }}>
                            Students are flying blind<br />
                            <GradText gradient="linear-gradient(135deg, #6d28d9, #3b82f6)">through their own attendance.</GradText>
                        </h2>
                    </Reveal>
                    <Reveal delay={0.2}>
                        <p style={{ fontSize: '1.2rem', lineHeight: 1.9, opacity: 0.55, fontWeight: 400, maxWidth: '700px', margin: '0 auto' }}>
                            No student should have to manually count classes on a spreadsheet — updating rows after every bunk, praying the math is right — only to be blindsided by a shortage notice at the semester's end. Engineering colleges enforce strict 70–75% thresholds. One bad streak can cost a student their exam eligibility.
                            <br /><br />
                            <strong style={{ color: '#fff', opacity: 0.85 }}>Nexus was built to make that problem invisible.</strong>
                        </p>
                    </Reveal>
                </section>

                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                {/*  FEATURES                                 */}
                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                <section id="features" style={{ padding: '80px 24px 140px', maxWidth: '1300px', margin: '0 auto' }}>
                    <Reveal>
                        <p style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '4px', textTransform: 'uppercase', color: '#3b82f6', marginBottom: '16px', textAlign: 'center' }}>Core Systems</p>
                        <h2 style={{ fontSize: 'clamp(2rem, 4vw, 3.5rem)', fontWeight: 900, letterSpacing: '-2px', textAlign: 'center', marginBottom: '80px' }}>
                            Six engines. One command.
                        </h2>
                    </Reveal>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '24px' }}>
                        {FEATURES.map((f, i) => (
                            <Reveal key={f.title} delay={i * 0.07} direction={i % 2 === 0 ? 'left' : 'right'}>
                                <motion.div
                                    whileHover={{ y: -8, boxShadow: `0 32px 80px ${f.glow}` }}
                                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                                    style={{ background: 'rgba(20,10,40,0.3)', backdropFilter: 'blur(40px)', border: '1px solid rgba(255,255,255,0.07)', borderTop: '1px solid rgba(255,255,255,0.14)', borderRadius: '28px', padding: '36px', cursor: 'default', position: 'relative', overflow: 'hidden' }}
                                >
                                    {/* Glow blob */}
                                    <div style={{ position: 'absolute', top: '-40px', right: '-40px', width: '160px', height: '160px', borderRadius: '50%', background: f.glow, filter: 'blur(50px)', pointerEvents: 'none' }} />

                                    <div style={{ width: '52px', height: '52px', borderRadius: '16px', background: `${f.accent}18`, border: `1px solid ${f.glow}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem', marginBottom: '24px' }}>
                                        {f.icon}
                                    </div>
                                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '-0.5px', marginBottom: '14px', color: '#fff' }}>{f.title}</h3>
                                    <p style={{ fontSize: '0.9rem', lineHeight: 1.8, opacity: 0.5, margin: 0, fontWeight: 400 }}>{f.desc}</p>

                                    {/* Bottom accent line */}
                                    <div style={{ position: 'absolute', bottom: 0, left: '10%', right: '10%', height: '1px', background: `linear-gradient(to right, transparent, ${f.accent}, transparent)`, opacity: 0.4 }} />
                                </motion.div>
                            </Reveal>
                        ))}
                    </div>
                </section>

                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                {/*  HOW IT WORKS                             */}
                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                <section style={{ padding: '80px 24px 140px', background: 'rgba(109,40,217,0.04)', borderTop: '1px solid rgba(109,40,217,0.12)', borderBottom: '1px solid rgba(109,40,217,0.12)' }}>
                    <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
                        <Reveal>
                            <p style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '4px', textTransform: 'uppercase', color: '#6d28d9', marginBottom: '16px', textAlign: 'center' }}>Architecture</p>
                            <h2 style={{ fontSize: 'clamp(2rem, 4vw, 3.5rem)', fontWeight: 900, letterSpacing: '-2px', textAlign: 'center', marginBottom: '80px' }}>
                                How the engine thinks.
                            </h2>
                        </Reveal>

                        <div style={{ position: 'relative' }}>
                            {/* Vertical connector line */}
                            <div style={{ position: 'absolute', left: '32px', top: '60px', bottom: '60px', width: '1px', background: 'linear-gradient(to bottom, transparent, rgba(109,40,217,0.4), rgba(59,130,246,0.4), transparent)', display: 'none' }} />

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                                {ARCH.map((item, i) => (
                                    <Reveal key={item.step} delay={i * 0.12} direction="left">
                                        <motion.div whileHover={{ x: 8 }} transition={{ duration: 0.25 }}
                                            style={{ display: 'flex', gap: '28px', alignItems: 'flex-start', padding: '32px 36px', background: 'rgba(255,255,255,0.02)', backdropFilter: 'blur(20px)', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.06)', position: 'relative', overflow: 'hidden' }}>
                                            {/* Step number */}
                                            <div style={{ fontWeight: 900, fontSize: '3rem', letterSpacing: '-3px', lineHeight: 1, background: 'linear-gradient(135deg, #6d28d9, #3b82f6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', flexShrink: 0, minWidth: '70px' }}>
                                                {item.step}
                                            </div>
                                            <div style={{ paddingTop: '4px' }}>
                                                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, letterSpacing: '-0.5px', marginBottom: '10px' }}>{item.title}</h3>
                                                <p style={{ fontSize: '0.95rem', lineHeight: 1.7, opacity: 0.5, margin: 0 }}>{item.desc}</p>
                                            </div>
                                            {/* Right accent */}
                                            <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '3px', background: `linear-gradient(to bottom, #6d28d9, #3b82f6)`, borderRadius: '0 24px 24px 0', opacity: 0.4 }} />
                                        </motion.div>
                                    </Reveal>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                {/*  MATH SHOWCASE                            */}
                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                <section style={{ padding: '120px 24px', maxWidth: '1100px', margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '60px', alignItems: 'center' }}>
                    <Reveal direction="left">
                        <p style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '4px', textTransform: 'uppercase', color: '#f59e0b', marginBottom: '20px' }}>The Math Logic</p>
                        <h2 style={{ fontSize: 'clamp(1.8rem, 3.5vw, 3rem)', fontWeight: 900, letterSpacing: '-2px', marginBottom: '24px', lineHeight: 1.2 }}>
                            Precision formulas.<br />
                            <GradText gradient="linear-gradient(135deg, #f59e0b, #ef4444)">No approximations.</GradText>
                        </h2>
                        <p style={{ fontSize: '1rem', lineHeight: 1.9, opacity: 0.5, marginBottom: '32px' }}>
                            Nexus uses ceiling and floor division to give you exact answers — not estimates. Know precisely how many classes you need, or exactly how many you can skip.
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {['Safe bunks = ⌊ Attended / 0.70 ⌋ − TotalExpected', 'Classes to recover = ⌈ (0.70×Total − Attended) / 0.30 ⌉'].map((formula, i) => (
                                <div key={i} style={{ padding: '16px 20px', background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.15)', borderRadius: '14px', fontFamily: 'monospace', fontSize: '0.82rem', color: '#fbbf24', letterSpacing: '0.5px' }}>
                                    {formula}
                                </div>
                            ))}
                        </div>
                    </Reveal>

                    <Reveal direction="right" delay={0.15}>
                        {/* Live mock card */}
                        <div style={{ background: 'rgba(20,10,40,0.6)', backdropFilter: 'blur(40px)', border: '1px solid rgba(255,255,255,0.08)', borderTop: '1px solid rgba(255,255,255,0.15)', borderRadius: '28px', padding: '36px', boxShadow: '0 40px 100px rgba(0,0,0,0.6), 0 0 80px rgba(109,40,217,0.15)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                                <div>
                                    <p style={{ margin: '0 0 6px', fontSize: '0.7rem', fontWeight: 800, letterSpacing: '2px', textTransform: 'uppercase', opacity: 0.4 }}>Live Example</p>
                                    <h3 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 900, letterSpacing: '-1px' }}>Mathematics</h3>
                                </div>
                                <div style={{ background: 'rgba(50,215,75,0.1)', border: '1px solid rgba(50,215,75,0.3)', borderRadius: '100px', padding: '6px 16px', fontSize: '1.1rem', fontWeight: 900, color: '#32d74b' }}>84%</div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '24px' }}>
                                {[{ label: 'ATTENDED', val: '42 / 50' }, { label: 'SAFE BUNKS', val: '+10', color: '#32d74b' }].map(s => (
                                    <div key={s.label} style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)' }}>
                                        <p style={{ margin: '0 0 6px', fontSize: '0.65rem', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase', opacity: 0.4 }}>{s.label}</p>
                                        <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 900, letterSpacing: '-1px', color: s.color || '#fff' }}>{s.val}</p>
                                    </div>
                                ))}
                            </div>
                            {/* Progress bar */}
                            <div style={{ height: '6px', background: 'rgba(255,255,255,0.06)', borderRadius: '100px', overflow: 'hidden', marginBottom: '8px' }}>
                                <motion.div initial={{ width: 0 }} whileInView={{ width: '84%' }} viewport={{ once: true }} transition={{ duration: 1.4, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
                                    style={{ height: '100%', background: 'linear-gradient(to right, #6d28d9, #32d74b)', borderRadius: '100px' }} />
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', opacity: 0.35, fontWeight: 700 }}>
                                <span>0%</span><span style={{ color: '#32d74b', opacity: 0.8 }}>70% threshold</span><span>100%</span>
                            </div>
                        </div>
                    </Reveal>
                </section>

                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                {/*  CREATOR SECTION                          */}
                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                <section style={{ padding: '80px 24px 140px', position: 'relative', overflow: 'hidden' }}>
                    {/* Background radial glow */}
                    <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: '800px', height: '800px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(109,40,217,0.12) 0%, transparent 70%)', pointerEvents: 'none' }} />

                    <div style={{ maxWidth: '900px', margin: '0 auto', textAlign: 'center', position: 'relative' }}>
                        <Reveal>
                            <p style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '4px', textTransform: 'uppercase', color: '#8b5cf6', marginBottom: '16px' }}>Presented By</p>
                        </Reveal>

                        <Reveal delay={0.1}>
                            <motion.div
                                whileHover={{ scale: 1.02, boxShadow: '0 40px 120px rgba(109,40,217,0.3)' }}
                                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                                style={{ background: 'rgba(20,10,40,0.5)', backdropFilter: 'blur(60px)', border: '1px solid rgba(255,255,255,0.08)', borderTop: '1px solid rgba(255,255,255,0.18)', borderRadius: '36px', padding: '60px 48px', position: 'relative', overflow: 'hidden' }}
                            >
                                {/* Corner glows */}
                                <div style={{ position: 'absolute', top: '-60px', left: '-60px', width: '200px', height: '200px', borderRadius: '50%', background: 'rgba(109,40,217,0.15)', filter: 'blur(60px)', pointerEvents: 'none' }} />
                                <div style={{ position: 'absolute', bottom: '-60px', right: '-60px', width: '200px', height: '200px', borderRadius: '50%', background: 'rgba(59,130,246,0.12)', filter: 'blur(60px)', pointerEvents: 'none' }} />

                                {/* Avatar initials */}
                                <motion.div
                                    whileHover={{ rotate: 5, scale: 1.08 }}
                                    style={{ width: '100px', height: '100px', borderRadius: '32px', background: 'linear-gradient(135deg, #6d28d9, #3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 32px', fontSize: '2.2rem', fontWeight: 900, color: '#fff', boxShadow: '0 20px 60px rgba(109,40,217,0.5), inset 0 1px 0 rgba(255,255,255,0.3)', letterSpacing: '-1px' }}>
                                    KN
                                </motion.div>

                                <h2 style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', fontWeight: 900, letterSpacing: '-2px', marginBottom: '8px' }}>
                                    <GradText gradient="linear-gradient(135deg, #fff 0%, rgba(255,255,255,0.6) 100%)">Kashyap Nasit</GradText>
                                </h2>
                                <p style={{ opacity: 0.35, fontSize: '0.8rem', fontWeight: 800, letterSpacing: '3px', textTransform: 'uppercase', marginBottom: '32px' }}>
                                    Computer Science · 24CS109
                                </p>

                                <p style={{ fontSize: '1.05rem', lineHeight: 1.9, opacity: 0.55, maxWidth: '580px', margin: '0 auto 40px', fontWeight: 400 }}>
                                    Built Nexus from scratch to solve a real problem every engineering student faces — not knowing if they're safe to bunk tomorrow's lecture. What started as a personal spreadsheet became a full-stack intelligence system with automatic tracking, predictive math, and a UI crafted to feel genuinely premium.
                                </p>

                                {/* Divider */}
                                <div style={{ height: '1px', background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.1), transparent)', margin: '0 0 40px' }} />

                                {/* Contact */}
                                <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
                                    <p style={{ opacity: 0.4, fontSize: '0.78rem', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', margin: 0 }}>Get in Touch</p>
                                    <motion.a
                                        href="mailto:projectwim25@gmail.com"
                                        whileHover={{ scale: 1.04, boxShadow: '0 12px 40px rgba(109,40,217,0.4)' }}
                                        whileTap={{ scale: 0.97 }}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', padding: '13px 28px', background: 'linear-gradient(135deg, rgba(109,40,217,0.3), rgba(59,130,246,0.2))', border: '1px solid rgba(139,92,246,0.35)', borderRadius: '100px', color: '#c4b5fd', fontWeight: 800, fontSize: '0.88rem', letterSpacing: '0.5px', textDecoration: 'none', backdropFilter: 'blur(20px)' }}>
                                        <span>✉</span> projectwim25@gmail.com
                                    </motion.a>
                                </div>
                            </motion.div>
                        </Reveal>
                    </div>
                </section>

                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                {/*  CTA FOOTER                               */}
                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                <section style={{ padding: '80px 24px 120px', borderTop: '1px solid rgba(255,255,255,0.05)', textAlign: 'center' }}>
                    <Reveal>
                        <h2 style={{ fontSize: 'clamp(2rem, 4vw, 3.5rem)', fontWeight: 900, letterSpacing: '-2px', marginBottom: '20px' }}>
                            Ready to stop<br />
                            <GradText gradient="linear-gradient(135deg, #6d28d9, #3b82f6, #32d74b)">counting manually?</GradText>
                        </h2>
                        <p style={{ opacity: 0.45, fontSize: '1rem', marginBottom: '48px', maxWidth: '500px', margin: '0 auto 48px' }}>
                            Nexus tracks everything automatically. You just need to go to class — or not.
                        </p>
                        <Link href="/">
                            <motion.button
                                whileHover={{ scale: 1.05, boxShadow: '0 24px 80px rgba(109,40,217,0.6)' }}
                                whileTap={{ scale: 0.96 }}
                                style={{ padding: '20px 56px', background: 'linear-gradient(135deg, #6d28d9, #3b82f6)', color: '#fff', border: 'none', borderRadius: '100px', fontWeight: 900, fontSize: '1rem', letterSpacing: '2.5px', textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 12px 48px rgba(109,40,217,0.45)' }}>
                                Enter Nexus →
                            </motion.button>
                        </Link>
                    </Reveal>

                    <Reveal delay={0.2}>
                        <div style={{ marginTop: '80px', display: 'inline-block', padding: '12px 28px', background: 'rgba(255,255,255,0.02)', borderRadius: '100px', border: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(10px)' }}>
                            <p style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '4px', opacity: 0.25, fontWeight: 700, margin: 0 }}>
                                NEXUS · 24CS109 KASHYAP NASIT · <a href="mailto:projectwim25@gmail.com" style={{ color: 'inherit', textDecoration: 'none' }}>projectwim25@gmail.com</a>
                            </p>
                        </div>
                    </Reveal>
                </section>

            </div>
        </>
    );
}
