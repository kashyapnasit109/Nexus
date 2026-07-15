import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';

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

        return NextResponse.json({
            id: user.id,
            name: user.name,
            studentId: user.studentId,
            email: user.email,
            batch: user.batch,
            hasManualPassword: user.password && user.password.startsWith('$2a$') && user.password.length > 50,
            hasGoogleId: !!user.googleId,
            isAdmin: user.isAdmin,
        });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session || !session.userId) return NextResponse.json({ error: 'Invalid Session' }, { status: 401 });

        const data = await req.json();
        const { name, batch, studentId, password: newPassword } = data;

        // Build update payload
        const updateData: any = { name, batch, studentId };

        // If a new password is supplied, hash and store it (enables manual login for Google users)
        if (newPassword && newPassword.trim().length >= 6) {
            const bcrypt = await import('bcryptjs');
            const salt = await bcrypt.genSalt(10);
            updateData.password = await bcrypt.hash(newPassword.trim(), salt);
        }

        const user = await prisma.user.update({
            where: { id: session.userId as string },
            data: updateData,
        });

        return NextResponse.json({
            id: user.id,
            name: user.name,
            studentId: user.studentId,
            batch: user.batch
        });
    } catch (error: any) {
        if (error.code === 'P2002') {
            return NextResponse.json({ error: 'This Registry ID (Student ID) is already linked to another system profile.' }, { status: 409 });
        }
        return NextResponse.json({ error: 'Failed to update user profile' }, { status: 500 });
    }
}

export async function DELETE() {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('token')?.value;
        if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const session = await verifyToken(token);
        if (!session || !session.userId) return NextResponse.json({ error: 'Invalid Session' }, { status: 401 });

        await prisma.user.delete({
            where: { id: session.userId as string }
        });

        // Logout the user after deletion
        const cookieStore2 = await cookies();
        cookieStore2.delete('token');

        return NextResponse.json({ success: true, message: 'Profile reset successfully' });
    } catch (error) {
        console.error('Error resetting profile:', error);
        return NextResponse.json({ error: 'Failed to reset profile' }, { status: 500 });
    }
}
