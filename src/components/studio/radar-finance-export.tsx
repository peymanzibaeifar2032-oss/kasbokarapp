import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { gregorianToJalali, jalaliMonthLength, jalaliToGregorian, shiftJalaliMonth, toFaDigits } from "@/lib/calendar/jalali";
import { tehranClock } from "@/lib/hours";
import { friendlyError, saveAction } from "@/lib/save";

type RangeKey = "all" | "year" | "month" | "previous";

const iso = (g: { gy: number; gm: number; gd: number }) =>
  `${g.gy}-${String(g.gm).padStart(2, "0")}-${String(g.gd).padStart(2, "0")}`;

function rangeFor(key: RangeKey) {
  if (key === "all") return {};
  const clock = tehranClock();
  const today = gregorianToJalali(clock.y, clock.m, clock.day);
  if (key === "year") {
    return { from: iso(jalaliToGregorian(today.jy, 1, 1)), to: iso(jalaliToGregorian(today.jy, 12, jalaliMonthLength(today.jy, 12))) };
  }
  const m = key === "month" ? { jy: today.jy, jm: today.jm } : shiftJalaliMonth(today.jy, today.jm, -1);
  return { from: iso(jalaliToGregorian(m.jy, m.jm, 1)), to: iso(jalaliToGregorian(m.jy, m.jm, jalaliMonthLength(m.jy, m.jm))) };
}

function todayStamp() {
  const clock = tehranClock();
  return `${clock.y}${String(clock.m).padStart(2, "0")}${String(clock.day).padStart(2, "0")}`;
}

/** Owner-only, read-only download of the money tab for the RADAR app. Contains no customer data. */
export function RadarFinanceExportButton() {
  const [range, setRange] = useState<RangeKey>("all");
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const data = await saveAction<{ count: number }>("radarFinanceExport", rangeFor(range));
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `radar-finance-${todayStamp()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`فایل رادار آماده شد (${toFaDigits(String(data.count ?? 0))} ردیف)`);
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="font-bold">خروجی برای اپ رادار</h3>
      <p className="mt-1 text-sm text-slate-600">
        فقط تاریخ، مبلغ، نوع (درآمد/هزینه) و دسته. نام، شماره و یادداشت مشتری داخل فایل نیست.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <NativeSelect className="h-11 min-w-36" value={range} onChange={(e) => setRange(e.target.value as RangeKey)} aria-label="بازه">
          <option value="all">همه</option>
          <option value="year">امسال</option>
          <option value="month">همین ماه</option>
          <option value="previous">ماه قبل</option>
        </NativeSelect>
        <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={() => void download()}>
          {busy ? "در حال آماده‌سازی…" : "دانلود فایل رادار"}
        </Button>
      </div>
    </div>
  );
}
