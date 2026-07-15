import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signToken } from '@/lib/jwt';
import { cookies } from 'next/headers';
import { OAuth2Client } from 'google-auth-library';
import { sendWelcomeEmail } from '@/lib/email';

// Public OAuth client ID — safe to hardcode (designed to be embedded in client-side code)
const GOOGLE_CLIENT_ID = '724129530943-9s1sl6in4oqivu5rffbt8p2mvtve6si9.apps.googleusercontent.com';
const client = new OAuth2Client(GOOGLE_CLIENT_ID);

export async function POST(req: Request) {
    try {
        const { idToken, studentId, batch, password } = await req.json();

        if (!idToken || !studentId || !password) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        // Verify Google token
        const ticket = await client.verifyIdToken({
            idToken,
            audience: GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();

        if (!payload || !payload.email) {
            return NextResponse.json({ error: 'Invalid Google Token' }, { status: 401 });
        }

        const googleId = payload.sub;
        const email = payload.email;
        const name = payload.name || 'Student';

        // Check if student ID already registered
        const existingStudentId = await prisma.user.findUnique({
            where: { studentId }
        });

        if (existingStudentId) {
            return NextResponse.json({ error: 'Student ID already registered' }, { status: 409 });
        }

        // Check if Google ID already used
        const existingGoogleId = await prisma.user.findUnique({
            where: { googleId }
        });

        if (existingGoogleId) {
            return NextResponse.json({ error: 'Google Account already linked to another Student ID' }, { status: 409 });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const user = await prisma.user.create({
            data: {
                name,
                email,
                studentId,
                password: hashedPassword,
                batch,
                googleId
            }
        });

        // Trigger welcome email async
        sendWelcomeEmail(email, name).catch(e => console.error('Failed to send welcome email', e));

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
        console.error('Google Registration error:', err);
        return NextResponse.json({ error: 'Failed to complete Google Registration', details: err?.message, stack: err?.stack }, { status: 500 });
    }
}
