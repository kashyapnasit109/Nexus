/**
 * parseAttendance.ts
 * Parses OCR text extracted from an Indian college attendance portal screenshot.
 * Handles formats like: CODE / SHORT   LECT   18/32   56%   [CODE / SHORT   FULL COURSE NAME]
 */

export interface ParsedSubject {
    name: string;       // Full name if visible, else short name
    shortName: string;  // e.g. FSE, COA, FDSA
    code: string;       // e.g. CEUC201, ITUC202
    type: 'LECTURE' | 'LAB';
    attended: number;
    total: number;
}

// Map common abbreviations to full names (extends dynamically from right-column parsing)
const KNOWN_NAMES: Record<string, string> = {
    FSE: 'Fundamentals of Software Engineering',
    COA: 'Computer Organization and Architecture',
    FDSA: 'Foundation of Data Science and Analytics',
    SGP: 'Software Group Project',
    HVE: 'Human Values and Ethics',
    FDMS: 'Fundamentals of Database Management Systems',
    DAA: 'Design and Analysis of Algorithms',
    SE: 'Software Engineering',
    DBMS: 'Database Management Systems',
    OS: 'Operating Systems',
    CN: 'Computer Networks',
    TOC: 'Theory of Computation',
    CD: 'Compiler Design',
    ML: 'Machine Learning',
    AI: 'Artificial Intelligence',
    DS: 'Data Structures',
    ADA: 'Analysis and Design of Algorithms',
    CO: 'Computer Organization',
    EM: 'Engineering Mathematics',
};

export function parseAttendanceText(rawText: string): ParsedSubject[] {
    const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
    const results: ParsedSubject[] = [];

    // First pass: try to find full course names from right column
    // Format: "CEUC201 / FSE   FUNDAMENTALS OF SOFTWARE ENGINEERING"
    const nameMap: Record<string, string> = { ...KNOWN_NAMES };
    const namePattern = /([A-Z]{2,6}\d{2,4})\s*[\/|]\s*([A-Z]{2,8})\s{2,}([A-Z][A-Z\s]+[A-Z])/g;
    for (const line of lines) {
        const upper = line.toUpperCase();
        let m;
        while ((m = namePattern.exec(upper)) !== null) {
            const short = m[2].trim();
            const fullName = m[3].trim();
            if (fullName.length > 4) nameMap[short] = toTitleCase(fullName);
        }
    }

    // Second pass: extract attendance rows
    // Primary pattern: CODE / SHORT  TYPE  ATTENDED/TOTAL  PCT%
    // Covers: LECT, LAB, TH, PR, P, TW, E, Theory, Practical, Lecture
    const rowPattern = /([A-Z]{2,6}\d{2,4})\s*[\/|\-]\s*([A-Z0-9]{2,8})\s+(LECT(?:URE)?|LAB(?:ORATORY)?|TH(?:EORY)?|PR(?:ACTICAL)?|TW|P\b|E\b)\s+(\d{1,3})\s*[\/|\\]\s*(\d{1,3})/gi;

    for (const line of lines) {
        const upper = line.toUpperCase();
        let match;
        while ((match = rowPattern.exec(upper)) !== null) {
            const code = match[1].trim();
            const short = match[2].trim();
            const typeRaw = match[3].toUpperCase();
            const attended = parseInt(match[4]);
            const total = parseInt(match[5]);

            if (total === 0 || isNaN(attended) || isNaN(total)) continue;

            const type: 'LECTURE' | 'LAB' =
                typeRaw.startsWith('LAB') || typeRaw === 'PR' || typeRaw === 'PRACTICAL' ||
                    typeRaw === 'TW' || typeRaw === 'P' || typeRaw === 'E'
                    ? 'LAB' : 'LECTURE';

            // Avoid duplicates (same code+type)
            const exists = results.some(r => r.code === code && r.type === type);
            if (exists) continue;

            const fullName = nameMap[short] || short;
            results.push({ name: fullName, shortName: short, code, type, attended, total });
        }
    }

    // Fallback: try simpler pattern without code prefix (some portals omit code)
    if (results.length === 0) {
        const simplePattern = /([A-Z]{2,8})\s+(LECT(?:URE)?|LAB|TH|PR)\s+(\d{1,3})\s*\/\s*(\d{1,3})/gi;
        for (const line of lines) {
            const upper = line.toUpperCase();
            let match;
            while ((match = simplePattern.exec(upper)) !== null) {
                const short = match[1].trim();
                const typeRaw = match[2].toUpperCase();
                const attended = parseInt(match[3]);
                const total = parseInt(match[4]);
                if (total === 0 || isNaN(attended) || isNaN(total)) continue;
                const type: 'LECTURE' | 'LAB' = typeRaw.includes('LAB') || typeRaw === 'PR' ? 'LAB' : 'LECTURE';
                const fullName = nameMap[short] || short;
                results.push({ name: fullName, shortName: short, code: '', type, attended, total });
            }
        }
    }

    return results;
}

function toTitleCase(str: string): string {
    return str.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}
