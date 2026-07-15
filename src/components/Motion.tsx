'use client';

import { motion, Variants, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';

export const MotionDiv = motion.div;
export const MotionSection = motion.section;
export const MotionButton = motion.button;

export const fadeIn: Variants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
};

export const staggerContainer: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { staggerChildren: 0.15, delayChildren: 0.1 }
    }
};

export const premiumHover = {
    scale: 1.02,
    y: -5,
    transition: { type: 'spring', stiffness: 400, damping: 25 }
};

// 3D Tilt Wrapper with Glassmorphic Inner Lighting
export function TiltCard({ children, style, className }: { children: React.ReactNode, style?: React.CSSProperties, className?: string }) {
    const mouseX = useMotionValue(0.5);
    const mouseY = useMotionValue(0.5);

    const springX = useSpring(mouseX, { stiffness: 300, damping: 30 });
    const springY = useSpring(mouseY, { stiffness: 300, damping: 30 });

    const rotateX = useMotionTemplate`calc((${springY} - 0.5) * -10deg)`;
    const rotateY = useMotionTemplate`calc((${springX} - 0.5) * 10deg)`;

    // Convert normalized (0-1) coordinates into percentage for CSS gradient
    const percentageX = useMotionTemplate`calc(${springX} * 100%)`;
    const percentageY = useMotionTemplate`calc(${springY} * 100%)`;
    const backgroundGlow = useMotionTemplate`radial-gradient(circle at ${percentageX} ${percentageY}, rgba(255, 255, 255, 0.08) 0%, transparent 60%)`;

    return (
        <motion.div
            style={{
                ...style,
                rotateX,
                rotateY,
                transformPerspective: 1000,
                position: 'relative',
            }}
            className={className}
            onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = (e.clientX - rect.left) / rect.width;
                const y = (e.clientY - rect.top) / rect.height;
                mouseX.set(x);
                mouseY.set(y);
            }}
            onMouseLeave={() => {
                mouseX.set(0.5);
                mouseY.set(0.5);
            }}
            whileHover={{ scale: 1.02, zIndex: 20, boxShadow: '0 30px 60px rgba(0,0,0,0.6)' }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        >
            <motion.div
                style={{
                    position: 'absolute',
                    top: 0, left: 0, right: 0, bottom: 0,
                    background: backgroundGlow,
                    zIndex: 0,
                    pointerEvents: 'none',
                    borderRadius: 'inherit'
                }}
            />
            <div style={{ position: 'relative', zIndex: 1, width: '100%', height: '100%' }}>
                {children}
            </div>
        </motion.div>
    );
}
