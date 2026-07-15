import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';

interface SubjectInput {
    name: string;
    code: string;
    type: string; // "LECTURE" | "LAB"
    attended: number;
    total: number;
}

interface ScheduleEntry {
    subjectName: string;
    subjectCode?: string;
    subjectType: string;
    dayOfWeek: number;
    periodsCount: number;
}

export async function POST(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session?.userId) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

        const userId = session.userId as string;
        const { subjects, scheduleEntries, replaceExisting = false } = await req.json();

        if (!Array.isArray(subjects) || subjects.length === 0) {
            return NextResponse.json({ error: 'subjects array is required' }, { status: 400 });
        }

        // Calculate tomorrow midnight for trackingStartDate
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);

        // Build a map of subjectKey → DB id after creation
        const subjectKeyToId = new Map<string, string>();

        await prisma.$transaction(async (tx) => {
            // Optionally clear existing subjects
            if (replaceExisting) {
                await tx.subject.deleteMany({ where: { userId } });
            }

            // Create each subject
            for (const sub of subjects as SubjectInput[]) {
                const key = `${sub.name.toLowerCase().trim()}__${sub.type}`;

                // Check if already exists (skip if not replacing)
                const existing = await tx.subject.findFirst({
                    where: { userId, name: { equals: sub.name.trim(), mode: 'insensitive' }, type: sub.type },
                });

                let subjectId: string;
                if (existing) {
                    // Update base attendance
                    const updated = await tx.subject.update({
                        where: { id: existing.id },
                        data: {
                            baseAttended: sub.attended,
                            baseTotal: sub.total,
                            trackingStartDate: tomorrow,
                        },
                    });
                    subjectId = updated.id;
                } else {
                    // Generate a code if not provided
                    const code = sub.code?.trim() ||
                        sub.name.split(' ').map((w: string) => w[0]).join('').toUpperCase().substring(0, 6);

                    const created = await tx.subject.create({
                        data: {
                            name: sub.name.trim(),
                            code,
                            userId,
                            type: sub.type === 'LAB' ? 'LAB' : 'LECTURE',
                            baseAttended: sub.attended,
                            baseTotal: sub.total,
                            trackingStartDate: tomorrow,
                        },
                    });
                    subjectId = created.id;
                }
                subjectKeyToId.set(key, subjectId);
            }

            // Create schedules if provided
            if (Array.isArray(scheduleEntries) && scheduleEntries.length > 0) {
                for (const entry of scheduleEntries as ScheduleEntry[]) {
                    const key = `${entry.subjectName.toLowerCase().trim()}__${entry.subjectType}`;
                    const subjectId = subjectKeyToId.get(key);
                    if (!subjectId) continue; // Skip if subject not found

                    // Remove old schedules for this subject
                    await tx.schedule.deleteMany({ where: { subjectId } });

                    // Create schedule entry
                    await tx.schedule.create({
                        data: {
                            subjectId,
                            dayOfWeek: entry.dayOfWeek,
                            lecturesCount: entry.periodsCount || 1,
                        },
                    });
                }
            }
        });

        return NextResponse.json({
            success: true,
            subjectCount: subjects.length,
            scheduleCount: scheduleEntries?.length || 0,
            message: 'Setup complete. Auto-hydration begins from tomorrow.',
        });
    } catch (err: any) {
        console.error('Bulk create error:', err);
        return NextResponse.json({ error: 'Setup failed', details: err.message }, { status: 500 });
    }
}
