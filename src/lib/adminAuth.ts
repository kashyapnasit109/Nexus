import { cookies } from 'next/headers';
import { verifyToken } from './jwt';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'kashyapnasit12345@gmail.com';

/**
 * Verifies that the current request is from the admin user.
 * Returns the userId string on success, or throws a Response with the appropriate status.
 */
export async function requireAdmin(): Promise<string> {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;

    if (!token) {
        throw new Error('UNAUTHORIZED');
    }

    const session = await verifyToken(token);
    if (!session || !session.userId) {
        throw new Error('UNAUTHORIZED');
    }

    // Dynamically import prisma to avoid circular deps
    const { default: prisma } = await import('./prisma');
    const user = await prisma.user.findUnique({
        where: { id: session.userId as string },
        select: { id: true, email: true, isAdmin: true }
    });

    if (!user) throw new Error('UNAUTHORIZED');

    // Admin check: either isAdmin flag or known admin email
    if (!user.isAdmin && user.email !== ADMIN_EMAIL) {
        throw new Error('FORBIDDEN');
    }

    return user.id;
}
