'use client';

import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { useEffect, useState } from 'react';

interface ActivityRingProps {
    percentage: number;
    color: string;
    size?: number;
    strokeWidth?: number;
    sublabel?: string;
    target?: number; // Optional target threshold to show a marker line
}

export default function ActivityRing({
    percentage,
    color,
    size = 120,
    strokeWidth = 10,
    sublabel,
    target
}: ActivityRingProps) {
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const displayPercent = Math.min(Math.max(percentage, 0), 100);
    const offset = circumference - (displayPercent / 100) * circumference;

    // Animated Number Counter Logic
    const count = useMotionValue(0);
    const rounded = useTransform(count, (latest) => latest.toFixed(1) + "%");
    const [isInView, setIsInView] = useState(false);

    useEffect(() => {
        if (isInView) {
            const controls = animate(count, displayPercent, { duration: 1.8, type: 'spring', bounce: 0.15 });
            return controls.stop;
        }
    }, [isInView, displayPercent, count]);

    return (
        <div style={{ position: 'relative', width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <motion.svg
                width={size}
                height={size}
                style={{ transform: 'rotate(-90deg)', position: 'absolute' }}
                onViewportEnter={() => setIsInView(true)}
                viewport={{ once: true }}
            >
                {/* Background Track */}
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke="rgba(255, 255, 255, 0.05)"
                    strokeWidth={strokeWidth}
                    fill="none"
                />

                {/* Target Threshold Marker */}
                {target !== undefined && (
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        stroke="rgba(255, 255, 255, 0.8)"
                        strokeWidth={strokeWidth + 2}
                        fill="none"
                        strokeDasharray={`2 ${circumference - 2}`}
                        strokeDashoffset={circumference - (target / 100) * circumference}
                        style={{ opacity: 0.5 }}
                    />
                )}

                {/* Progress Ring */}
                <motion.circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={color}
                    strokeWidth={strokeWidth}
                    fill="none"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    whileInView={{ strokeDashoffset: offset }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.8, type: 'spring', bounce: 0.15 }}
                    strokeLinecap="round"
                    style={{ filter: `drop-shadow(0 0 12px ${color}80)` }}
                />
            </motion.svg>
            <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3, duration: 0.6 }}
                viewport={{ once: true }}
                style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', zIndex: 10 }}
            >
                <motion.span style={{ fontSize: `${size * 0.22}px`, fontWeight: 900, color: '#fff', letterSpacing: '-1px' }}>
                    {rounded}
                </motion.span>
                {sublabel && <span style={{ fontSize: `${size * 0.09}px`, textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.5, fontWeight: 700 }}>{sublabel}</span>}
            </motion.div>
        </div>
    );
}
