import { gregorianToJalali, jalaliToGregorian } from "../calendar/jalali.ts";
import { STUDIO_EXPENSE_CATEGORIES } from "../studio-finance.ts";

/**
 * RADAR finance export (format "radar-finance-export", version 1).
 *
 * Read-only, owner-only export of the studio money tab (tattoo_payments + studio_expenses) for the
 * RADAR Android app. Privacy contract — every entry carries ONLY:
 *   id (stable source id), date (ISO, Tehran day), jalali, datePrecision, amountToman, type, category.
 * Never exported: customer name / phone / email / instagram, payment notes, expense titles or notes,
 * request / booking ids, style, placement or any other booking detail.
 *
 * The caller MUST verify the session and the studio-owner role first. This module only runs SELECTs;
 * unlike the money tab it does NOT materialize recurring expense templates (no writes at all).
 */

export const RADAR_FINANCE_FORMAT = "radar-finance-export";
export const RADAR_FINANCE_VERSION = 1;
const LIMIT = 20000;

type Sql = { query: <T>(query: string, params: unknown[]) => Promise<T[]> };

export type RadarFinanceEntry = {
  id: string;
  date: string;
  jalali: string;
  datePrecision: "day" | "month";
  amountToman: number;
  type: "income" | "expense";
  category: string;
};

export type RadarFinanceExport = {
  format: typeof RADAR_FINANCE_FORMAT;
  version: typeof RADAR_FINANCE_VERSION;
  source: "kasbokarapp";
  currency: "toman";
  generatedAt: string;
  range: { from: string | null; to: string | null };
  count: number;
  totals: { incomeToman: number; expenseToman: number };
  truncated: boolean;
  entries: RadarFinanceEntry[];
};

export type RadarPaymentRow = { id: string; amount_toman: number | string; note: string | null; created_at: string };
export type RadarExpenseRow = { id: string; category: string; amount_toman: number | string; month_jy: number | string; month_jm: number | string };

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number) => String(n).padStart(2, "0");
const safeId = (raw: string) => String(raw).replace(/[^A-Za-z0-9_.:-]/g, "_").slice(0, 100) || "x";

/** Validate an optional "YYYY-MM-DD" (Gregorian) bound; anything else is rejected. */
export function parseRadarDay(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string" || !ISO_DAY.test(raw)) throw new Error("تاریخ بازه نامعتبر است.");
  const t = Date.parse(`${raw}T00:00:00Z`);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== raw) throw new Error("تاریخ بازه نامعتبر است.");
  return raw;
}

/** Tehran (fixed +03:30 since 2022) calendar day of a timestamp, Gregorian ISO + Jalali. */
export function tehranDay(iso: string) {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return null;
  const t = new Date(time + 3.5 * 3600 * 1000);
  const gy = t.getUTCFullYear();
  const gm = t.getUTCMonth() + 1;
  const gd = t.getUTCDate();
  const j = gregorianToJalali(gy, gm, gd);
  return { date: `${gy}-${pad(gm)}-${pad(gd)}`, jalali: `${j.jy}-${pad(j.jm)}-${pad(j.jd)}` };
}

/** Generic labels only. The payment note is never exported; it is only compared to the site's fixed deposit marker. */
export function incomeCategory(note: string | null) {
  return (note ?? "").trim() === "بیعانه" ? "بیعانه تاتو" : "واریز تاتو";
}

export function expenseCategory(id: string) {
  return STUDIO_EXPENSE_CATEGORIES.find((row) => row.id === id)?.label ?? "سایر هزینه";
}

/** Pure builder: rows in, privacy-safe export out. Optional inclusive [from, to] Gregorian day range. */
export function buildRadarFinanceExport(
  payments: RadarPaymentRow[],
  expenses: RadarExpenseRow[],
  options: { from?: string | null; to?: string | null; now?: Date; truncated?: boolean } = {},
): RadarFinanceExport {
  const from = options.from ?? null;
  const to = options.to ?? null;
  const inRange = (day: string) => (!from || day >= from) && (!to || day <= to);
  const entries: RadarFinanceEntry[] = [];
  for (const row of payments) {
    const amount = Math.round(Number(row.amount_toman));
    const day = tehranDay(row.created_at);
    if (!day || !Number.isFinite(amount) || amount <= 0 || !inRange(day.date)) continue;
    entries.push({
      id: `kbk:pay:${safeId(row.id)}`,
      date: day.date,
      jalali: day.jalali,
      datePrecision: "day",
      amountToman: amount,
      type: "income",
      category: incomeCategory(row.note),
    });
  }
  for (const row of expenses) {
    const amount = Math.round(Number(row.amount_toman));
    const jy = Number(row.month_jy);
    const jm = Number(row.month_jm);
    if (!Number.isFinite(amount) || amount <= 0 || !(jm >= 1 && jm <= 12) || !(jy > 1300 && jy < 1600)) continue;
    // Site expenses are monthly (no day): dated to the 1st of their Jalali month.
    const g = jalaliToGregorian(jy, jm, 1);
    const date = `${g.gy}-${pad(g.gm)}-${pad(g.gd)}`;
    if (!inRange(date)) continue;
    entries.push({
      id: `kbk:exp:${safeId(row.id)}`,
      date,
      jalali: `${jy}-${pad(jm)}-01`,
      datePrecision: "month",
      amountToman: amount,
      type: "expense",
      category: expenseCategory(row.category),
    });
  }
  entries.sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date < b.date ? -1 : 1));
  let income = 0;
  let expense = 0;
  for (const e of entries) {
    if (e.type === "income") income += e.amountToman;
    else expense += e.amountToman;
  }
  return {
    format: RADAR_FINANCE_FORMAT,
    version: RADAR_FINANCE_VERSION,
    source: "kasbokarapp",
    currency: "toman",
    generatedAt: (options.now ?? new Date()).toISOString(),
    range: { from, to },
    count: entries.length,
    totals: { incomeToman: income, expenseToman: expense },
    truncated: Boolean(options.truncated),
    entries,
  };
}

/** Same scope as the owner's money tab: payments of non-"own"-deal artists + the owner's own expenses. SELECT only. */
export async function exportRadarFinance(
  sql: Sql,
  ownerUserId: string,
  options: { from?: string | null; to?: string | null; now?: Date } = {},
): Promise<RadarFinanceExport> {
  const payments = await sql.query<RadarPaymentRow>(
    `select p.id, p.amount_toman, p.note, p.created_at::text as created_at
       from tattoo_payments p
       join tattoo_requests r on r.id = p.request_id
      where not exists (select 1 from studio_artists a where a.id = r.artist_id and a.deal = 'own')
      order by p.created_at desc
      limit ${LIMIT + 1}`,
    [],
  );
  const expenses = await sql.query<RadarExpenseRow>(
    `select id, category, amount_toman, month_jy, month_jm
       from studio_expenses
      where user_id=$1
      order by month_jy desc, month_jm desc, created_at desc
      limit ${LIMIT + 1}`,
    [ownerUserId],
  );
  return buildRadarFinanceExport(payments.slice(0, LIMIT), expenses.slice(0, LIMIT), {
    ...options,
    truncated: payments.length > LIMIT || expenses.length > LIMIT,
  });
}

export function radarFinanceFileName(now = new Date()) {
  const d = tehranDay(now.toISOString())!;
  return `radar-finance-${d.date.replace(/-/g, "")}.json`;
}
