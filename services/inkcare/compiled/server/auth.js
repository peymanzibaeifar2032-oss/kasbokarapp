import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
export function randomToken(bytes = 32) {
    return randomBytes(bytes).toString("base64url");
}
export function generateRecoveryCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const buf = randomBytes(12);
    let out = "";
    for (let i = 0; i < 12; i++) {
        if (i > 0 && i % 4 === 0)
            out += "-";
        out += chars[buf[i] % chars.length];
    }
    return out;
}
export function sha256(value) {
    return createHash("sha256").update(value).digest("hex");
}
export function hashPassword(password) {
    const salt = randomBytes(16).toString("hex");
    const derived = scryptSync(password, salt, 64).toString("hex");
    return `scrypt:${salt}:${derived}`;
}
export function verifyPassword(password, stored) {
    const parts = stored.split(":");
    if (parts.length !== 3 || parts[0] !== "scrypt")
        return false;
    const salt = parts[1];
    const expected = Buffer.from(parts[2], "hex");
    const actual = scryptSync(password, salt, 64);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export function signAdminToken(payload, secret, ttlSeconds = 86400 * 7) {
    const full = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
    const data = Buffer.from(JSON.stringify(full)).toString("base64url");
    const sig = createHmac("sha256", secret).update(data).digest("base64url");
    return `${data}.${sig}`;
}
export function verifyAdminToken(token, secret) {
    const parts = token.split(".");
    if (parts.length !== 2)
        return null;
    const [data, sig] = parts;
    if (!data || !sig)
        return null;
    const expected = createHmac("sha256", secret).update(data).digest("base64url");
    const b1 = Buffer.from(sig);
    const b2 = Buffer.from(expected);
    if (b1.length !== b2.length || !timingSafeEqual(b1, b2))
        return null;
    try {
        const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
        if (parsed.exp < Math.floor(Date.now() / 1000))
            return null;
        return parsed;
    }
    catch {
        return null;
    }
}
export function makeId(prefix) {
    return `${prefix}_${randomBytes(8).toString("hex")}`;
}
