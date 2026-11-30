import assert from "node:assert/strict";
import { describe, it, before } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import {
  RADAR_FINANCE_FORMAT,
  buildRadarFinanceExport,
  exportRadarFinance,
  parseRadarDay,
  radarFinanceFileName,
} from "./radar-finance-export.ts";

// All fixture values below are synthetic test data, never real customers.
const ALLOWED_KEYS = ["amountToman", "category", "date", "datePrecision", "id", "jalali", "type"];

describe("radar finance export (pure)", () => {
  const payments = [
    { id: "p1", amount_toman: 500000, note: "بیعانه", created_at: "2026-11-05T21:00:00Z" },
    { id: "p2", amount_toman: "1000000", note: "تست آزمایشی 0912-SECRET", created_at: "2026-11-06T08:00:00Z" },
    { id: "p3", amount_toman: 0, note: null, created_at: "2026-11-06T08:00:00Z" },
  ];
  const expenses = [
    { id: "e1", category: "salon_rent", amount_toman: 700000, month_jy: 1405, month_jm: 8 },
    { id: "e2", category: "unknown-cat", amount_toman: 1000, month_jy: "1405", month_jm: "9" },
    { id: "e3", category: "home", amount_toman: 5, month_jy: 1405, month_jm: 13 },
  ];

  it("has the format marker, version, totals and only whitelisted entry fields", () => {
    const out = buildRadarFinanceExport(payments, expenses, { now: new Date("2026-11-29T10:00:00Z") });
    assert.equal(out.format, RADAR_FINANCE_FORMAT);
    assert.equal(out.version, 1);
    assert.equal(out.count, 4);
    assert.deepEqual(out.totals, { incomeToman: 1500000, expenseToman: 701000 });
    for (const e of out.entries) assert.deepEqual(Object.keys(e).sort(), ALLOWED_KEYS);
    const text = JSON.stringify(out);
    assert.ok(!text.includes("SECRET") && !text.includes("0912") && !text.includes("آزمایشی"), "free text never leaks");
  });

  it("dates payments by the Tehran day and expenses by their Jalali month", () => {
    const out = buildRadarFinanceExport(payments, expenses);
    const p1 = out.entries.find((e) => e.id === "kbk:pay:p1")!;
    assert.equal(p1.date, "2026-11-06"); // 21:00Z + 3:30 = next day in Tehran
    assert.equal(p1.jalali, "1405-08-15");
    assert.equal(p1.category, "بیعانه تاتو");
    assert.equal(out.entries.find((e) => e.id === "kbk:pay:p2")!.category, "واریز تاتو");
    const e1 = out.entries.find((e) => e.id === "kbk:exp:e1")!;
    assert.deepEqual([e1.date, e1.jalali, e1.datePrecision, e1.type, e1.category], ["2026-10-23", "1405-08-01", "month", "expense", "کرایه سالن"]);
    assert.equal(out.entries.find((e) => e.id === "kbk:exp:e2")!.category, "سایر هزینه");
  });

  it("filters by an inclusive Gregorian range and ids are stable", () => {
    const a = buildRadarFinanceExport(payments, expenses, { from: "2026-11-01", to: "2026-11-30" });
    assert.deepEqual(a.entries.map((e) => e.id), ["kbk:pay:p1", "kbk:pay:p2", "kbk:exp:e2"]);
    assert.deepEqual(a.range, { from: "2026-11-01", to: "2026-11-30" });
    const b = buildRadarFinanceExport([...payments].reverse(), [...expenses].reverse(), { from: "2026-11-01", to: "2026-11-30" });
    assert.deepEqual(b.entries, a.entries);
  });

  it("rejects malformed range days", () => {
    assert.equal(parseRadarDay(undefined), null);
    assert.equal(parseRadarDay(""), null);
    assert.equal(parseRadarDay("2026-02-28"), "2026-02-28");
    assert.throws(() => parseRadarDay("2026-02-30"));
    assert.throws(() => parseRadarDay("1405/08/01"));
    assert.throws(() => parseRadarDay("2026-01-01' or 1=1"));
    assert.throws(() => parseRadarDay(20260101));
  });

  it("names the file radar-finance-YYYYMMDD.json by the Tehran day", () => {
    assert.equal(radarFinanceFileName(new Date("2026-11-28T21:00:00Z")), "radar-finance-20261129.json");
  });
});

describe("radar finance export contract (real migrations, synthetic rows)", () => {
  let db: PGlite;
  const sql = { query: async <T>(q: string, params: unknown[]) => (await db.query(q, params as unknown[])).rows as T[] };

  before(async () => {
    db = new PGlite();
    for (const f of readdirSync(join(process.cwd(), "migrations")).filter((f) => f.endsWith(".sql")).sort()) {
      await db.exec(readFileSync(join(process.cwd(), "migrations", f), "utf8"));
    }
    await db.exec(`
      insert into tattoo_requests (id, customer_id, customer_name, customer_phone, request_type, style, idea, placement,
        size_cm, status, price_min_toman, price_max_toman, session_count, session_minutes, deposit_toman, paid_toman, tracking_code)
      values ('r1','c1','مشتری نمونه','09000000001','new','fine line','گل','ساعد','10x5','booked',1,1,1,60,0,0,'T1');
      insert into tattoo_payments (id, request_id, amount_toman, note, created_at)
        values ('p1','r1',500000,'بیعانه','2026-11-05T08:00:00Z'), ('p2','r1',250000,'یادداشت خصوصی','2026-11-07T08:00:00Z');
      insert into studio_expenses (id, user_id, category, title, amount_toman, month_jy, month_jm, note)
        values ('e1','owner','supplies','عنوان خصوصی',700000,1405,8,'یادداشت'), ('e2','someone-else','supplies','x',1,1405,8,null);
    `);
  });

  it("reads only the owner's expenses and never customer or free-text fields; writes nothing", async () => {
    const before = (await db.query<{ n: number }>(`select count(*)::int as n from studio_expenses`)).rows[0].n;
    const out = await exportRadarFinance(sql, "owner");
    const after = (await db.query<{ n: number }>(`select count(*)::int as n from studio_expenses`)).rows[0].n;
    assert.equal(before, after);
    assert.deepEqual(out.entries.map((e) => e.id).sort(), ["kbk:exp:e1", "kbk:pay:p1", "kbk:pay:p2"]);
    const text = JSON.stringify(out);
    for (const secret of ["مشتری نمونه", "09000000001", "fine line", "ساعد", "خصوصی", "یادداشت", "r1", "someone-else"]) {
      assert.ok(!text.includes(secret), `leaked: ${secret}`);
    }
  });
});
