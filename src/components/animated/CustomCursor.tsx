'use client';

import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

export default function CustomCursor() {
    const [isHovering, setIsHovering] = useState(false);

    // Real cursor position
    const mouseX = useMotionValue(-100);
    const mouseY = useMotionValue(-100);

    // Spring physics for trailing effect
    const springX = useSpring(mouseX, { stiffness: 500, damping: 30 });
    const springY = useSpring(mouseY, { stiffness: 500, damping: 30 });

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            mouseX.set(e.clientX);
            mouseY.set(e.clientY);

            // Check if hovering over interactive elements
            const target = e.target as HTMLElement;
            const isInteractive = window.getComputedStyle(target).cursor === 'pointer' ||
                target.tagName.toLowerCase() === 'button' ||
                target.tagName.toLowerCase() === 'a' ||
                target.closest('button') !== null ||
                target.closest('a') !== null ||
                target.closest('.interactive-target') !== null;

            setIsHovering(isInteractive);
        };

        window.addEventListener('mousemove', handleMouseMove);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
        };
    }, [mouseX, mouseY]);

    return (
        <>
            {/* Outer Glow Ring (Trails smoothly) */}
            <motion.div
                style={{
                    x: springX,
                    y: springY,
                    position: 'fixed',
                    top: -20,
                    left: -20,
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    border: '1px solid rgba(255,255,255,0.4)',
                    pointerEvents: 'none',
                    zIndex: 9999,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    backdropFilter: 'blur(2px)',
                    WebkitBackdropFilter: 'blur(2px)',
                    boxShadow: '0 0 20px rgba(255,255,255,0.1)'
                }}
                animate={{
                    scale: isHovering ? 1.5 : 1,
                    borderColor: isHovering ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.4)',
                    backgroundColor: isHovering ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.05)',
                }}
                transition={{ type: 'spring', stiffness: 500, damping: 28, mass: 0.5 }}
            >
                {/* Inner Core Dot (Snappy) */}
                <motion.div
                    style={{
                        width: 4,
                        height: 4,
                        backgroundColor: 'white',
                        borderRadius: '50%',
                        boxShadow: '0 0 10px rgba(255,255,255,0.8)'
                    }}
                    animate={{
                        opacity: isHovering ? 0 : 1
                    }}
                />
            </motion.div>
        </>
    );
}
