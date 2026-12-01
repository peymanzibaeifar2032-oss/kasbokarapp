/**
 * RADAR research sync (Android <-> iPhone web) for Google-login accounts only.
 * Uses ONLY the new table radar_research_sync (migration 0080). Email comes from
 * radar_research_access, never from the client body. Pairing-code tokens are refused.
 */
import { accessIdFromDev } from "./access-id.ts";
import { bearer, verifyResearchToken } from "./token.ts";
import { configFromEnv, type Env } from "./providers.ts";

export const SYNC_MAX_ITEMS = 200;
export const SYNC_MAX_BYTES = 200 * 1024;
const ID_RE = /^[A-Za-z0-9_-]{8,80}$/;

export type SyncRow = { itemId: string; payload: string; updatedAt: number };
export type SyncStore = {
  list(email: string, since?: number): Promise<SyncRow[]>;
  has(email: string, id: string): Promise<boolean>;
  count(email: string): Promise<number>;
  upsert(email: string, id: string, payload: string, updatedAt: number): Promise<"inserted" | "updated" | "unchanged">;
};
export type SyncAccess = (id: string) => Promise<{ status: string; email: string } | null>;
export type SyncDeps = { env?: Env; store: SyncStore; access: SyncAccess; now?: () => number };

type Query = { query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]> };

export class MemorySyncStore implements SyncStore {
  private rows = new Map<string, SyncRow>();
  private key(email: string, id: string) { return `${email}\0${id}`; }
  async list(email: string, since = 0) {
    const out: SyncRow[] = [];
    for (const [k, r] of this.rows) if (k.startsWith(email + "\0") && r.updatedAt >= since) out.push(r);
    return out.sort((a, b) => a.updatedAt - b.updatedAt);
  }
  async has(email: string, id: string) { return this.rows.has(this.key(email, id)); }
  async count(email: string) {
    let n = 0;
    for (const [k] of this.rows) if (k.startsWith(email + "\0")) n++;
    return n;
  }
  async upsert(email: string, id: string, payload: string, updatedAt: number) {
    const k = this.key(email, id);
    const prev = this.rows.get(k);
    if (!prev) {
      this.rows.set(k, { itemId: id, payload, updatedAt });
      return "inserted";
    }
    if (prev.updatedAt >= updatedAt) return "unchanged";
    this.rows.set(k, { itemId: id, payload, updatedAt });
    return "updated";
  }
}

