import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { Shell } from "@/components/layout/shell";
import { latestNoghteKhat, faNum } from "@/lib/noghte-khat-release";

const getRelease = createServerFn({ method: "GET" }).handler(async () => latestNoghteKhat());

export const Route = createFileRoute("/apps/noghte-khat")({
  loader: () => getRelease(),
  head: () => ({ meta: [{ title: "دانلود اپ نقطه‌خط | کسب‌وکار" }] }),
  component: NoghteKhatPage,
});

function NoghteKhatPage() {
  const rel = Route.useLoaderData();
  const kb = Math.round(rel.size / 1024);
  return (
    <Shell>
      <main dir="rtl" className="mx-auto max-w-3xl">
        <section className="rounded-3xl border border-border bg-surface p-5 sm:p-8">
          <div className="flex items-center gap-4">
            <img src="/bio/apps/noghte-khat-icon.webp" alt="آیکون اپ نقطه‌خط" width={72} height={72} className="size-18 rounded-2xl" />
            <div>
              <h1 className="text-3xl font-semibold">نقطه‌خط</h1>
              <p className="text-sm text-muted" dir="ltr">Noghte-Khat</p>
            </div>
          </div>
          <p className="mt-5 text-base leading-8 text-fg/90">
            نقطه‌خط عکس را به طرح استنسیل تاتو تبدیل می‌کند: خط‌های نازک و واضح و هاشور ریز برای سایه، با فیلترهای آماده، تنظیم دقیق و ادغام لایه‌ها، و هوش مصنوعی اختیاری. بدون نوشتن پرامپت، آمادهٔ پرینتر حرارتی.
          </p>
          <p className="mt-4 text-sm text-muted">نسخه {faNum(rel.version)} · {faNum(kb)} کیلوبایت · اندروید</p>
          <a
            href="/api/noghte-khat-apk"
            className="mt-5 inline-flex min-h-12 items-center justify-center rounded-2xl bg-gradient-to-l from-violet-600 to-fuchsia-500 px-8 text-lg font-bold text-white"
          >
            دانلود اپ نقطه‌خط
          </a>
          <p className="mt-3 text-xs leading-6 text-muted">همیشه آخرین نسخه دانلود می‌شود. اگر گوشی پرسید، اجازهٔ نصب از این منبع را بدهید.</p>
        </section>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <img src="/bio/apps/noghte-khat-home.webp" alt="صفحهٔ آغاز نقطه‌خط" width={780} height={1688} loading="lazy" className="h-auto w-full rounded-2xl border border-border" />
          <img src="/bio/apps/noghte-khat-editor.webp" alt="پیش‌نمایش زنده و تنظیمات نقطه‌خط" width={780} height={1688} loading="lazy" className="h-auto w-full rounded-2xl border border-border" />
        </div>
      </main>
    </Shell>
  );
}
