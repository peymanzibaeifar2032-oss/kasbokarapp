import { getSql } from "@/lib/db";
import { sealSecret, unpackStoredRow, unsealSecret, type StoredStencilSecrets } from "@/lib/server/stencil-ai";

async function ensureTable() {
  const sql = await getSql();
  await sql.query(`create table if not exists stencil_ai_secrets (
    id integer primary key,
    app_key_enc text not null default '',
    cf_account_id_enc text not null default '',
    cf_api_token_enc text not null default '',
    pollinations_key_enc text not null default '',
    gemini_key_enc text not null default '',
    openai_key_enc text not null default '',
    xai_key_enc text not null default '',
    updated_at timestamptz not null default now()
  )`);
  return sql;
}

export async function loadStoredSecrets(serverSecret: string): Promise<StoredStencilSecrets | null> {
  try {
    const sql = await ensureTable();
    const rows = await sql.query<{
      app_key_enc: string;
      cf_account_id_enc: string;
      cf_api_token_enc: string;
      pollinations_key_enc: string;
      gemini_key_enc: string;
      openai_key_enc: string;
      xai_key_enc: string;
    }>(`select app_key_enc, cf_account_id_enc, cf_api_token_enc, pollinations_key_enc, gemini_key_enc, openai_key_enc, xai_key_enc from stencil_ai_secrets where id=1`);
    return unpackStoredRow(rows[0] ?? null, serverSecret);
  } catch {
    return null;
  }
}

export async function saveStoredSecrets(enc: {
  app_key_enc: string;
  cf_account_id_enc: string;
  cf_api_token_enc: string;
  pollinations_key_enc?: string;
  gemini_key_enc?: string;
  openai_key_enc?: string;
  xai_key_enc?: string;
}) {
  const sql = await ensureTable();
  await sql.query(
    `insert into stencil_ai_secrets
      (id, app_key_enc, cf_account_id_enc, cf_api_token_enc, pollinations_key_enc, gemini_key_enc, openai_key_enc, xai_key_enc, updated_at)
     values (1,$1,$2,$3,$4,$5,$6,$7, now())
     on conflict (id) do update set
       app_key_enc=excluded.app_key_enc,
       cf_account_id_enc=excluded.cf_account_id_enc,
       cf_api_token_enc=excluded.cf_api_token_enc,
       pollinations_key_enc=excluded.pollinations_key_enc,
       gemini_key_enc=excluded.gemini_key_enc,
       openai_key_enc=excluded.openai_key_enc,
       xai_key_enc=excluded.xai_key_enc,
       updated_at=now()`,
    [
      enc.app_key_enc,
      enc.cf_account_id_enc,
      enc.cf_api_token_enc,
      enc.pollinations_key_enc || "",
      enc.gemini_key_enc || "",
      enc.openai_key_enc || "",
      enc.xai_key_enc || "",
    ],
  );
}

// ---- extra Cloudflare accounts (ordered fallback list). Own table; nothing else is touched. ----

export type StoredCfExtra = {
  id: number;
  label: string;
  accountId: string;
  token: string;
  lastTestOk: boolean | null;
  lastTestAt: string | null;
  lastTestMsg: string;
};

async function ensureExtraTable() {
  const sql = await getSql();
  await sql.query(`create table if not exists stencil_ai_cf_extra (
    id serial primary key,
    position integer not null default 0,
    label text not null default '',
    account_enc text not null,
    token_enc text not null,
    last_test_ok boolean,
    last_test_at timestamptz,
    last_test_msg text not null default '',
    created_at timestamptz not null default now()
  )`);
  return sql;
}

export async function listCfExtras(serverSecret: string): Promise<StoredCfExtra[]> {
  try {
    const sql = await ensureExtraTable();
    const rows = await sql.query<{
      id: number;
      label: string;
      account_enc: string;
      token_enc: string;
      last_test_ok: boolean | null;
      last_test_at: string | Date | null;
      last_test_msg: string;
    }>(`select id, label, account_enc, token_enc, last_test_ok, last_test_at, last_test_msg from stencil_ai_cf_extra order by position, id`);
    return rows
      .map((r) => ({
        id: Number(r.id),
        label: r.label,
        accountId: unsealSecret(r.account_enc, serverSecret),
        token: unsealSecret(r.token_enc, serverSecret),
        lastTestOk: r.last_test_ok,
        lastTestAt: r.last_test_at ? new Date(r.last_test_at).toISOString() : null,
        lastTestMsg: r.last_test_msg || "",
      }))
      .filter((r) => r.accountId && r.token);
  } catch {
    return [];
  }
}

export async function addCfExtra(serverSecret: string, accountId: string, token: string, label: string) {
  const sql = await ensureExtraTable();
  const rows = await sql.query<{ id: number }>(
    `insert into stencil_ai_cf_extra (position, label, account_enc, token_enc)
     values ((select coalesce(max(position), 0) + 1 from stencil_ai_cf_extra), $1, $2, $3) returning id`,
    [label.slice(0, 40), sealSecret(accountId, serverSecret), sealSecret(token, serverSecret)],
  );
  return Number(rows[0]?.id);
}

export async function removeCfExtra(id: number) {
  const sql = await ensureExtraTable();
  await sql.query(`delete from stencil_ai_cf_extra where id=$1`, [id]);
}

/** Move one entry up or down in the order (swaps positions with its neighbour). */
export async function moveCfExtra(id: number, dir: "up" | "down") {
  const sql = await ensureExtraTable();
  const rows = await sql.query<{ id: number }>(`select id from stencil_ai_cf_extra order by position, id`);
  const ids = rows.map((r) => Number(r.id));
  const i = ids.indexOf(id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  for (let n = 0; n < ids.length; n++) await sql.query(`update stencil_ai_cf_extra set position=$1 where id=$2`, [n + 1, ids[n]]);
}

export async function saveCfExtraTest(id: number, ok: boolean, message: string) {
  const sql = await ensureExtraTable();
  await sql.query(`update stencil_ai_cf_extra set last_test_ok=$1, last_test_at=now(), last_test_msg=$2 where id=$3`, [ok, message.slice(0, 200), id]);
}

// ---- order + on/off switches for every slot (accounts and models). Own table. ----

import type { SlotPref } from "@/lib/server/stencil-ai";

async function ensureSlotTable() {
  const sql = await getSql();
  await sql.query(`create table if not exists stencil_ai_slots (
    slot_id text primary key,
    position integer not null,
    enabled boolean not null default true,
    updated_at timestamptz not null default now()
  )`);
  return sql;
}

/** null = the owner never saved an order, so the built-in default order applies. */
export async function loadSlotPrefs(): Promise<SlotPref[] | null> {
  try {
    const sql = await ensureSlotTable();
    const rows = await sql.query<{ slot_id: string; enabled: boolean }>(`select slot_id, enabled from stencil_ai_slots order by position`);
    return rows.length ? rows.map((r) => ({ id: r.slot_id, enabled: Boolean(r.enabled) })) : null;
  } catch {
    return null;
  }
}

export async function saveSlotPrefs(prefs: SlotPref[]) {
  const sql = await ensureSlotTable();
  await sql.query(`delete from stencil_ai_slots`);
  for (let i = 0; i < prefs.length; i++) {
    await sql.query(`insert into stencil_ai_slots (slot_id, position, enabled) values ($1,$2,$3)`, [prefs[i]!.id, i + 1, prefs[i]!.enabled]);
  }
}
