import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_APP_PASSWORD
    }
});

export async function sendWelcomeEmail(to: string, name: string) {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
        console.warn('Email credentials not configured. Skipping welcome email.');
        return;
    }

    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
            <div style="background-color: #0f172a; padding: 30px; text-align: center;">
                <h1 style="color: #ffffff; margin: 0; letter-spacing: 2px;">V3 CINEMATIC</h1>
                <p style="color: #94a3b8; font-size: 14px; margin-top: 10px; letter-spacing: 1px;">WELCOME TO NEXUS</p>
            </div>
            <div style="padding: 40px 30px; background-color: #ffffff;">
                <h2 style="color: #0f172a; margin-top: 0;">Hello ${name},</h2>
                <p style="color: #334155; line-height: 1.6;">Your profile has been successfully initialized in the Nexus System. You are now verified and integrated into the ecosystem.</p>
                <p style="color: #334155; line-height: 1.6;">Explore your attendance trajectory, simulate possibilities, and stay ahead of your required bounds.</p>
                <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}" style="display: inline-block; margin-top: 20px; padding: 12px 24px; background-color: #0f172a; color: #ffffff; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 14px;">ACCESS TERMINAL</a>
            </div>
            <div style="background-color: #f8fafc; padding: 20px; text-align: center; color: #94a3b8; font-size: 12px;">
                <p>NEXUS - PERSONALIZED ATTENDANCE TRACKER</p>
                <p>DO NOT REPLY TO THIS AUTOMATED MESSAGE.</p>
            </div>
        </div>
    `;

    await transporter.sendMail({
        from: `"NEXUSCOMMAND" <${process.env.EMAIL_USER}>`,
        to,
        subject: 'WELCOME TO NEXUS',
        html
    });
}

export async function sendPasswordResetEmail(to: string, name: string, token: string) {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
        console.warn('Email credentials not configured. Skipping reset email.');
        return;
    }

    const resetLink = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/reset-password?token=${token}`;

    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
            <div style="background-color: #0f172a; padding: 30px; text-align: center;">
                <h1 style="color: #ffffff; margin: 0; letter-spacing: 2px;">V3 CINEMATIC</h1>
                <p style="color: #94a3b8; font-size: 14px; margin-top: 10px; letter-spacing: 1px;">SECURITY CLEARANCE</p>
            </div>
            <div style="padding: 40px 30px; background-color: #ffffff;">
                <h2 style="color: #0f172a; margin-top: 0;">Authorization Reset Requested, ${name}</h2>
                <p style="color: #334155; line-height: 1.6;">A request to reset your Nexus terminal access password has been initiated. If you did not make this request, you may safely ignore this message.</p>
                <p style="color: #334155; line-height: 1.6;">To authenticate a new passcode, please proceed via the secure link below. This secure token will expire in 1 hour.</p>
                <a href="${resetLink}" style="display: inline-block; margin-top: 20px; padding: 12px 24px; background-color: #dc2626; color: #ffffff; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 14px;">RESET AUTHENTICATION</a>
            </div>
            <div style="background-color: #f8fafc; padding: 20px; text-align: center; color: #94a3b8; font-size: 12px;">
                <p>NEXUS - PERSONALIZED ATTENDANCE TRACKER</p>
            </div>
        </div>
    `;

    await transporter.sendMail({
        from: `"NEXUSCOMMAND" <${process.env.EMAIL_USER}>`,
        to,
        subject: 'SECURITY CLEARANCE: Password Reset',
        html
    });
}

// ─── Attendance Alert Email ───────────────────────────────────────────────────
interface AlertData {
    globalPct: number;
    globalAttended: number;
    globalTotal: number;
    dangerSubjects: Array<{ name: string; code: string; type: string; pct: number; attended: number; total: number; }>;
}

const SARCASTIC_MESSAGES = {
    globalOnly: [
        "Congratulations! Your attendance strategy of 'maybe tomorrow' is working so well that your college might start wondering if you're a myth. Your global attendance is {pct}% — 75% is the gateway, and you're knocking from the wrong side.",
        "Your overall attendance hit {pct}%. Wild idea: what if you showed up? Just once. Just to see what it feels like. The college is starting to forget your face — and they have your registration photo as proof.",
        "At {pct}% global attendance, you're basically a guest student. A very expensive, very absent guest. The 75% threshold called — it wants you back.",
    ],
    labSarcasm: [
        "Your {name} LAB attendance is {pct}%. Apparently, the lab equipment gets more work done when you're NOT there. Keep it up and the practical exam will be your first practical experience with the subject.",
        "Skipping {name} labs like it's a hobby? At {pct}%, your practicals are more theory than actual theory. The examiner is ready — are you?",
        "Your {name} lab shows {pct}% attendance. The lab instructor has started using your bench as extra storage. You've become infrastructure.",
    ],
    lectureSarcasm: [
        "Your {name} lecture attendance is at {pct}%. The professor has started using you as a case study in 'Ghost Students of Semester 4'. It's surprisingly popular.",
        "At {pct}% in {name} theory, you're on the fast track to 'Not Allowed in Exam'. The syllabus missed you. The exam won't.",
        "Your {name} lecture is at {pct}%. You know what else is at that percentage? The chance your college lets you sit the exam without intervention.",
    ],
};

function pickRandom<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

function buildAlertHtml(name: string, data: AlertData): string {
    const globalLow = data.globalPct < 75;
    const globalNeeded = Math.max(0, Math.ceil((75 * data.globalTotal - 100 * data.globalAttended) / 25));
    const globalSafe = data.globalPct >= 75
        ? Math.floor((100 * data.globalAttended - 75 * data.globalTotal) / 75)
        : 0;

    const globalMsg = globalLow
        ? pickRandom(SARCASTIC_MESSAGES.globalOnly)
            .replace('{pct}', data.globalPct.toFixed(1))
        : '';

    const subjectBlocks = data.dangerSubjects.map(sub => {
        const isLab = sub.type === 'LAB';
        const pool = isLab ? SARCASTIC_MESSAGES.labSarcasm : SARCASTIC_MESSAGES.lectureSarcasm;
        const msg = pickRandom(pool)
            .replace('{name}', sub.name)
            .replace('{pct}', sub.pct.toFixed(1))
            .replace('{name}', sub.name);
        const needed = Math.max(0, Math.ceil((70 * sub.total - 100 * sub.attended) / 30));
        const color = sub.pct < 50 ? '#dc2626' : '#d97706';
        return `
            <div style="margin: 16px 0; padding: 18px; background: #fff8f0; border-left: 4px solid ${color}; border-radius: 0 8px 8px 0;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="font-weight:900; font-size:1.1rem; color:#0f172a;">${sub.name}</span>
                    <span style="background:${color}; color:#fff; padding: 2px 10px; border-radius:100px; font-weight:800; font-size:0.8rem;">${isLab ? '🔬 LAB' : '📚 LECTURE'} — ${sub.pct.toFixed(1)}%</span>
                </div>
                <p style="margin:0 0 8px; color:#334155; font-style:italic; line-height:1.6;">"${msg}"</p>
                <p style="margin:0; color:#64748b; font-size:0.85rem;">${sub.attended}/${sub.total} attended · Need <strong>${needed} more</strong> consecutive to cross 70%</p>
            </div>`;
    }).join('');

    return `
