import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';

export async function PATCH(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session || !session.userId) return NextResponse.json({ error: 'Invalid Session' }, { status: 401 });

        const { subjectId, baseAttended, baseTotal } = await req.json();

        if (!subjectId || baseAttended === undefined || baseTotal === undefined) {
            return NextResponse.json({ error: 'Missing fields: subjectId, baseAttended, baseTotal are required.' }, { status: 400 });
        }

        if (baseAttended < 0 || baseTotal < 0) {
            return NextResponse.json({ error: 'Values cannot be negative.' }, { status: 400 });
        }

        // Security: verify the subject belongs to the authenticated user
        const subject = await prisma.subject.findFirst({
            where: { id: subjectId, userId: session.userId as string },
        });

        if (!subject) {
            return NextResponse.json({ error: 'Subject not found or unauthorized.' }, { status: 403 });
        }

        // Reset base stats AND wipe all auto-generated absence records so recalculation is clean
        // Set trackingStartDate to TOMORROW so today's classes don't inflate the user-entered base values
        const tomorrow = new Date();
        tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
        tomorrow.setUTCHours(0, 0, 0, 0);

        await prisma.$transaction([
            // Delete all auto-marked records so the new base values become the source of truth
            prisma.absenceRecord.deleteMany({
                where: {
                    subjectId,
                    notes: 'Auto-marked',
                },
            }),
            // Set new base values; trackingStartDate = tomorrow so today's count isn't re-added
            prisma.subject.update({
                where: { id: subjectId },
                data: {
                    baseAttended: baseAttended,
                    baseTotal: baseTotal,
                    trackingStartDate: tomorrow,
                },
            }),
        ]);

        return NextResponse.json({ success: true, message: 'Attendance recalibrated successfully.' });
    } catch (error) {
        console.error('Error recalibrating:', error);
        return NextResponse.json({ error: 'Failed to recalibrate attendance.' }, { status: 500 });
    }
}
