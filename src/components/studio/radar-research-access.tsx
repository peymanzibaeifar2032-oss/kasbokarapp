import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { friendlyError, saveAction } from "@/lib/save";

type Person = { id: string; email: string; name: string | null; status: "pending" | "approved" | "blocked"; daily_limit: number | null; logins: number; last_login_at: string | null; last_used_at: string | null };

const LABEL = { pending: "در انتظار", approved: "دسترسی دارد", blocked: "بسته شده" } as const;
const COLOR = { pending: "bg-amber-100 text-amber-800", approved: "bg-emerald-100 text-emerald-800", blocked: "bg-rose-100 text-rose-800" } as const;
const day = (s: string | null) => (s ? new Date(s).toLocaleDateString("fa-IR") : "—");

/** Owner-only: people who signed in to RADAR with Google; grant/revoke research access and a per-person daily limit. */
export function RadarResearchAccessCard() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [limits, setLimits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    try {
      const r = await saveAction<{ people: Person[] }>("radarAccessList", {});
      setPeople(r.people);
      setLimits(Object.fromEntries(r.people.map((p) => [p.id, p.daily_limit == null ? "" : String(p.daily_limit)])));
    } catch (err) {
      toast.error(friendlyError(err));
    }
  }
  useEffect(() => void load(), []);

  async function set(p: Person, status: Person["status"]) {
    setBusy(p.id);
    try {
      const lim = limits[p.id]?.trim() ?? "";
      const row = await saveAction<Person>("radarAccessSet", { id: p.id, status, dailyLimit: lim === "" ? null : Number(lim.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))) });
      setPeople((list) => (list ?? []).map((x) => (x.id === row.id ? row : x)));
      toast.success("ذخیره شد");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">دسترسی تحقیق رادار</h3>
        <Button type="button" size="sm" variant="outline" onClick={() => void load()}>تازه‌سازی</Button>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        هر کس در رادار (اندروید یا نسخه وب آیفون) «ورود با گوگل» بزند اینجا با وضعیت «در انتظار» می‌آید. «تأیید» = می‌تواند تحقیق کند؛ «بستن» = فوراً قطع می‌شود. سقف روزانه خالی = پیش‌فرض (۱۰).
      </p>
      {people === null ? <p className="mt-3 text-sm text-slate-500">در حال بارگذاری…</p> : null}
      {people?.length === 0 ? <p className="mt-3 text-sm text-slate-500">هنوز کسی وارد نشده است.</p> : null}
      <div className="mt-3 grid gap-2">
        {people?.map((p) => (
          <div key={p.id} className="rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{p.name || "بی‌نام"}</span>
              <span dir="ltr" className="text-xs text-slate-500">{p.email}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${COLOR[p.status]}`}>{LABEL[p.status]}</span>
            </div>
            <div className="mt-1 text-xs text-slate-500">آخرین ورود {day(p.last_login_at)} · آخرین تحقیق {day(p.last_used_at)} · {p.logins} ورود</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Input className="h-9 w-28" inputMode="numeric" placeholder="سقف روزانه" value={limits[p.id] ?? ""} onChange={(e) => setLimits((m) => ({ ...m, [p.id]: e.target.value }))} aria-label="سقف روزانه" />
              <Button type="button" size="sm" disabled={busy === p.id} onClick={() => void set(p, "approved")}>{p.status === "approved" ? "ذخیره سقف" : "تأیید"}</Button>
              {p.status !== "blocked" ? (
                <Button type="button" size="sm" variant="outline" disabled={busy === p.id} onClick={() => void set(p, "blocked")}>بستن</Button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
