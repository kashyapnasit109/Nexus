import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';

export async function POST() {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session || !session.userId) return NextResponse.json({ error: 'Invalid Session' }, { status: 401 });

        // Update user to setupComplete
        await prisma.user.update({
            where: { id: session.userId as string },
            data: { setupComplete: true }
        });

        // Update all subjects trackingStartDate to NOW
        // This ensures auto-marking starts from the moment setup is finished
        const now = new Date();
        await prisma.subject.updateMany({
            where: { userId: session.userId as string },
            data: { trackingStartDate: now }
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error completing setup:', error);
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}
