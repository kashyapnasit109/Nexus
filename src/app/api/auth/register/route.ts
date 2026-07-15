import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signToken } from '@/lib/jwt';
import { cookies } from 'next/headers';
import { sendAdminNotification } from '@/lib/email';

export async function POST(req: Request) {
    try {
        const { name, studentId, email, batch, password } = await req.json();

        if (!name || !studentId || !email || !password) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        // Check if user exists
        const existing = await prisma.user.findUnique({
            where: { studentId }
        });

        if (existing) {
            return NextResponse.json({ error: 'Student ID already registered' }, { status: 409 });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const user = await prisma.user.create({
            data: {
                name,
                email: email, // Use the user-provided unified email
                studentId,
                password: hashedPassword,
                batch
            }
        });

        // Notify Admin
        try {
            await sendAdminNotification('REGISTRATION', {
                name: user.name,
                email: user.email,
                studentId: user.studentId,
                batch: user.batch
            });
        } catch (e) { console.error('Admin notify failed:', e); }

        // Create session token
        const token = await signToken({ userId: user.id, studentId: user.studentId });

        // Set secure cookie
        const cookieStore = await cookies();
        cookieStore.set('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 60 * 60 * 24 * 7, // 1 week
            path: '/'
        });

        return NextResponse.json({ success: true, user: { name: user.name, studentId: user.studentId } });
    } catch (err: any) {
        console.error('Registration error:', err);
        return NextResponse.json({ error: 'Failed to register internal error', details: err?.message, stack: err?.stack }, { status: 500 });
    }
}