<!DOCTYPE html>
<html>
<body style="margin:0; padding:0; background:#f1f5f9; font-family: 'Segoe UI', Arial, sans-serif;">
<div style="max-width:620px; margin:20px auto; border-radius:16px; overflow:hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.15);">
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #1e1b4b 100%); padding:32px 30px; text-align:center;">
        <div style="font-size:2.5rem; margin-bottom:8px;">⚠️</div>
        <h1 style="color:#fff; margin:0; font-size:1.4rem; letter-spacing:3px; text-transform:uppercase;">ATTENDANCE ALERT</h1>
        <p style="color:#a5b4fc; margin:8px 0 0; font-size:0.85rem; letter-spacing:1px;">NEXUS COMMAND · TRAJECTORY BREACH DETECTED</p>
    </div>

    <!-- Body -->
    <div style="background:#ffffff; padding:32px 30px;">
        <h2 style="color:#0f172a; margin:0 0 6px; font-size:1.2rem;">Hey ${name},</h2>
        <p style="color:#64748b; margin:0 0 20px; font-size:0.9rem;">Nexus has detected that your attendance trajectory has crossed a critical threshold. Grab a coffee. Or better yet, grab a seat in class.</p>

        ${globalLow ? `
        <!-- Global Badge -->
        <div style="background: linear-gradient(135deg, #fef2f2, #fff7ed); border: 2px solid #fca5a5; border-radius:12px; padding:18px 20px; margin-bottom:20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <span style="font-weight:900; font-size:1rem; color:#0f172a;">🌍 GLOBAL TRAJECTORY</span>
                <span style="background:#dc2626; color:#fff; padding:3px 12px; border-radius:100px; font-weight:800; font-size:0.85rem;">${data.globalPct.toFixed(1)}%</span>
            </div>
            <p style="margin:0 0 8px; color:#334155; font-style:italic; line-height:1.6;">"${globalMsg}"</p>
            <p style="margin:0; color:#64748b; font-size:0.85rem;">${data.globalAttended}/${data.globalTotal} attended · Need <strong>${globalNeeded} more</strong> consecutive classes to reach 75%</p>
        </div>` : ''}

        ${data.dangerSubjects.length > 0 ? `
        <h3 style="color:#0f172a; margin:20px 0 4px; font-size:0.9rem; text-transform:uppercase; letter-spacing:2px;">🚨 Subjects Below 70%</h3>
        ${subjectBlocks}` : ''}

        <div style="margin-top:28px; text-align:center;">
            <a href="${process.env.NEXT_PUBLIC_APP_URL || 'https://temp-app-delta.vercel.app'}"
               style="display:inline-block; padding:14px 32px; background: linear-gradient(135deg, #6d28d9, #0891b2); color:#fff; text-decoration:none; border-radius:50px; font-weight:900; font-size:0.9rem; letter-spacing:2px; text-transform:uppercase;">
               VIEW DASHBOARD →
            </a>
        </div>
    </div>

    <!-- Footer -->
    <div style="background:#f8fafc; padding:18px; text-align:center; color:#94a3b8; font-size:0.75rem;">
        <p style="margin:0;">NEXUS ATTENDANCE COMMAND · Automated Alert · Do not reply</p>
        <p style="margin:4px 0 0;">If your attendance is fine, congrats — this email wasn't for you.</p>
    </div>
