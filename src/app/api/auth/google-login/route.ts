import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { signToken } from '@/lib/jwt';
import { cookies } from 'next/headers';
import { OAuth2Client } from 'google-auth-library';
import { sendWelcomeEmail } from '@/lib/email';
import bcrypt from 'bcryptjs';

// Public OAuth client ID — safe to hardcode (designed to be embedded in client-side code)
const GOOGLE_CLIENT_ID = '724129530943-9s1sl6in4oqivu5rffbt8p2mvtve6si9.apps.googleusercontent.com';
const client = new OAuth2Client(GOOGLE_CLIENT_ID);

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { idToken, accessToken, email: directEmail, sub: directSub, name: directName } = body;

        if (!idToken) {
            return NextResponse.json({ error: 'Missing required tokens' }, { status: 400 });
        }

        let email: string;
        let googleId: string;
        let name: string;

        if (accessToken && directEmail && directSub) {
            // Called from useGoogleLogin implicit flow — user info fetched client-side
            email = directEmail;
            googleId = directSub;
            name = directName || 'Student';
        } else {
            // Standard ID token (credential) flow — verify with google-auth-library
            const ticket = await client.verifyIdToken({
                idToken,
                audience: GOOGLE_CLIENT_ID,
            });
            const payload = ticket.getPayload();
            if (!payload || !payload.email) {
                return NextResponse.json({ error: 'Invalid Google Token' }, { status: 401 });
            }
            email = payload.email;
            googleId = payload.sub;
            name = payload.name || 'Student';
        }

        // Find user by email (as googleId might not have been linked if they registered manually initially,
        // but let's check by email or googleId)
        let user = await prisma.user.findFirst({
            where: {
                OR: [
                    { googleId },
                    { email: email }
                ]
            }
        });

        let isNewUser = false;

        if (!user) {
            // Auto Register!
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(googleId + Date.now().toString(), salt);

            user = await prisma.user.create({
                data: {
                    name,
                    email,
                    studentId: `PENDING_${googleId.substring(0, 6)}_${Date.now().toString().slice(-4)}`,
                    password: hashedPassword,
                    batch: 'PENDING',
                    googleId
                }
            });

            isNewUser = true;
            sendWelcomeEmail(email, name).catch(e => console.error('Failed to send welcome email', e));
        } else if (!user.googleId) {
            // Auto-link Google ID if they logged in with Google but it wasn't linked yet
            user = await prisma.user.update({
                where: { id: user.id },
                data: { googleId }
            });
        }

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

        return NextResponse.json({ success: true, isNew: isNewUser, user: { name: user.name, studentId: user.studentId } });
    } catch (err: any) {
        console.error('Google Login error:', err);
        return NextResponse.json({ error: 'Failed to complete Google Login', details: err?.message, stack: err?.stack }, { status: 500 });
    }
}
