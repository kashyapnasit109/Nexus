'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';

export default function NavigationDock() {
    const pathname = usePathname();
    const [isAdmin, setIsAdmin] = useState(false);

    // Silently check admin status — admin icon is invisible to all regular users
    useEffect(() => {
        const check = async () => {
            try {
                const res = await fetch('/api/user', { cache: 'no-store' });
                if (res.ok) {
                    const data = await res.json();
                    // Dual guard: isAdmin DB flag OR specific admin email
                    const adminEmail = 'kashyapnasit12345@gmail.com';
                    setIsAdmin(!!data.isAdmin || data.email === adminEmail);
                }
            } catch { /* unauthenticated or network error — silently ignore */ }
        };
        check();
    }, []);

    // Hide on auth pages
    if (
        pathname === '/login' ||
        pathname === '/register' ||
        pathname === '/forgot-password' ||
        pathname.startsWith('/reset-password')
    ) {
        return null;
    }

    const baseItems = [
        { label: 'Dashboard', path: '/', icon: '⎈' },
        { label: 'Config', path: '/schedule', icon: '⚙' },
        { label: 'My Schedule', path: '/my-schedule', icon: '📅' },
        { label: 'Overrides', path: '/log-day', icon: '◬' },
        { label: 'About', path: '/about', icon: '✦' },
        { label: 'Feedback', path: '/feedback', icon: '✉' },
        { label: 'Terminal', path: '/profile', icon: '👤' },
    ];

    // Admin icon injected at the end only for admin user
    const navItems = isAdmin
        ? [...baseItems, { label: 'Admin', path: '/admin', icon: '⬡' }]
        : baseItems;

    return (
        <motion.div
            initial={{ y: 100, opacity: 0, x: '-50%' }}
            animate={{ y: 0, opacity: 1, x: '-50%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30, delay: 0.5 }}
            style={{
                position: 'fixed',
                bottom: '32px',
                left: '50%',
                zIndex: 9999,
                background: 'rgba(20, 15, 30, 0.65)',
                backdropFilter: 'blur(30px)',
                WebkitBackdropFilter: 'blur(30px)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderTop: '1px solid rgba(255, 255, 255, 0.15)',
                borderRadius: '32px',
                padding: '8px 12px',
                display: 'flex',
                gap: '4px',
                boxShadow: '0 20px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1)',
                maxWidth: 'calc(100vw - 40px)', // Ensure it doesn't hit screen edges
                overflowX: 'auto',
                scrollbarWidth: 'none', // Hide scrollbar for Chrome/Safari logic below
            }}
            className="no-scrollbar"
        >
            {navItems.map((item) => {
                const isActive = pathname === item.path;
                const isAdminItem = item.path === '/admin';
                return (
                    <Link key={item.path} href={item.path} style={{ textDecoration: 'none' }}>
                        <motion.div
                            whileHover={{ scale: 1.05, background: isAdminItem ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.1)' }}
                            whileTap={{ scale: 0.95 }}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                padding: isActive ? '12px 24px' : '12px 20px',
                                borderRadius: '100px',
                                background: isActive
                                    ? (isAdminItem ? 'rgba(239,68,68,0.25)' : 'var(--accent)')
                                    : 'transparent',
                                border: isAdminItem ? '1px solid rgba(239,68,68,0.4)' : 'none',
                                color: isActive ? '#fff' : isAdminItem ? '#f87171' : 'rgba(255,255,255,0.5)',
                                cursor: 'pointer',
                                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                                position: 'relative',
                            }}
                        >
                            {/* Pulsing red dot for admin item */}
                            {isAdminItem && (
                                <span style={{
                                    position: 'absolute', top: '6px', right: '6px',
                                    width: '6px', height: '6px', borderRadius: '50%',
                                    background: '#ef4444',
                                    boxShadow: '0 0 8px #ef4444',
                                    animation: 'pulse 2s infinite',
                                }} />
                            )}
                            <span style={{
                                fontSize: isActive ? '1.1rem' : '1.3rem', // Balance size on mobile
                                filter: isActive ? 'drop-shadow(0 0 10px rgba(255,255,255,0.5))' : 'none',
                                flexShrink: 0
                            }}>{item.icon}</span>
                            {isActive && (
                                <span style={{
                                    fontSize: '0.8rem', fontWeight: 800,
                                    textTransform: 'uppercase', letterSpacing: '1px',
                                }}>
                                    {item.label}
                                </span>
                            )}
                        </motion.div>
                    </Link>
                );
            })}
        </motion.div>
    );
}
