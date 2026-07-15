import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';

export async function GET() {
    try {
        await requireAdmin();

        const users = await prisma.user.findMany({
            orderBy: { createdAt: 'desc' },
            include: {
                subjects: {
                    include: {
                        schedules: true,
                        absences: true,
                    },
                },
            },
        });

        const result = users.map(user => {
            const subjects = user.subjects.map(subject => {
                // Compute dynamic tracked attendance
                const now = new Date();
                const trackStart = new Date(subject.trackingStartDate);
                let dynamicTotal = 0;

                subject.schedules.forEach(schedule => {
                    let d = new Date(trackStart);
                    d.setDate(d.getDate() + ((schedule.dayOfWeek - d.getDay() + 7) % 7));
                    while (d <= now) {
                        dynamicTotal += schedule.lecturesCount;
                        d.setDate(d.getDate() + 7);
                    }
                });

                const missedDynamic = subject.absences.reduce((sum, a) => sum + a.lecturesMissed, 0);
                const dynamicAttended = dynamicTotal - missedDynamic;

                const totalAttended = subject.baseAttended + dynamicAttended;
                const totalTotal = subject.baseTotal + dynamicTotal;
                const pct = totalTotal > 0 ? Math.round((totalAttended / totalTotal) * 100) : 0;

                return {
                    id: subject.id,
                    name: subject.name,
                    code: subject.code,
                    type: subject.type,
                    baseAttended: subject.baseAttended,
                    baseTotal: subject.baseTotal,
                    dynamicAttended,
                    dynamicTotal,
                    totalAttended,
                    totalTotal,
                    percentage: pct,
                };
            });

            const lectureSubs = subjects.filter(s => s.type === 'LECTURE');
            const overallPct = lectureSubs.length > 0
                ? Math.round((lectureSubs.reduce((s, sub) => s + sub.totalAttended, 0) / lectureSubs.reduce((s, sub) => s + sub.totalTotal, 0)) * 100)
                : 0;

            return {
                id: user.id,
                name: user.name,
                email: user.email,
                studentId: user.studentId,
                batch: user.batch,
                isAdmin: user.isAdmin,
                createdAt: user.createdAt,
                overallAttendance: overallPct,
                subjectCount: subjects.length,
                subjects,
            };
        });

        return NextResponse.json(result);
    } catch (err: any) {
        if (err.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        if (err.message === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        console.error(err);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}
