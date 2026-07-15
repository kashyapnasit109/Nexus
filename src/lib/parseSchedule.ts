/**
 * parseSchedule.ts
 * Parses OCR text from a college timetable image.
 * Handles grid-style timetables with optional batch sub-columns.
 */

export interface ParsedSlot {
    subjectName: string;
    dayOfWeek: number; // 1=Mon...6=Sat
    type: 'LECTURE' | 'LAB';
    periodsCount: number;
}

const DAY_MAP: Record<string, number> = {
    MON: 1, MONDAY: 1,
    TUE: 2, TUESDAY: 2,
    WED: 3, WEDNESDAY: 3,
    THU: 4, THURSDAY: 4,
    FRI: 5, FRIDAY: 5,
    SAT: 6, SATURDAY: 6,
};

const LAB_SUFFIXES = /\bLAB\b|\bP\b|\bPR\b|\bPRACTICAL\b|\bTW\b/i;

/**
 * Parses OCR text of a timetable image.
 * Strategy: detect day column headers, then map subject abbreviations to their day.
 */
export function parseScheduleText(
    rawText: string,
    knownSubjects: Array<{ name: string; shortName: string; code: string; type: 'LECTURE' | 'LAB' }>,
    userBatch: string,
): ParsedSlot[] {
    const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
    const upper = rawText.toUpperCase();

    // Step 1: Detect which column indices (character positions) correspond to which day
    // Look for a header row containing multiple day abbreviations
    const colPositions: Array<{ day: number; col: number }> = [];
    for (const line of lines) {
        const lineUpper = line.toUpperCase();
        let foundDays = 0;
        for (const [abbr, dayNum] of Object.entries(DAY_MAP)) {
            const idx = lineUpper.indexOf(abbr);
            if (idx !== -1) {
                // Avoid duplicates
                if (!colPositions.some(c => c.day === dayNum)) {
                    colPositions.push({ day: dayNum, col: idx });
                    foundDays++;
                }
            }
        }
        if (foundDays >= 3) break; // Found a header row
    }

    colPositions.sort((a, b) => a.col - b.col);

    // Build short name lookup
    const shortToFull: Record<string, string> = {};
    for (const s of knownSubjects) {
        shortToFull[s.shortName.toUpperCase()] = s.name;
        if (s.code) shortToFull[s.code.toUpperCase()] = s.name;
    }

    // Step 2: For each known subject abbreviation, find which column (day) it appears in
    const slots: ParsedSlot[] = [];
    const addedSlots = new Set<string>();

    if (colPositions.length >= 3) {
        // Grid-based parsing: look at each line for subject text and determine day from column position
        for (const line of lines) {
            const lineUpper = line.toUpperCase();
            for (const { shortName } of knownSubjects) {
                const short = shortName.toUpperCase();
                let pos = lineUpper.indexOf(short);
                while (pos !== -1) {
                    // Determine which day column this position falls into
                    let day = 0;
                    for (let i = colPositions.length - 1; i >= 0; i--) {
                        if (pos >= colPositions[i].col - 2) { day = colPositions[i].day; break; }
                    }
                    if (day > 0) {
                        const isLab = LAB_SUFFIXES.test(lineUpper.substring(pos, pos + 20));
                        const type: 'LECTURE' | 'LAB' = isLab ? 'LAB' : 'LECTURE';
                        // Check batch filter  
                        if (userBatch) {
                            const batchUpper = userBatch.toUpperCase();
                            const segment = lineUpper.substring(Math.max(0, pos - 15), pos + 20);
                            // If there are batch labels in this segment and our batch isn't mentioned, skip
                            const hasBatchCol = /\b(A1|A2|B1|B2|C1|C2|GR-?[A-C])\b/.test(segment);
                            if (hasBatchCol && !segment.includes(batchUpper)) {
                                pos = lineUpper.indexOf(short, pos + 1);
                                continue;
                            }
                        }
                        const key = `${shortName}-${day}-${type}`;
                        if (!addedSlots.has(key)) {
                            addedSlots.add(key);
                            const fullName = shortToFull[short] || shortName;
                            slots.push({
                                subjectName: fullName,
                                dayOfWeek: day,
                                type,
                                periodsCount: type === 'LAB' ? 2 : 1,
                            });
                        }
                    }
                    pos = lineUpper.indexOf(short, pos + 1);
                }
            }
        }
    }

    // Deduplicate: group by subjectName+dayOfWeek+type, merge periodsCount
    const merged: ParsedSlot[] = [];
    for (const slot of slots) {
        const existing = merged.find(m => m.subjectName === slot.subjectName && m.dayOfWeek === slot.dayOfWeek && m.type === slot.type);
        if (!existing) merged.push({ ...slot });
    }

    return merged;
}
