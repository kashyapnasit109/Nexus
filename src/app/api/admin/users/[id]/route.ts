import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';

// PATCH /api/admin/users/[id]/attendance — override a subject's base attendance
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        await requireAdmin();
        const { id: userId } = await params;
        const { subjectId, baseAttended, baseTotal } = await req.json();

        if (!subjectId || baseAttended === undefined || baseTotal === undefined) {
            return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
        }

        // Verify subject belongs to this user
        const subject = await prisma.subject.findFirst({
            where: { id: subjectId, userId },
        });
        if (!subject) {
            return NextResponse.json({ error: 'Subject not found' }, { status: 404 });
        }

        const updated = await prisma.subject.update({
            where: { id: subjectId },
            data: {
                baseAttended: Math.max(0, parseInt(baseAttended)),
                baseTotal: Math.max(0, parseInt(baseTotal)),
            },
        });

        return NextResponse.json({ success: true, subject: updated });
    } catch (err: any) {
        if (err.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        if (err.message === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

// DELETE /api/admin/users/[id] — delete a user entirely
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        await requireAdmin();
        const { id: userId } = await params;

        await prisma.user.delete({ where: { id: userId } });
        return NextResponse.json({ success: true });
    } catch (err: any) {
        if (err.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        if (err.message === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}
