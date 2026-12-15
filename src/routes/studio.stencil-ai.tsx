import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Layers, RefreshCw, Sparkles, Trash2, Wifi } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SignedOutPanel } from "@/components/layout/auth-required";
import { Shell } from "@/components/layout/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export const Route = createFileRoute("/studio/stencil-ai")({
  component: StencilAiPage,
  head: () => ({ meta: [{ title: "هوش مصنوعی نقطه‌خط" }, { name: "robots", content: "noindex" }] }),
});

type Flags = { appKey: boolean; cloudflareAccount: boolean; cloudflareToken: boolean };
type EntryTest = { ok: boolean; message: string; at: string } | null;
type PrimaryEntry = { account: string; exhaustedUntil: string | null; test: EntryTest };
type ExtraEntry = { id: number; label: string; account: string; tokenSet: boolean; exhaustedUntil: string | null; test: EntryTest };
type SlotRow = {
  id: string;
  name: string;
  provider: string;
  model?: string;
  cost: "free-quota" | "free-credit" | "paid" | "pending";
  wired: boolean;
  ready: boolean;
  enabled: boolean;
  account?: string;
  extraId?: number;
  canTest: boolean;
  exhaustedUntil: string | null;
  test: EntryTest;
};
type OwnerStatus = {
  slots?: SlotRow[];
  keys?: { pollinations: boolean; agnes: boolean };
  ok: boolean;
  ready?: boolean;
  stored?: Flags;
  fromEnv?: Flags;
  primary?: PrimaryEntry | null;
  extras?: ExtraEntry[];
  error?: string;
};

