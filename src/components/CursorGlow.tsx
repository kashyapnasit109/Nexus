'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

export default function CursorGlow() {
    const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

    useEffect(() => {
        const updateMousePosition = (e: MouseEvent) => {
            setMousePosition({ x: e.clientX, y: e.clientY });
        };

        window.addEventListener('mousemove', updateMousePosition);
        return () => window.removeEventListener('mousemove', updateMousePosition);
    }, []);

    return (
        <motion.div
            className="cursor-glow"
            animate={{
                x: mousePosition.x - 400,
                y: mousePosition.y - 400,
            }}
            transition={{ type: 'tween', ease: 'backOut', duration: 0.5 }}
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: '800px',
                height: '800px',
                background: 'radial-gradient(circle, rgba(56,189,248,0.15) 0%, rgba(15,23,42,0) 60%)',
                borderRadius: '50%',
                pointerEvents: 'none',
                zIndex: 0,
                mixBlendMode: 'screen',
            }}
        />
    );
}
