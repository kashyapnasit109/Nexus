export interface SubjectStats {
    id: string;
    name: string;
    code: string;
    type: string;
    attended: number;
    total: number;
    pct: number;
}

export interface ScheduleSlot {
    subjectId: string;
    dayOfWeek: number;
    lecturesCount: number;
}

export interface BunkSuggestion {
    dayOfWeek: number;
    dayName: string;
    utilityScore: number; // 0 (Worst to bunk) to 100 (Best to bunk)
    subjects: string[];
    riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
    reason: string;
    trajectoryImpact: number; // Percentage drop if bunked
    logicDescription: string;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function calculateBunkIntelligence(subjects: SubjectStats[], schedules: ScheduleSlot[]): BunkSuggestion[] {
    const suggestions: BunkSuggestion[] = [];

    // GLOBAL TRAJECTORY: Strictly Lectures Only
    const lectureSubjects = subjects.filter(s => s.type === 'LECTURE');
    const totalAttended = lectureSubjects.reduce((sum, s) => sum + s.attended, 0);
    const totalExpected = lectureSubjects.reduce((sum, s) => sum + s.total, 0);
    const currentGlobalPct = totalExpected === 0 ? 100 : (totalAttended / totalExpected) * 100;

    // Weights: Bunking a subject with < 75% is high risk. 
    // Bunking a subject with < 70% is CRITICAL risk.
    const subjectWeights = new Map<string, number>();
    subjects.forEach(sub => {
        let weight = 1; // Base weight
        if (sub.pct < 70) weight = 5; // Very risky to miss
        else if (sub.pct < 75) weight = 3; // Risky
        else if (sub.pct > 85) weight = 0.5; // Relatively safe
        subjectWeights.set(sub.id, weight);
    });

    // Calculate total weight per day
    for (let day = 1; day <= 6; day++) { // Mon to Sat
        const daySlots = schedules.filter(s => s.dayOfWeek === day);
        if (daySlots.length === 0) continue;

        let totalWeight = 0;
        let dayLecturesCount = 0;
        const daySubjectNames: string[] = [];

        daySlots.forEach(slot => {
            const weight = subjectWeights.get(slot.subjectId) || 1;
            totalWeight += weight * slot.lecturesCount;
            dayLecturesCount += slot.lecturesCount;

            const sub = subjects.find(s => s.id === slot.subjectId);
            if (sub && !daySubjectNames.includes(sub.name)) {
                daySubjectNames.push(sub.name);
            }
        });

        // Trajectory Impact: How much global % drops if we miss these lectures
        const projectedExpected = totalExpected + 0; // expected doesn't change if we already factored them in, but if they are upcoming:
        // Actually, if we miss them, attended doesn't increase but totalExpected does.
        // The API returns totalExpected as what has ALREADY passed.
        // Let's assume these are upcoming lectures NOT yet in the DB.
        const impactExpected = totalExpected + dayLecturesCount;
        const impactPct = (totalAttended / impactExpected) * 100;
        const trajectoryImpact = Math.max(0, currentGlobalPct - impactPct);

        // Utility score: Inverse of total weight. 
        const utilityScore = Math.max(0, Math.min(100, 100 - (totalWeight * 8.5)));

        let riskLevel: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
        if (utilityScore < 40) riskLevel = 'HIGH';
        else if (utilityScore < 70) riskLevel = 'MEDIUM';

        let reason = "";
        let logicDescription = `Base Logic: ${dayLecturesCount} lectures detected. `;

        if (riskLevel === 'HIGH') {
            reason = `Critical density. Missing this vector will drop your trajectory by ~${trajectoryImpact.toFixed(2)}%.`;
            logicDescription += `High penalty applied due to subjects below threshold (${daySubjectNames.filter(n => {
                const s = subjects.find(sub => sub.name === n);
                return s && s.pct < 75;
            }).join(', ')}).`;
        } else if (riskLevel === 'MEDIUM') {
            reason = `Balanced risk. Expected trajectory pull-back: ${trajectoryImpact.toFixed(2)}%.`;
            logicDescription += `Standard weights applied across ${daySubjectNames.length} modular units.`;
        } else {
            reason = `Optimal window. Minor trajectory shift of ${trajectoryImpact.toFixed(2)}%.`;
            logicDescription += `Positive utility gain from safe margins in all active subjects.`;
        }

        suggestions.push({
            dayOfWeek: day,
            dayName: DAY_NAMES[day],
            utilityScore,
            subjects: daySubjectNames,
            riskLevel,
            reason,
            trajectoryImpact,
            logicDescription
        });
    }

    return suggestions.sort((a, b) => a.dayOfWeek - b.dayOfWeek);
}
