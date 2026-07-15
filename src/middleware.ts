import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

// Cannot use Node modules like `bcrypt` in Edge middleware, so we use `jose`
const SECRET_KEY = new TextEncoder().encode(
    process.env.JWT_SECRET || "SUPER_SECRET_FALLBACK_KEY_PLEASE_CHANGE"
);

export async function middleware(req: NextRequest) {
    const token = req.cookies.get('token')?.value;
    const { pathname } = req.nextUrl;

    // Protect Dashboard, Profile, Analytics pages
    const isProtectedRoute =
        pathname === '/' ||
        pathname.startsWith('/profile') ||
        pathname.startsWith('/schedule') ||
        pathname.startsWith('/subject');

    if (isProtectedRoute) {
        if (!token) {
            return NextResponse.redirect(new URL('/login', req.url));
        }

        try {
            // Verify JWT
            await jwtVerify(token, SECRET_KEY);
            return NextResponse.next();
        } catch (err) {
            // Token expired or invalid
            const response = NextResponse.redirect(new URL('/login', req.url));
            response.cookies.delete('token');
            return response;
        }
    }

    // If trying to access login/register while ALREADY logged in, redirect to dashboard
    if (pathname === '/login' || pathname === '/register') {
        if (token) {
            try {
                await jwtVerify(token, SECRET_KEY);
                return NextResponse.redirect(new URL('/', req.url));
            } catch (err) {
                // Invalid token on auth page is fine, let them render the login form
            }
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
