import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';

export async function GET(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session || !session.userId) return NextResponse.json({ error: 'Invalid Session' }, { status: 401 });

        const { searchParams } = new URL(req.url);
        const subjectId = searchParams.get('subjectId');

        // Verify the subject actually belongs to this user if subjectId is passed
        if (subjectId) {
            const subject = await prisma.subject.findFirst({
                where: { id: subjectId, userId: session.userId as string }
            });
            if (!subject) return NextResponse.json({ error: 'Unauthorized subject' }, { status: 403 });
        }

        // If no subjectId, we still strictly limit to subjects owned by user
        const subjectsOwned = await prisma.subject.findMany({
            where: { userId: session.userId as string },
            select: { id: true }
        });
        const validSubjectIds = subjectsOwned.map(s => s.id);

        const args = subjectId
            ? { subjectId, type: { not: 'PRESENT' } }
            : { subjectId: { in: validSubjectIds }, type: { not: 'PRESENT' } };

        const absences = await prisma.absenceRecord.findMany({
            where: args,
            orderBy: { date: 'desc' },
        });

        return NextResponse.json(absences);
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session || !session.userId) return NextResponse.json({ error: 'Invalid Session' }, { status: 401 });

        const { subjectId, date, type, lecturesMissed, notes } = await req.json();

        // Security check: ensure subject belongs to user
        const subject = await prisma.subject.findFirst({
            where: { id: subjectId, userId: session.userId as string }
        });
        if (!subject) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        const targetDate = new Date(date);
        // Ensure accurate UTC midnight
        targetDate.setUTCHours(0, 0, 0, 0);

        // Remove any auto-hydrated PRESENT record for this date
        const autoMark = await prisma.absenceRecord.findFirst({
            where: {
                subjectId,
                date: targetDate,
                type: 'PRESENT'
            }
        });

        if (autoMark) {
            await prisma.absenceRecord.delete({ where: { id: autoMark.id } });
        }

        const absence = await prisma.absenceRecord.create({
            data: {
                subjectId,
                date: targetDate,
                type: type || 'ABSENT',
                lecturesMissed: lecturesMissed || 1,
                notes,
            },
        });

        return NextResponse.json(absence);
    } catch (error) {
        console.error('Error creating absence:', error);
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session || !session.userId) return NextResponse.json({ error: 'Invalid Session' }, { status: 401 });

        const { searchParams } = new URL(req.url);
        const id = searchParams.get('id');

        if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

        // Security Check: Does this absence belong to a subject owned by this user?
        const absence = await prisma.absenceRecord.findUnique({
            where: { id },
            include: { subject: true }
        });

        if (!absence || absence.subject.userId !== session.userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        await prisma.absenceRecord.delete({ where: { id } });
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}
