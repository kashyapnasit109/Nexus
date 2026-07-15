'use client';
import { motion } from 'framer-motion';

export default function Template({ children }: { children: React.ReactNode }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20, rotateX: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
            transition={{ duration: 0.6, type: 'spring', bounce: 0.4 }}
            style={{ perspective: '1000px', transformStyle: 'preserve-3d' }}
        >
            {children}
        </motion.div>
    );
}
