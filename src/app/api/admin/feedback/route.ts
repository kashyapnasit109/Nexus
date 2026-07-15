import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';

// GET /api/admin/feedback — list all feedback
export async function GET(req: Request) {
    try {
        await requireAdmin();
        const { searchParams } = new URL(req.url);
        const status = searchParams.get('status');

        const feedback = await prisma.feedback.findMany({
            where: status ? { status } : undefined,
            orderBy: { createdAt: 'desc' },
            include: { user: { select: { name: true, studentId: true } } },
        });

        return NextResponse.json(feedback);
    } catch (err: any) {
        if (err.message === 'UNAUTHORIZED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        if (err.message === 'FORBIDDEN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}