function tehranTime(iso: string) {
  try {
    return new Date(iso).toLocaleString("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

type TestResult = {
  ok: boolean;
  reachable?: boolean;
  tokenOk?: boolean;
  accountOk?: boolean;
  ms?: number;
  message?: string;
  error?: string;
};

const COST_FA: Record<SlotRow["cost"], string> = {
  "free-quota": "رایگان · سهمیه روزانه",
  "free-credit": "رایگان · با اعتبار رایگان کلید",
  paid: "پولی · فقط اگر خودت کلید گذاشتی",
  pending: "منتظر کلید",
};

function SlotItem({
  index,
  slot,
  busy,
  onTest,
  onRemove,
  onUp,
  onDown,
  onToggle,
}: {
  index: number;
  slot: SlotRow;
  busy: boolean;
  onTest: () => void;
  onRemove?: () => void;
  onUp?: () => void;
  onDown?: () => void;
  onToggle: () => void;
}) {
  const state = !slot.wired ? "منتظر کلید و اتصال" : !slot.ready ? "کلید ندارد" : !slot.enabled ? "غیرفعال" : slot.exhaustedUntil ? `سهمیه تمام شده؛ تا ${tehranTime(slot.exhaustedUntil)} کنار گذاشته می‌شود` : "آماده";
  const stateCls = !slot.wired || !slot.ready || !slot.enabled ? "bg-slate-100 text-slate-700" : slot.exhaustedUntil ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800";
  return (
    <li className="grid gap-2 rounded-2xl border border-border bg-white px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold">
          {index}. {slot.name}
        </span>
        <span dir="ltr" className="text-xs text-muted">
          {slot.account ?? ""}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className={`rounded-full px-3 py-1 ${stateCls}`}>{state}</span>
        <span className="rounded-full bg-[#f6f4ff] px-3 py-1 text-[#5b43d6]">{COST_FA[slot.cost]}</span>
        {slot.test ? (
          <span className={`rounded-full px-3 py-1 ${slot.test.ok ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
            آخرین آزمایش: {slot.test.ok ? "سالم" : "ناموفق"}
          </span>
        ) : slot.canTest ? (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">آزمایش نشده</span>
        ) : null}
      </div>
      {slot.test && !slot.test.ok ? <p className="text-xs leading-6 text-red-800">{slot.test.message}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy || !slot.wired} onClick={onToggle}>
          {slot.enabled ? "غیرفعال کن" : "فعال کن"}
        </Button>
        {slot.canTest ? (
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onTest}>
            آزمایش اتصال
          </Button>
        ) : null}
        {onUp ? (
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onUp} aria-label="بالاتر">
            <ArrowUp className="size-4" />
          </Button>
        ) : null}
        {onDown ? (
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onDown} aria-label="پایین‌تر">
            <ArrowDown className="size-4" />
          </Button>
        ) : null}
        {onRemove ? (
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onRemove} aria-label="حذف">
            <Trash2 className="size-4" />
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function Flag({ on, label }: { on: boolean; label: string }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-white px-4 py-3">
      <span className="text-sm font-medium">{label}</span>
      <span
        className={`rounded-full px-3 py-1 text-xs font-bold ${on ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}
      >
        {on ? "ثبت شده" : "ثبت نشده"}
      </span>
    </li>
  );
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "same-origin", cache: "no-store", ...init });
  const data = (await res.json().catch(() => null)) as T & { error?: string };
  if (!res.ok) {
    const err = new Error((data && data.error) || "انجام نشد.");
    (err as Error & { status: number }).status = res.status;
    throw err;
  }
  return data;
}

function StencilAiPage() {
  const { user, isPending, sessionError, retry } = useCurrentUserState();
  const [status, setStatus] = useState<OwnerStatus | null>(null);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);
  const [cfApiToken, setCfApiToken] = useState("");
  const [cfAccountId, setCfAccountId] = useState("");
  const [appKey, setAppKey] = useState("");
  const [xToken, setXToken] = useState("");
  const [xAccount, setXAccount] = useState("");
  const [xLabel, setXLabel] = useState("");
  const [polKey, setPolKey] = useState("");

  const load = useCallback(async () => {
    setError("");
    setForbidden(false);
    try {
      const data = await api<OwnerStatus>("/api/stencil-ai?op=owner-status");
      setStatus(data);
    } catch (e) {
      setStatus(null);
      const statusCode = (e as Error & { status?: number }).status;
      if (statusCode === 401) setForbidden(true);
      setError(e instanceof Error ? e.message : "بارگذاری انجام نشد.");
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  if (!user) {
    return (
      <SignedOutPanel
        title="هوش مصنوعی نقطه‌خط"
        next="/studio/stencil-ai"
        loading={isPending}
        error={sessionError}
        onRetry={retry}
      />
    );
  }

  const stored = status?.stored;
  const fromEnv = status?.fromEnv;
  const appKeyOn = Boolean(stored?.appKey || fromEnv?.appKey);
  const accountOn = Boolean(stored?.cloudflareAccount || fromEnv?.cloudflareAccount);
  const tokenOn = Boolean(stored?.cloudflareToken || fromEnv?.cloudflareToken);
  const anyOn = appKeyOn || accountOn || tokenOn;

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body: Record<string, string> = {};
      if (cfApiToken.trim()) body.cfApiToken = cfApiToken.trim();
      if (cfAccountId.trim()) body.cfAccountId = cfAccountId.trim();
      if (appKey.trim()) body.appKey = appKey.trim();
      if (!anyOn && (!body.cfApiToken || !body.cfAccountId || !body.appKey)) {
        throw new Error("برای بار اول هر سه مقدار را وارد کن.");
      }
      if (!Object.keys(body).length) throw new Error("برای جایگزینی، مقدار تازه را در همان فیلد بنویس.");
      await api("/api/stencil-ai?op=configure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setCfApiToken("");
      setCfAccountId("");
      setAppKey("");
      setTest(null);
      toast.success("ذخیره شد. مقدارها دیگر روی این صفحه نشان داده نمی‌شوند.");
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "ذخیره نشد.";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function extraOp(op: string, body: Record<string, unknown>, okMsg?: string) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/stencil-ai?op=${op}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (okMsg) toast.success(okMsg);
      await load();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "انجام نشد.";
      setError(msg);
      toast.error(msg);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addExtra(e: FormEvent) {
    e.preventDefault();
    const ok = await extraOp("cf-add", { cfAccountId: xAccount.trim(), cfApiToken: xToken.trim(), label: xLabel.trim() }, "حساب پشتیبان اضافه شد. حالا آزمایش اتصالش را بزن.");
    if (ok) {
      setXToken("");
      setXAccount("");
      setXLabel("");
    }
  }

  async function saveSlots(next: SlotRow[]) {
    await extraOp("slots-save", { slots: next.map((s) => ({ id: s.id, enabled: s.enabled })) });
  }

  async function savePolKey(e: FormEvent) {
    e.preventDefault();
    const ok = await extraOp("configure", { pollinationsKey: polKey.trim() }, "کلید Pollinations ذخیره شد. آزمایش اتصالش را بزن.");
    if (ok) setPolKey("");
  }

  async function testExtra(slot: string) {
    setBusy(true);
    try {
      const data = await api<TestResult>("/api/stencil-ai?op=test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slot }) });
      if (data.ok) toast.success(data.message || "اتصال برقرار است.");
      else toast.error(data.message || data.error || "اتصال برقرار نشد.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "آزمایش انجام نشد.");
    } finally {
      setBusy(false);
      await load();
    }
  }

  async function runTest() {
    setBusy(true);
    setError("");
    try {
      const data = await api<TestResult>("/api/stencil-ai?op=test", { method: "POST" });
      setTest(data);
      if (data.ok) toast.success(data.message || "اتصال برقرار است.");
      else toast.error(data.message || data.error || "اتصال برقرار نشد.");
      void load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "آزمایش انجام نشد.";
      setTest(null);
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell variant="admin">
      <div className="mx-auto max-w-xl space-y-5" dir="rtl">
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#7b61ff]">نقطه‌خط</p>
            <h1 className="text-2xl font-black">هوش مصنوعی نقطه‌خط</h1>
            <p className="mt-2 text-sm leading-7 text-muted">
              توکن کلادفلر، شناسه حساب و رمز اپ را این‌جا وارد کن. فقط وضعیت ثبت‌شدن نشان داده می‌شود؛ خود مقدارها هرگز روی صفحه یا از سرور برنمی‌گردند. برای عوض کردن، مقدار تازه را بنویس و ذخیره کن.
            </p>
          </div>
          <Button variant="outline" onClick={() => void load()} disabled={busy} aria-label="بازخوانی">
            <RefreshCw className="size-4" />
          </Button>
        </header>

        {forbidden ? (
          <p role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-900">
            این صفحه فقط برای مدیر استودیو است.
          </p>
        ) : null}

        {error && !forbidden ? (
          <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </p>
        ) : null}

        <section className="rounded-3xl border border-border bg-white p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Sparkles className="size-4" /> وضعیت ذخیره
          </h2>
          <ul className="space-y-2">
            <Flag on={tokenOn} label="توکن کلادفلر" />
            <Flag on={accountOn} label="شناسه حساب کلادفلر" />
            <Flag on={appKeyOn} label="رمز اتصال اپ" />
          </ul>
        </section>

        <form className="grid gap-3 rounded-3xl border border-border bg-white p-4" onSubmit={(e) => void save(e)} autoComplete="off">
          <h2 className="font-bold">{anyOn ? "جایگزینی مقدارها" : "ثبت مقدارها"}</h2>
          <label className="grid gap-1 text-sm">
            توکن API کلادفلر
            <Input
              type="password"
              name="cf-api-token"
              autoComplete="off"
              dir="ltr"
              className="h-12"
              value={cfApiToken}
              onChange={(e) => setCfApiToken(e.target.value)}
              placeholder={tokenOn ? "برای جایگزینی، توکن تازه را بنویس" : "توکن را این‌جا وارد کن"}
            />
          </label>
          <label className="grid gap-1 text-sm">
            شناسه حساب کلادفلر
            <Input
              type="password"
              name="cf-account-id"
              autoComplete="off"
              dir="ltr"
              className="h-12"
              value={cfAccountId}
              onChange={(e) => setCfAccountId(e.target.value)}
              placeholder={accountOn ? "برای جایگزینی، شناسه تازه را بنویس" : "شناسه ۳۲ حرفی حساب"}
            />
          </label>
          <label className="grid gap-1 text-sm">
            رمز اتصال اپ (حداقل ۱۲ حرف)
            <Input
              type="password"
              name="stencil-app-key"
              autoComplete="new-password"
              dir="ltr"
              className="h-12"
              minLength={12}
              value={appKey}
              onChange={(e) => setAppKey(e.target.value)}
              placeholder={appKeyOn ? "برای جایگزینی، رمز تازه را بنویس" : "همان رمزی که در تنظیمات اپ می‌زنی"}
            />
          </label>
          <p className="text-xs leading-6 text-muted">
            فیلد خالی مقدار قبلی را عوض نمی‌کند. بعد از ذخیره، فیلدها پاک می‌شوند و مقدار ذخیره‌شده دیگر دیده نمی‌شود. همین رمز را یک‌بار در تنظیمات اپ «نقطه‌خط» هم وارد کن.
          </p>
          <Button type="submit" disabled={busy || forbidden} className="h-12 rounded-2xl font-bold">
            ذخیره
          </Button>
        </form>

        <section className="rounded-3xl border border-border bg-white p-4">
          <h2 className="mb-2 flex items-center gap-2 font-bold">
            <Wifi className="size-4" /> آزمایش اتصال
          </h2>
          <p className="mb-3 text-sm leading-7 text-muted">
            یک درخواست کوچک از همین سرور به کلادفلر می‌فرستد. تصویر نمی‌سازد و مقدار ذخیره‌شده را نشان نمی‌دهد. فقط می‌گوید آیا کلادفلر از آی‌پی سرور در دسترس است و توکن کار می‌کند یا نه.
          </p>
          <Button type="button" variant="outline" disabled={busy || forbidden} className="h-12 w-full rounded-2xl font-bold" onClick={() => void runTest()}>
            آزمایش اتصال
          </Button>
          {test ? (
            <ul className="mt-3 space-y-2" aria-live="polite">
              <Flag on={Boolean(test.reachable)} label="دسترسی سرور به کلادفلر" />
              <Flag on={Boolean(test.tokenOk)} label="درستی توکن" />
              <Flag on={Boolean(test.accountOk)} label="دسترسی به حساب و Workers AI" />
              <li className="rounded-2xl bg-[#f6f4ff] px-4 py-3 text-sm leading-7">{test.message || test.error}</li>
            </ul>
          ) : null}
        </section>

        <section className="rounded-3xl border border-border bg-white p-4">
          <h2 className="mb-2 flex items-center gap-2 font-bold">
            <Layers className="size-4" /> ترتیب حساب‌ها (پشتیبان خودکار)
          </h2>
          <p className="mb-3 text-sm leading-7 text-muted">
            اسکیچ همیشه اول از ردیف شماره ۱ استفاده می‌کند. وقتی سهمیه‌اش تمام شد یا خطای محدودیت داد، خودکار می‌رود سراغ ردیف فعال بعدی و حساب تمام‌شده تا ساعت ۳:۳۰ بامداد (به وقت تهران) دوباره امتحان نمی‌شود. فقط وقتی همه تمام شده باشند، خطا نشان داده می‌شود.
          </p>
          <ul className="space-y-2">
            {(status?.slots ?? []).map((s, i, all) => {
              const swap = (j: number) => {
                const next = [...all];
                [next[i], next[j]] = [next[j]!, next[i]!];
                void saveSlots(next);
              };
              return (
                <SlotItem
                  key={s.id}
                  index={i + 1}
                  slot={s}
                  busy={busy || forbidden}
                  onTest={() => void testExtra(s.id)}
                  onToggle={() => void saveSlots(all.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)))}
                  onRemove={s.extraId != null ? () => void extraOp("cf-remove", { id: s.extraId }, "حذف شد.") : undefined}
                  onUp={i > 0 ? () => swap(i - 1) : undefined}
                  onDown={i < all.length - 1 ? () => swap(i + 1) : undefined}
                />
              );
            })}
          </ul>
          <form className="mt-4 grid gap-3" onSubmit={(e) => void savePolKey(e)} autoComplete="off">
            <h3 className="text-sm font-bold">کلید Pollinations (رایگان)</h3>
            <p className="text-xs leading-6 text-muted">
              Pollinations برای ساخت تصویر کلید لازم دارد. کلید رایگان را از enter.pollinations.ai بگیر؛ اعتبار رایگان آن محدود است و همه مدل‌های Pollinations از یک اعتبار مصرف می‌کنند. وضعیت: {status?.keys?.pollinations ? "ثبت شده" : "ثبت نشده"}.
            </p>
            <Input type="password" name="pollinations-key" autoComplete="new-password" dir="ltr" className="h-12" value={polKey} onChange={(e) => setPolKey(e.target.value)} placeholder={status?.keys?.pollinations ? "برای جایگزینی، کلید تازه را بنویس" : "کلید Pollinations"} />
            <Button type="submit" variant="outline" disabled={busy || forbidden || polKey.trim().length < 8} className="h-12 rounded-2xl font-bold">
              ذخیره کلید
            </Button>
          </form>
          <form className="mt-4 grid gap-3" onSubmit={(e) => void addExtra(e)} autoComplete="off">
            <h3 className="text-sm font-bold">افزودن حساب پشتیبان</h3>
            <Input dir="ltr" className="h-12" value={xLabel} onChange={(e) => setXLabel(e.target.value)} placeholder="نام دلخواه (اختیاری)" maxLength={40} />
            <Input type="password" name="cf-extra-account" autoComplete="off" dir="ltr" className="h-12" value={xAccount} onChange={(e) => setXAccount(e.target.value)} placeholder="شناسه ۳۲ حرفی حساب" />
            <Input type="password" name="cf-extra-token" autoComplete="new-password" dir="ltr" className="h-12" value={xToken} onChange={(e) => setXToken(e.target.value)} placeholder="توکن API این حساب" />
            <Button type="submit" disabled={busy || forbidden || !xAccount.trim() || !xToken.trim()} className="h-12 rounded-2xl font-bold">
              افزودن به انتهای لیست
            </Button>
          </form>
        </section>
      </div>
    </Shell>
  );
}
