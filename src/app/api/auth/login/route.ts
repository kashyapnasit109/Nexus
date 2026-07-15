import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signToken } from '@/lib/jwt';
import { cookies } from 'next/headers';
import { sendAdminNotification } from '@/lib/email';

export async function POST(req: Request) {
    try {
        const { studentId, password } = await req.json();

        if (!studentId || !password) {
            return NextResponse.json({ error: 'Missing credentials' }, { status: 400 });
        }

        const user = await prisma.user.findFirst({
            where: {
                OR: [
                    { studentId },
                    { email: studentId }
                ]
            }
        });

        if (!user) {
            return NextResponse.json({ error: 'Invalid credentials. Check your Student ID or Email.' }, { status: 401 });
        }

        const isValid = await bcrypt.compare(password, user.password);

        if (!isValid) {
            if (user.googleId) {
                return NextResponse.json({
                    isGoogleAccount: true,
                    email: user.email,
                }, { status: 200 });
            }
            return NextResponse.json({ error: 'Invalid Student ID or Password.' }, { status: 401 });
        }

        const token = await signToken({ userId: user.id, studentId: user.studentId });

        const cookieStore = await cookies();
        cookieStore.set('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 60 * 60 * 24 * 7,
            path: '/'
        });

        // Notify Admin
        try {
            await sendAdminNotification('LOGIN', {
                name: user.name,
                email: user.email,
                studentId: user.studentId
            });
        } catch (e) { console.error('Admin notify failed:', e); }

        return NextResponse.json({ success: true, user: { name: user.name, studentId: user.studentId } });
    } catch (err: any) {
        console.error('Login error:', err);
        return NextResponse.json({ error: 'Failed to login internal error', details: err?.message, stack: err?.stack }, { status: 500 });
    }
}