</div>
</body>
</html>`;
}

export async function sendAttendanceAlert(to: string, name: string, data: AlertData) {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
        console.warn('Email credentials not configured. Skipping attendance alert.');
        return;
    }
    const html = buildAlertHtml(name, data);
    const subject = data.globalPct < 75
        ? `🚨 NEXUS ALERT: Your Attendance Dropped to ${data.globalPct.toFixed(1)}% — Time to Show Up`
        : `⚠️ NEXUS ALERT: ${data.dangerSubjects.length} Subject${data.dangerSubjects.length > 1 ? 's' : ''} Below 70%`;

    await transporter.sendMail({
        from: `"NEXUS COMMAND" <${process.env.EMAIL_USER}>`,
        to,
        subject,
        html
    });
}
// ─── Admin Notification Email ────────────────────────────────────────────────
export async function sendAdminNotification(type: 'REGISTRATION' | 'FEEDBACK' | 'LOGIN', details: any) {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) return;

    const adminEmail = 'kashyapnasit12345@gmail.com';
    let subject = '';
    let body = '';

    if (type === 'REGISTRATION') {
        subject = `🆕 NEXUS: NEW USER REGISTERED — ${details.name}`;
        body = `
            <div style="font-family:sans-serif; padding:20px; border:1px solid #eee; border-radius:12px;">
                <h3 style="color:#6d28d9; margin-top:0;">New User Integrated</h3>
                <p><strong>Name:</strong> ${details.name}</p>
                <p><strong>Email:</strong> ${details.email}</p>
                <p><strong>Student ID:</strong> ${details.studentId}</p>
                <p><strong>Batch:</strong> ${details.batch || 'N/A'}</p>
                <p style="font-size:0.8rem; color:#666;">Time: ${new Date().toLocaleString()}</p>
            </div>
        `;
    } else if (type === 'FEEDBACK') {
        subject = `✉️ NEXUS: NEW ${details.type} SUBMITTED — ${details.name}`;
        body = `
            <div style="font-family:sans-serif; padding:20px; border:1px solid #eee; border-radius:12px;">
                <h3 style="color:#0891b2; margin-top:0;">Feedback Received</h3>
                <p><strong>Type:</strong> ${details.type}</p>
                <p><strong>From:</strong> ${details.name} (${details.email})</p>
                <p style="background:#f8fafc; padding:15px; border-radius:8px; border:1px solid #e2e8f0; font-style:italic;">"${details.message}"</p>
                <p style="font-size:0.8rem; color:#666;">Time: ${new Date().toLocaleString()}</p>
            </div>
        `;
    }

    if (!subject) return;

    await transporter.sendMail({
        from: `"NEXUS ADMIN BOT" <${process.env.EMAIL_USER}>`,
        to: adminEmail,
        subject,
        html: `
            <div style="background:#0f172a; padding:40px; text-align:center; color:#fff; border-radius:16px 16px 0 0;">
                <h1 style="margin:0; letter-spacing:4px; font-size:1.5rem;">ADMIN CONTROL CENTER</h1>
            </div>
            <div style="padding:30px; background:#fff; border:1px solid #e2e8f0;">
                ${body}
            </div>
            <div style="background:#f8fafc; padding:20px; text-align:center; color:#94a3b8; font-size:0.7rem; border-radius:0 0 16px 16px;">
                NEXUS V3 CINEMATIC AGENT LOG
            </div>
        `
    });
}