export function sqlSyncStore(sql: Query): SyncStore {
  return {
    async list(email, since = 0) {
      const rows = await sql.query<{ item_id: string; payload: string; updated_at: string | Date }>(
        `select item_id, payload, updated_at from radar_research_sync
         where email = $1 and updated_at >= to_timestamp($2 / 1000.0)
         order by updated_at asc limit ${SYNC_MAX_ITEMS}`,
        [email, since],
      );
      return rows.map((r) => ({ itemId: r.item_id, payload: r.payload, updatedAt: Date.parse(String(r.updated_at)) || 0 }));
    },
    async has(email, id) {
      const rows = await sql.query<{ n: string | number }>(`select 1 as n from radar_research_sync where email = $1 and item_id = $2 limit 1`, [email, id]);
      return rows.length > 0;
    },
    async count(email) {
      const rows = await sql.query<{ n: string | number }>(`select count(*)::int as n from radar_research_sync where email = $1`, [email]);
      return Number(rows[0]?.n ?? 0);
    },
    async upsert(email, id, payload, updatedAt) {
      const existing = await sql.query<{ updated_at: string | Date }>(
        `select updated_at from radar_research_sync where email = $1 and item_id = $2`,
        [email, id],
      );
      if (!existing[0]) {
        await sql.query(
          `insert into radar_research_sync (email, item_id, payload, updated_at)
           values ($1, $2, $3, to_timestamp($4 / 1000.0))`,
          [email, id, payload, updatedAt],
        );
        return "inserted";
      }
      if ((Date.parse(String(existing[0].updated_at)) || 0) >= updatedAt) return "unchanged";
      await sql.query(
        `update radar_research_sync set payload = $3, updated_at = to_timestamp($4 / 1000.0)
         where email = $1 and item_id = $2`,
        [email, id, payload, updatedAt],
      );
      return "updated";
    },
  };
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

const needGoogle = () =>
  json({ v: 1, error: "need_google", message: "برای همگام‌سازی با گوگل وارد شو" }, 403);

export async function handleResearchSync(request: Request, deps: SyncDeps): Promise<Response> {
  const env = deps.env ?? process.env;
  const { config } = configFromEnv(env);
  if (!config) return json({ v: 1, error: "not_configured", message: "سرور تحقیق آماده نیست." }, 503);
  const auth = verifyResearchToken(bearer(request), config.secret, env, deps.now?.());
  if (!auth.ok) return json({ v: 1, error: "unauthorized", message: "برای همگام‌سازی با گوگل وارد شو" }, 401);
  const accessId = accessIdFromDev(auth.payload.dev);
  if (!accessId) return needGoogle();
  const row = await deps.access(accessId).catch(() => null);
  if (!row || row.status !== "approved") {
    return json({ v: 1, error: "unauthorized", reason: row?.status === "blocked" ? "blocked" : "not_approved",
      message: row?.status === "blocked" ? "دسترسی تحقیق شما بسته شده است." : "دسترسی تحقیق شما هنوز تأیید نشده؛ منتظر تأیید مدیر بمان." }, 401);
  }
  const email = row.email.trim().toLowerCase();
  if (!email || !email.includes("@")) return needGoogle();

  if (request.method === "GET") {
    const since = Number(new URL(request.url).searchParams.get("since") || 0) || 0;
    const items = await deps.store.list(email, since);
    return json({
      v: 1,
      sync: true,
      items: items.map((r) => ({ id: r.itemId, updatedAt: r.updatedAt, payload: safeParse(r.payload) })),
    });
  }
  if (request.method !== "POST") return json({ v: 1, error: "method" }, 405);

  const raw = await request.text();
  if (raw.length > SYNC_MAX_ITEMS * 2048 + 16 * 1024) return json({ v: 1, error: "too_large", message: "فایل همگام‌سازی خیلی بزرگ است." }, 413);
  let body: { v?: number; items?: unknown };
  try { body = JSON.parse(raw); } catch { return json({ v: 1, error: "bad_request", message: "داده نامعتبر است." }, 400); }
  if (body?.v !== 1 || !Array.isArray(body.items)) return json({ v: 1, error: "bad_request", message: "داده نامعتبر است." }, 400);
  if (body.items.length > 40) return json({ v: 1, error: "too_many", message: "در هر بار حداکثر ۴۰ تحقیق بفرست." }, 400);

  let count = await deps.store.count(email);
  const results: { id: string; ok: boolean; reason?: string }[] = [];
  for (const rawItem of body.items) {
    const item = rawItem as { id?: unknown; updatedAt?: unknown; payload?: unknown };
    const id = typeof item.id === "string" ? item.id : "";
    if (!ID_RE.test(id)) { results.push({ id: id || "?", ok: false, reason: "bad_id" }); continue; }
    const payloadStr = JSON.stringify(item.payload ?? {});
    if (payloadStr.length > SYNC_MAX_BYTES) { results.push({ id, ok: false, reason: "too_large" }); continue; }
    const updatedAt = Number(item.updatedAt) || Date.now();
    const exists = await deps.store.has(email, id);
    if (!exists && count >= SYNC_MAX_ITEMS) { results.push({ id, ok: false, reason: "cap" }); continue; }
    const outcome = await deps.store.upsert(email, id, payloadStr, updatedAt);
    if (outcome === "inserted") count++;
    results.push({ id, ok: true });
  }
  return json({ v: 1, sync: true, results, remaining: Math.max(0, SYNC_MAX_ITEMS - count) });
}

function safeParse(s: string): unknown {
  try { return JSON.parse(s); } catch { return null; }
}
