import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';

// PATCH /api/admin/feedback/[id] — update status
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        await requireAdmin();
        const { id } = await params;
        const { status } = await req.json();

        if (!['READ', 'UNREAD', 'RESOLVED'].includes(status)) {
            return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
        }

        const updated = await prisma.feedback.update({
            where: { id },
            data: { status },
        });

        return NextResponse.json({ success: true, feedback: updated });
    } catch (err: any) {
        if (err.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        if (err.message === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

// DELETE /api/admin/feedback/[id]
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        await requireAdmin();
        const { id } = await params;
        await prisma.feedback.delete({ where: { id } });
        return NextResponse.json({ success: true });
    } catch (err: any) {
        if (err.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        if (err.message === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}
