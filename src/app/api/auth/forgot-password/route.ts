import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { sendPasswordResetEmail } from '@/lib/email';
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: Request) {
    try {
        const { identifier } = await req.json();

        if (!identifier) {
            return NextResponse.json({ error: 'Missing Student ID or Email' }, { status: 400 });
        }

        const user = await prisma.user.findFirst({
            where: {
                OR: [
                    { studentId: identifier },
                    { email: identifier }
                ]
            }
        });

        // Always return success even if user not found to prevent user-enumeration attacks
        if (!user) {
            return NextResponse.json({ success: true, message: 'If an account exists, a reset email was sent.' });
        }

        const token = uuidv4();
        const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

        await prisma.user.update({
            where: { id: user.id },
            data: {
                resetToken: token,
                resetTokenExpiry: expiry
            }
        });

        const safeEmail = user.email || `${user.studentId}@university.edu`;
        await sendPasswordResetEmail(safeEmail, user.name, token);

        return NextResponse.json({ success: true, message: 'If an account exists, a reset email was sent.' });
    } catch (err: any) {
        console.error('Forgot password error:', err);
        return NextResponse.json({ error: 'Failed to process forgot password request', details: err?.message }, { status: 500 });
    }
}
