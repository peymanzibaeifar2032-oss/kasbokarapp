import { getSql } from "@/lib/db";
import { unpackStoredRow, type StoredStencilSecrets } from "@/lib/server/stencil-ai";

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
