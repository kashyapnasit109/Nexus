import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';

export async function PUT(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session || !session.userId) return NextResponse.json({ error: 'Invalid Session' }, { status: 401 });

        const { subjectId, schedules } = await req.json();

        if (!subjectId || !schedules || !Array.isArray(schedules)) {
            return NextResponse.json({ error: 'subjectId and schedules[] are required.' }, { status: 400 });
        }

        // Validate schedules
        for (const s of schedules) {
            if (s.dayOfWeek < 0 || s.dayOfWeek > 6) {
                return NextResponse.json({ error: `Invalid dayOfWeek: ${s.dayOfWeek}` }, { status: 400 });
            }
            if (!s.lecturesCount || s.lecturesCount < 1) {
                return NextResponse.json({ error: 'lecturesCount must be at least 1.' }, { status: 400 });
            }
        }

        // Security: verify subject belongs to this user
        const subject = await prisma.subject.findFirst({
            where: { id: subjectId, userId: session.userId as string },
        });
        if (!subject) return NextResponse.json({ error: 'Subject not found or unauthorized.' }, { status: 403 });

        // Compute tomorrow midnight UTC — new schedule starts auto-marking from tomorrow
        const tomorrow = new Date();
        tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
        tomorrow.setUTCHours(0, 0, 0, 0);

        // Atomic: delete old schedules, create new ones, reset trackingStartDate, wipe future auto-marks
        await prisma.$transaction([
            // Remove all old schedules for this subject
            prisma.schedule.deleteMany({ where: { subjectId } }),

            // Wipe all Auto-marked records from tomorrow onwards (past records stay valid)
            prisma.absenceRecord.deleteMany({
                where: {
                    subjectId,
                    notes: 'Auto-marked',
                    date: { gte: tomorrow },
                },
            }),

            // Create new schedule rows
            prisma.schedule.createMany({
                data: schedules.map((s: { dayOfWeek: number; lecturesCount: number; order?: number }) => ({
                    subjectId,
                    dayOfWeek: s.dayOfWeek,
                    lecturesCount: s.lecturesCount,
                    order: s.order || 0
                })),
            }),

            // Reset trackingStartDate to tomorrow so new schedule syncs from here
            prisma.subject.update({
                where: { id: subjectId },
                data: { trackingStartDate: tomorrow },
            }),
        ]);

        return NextResponse.json({ success: true, message: 'Schedule updated. Auto-marking will apply from tomorrow.' });
    } catch (error) {
        console.error('Error updating schedule:', error);
        return NextResponse.json({ error: 'Failed to update schedule.' }, { status: 500 });
    }
}
