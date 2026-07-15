import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';
import { sendAdminNotification } from '@/lib/email';

// POST /api/feedback — submit feedback (public, no auth required)
export async function POST(req: Request) {
    try {
        const { name, email, type, message } = await req.json();

        if (!name || !email || !message) {
            return NextResponse.json({ error: 'Name, email and message are required' }, { status: 400 });
        }

        const validTypes = ['FEEDBACK', 'COMPLAINT', 'QUERY', 'BUG'];
        const feedbackType = validTypes.includes(type) ? type : 'FEEDBACK';

        // Try to link to logged-in user if available
        let userId: string | null = null;
        try {
            const cookieStore = await cookies();
            const token = cookieStore.get('token')?.value;
            if (token) {
                const session = await verifyToken(token);
                if (session?.userId) userId = session.userId as string;
            }
        } catch { /* Not logged in — submit anonymously */ }

        const feedback = await prisma.feedback.create({
            data: {
                name: name.trim(),
                email: email.trim().toLowerCase(),
                type: feedbackType,
                message: message.trim(),
                userId,
            },
        });

        // Notify Admin
        try {
            await sendAdminNotification('FEEDBACK', {
                name: feedback.name,
                email: feedback.email,
                type: feedback.type,
                message: feedback.message
            });
        } catch (e) { console.error('Admin notify failed:', e); }

        return NextResponse.json({ success: true, id: feedback.id });
    } catch (err: any) {
        console.error('Feedback submission error:', err);
        return NextResponse.json({ error: 'Failed to submit feedback' }, { status: 500 });
    }
}
