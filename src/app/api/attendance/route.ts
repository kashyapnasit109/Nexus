import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';
import { sendAttendanceAlert } from '@/lib/email';

export async function GET() {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session || !session.userId) return NextResponse.json({ error: 'Invalid Session' }, { status: 401 });

        const user = await prisma.user.findUnique({
            where: { id: session.userId as string }
        });
        if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

        let subjects = await prisma.subject.findMany({
            where: { userId: user.id },
            include: {
                schedules: true,
                absences: true,
            },
        });

        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];
        const todayDate = new Date(todayStr);

        let needsRefetch = false;

        // Phase 1: Intelligent Hydration
        for (const subject of subjects) {
            const existingDates = new Set(subject.absences.map(a => new Date(a.date).toISOString().split('T')[0]));

            const recordsToCreate = [];
            let currentDate = new Date(subject.trackingStartDate);

            // Normalize to midnight UTC for uniform comparison
            currentDate = new Date(currentDate.toISOString().split('T')[0]);

            while (currentDate <= todayDate) {
                const dateStr = currentDate.toISOString().split('T')[0];

                if (!existingDates.has(dateStr)) {
                    const dayOfWeek = currentDate.getUTCDay(); // Get day of week
                    const schedule = subject.schedules.find(s => s.dayOfWeek === dayOfWeek);

                    if (schedule) {
                        recordsToCreate.push({
                            subjectId: subject.id,
                            date: new Date(currentDate),
                            type: 'PRESENT',
                            lecturesMissed: schedule.lecturesCount,
                            notes: 'Auto-marked'
                        });
                    }
                }
                currentDate.setUTCDate(currentDate.getUTCDate() + 1);
            }

            if (recordsToCreate.length > 0) {
                await prisma.absenceRecord.createMany({ data: recordsToCreate });
                needsRefetch = true;
            }
        }

        // Phase 2: Refetch if hydrated
        if (needsRefetch) {
            subjects = await prisma.subject.findMany({
                where: { userId: user.id },
                include: {
                    schedules: true,
                    absences: true,
                },
            });
        }

        // Phase 3: Calculate
        const result = subjects.map((subject) => {
            let totalExpected = subject.baseTotal;
            let totalAttended = subject.baseAttended;
            let totalAbsentLectures = 0;

            subject.absences.forEach(record => {
                if (record.type === 'PRESENT') {
                    totalExpected += record.lecturesMissed;
                    totalAttended += record.lecturesMissed;
                } else if (record.type === 'ABSENT') {
                    totalExpected += record.lecturesMissed;
                    totalAbsentLectures += record.lecturesMissed;
                } else if (record.type === 'LEAVE') {
                    // LEAVE = Approved Event/Medical. Count as Attended & Expected (effectively 100% for that class).
                    totalExpected += record.lecturesMissed;
                    totalAttended += record.lecturesMissed;
                } else if (record.type === 'HOLIDAY') {
                    // HOLIDAY means the class was expected by the schedule but was globally overridden.
                    // It does not count towards total expected or attended. It's essentially wiped from the tracking.
                }
            });

            totalExpected = Math.max(0, totalExpected);
            totalAttended = Math.max(0, totalAttended);

            const percentage = totalExpected === 0 ? 100 : (totalAttended / totalExpected) * 100;
            const required = 70.0;
            let exactClassesNeededToReachTarget = 0;
            let safeBunksRemaining = 0;

            if (percentage < required) {
                // How many consecutive PRESENT days needed to pull it up to `required`%
                // (Attended + X) / (TotalExpected + X) = targetRatio
                const targetRatio = required / 100;
                exactClassesNeededToReachTarget = Math.ceil((targetRatio * totalExpected - totalAttended) / (1 - targetRatio));
            } else {
                // How many consecutive ABSENT days can be taken before dropping below `required`%
                // Attended / (TotalExpected + Y) = targetRatio
                const targetRatio = required / 100;
                safeBunksRemaining = Math.floor((totalAttended / targetRatio) - totalExpected);
            }

            return {
                id: subject.id,
                name: subject.name,
                code: subject.code,
                type: subject.type,
                requiredOverall: required,
                baseTotal: subject.baseTotal,
                baseAttended: subject.baseAttended,
                totalExpected,
                attended: totalAttended,
                totalAbsentLectures,
                percentage,
                safeBunksRemaining: Math.max(0, safeBunksRemaining),
                exactClassesNeededToReachTarget: Math.max(0, exactClassesNeededToReachTarget)
            };
        });

        // Intelligence Injection: Recovery Days Calculation
        const schedulesArray = subjects.flatMap(s => s.schedules.map(sch => ({
            subjectId: s.id,
            dayOfWeek: sch.dayOfWeek,
            lecturesCount: sch.lecturesCount,
            type: s.type // Include type for filtering
        })));

        const globalRequired = 75.0;

        // GLOBAL TRAJECTORY: Strictly Lectures Only
        const lectureResults = result.filter(r => r.type === 'LECTURE');
        let globalTotalExpected = lectureResults.reduce((acc, curr) => acc + curr.totalExpected, 0);
        let globalTotalAttended = lectureResults.reduce((acc, curr) => acc + curr.attended, 0);
        let globalPercentage = globalTotalExpected === 0 ? 100 : (globalTotalAttended / globalTotalExpected) * 100;

        let recoveryDaysNeeded = 0;
        let recoveryLecturesNeeded = 0;

        if (globalPercentage < globalRequired) {
            let tempTotalExpected = globalTotalExpected;
            let tempTotalAttended = globalTotalAttended;
            let currentSimDate = new Date();

            // Limit simulation to 60 days to prevent infinite loops
            for (let i = 1; i <= 60; i++) {
                currentSimDate.setDate(currentSimDate.getDate() + 1);
                const dayOfWeek = currentSimDate.getDay();
                // Filter schedules for LECTURE type only in simulation
                const daySlots = schedulesArray.filter(s => s.dayOfWeek === dayOfWeek && s.type === 'LECTURE');

                if (daySlots.length > 0) {
                    const dayLectures = daySlots.reduce((acc, curr) => acc + curr.lecturesCount, 0);
                    tempTotalExpected += dayLectures;
                    tempTotalAttended += dayLectures;
                    recoveryLecturesNeeded += dayLectures;
                    recoveryDaysNeeded++;

                    if ((tempTotalAttended / tempTotalExpected) * 100 >= globalRequired) {
                        break;
                    }
                }
            }
        }

        // Automated Sarcastic Intelligence Trigger
        if (globalPercentage < 75) {
            const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
            const userAny = user as any;
            if (!userAny.lastAlertSentAt || userAny.lastAlertSentAt < twentyFourHoursAgo) {
                const dangerSubjects = result
                    .filter(s => s.percentage < 70)
                    .map(s => ({
                        name: s.name,
                        code: s.code,
                        type: s.type,
                        pct: s.percentage,
                        attended: s.attended,
                        total: s.totalExpected
                    }));

                sendAttendanceAlert(user.email, user.name, {
                    globalPct: globalPercentage,
                    globalAttended: globalTotalAttended,
                    globalTotal: globalTotalExpected,
                    dangerSubjects
                }).catch(err => console.error('Auto-alert failed:', err));

                await prisma.user.update({
                    where: { id: user.id },
                    data: { lastAlertSentAt: new Date() } as any
                });
            }
        }

        return NextResponse.json({
            user: { name: user.name, batch: user.batch, studentId: user.studentId },
            attendance: result,
            stats: {
                globalPercentage,
                recoveryDaysNeeded,
                recoveryLecturesNeeded,
                isDangerZone: globalPercentage < 75
            },
            schedules: schedulesArray
        });
    } catch (error: any) {
        console.error('Error calculating attendance API:', error);
        return NextResponse.json({ error: 'Failed', details: error.message }, { status: 500 });
    }
}
