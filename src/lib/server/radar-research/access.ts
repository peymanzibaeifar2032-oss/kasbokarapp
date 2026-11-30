/**
 * RADAR Research access list (Google sign-in). Server-only. Uses ONLY the new table radar_research_access
 * (migration 0078); never reads customer/booking/finance tables. A Google login creates a "pending" row; the
 * studio owner approves/blocks it in the admin panel. Research tokens for these people carry dev = "g.<id>" and
 * are re-checked against this table on every request, so a block takes effect immediately.
 */
import { randomBytes } from "node:crypto";
import { isStudioOwnerEmail } from "@/lib/studio-owner";

type Query = { query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]> };
export type AccessStatus = "pending" | "approved" | "blocked";
export type AccessRow = {
  id: string; email: string; name: string | null; status: AccessStatus; daily_limit: number | null;
  logins: number; created_at: string; last_login_at: string | null; last_used_at: string | null;
};

export { ACCESS_DEV_PREFIX, accessIdFromDev } from "./access-id.ts";

const COLS = "id, email, name, status, daily_limit, logins, created_at::text as created_at, last_login_at::text as last_login_at, last_used_at::text as last_used_at";

/** Records a Google login; new people start "pending" (the owner's own mailbox is approved automatically). */
export async function recordLogin(sql: Query, email: string, name: string | null): Promise<AccessRow> {
  const e = email.trim().toLowerCase();
  const status: AccessStatus = isStudioOwnerEmail(e) ? "approved" : "pending";
  const rows = await sql.query<AccessRow>(
    `insert into radar_research_access (id, email, name, status, logins, last_login_at)
     values ($1, $2, $3, $4, 1, now())
     on conflict (email) do update set name = coalesce(excluded.name, radar_research_access.name),
       logins = radar_research_access.logins + 1, last_login_at = now(),
       status = case when $4 = 'approved' then 'approved' else radar_research_access.status end
     returning ${COLS}`,
    [randomBytes(9).toString("base64url"), e, name?.slice(0, 80) ?? null, status],
  );
  return rows[0];
}

export async function accessById(sql: Query, id: string): Promise<AccessRow | null> {
  const rows = await sql.query<AccessRow>(`select ${COLS} from radar_research_access where id = $1`, [id]);
  return rows[0] ?? null;
}

export async function touchUsed(sql: Query, id: string) {
  await sql.query(`update radar_research_access set last_used_at = now() where id = $1`, [id]);
}

export async function listAccess(sql: Query): Promise<AccessRow[]> {
  return sql.query<AccessRow>(`select ${COLS} from radar_research_access order by (status = 'pending') desc, last_login_at desc nulls last limit 300`);
}

export async function setAccess(sql: Query, id: string, status: AccessStatus, dailyLimit: number | null): Promise<AccessRow | null> {
  const rows = await sql.query<AccessRow>(
    `update radar_research_access set status = $2, daily_limit = $3 where id = $1 returning ${COLS}`,
    [id, status, dailyLimit],
  );
  return rows[0] ?? null;
}
