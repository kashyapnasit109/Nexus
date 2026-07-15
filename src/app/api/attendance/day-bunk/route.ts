import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';

export async function POST(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session || !session.userId) return NextResponse.json({ error: 'Invalid Session' }, { status: 401 });

        const { startDate, endDate, type, notes } = await req.json();

        if (!startDate || !endDate || !type) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        const start = new Date(startDate);
        const end = new Date(endDate);

        if (end < start) {
            return NextResponse.json({ error: 'End date cannot be before start date' }, { status: 400 });
        }

        const allUserSubjects = await prisma.subject.findMany({
            where: {
                userId: session.userId as string
            },
            include: {
                schedules: true,
                absences: {
                    where: {
                        date: {
                            gte: new Date(`${startDate}T00:00:00.000Z`),
                            lte: new Date(`${endDate}T23:59:59.999Z`)
                        }
                    }
                }
            }
        });

        // We will create an AbsenceRecord for each subject scheduled on any of the days in the range
        const recordsToCreate = [];
        let totalDaysProcessed = 0;

        // Iterate through each day in the date range
        let currentDate = new Date(start);
        while (currentDate <= end) {
            totalDaysProcessed++;
            const normalizedTargetStr = currentDate.toISOString().split('T')[0];
            const normalizedTargetDate = new Date(normalizedTargetStr);
            const dayOfWeek = normalizedTargetDate.getUTCDay();

            const subjectsWithScheduleToday = allUserSubjects.filter(sub =>
                sub.schedules.some(s => s.dayOfWeek === dayOfWeek)
            );

            for (const subject of subjectsWithScheduleToday) {
                // Find the specific schedule for today to know how many lectures were missed
                const todaySchedule = subject.schedules.find(s => s.dayOfWeek === dayOfWeek);

                if (todaySchedule) {
                    // Delete any existing records for this specific exact day to avoid duplication
                    if (subject.absences.length > 0) {
                        await prisma.absenceRecord.deleteMany({
                            where: {
                                subjectId: subject.id,
                                date: {
                                    gte: new Date(`${normalizedTargetStr}T00:00:00.000Z`),
                                    lte: new Date(`${normalizedTargetStr}T23:59:59.999Z`)
                                }
                            }
                        });
                    }

                    // For HOLIDAY, we just delete existing records (effectively nullifying expectations without penalizing attendance).
                    // We only create records if it's ABSENT or LEAVE.
                    if (type !== 'HOLIDAY') {
                        recordsToCreate.push({
                            subjectId: subject.id,
                            date: normalizedTargetDate,
                            type: type, // ABSENT or LEAVE
                            lecturesMissed: todaySchedule.lecturesCount,
                            notes: notes || `Batch Event: ${type}`
                        });
                    }
                }
            }

            // Move to next day
            currentDate.setDate(currentDate.getDate() + 1);
        }

        if (recordsToCreate.length > 0) {
            await prisma.absenceRecord.createMany({
                data: recordsToCreate
            });
        }

        return NextResponse.json({
            success: true,
            message: type === 'HOLIDAY'
                ? `Successfully mapped College Holiday across ${totalDaysProcessed} days.`
                : `Successfully logged ${recordsToCreate.length} specific ${type} events.`,
            recordsCreated: recordsToCreate.length
        });

    } catch (err: any) {
        console.error('Error logging full day event:', err);
        return NextResponse.json({ error: 'Failed to process full day bunk', details: err?.message }, { status: 500 });
    }
}
