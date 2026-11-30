import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { friendlyError, saveAction } from "@/lib/save";

/** Owner-only: create a one-time-shown pairing code for the RADAR app's Research feature. */
export function RadarResearchPairCard() {
  const [device, setDevice] = useState("گوشی من");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<{ token: string; id: string; expiresAt: string } | null>(null);

  async function create() {
    setBusy(true);
    try {
      setCode(await saveAction<{ token: string; id: string; expiresAt: string }>("radarResearchPairToken", { device }));
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="font-bold">کد اتصال «تحقیق رادار»</h3>
      <p className="mt-1 text-sm text-slate-600">
        برای هر گوشی یک کد بساز و در رادار ← تنظیمات تحقیق بچسبان. کد فقط یک بار نشان داده می‌شود و جایی ذخیره نمی‌شود.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Input className="h-11 max-w-48" value={device} maxLength={40} onChange={(e) => setDevice(e.target.value)} aria-label="نام گوشی" />
        <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={() => void create()}>
          {busy ? "در حال ساخت…" : "ساخت کد اتصال"}
        </Button>
      </div>
      {code ? (
        <div className="mt-3 grid gap-2">
          <textarea readOnly dir="ltr" className="h-24 w-full rounded-xl border p-2 font-mono text-xs" value={code.token} onFocus={(e) => e.currentTarget.select()} />
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Button type="button" size="sm" onClick={() => void navigator.clipboard?.writeText(code.token).then(() => toast.success("کپی شد"))}>کپی</Button>
            <span dir="ltr">id: {code.id}</span>
            <span>اعتبار تا {new Date(code.expiresAt).toLocaleDateString("fa-IR")}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
