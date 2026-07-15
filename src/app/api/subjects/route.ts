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

        // If a specific subjectId is requested, return just that subject
        if (subjectId) {
            const subject = await prisma.subject.findFirst({
                where: { id: subjectId, userId: session.userId as string },
                include: { schedules: true }
            });
            if (!subject) return NextResponse.json({ error: 'Subject not found or unauthorized.' }, { status: 404 });
            return NextResponse.json([subject]); // Return as array for consistency
        }

        // Otherwise return all subjects for this user
        const subjects = await prisma.subject.findMany({
            where: { userId: session.userId as string },
            include: { schedules: true }
        });
        return NextResponse.json(subjects);
    } catch (error) {
        console.error('Error fetching subjects:', error);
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

        const { name, code, type, baseAttended, baseTotal, schedules } = await req.json();

        const trackingStartDate = new Date();

        const subject = await prisma.subject.create({
            data: {
                name,
                code: code.trim().toUpperCase(),
                userId: session.userId as string,
                type: type || 'LECTURE',
                baseAttended: baseAttended || 0,
                baseTotal: baseTotal || 0,
                trackingStartDate,
                schedules: {
                    create: schedules.map((s: any) => ({
                        dayOfWeek: s.dayOfWeek,
                        lecturesCount: s.lecturesCount,
                    }))
                }
            },
            include: { schedules: true }
        });

        return NextResponse.json(subject);
    } catch (error: any) {
        console.error('Error creating subject:', error);
        if (error.code === 'P2002') {
            return NextResponse.json({ error: 'Subject with this code and type already exists.' }, { status: 400 });
        }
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

        // Security check: Must belong to user
        const subject = await prisma.subject.findFirst({
            where: { id, userId: session.userId as string }
        });

        if (!subject) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

        await prisma.subject.delete({ where: { id } });
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}
