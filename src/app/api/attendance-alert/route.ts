import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';
import prisma from '@/lib/prisma';
import { sendAttendanceAlert } from '@/lib/email';

export const maxDuration = 60;

export async function POST(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        const session = await verifyToken(token);
        if (!session?.userId) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

        // Fetch user + all subjects
        const user = await prisma.user.findUnique({ where: { id: session.userId as string } });
        if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

        const subjects = await prisma.subject.findMany({
            where: { userId: session.userId as string },
            include: { absences: true },
        });

        if (subjects.length === 0) {
            return NextResponse.json({ sent: false, reason: 'No subjects configured' });
        }

        // Calculate per-subject attendance
        const subjectStats = subjects.map(sub => {
            const missedFromAbsences = sub.absences.reduce((sum, a) => sum + a.lecturesMissed, 0);
            const attended = Math.max(0, sub.baseAttended - missedFromAbsences);
            const total = sub.baseTotal;
            const pct = total > 0 ? (attended / total) * 100 : 100;
            return { name: sub.name, code: sub.code, type: sub.type, attended, total, pct };
        });

        // Global aggregate
        const globalAttended = subjectStats.reduce((s, x) => s + x.attended, 0);
        const globalTotal = subjectStats.reduce((s, x) => s + x.total, 0);
        const globalPct = globalTotal > 0 ? (globalAttended / globalTotal) * 100 : 100;

        // Subjects below 70%
        const dangerSubjects = subjectStats.filter(s => s.pct < 70 && s.total > 0);

        const shouldAlert = globalPct < 75 || dangerSubjects.length > 0;

        if (!shouldAlert) {
            return NextResponse.json({ sent: false, reason: 'All attendance within safe range', globalPct: globalPct.toFixed(1) });
        }

        await sendAttendanceAlert(user.email, user.name, {
            globalPct, globalAttended, globalTotal, dangerSubjects,
        });

        return NextResponse.json({
            sent: true,
            globalPct: globalPct.toFixed(1),
            dangerCount: dangerSubjects.length,
            message: `Alert sent to ${user.email}`,
        });
    } catch (err: any) {
        console.error('[attendance-alert]', err);
        return NextResponse.json({ error: err.message || 'Failed to send alert' }, { status: 500 });
    }
}
