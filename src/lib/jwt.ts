import { jwtVerify, SignJWT } from "jose";

// Secure fallback for local dev if not supplied
const SECRET_KEY = new TextEncoder().encode(
    process.env.JWT_SECRET || "SUPER_SECRET_FALLBACK_KEY_PLEASE_CHANGE"
);

export async function signToken(payload: any) {
    return await new SignJWT(payload)
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(SECRET_KEY);
}

export async function verifyToken(token: string) {
    try {
        const { payload } = await jwtVerify(token, SECRET_KEY);
        return payload;
    } catch (err) {
        return null;
    }
}
