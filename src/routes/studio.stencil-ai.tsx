import { createFileRoute } from "@tanstack/react-router";
import { RefreshCw, Sparkles, Wifi } from "lucide-react";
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
type OwnerStatus = { ok: boolean; ready?: boolean; stored?: Flags; fromEnv?: Flags; error?: string };
type TestResult = {
  ok: boolean;
  reachable?: boolean;
  tokenOk?: boolean;
  accountOk?: boolean;
  ms?: number;
  message?: string;
  error?: string;
};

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

  async function runTest() {
    setBusy(true);
    setError("");
    try {
      const data = await api<TestResult>("/api/stencil-ai?op=test", { method: "POST" });
      setTest(data);
      if (data.ok) toast.success(data.message || "اتصال برقرار است.");
      else toast.error(data.message || data.error || "اتصال برقرار نشد.");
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
      </div>
    </Shell>
  );
}
