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

        // Maps for resolving schedule entries → subject DB id (by name, code, and normalized name)
        const normType = (t: string) => (t === 'LAB' ? 'LAB' : 'LECTURE');
        const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
        const subjectKeyToId = new Map<string, string>();   // "name(lower,trim)__TYPE"
        const subjectCodeToId = new Map<string, string>();  // "code(lower,trim)__TYPE"
        const subjectNormToId = new Map<string, string>();  // "normalizedName__TYPE"

        await prisma.$transaction(async (tx) => {
            // Optionally clear existing subjects (cascades to their schedules)
            if (replaceExisting) {
                await tx.subject.deleteMany({ where: { userId } });
            }

            // Create/update each subject
            for (const sub of subjects as SubjectInput[]) {
                const type = normType(sub.type);

                // Check if already exists (update in place if not replacing)
                const existing = await tx.subject.findFirst({
                    where: { userId, name: { equals: sub.name.trim(), mode: 'insensitive' }, type },
                });

                let subjectId: string;
                let finalCode: string;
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
                    finalCode = existing.code;
                } else {
                    // Generate a code if not provided
                    finalCode = sub.code?.trim() ||
                        sub.name.split(' ').map((w: string) => w[0]).join('').toUpperCase().substring(0, 6);

                    const created = await tx.subject.create({
                        data: {
                            name: sub.name.trim(),
                            code: finalCode,
                            userId,
                            type,
                            baseAttended: sub.attended,
                            baseTotal: sub.total,
                            trackingStartDate: tomorrow,
                        },
                    });
                    subjectId = created.id;
                }

                // Register lookups so schedule entries can resolve back to this subject
                subjectKeyToId.set(`${sub.name.toLowerCase().trim()}__${type}`, subjectId);
                subjectNormToId.set(`${normName(sub.name)}__${type}`, subjectId);
                if (finalCode) subjectCodeToId.set(`${finalCode.toLowerCase().trim()}__${type}`, subjectId);
            }

            // ── Rebuild weekly schedule ──────────────────────────────────────────────
            // FIX: previously this loop ran deleteMany({subjectId}) + create() PER entry, so a
            // subject meeting on multiple days collapsed to only its LAST day. Now we aggregate
            // periodsCount per (subject, day), delete once per subject, then createMany.
            if (Array.isArray(scheduleEntries) && scheduleEntries.length > 0) {
                // subjectId → (dayOfWeek → summed lecturesCount)
                const bySubjectDay = new Map<string, Map<number, number>>();

                for (const entry of scheduleEntries as ScheduleEntry[]) {
                    const type = normType(entry.subjectType);
                    const nameKey = `${entry.subjectName.toLowerCase().trim()}__${type}`;
                    const codeKey = entry.subjectCode ? `${entry.subjectCode.toLowerCase().trim()}__${type}` : '';
                    const normKey = `${normName(entry.subjectName)}__${type}`;

                    // Resolve subject: exact name → course code → normalized name
                    const subjectId =
                        subjectKeyToId.get(nameKey) ||
                        (codeKey ? subjectCodeToId.get(codeKey) : undefined) ||
                        subjectNormToId.get(normKey);
                    if (!subjectId) continue; // No matching subject — skip silently

                    const day = Number(entry.dayOfWeek);
                    if (!Number.isInteger(day) || day < 0 || day > 6) continue;

                    const count = Math.max(1, Number(entry.periodsCount) || 1);
                    if (!bySubjectDay.has(subjectId)) bySubjectDay.set(subjectId, new Map());
                    const dayMap = bySubjectDay.get(subjectId)!;
                    dayMap.set(day, (dayMap.get(day) || 0) + count);
                }

                const affectedSubjectIds = [...bySubjectDay.keys()];
                if (affectedSubjectIds.length > 0) {
                    // Replace schedules for all affected subjects in one shot
                    await tx.schedule.deleteMany({ where: { subjectId: { in: affectedSubjectIds } } });

                    const rows: { subjectId: string; dayOfWeek: number; lecturesCount: number }[] = [];
                    for (const [subjectId, dayMap] of bySubjectDay) {
                        for (const [dayOfWeek, lecturesCount] of dayMap) {
                            rows.push({ subjectId, dayOfWeek, lecturesCount });
                        }
                    }
                    if (rows.length > 0) await tx.schedule.createMany({ data: rows });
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
