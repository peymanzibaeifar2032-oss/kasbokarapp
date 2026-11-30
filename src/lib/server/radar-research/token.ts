/**
 * RADAR Research pairing tokens. Server-only. No database table.
 *
 * Format: "rr1.<base64url(payload JSON)>.<base64url(HMAC-SHA256)>". The HMAC key is derived (HKDF) from
 * RADAR_RESEARCH_TOKEN_SECRET (>= 32 chars, env only). The APK never contains any secret: the owner creates a
 * per-device token in the admin panel and pastes it into the phone, where it is stored Keystore-encrypted.
 * Revocation without a DB: RADAR_RESEARCH_REVOKED (comma-separated token ids, or "dev:<device name>") or RADAR_RESEARCH_NOT_BEFORE
 * (unix seconds; every token issued earlier is rejected), or rotating the secret.
 */
import { createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

export const TOKEN_PREFIX = "rr1";
export const TOKEN_AUD = "radar-research";
const DEFAULT_DAYS = 365;

export type ResearchTokenPayload = { v: 1; aud: string; jti: string; dev: string; iat: number; exp: number };

export function tokenSecret(env: Record<string, string | undefined> = process.env): string | null {
  const s = env.RADAR_RESEARCH_TOKEN_SECRET?.trim() ?? "";
  return s.length >= 32 ? s : null;
}

function key(secret: string) {
  return Buffer.from(hkdfSync("sha256", Buffer.from(secret, "utf8"), Buffer.from("radar-research"), Buffer.from("token-hmac-v1"), 32));
}

function sign(secret: string, body: string) {
  return createHmac("sha256", key(secret)).update(`${TOKEN_PREFIX}.${body}`).digest("base64url");
}

export function issueResearchToken(secret: string, device: string, now = Date.now(), days = DEFAULT_DAYS) {
  const dev = device.replace(/[^\p{L}\p{N} _.-]/gu, "").trim().slice(0, 40) || "phone";
  const iat = Math.floor(now / 1000);
  const payload: ResearchTokenPayload = { v: 1, aud: TOKEN_AUD, jti: randomBytes(12).toString("base64url"), dev, iat, exp: iat + days * 86400 };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return { token: `${TOKEN_PREFIX}.${body}.${sign(secret, body)}`, payload };
}

export type VerifyResult = { ok: true; payload: ResearchTokenPayload } | { ok: false; reason: "missing" | "malformed" | "signature" | "expired" | "revoked" };

export function verifyResearchToken(
  token: string | null | undefined,
  secret: string,
  env: Record<string, string | undefined> = process.env,
  now = Date.now(),
): VerifyResult {
  if (!token) return { ok: false, reason: "missing" };
  const parts = token.trim().split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX || parts[1].length > 600) return { ok: false, reason: "malformed" };
  const expected = Buffer.from(sign(secret, parts[1]));
  const got = Buffer.from(parts[2]);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return { ok: false, reason: "signature" };
  let payload: ResearchTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (payload?.v !== 1 || payload.aud !== TOKEN_AUD || typeof payload.jti !== "string") return { ok: false, reason: "malformed" };
  const sec = Math.floor(now / 1000);
  if (!(payload.exp > sec)) return { ok: false, reason: "expired" };
  const revoked = (env.RADAR_RESEARCH_REVOKED ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (revoked.includes(payload.jti) || (typeof payload.dev === "string" && revoked.includes(`dev:${payload.dev}`))) return { ok: false, reason: "revoked" };
  const notBefore = Number(env.RADAR_RESEARCH_NOT_BEFORE ?? 0);
  if (Number.isFinite(notBefore) && notBefore > 0 && payload.iat < notBefore) return { ok: false, reason: "revoked" };
  return { ok: true, payload };
}

export function bearer(request: Request) {
  const h = request.headers.get("authorization") ?? "";
  return /^Bearer\s+/i.test(h) ? h.replace(/^Bearer\s+/i, "").trim() : null;
}
