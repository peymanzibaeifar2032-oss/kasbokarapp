import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, CreditCard, FileDown, RefreshCw } from "lucide-react";
import { Mark, type MarkName } from "@/components/studio/marks";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { OwnerCalendar } from "@/components/calendar/owner-calendar";
import { JalaliDatePicker } from "@/components/calendar/jalali-date-picker";
import { InstagramChip } from "@/components/studio/instagram-chip";
import { DesignThumbs } from "@/components/studio/design-thumbs";
import { StudioApprenticeBoard } from "@/components/studio/apprentice-board";
import { StudioArtistBoard, StudioChairShare } from "@/components/studio/artist-board";
import { StudioFillInBoard } from "@/components/studio/fill-in-board";
import { StudioTomorrowDesk } from "@/components/studio/tomorrow-desk";
import { CustomerFileDetails, isUnreliableCustomer, UnreliableBadge, type CustomerFileBrief } from "@/components/studio/customer-file-brief";
import { ConsentSignature } from "@/components/studio/consent-signature";
import { DurationFields, formatSitting } from "@/components/studio/duration-fields";
import { ConsentBoard, drawConsentSheet, shrinkConsentSheet } from "@/components/studio/consent-board";
import { ReferralAdmin } from "@/components/studio/referral-admin";
import { StudioJobForm } from "@/components/studio/job-form";
import { StudioMonthFinance } from "@/components/studio/month-finance";
import { RadarResearchPairCard } from "@/components/studio/radar-research-pair";
import { RadarResearchAccessCard } from "@/components/studio/radar-research-access";
import { RadarFinanceExportButton } from "@/components/studio/radar-finance-export";
import { GoalsBoard } from "@/components/studio/goals-board";
import { TattooPrepDesk } from "@/components/tattoo-prep/desk";
import { SignedOutPanel } from "@/components/layout/auth-required";
import { Shell } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { JALALI_MONTHS, gregorianToJalali, jalaliMonthGrid, shiftJalaliMonth, toFaDigits } from "@/lib/calendar/jalali";
import { formatFaDate, formatFaDateTime, toEnDigits, toSmsLink } from "@/lib/format";
import { firstOpenCustomerDay, jalaliDayLabel, shiftTehranDayKey, tehranClock, tehranDayKey, tehranLocalToIso, tehranWeekBounds } from "@/lib/hours";
import { friendlyError, saveAction } from "@/lib/save";
import { isTehranThursday, thursdayBusyKeys } from "@/lib/studio-apprentices";
import type { StudioFillIn } from "@/lib/server/studio-fill-ins";
import { compressImage, downloadImage } from "@/lib/design-images";
import type { CustomerFileSummary } from "@/lib/customer-file-summary";
import { downloadStudioJobsPdf } from "@/lib/studio-list-pdf";
import { TATTOO_REQUEST_LABEL } from "@/lib/tattoo-estimate";
import { isStudioOwnerEmail } from "@/lib/studio-owner";
import type { StudioArtistCard } from "@/lib/studio-artists";
import {
  TATTOO_ADMIN_STAGE_LABEL,
  TATTOO_SETTLEMENT_PRESETS,
  bookingConfirmSms,
  sessionFoodSms,
  honorificForName,
  digitsOnly,
  formatCardNumber,
  formatGroupedDigits,
  formatTattooToman,
  isTattooReviewOverdue,
  aftercareSms,
  aftercareGuideSms,
  prepBeforeTattooSms,
  balanceSms,
  depositCardSms,
  bookingReminderSms,
  proposalSeenSms,
  paymentDetailsText,
  studioVisitText,
  STUDIO_ADDRESS,
  STUDIO_CONTACT_PHONE,
  tattooBalance,
  tattooStage,
} from "@/lib/tattoo-flow";
import type { Booking, Business, Profile, TattooRequest } from "@/lib/types";
import { cn } from "@/lib/utils";

type PanelTab = "goals" | "requests" | "messages" | "jobs" | "contacts" | "calendar" | "money" | "apprentices" | "fill" | "artists" | "consent" | "club" | "prep";

const panelTabs: PanelTab[] = ["goals", "requests", "messages", "jobs", "contacts", "calendar", "money", "apprentices", "fill", "artists", "consent", "club", "prep"];

export const Route = createFileRoute("/studio/admin")({
  validateSearch: (search: Record<string, unknown>): { tab?: PanelTab } => {
    if (typeof search.tab === "string" && panelTabs.includes(search.tab as PanelTab)) return { tab: search.tab as PanelTab };
    return {};
  },
  component: StudioAdminPage,
});
type RequestFilter = "active" | "receipt" | "booked" | "consultation" | "all";

const CUSTOM_MESSAGES_KEY = "studio-custom-messages";

type CustomMessage = { id: string; title: string; text: string };

function readCustomMessages(): CustomMessage[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_MESSAGES_KEY) || "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomMessage =>
        !!item &&
        typeof item === "object" &&
        typeof (item as CustomMessage).id === "string" &&
        typeof (item as CustomMessage).title === "string" &&
        typeof (item as CustomMessage).text === "string",
    );
  } catch {
    return [];
  }
}

function ReadyMessages() {
  const [custom, setCustom] = useState<CustomMessage[]>([]);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [composer, setComposer] = useState(false);
  useEffect(() => {
    setCustom(readCustomMessages());
  }, []);
  function saveCustom(next: CustomMessage[]) {
    setCustom(next);
    localStorage.setItem(CUSTOM_MESSAGES_KEY, JSON.stringify(next));
  }
  function addCustom() {
    const body = text.trim();
    if (body.length < 2) {
      toast.error("متن را بنویس.");
      return;
    }
    const next = [
      { id: `${Date.now()}`, title: title.trim() || "متن دستی", text: body },
      ...custom,
    ].slice(0, 40);
    saveCustom(next);
    setTitle("");
    setText("");
    toast.success("متن ذخیره شد.");
  }
  const boxes = [
    {
      title: "۱. مشخصات واریز",
      text: paymentDetailsText(),
    },
    {
      title: "۲. آدرس",
      text: ["آدرس استودیو", STUDIO_ADDRESS, `تلفن: ${STUDIO_CONTACT_PHONE}`].join("\n"),
    },
    {
      title: "۳. لینک درخواست مشتری",
      text: "https://kasbokarapp.com/studio/request",
      ltr: true,
    },
    {
      title: "روزهای خالی برای استوری",
      text: "https://kasbokarapp.com/studio/open",
      ltr: true,
    },
    {
      title: "۴. لینک پنل ادمین",
      text: "https://kasbokarapp.com/studio/admin",
      ltr: true,
    },
    {
      title: "آماده‌سازی قبل تاتو",
      text: [
        "آماده‌سازی قبل تاتو",
        "",
        "از حالا تا روز اجرا این‌ها را نخورید: قهوه، قرص آسپرین، نوشابه گازدار و مشروب. مشروب پوست را کم‌آب می‌کند و رنگ را بد می‌گیرد.",
        "",
        "اگر می‌توانید یک کرم آبرسان بگیرید و پوست محل تاتو را با آن نرم نگه دارید.",
        "",
        "شب قبل از تاتو، از ساعت ۱۰ شب بخوابید و ۸ ساعت خواب کامل داشته باشید تا خواب عمیق باشد.",
        "",
        "شب قبل، سرم قندی‌نمکی به همراه آمپول دگزامتازون بزنید تا التهاب کمتر شود.",
        "",
        "صبح روز اجرا تغذیه کافی همراه بیاورید تا وسط کار ضعف نکنید.",
      ].join("\n"),
    },
    {
      title: "۶. لوکیشن سالن",
      text: "https://maps.google.com/maps?q=83HH%2BRW2%D8%8C%2B%DA%A9%D8%B1%D9%85%D8%A7%D9%86%D8%B4%D8%A7%D9%87%D8%8C%2B%D8%A7%D8%B3%D8%AA%D8%A7%D9%86%2B%DA%A9%D8%B1%D9%85%D8%A7%D9%86%D8%B4%D8%A7%D9%87%D8%8C%2B%D8%A7%DB%8C%D8%B1%D8%A7%D9%86&sll=34.32978347498267,47.07965947687626",
      ltr: true,
    },
    {
      title: "۷. آدرس بسته‌های پستی",
      text: [
        "پیمان زیبائی‌فر",
        STUDIO_CONTACT_PHONE,
        "کرمانشاه، گلایول، بلوار ۱۷ شهریور، بلوار ارشاد (چهارراه ارشاد)، چهارراه بسیج، بغل موتورسیکلت‌فروشی فقیرزاده، مجتمع ارشاد، طبقه ۴، واحد ۱۶",
        "کد پستی: 6714619524",
      ].join("\n"),
    },
  ];
  return (
    <div className="mt-5 grid w-full min-w-0 max-w-full gap-3 overflow-x-hidden">
      <p className="text-sm leading-7 text-muted">هر متن یک برگه است. کپی را بزن و در پیام مشتری بفرست.</p>
      <Button type="button" variant="outline" onClick={() => setComposer((value) => !value)}>{composer ? "بستن" : "متن تازه"}</Button>
      {composer ? (
      <section className="w-full min-w-0 rounded-2xl border border-[#1C3D52]/15 bg-[#F4EFE6] p-4">
        <h3 className="text-sm font-bold">متن جدید</h3>
        <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="عنوان، مثلاً یادآوری فردا" className="mt-3" maxLength={80} />
        <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="متن پیام را بنویس" className="mt-2" maxLength={2000} />
        <Button type="button" onClick={addCustom} className="mt-3">
          ذخیره متن
        </Button>
      </section>
      ) : null}
      {custom.map((box) => (
        <CopyBox key={box.id} title={box.title} text={box.text} onDelete={() => saveCustom(custom.filter((item) => item.id !== box.id))} />
      ))}
      {boxes.map((box) => (
        <CopyBox key={box.title} title={box.title} text={box.text} ltr={box.ltr} />
      ))}
    </div>
  );
}

function CopyBox({ title, text, ltr, onDelete }: { title: string; text: string; ltr?: boolean; onDelete?: () => void }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      toast.success("متن کپی شد.");
      window.setTimeout(() => setDone(false), 1500);
    } catch {
      toast.error("کپی نشد. متن را دستی انتخاب کنید.");
    }
  }
  return (
    <section className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-[#1C3D52]/10 bg-[#F4EFE6] p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 text-sm font-bold">{title}</h3>
        <div className="flex shrink-0 items-center gap-2">
          {onDelete ? (
            <button type="button" onClick={onDelete} className="inline-flex h-9 items-center rounded-xl border border-border px-3 text-xs font-bold text-muted">
              حذف
            </button>
          ) : null}
          <button type="button" onClick={() => void copy()} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-primary/30 px-3 text-xs font-bold">
            <Copy className="size-3.5" />
            {done ? "کپی شد" : "کپی"}
          </button>
        </div>
      </div>
      <div className="mt-3 w-full min-w-0 max-w-full overflow-hidden rounded-xl bg-bg p-3 text-sm leading-7">
        {text.split("\n").map((line, index) => (
          <CopyLine key={`${index}-${line}`} line={line} ltr={ltr} />
        ))}
      </div>
    </section>
  );
}

function CopyLine({ line, ltr }: { line: string; ltr?: boolean }) {
  if (!line) return <p className="h-3" />;
  if (ltr || line.startsWith("http")) {
    return <p dir="ltr" className="break-all text-left">{line}</p>;
  }
  const split = line.match(/^(.*?\S)\s+((?:IR)?[0-9][0-9\s-]{5,})$/);
  if (split) {
    return (
      <p className="break-words">
        {split[1]} <span dir="ltr" className="inline-block break-all">{split[2]}</span>
      </p>
    );
  }
  return <p className="break-words">{line}</p>;
}

/** Each section keeps one colour everywhere in the panel (tab, menu tile), like the Pocket calendar. */
const tabTint: Record<string, string> = {
  goals: "#7b61ff",
  calendar: "#4f7cff",
  jobs: "#0f9d8a",
  requests: "#f08a24",
  money: "#22a06b",
  contacts: "#2bb5d8",
  fill: "#f45b8c",
  consent: "#8b5cf6",
  club: "#e0a100",
  apprentices: "#7b61ff",
  messages: "#4f7cff",
  artists: "#0f9d8a",
  prep: "#f45b8c",
};

const tabMark: Record<string, MarkName> = {
  goals: "goals",
  calendar: "today",
  jobs: "jobs",
  requests: "inbox",
  money: "money",
  contacts: "contacts",
  fill: "wait",
  consent: "consent",
  club: "club",
  apprentices: "apprentice",
  messages: "messages",
  artists: "artists",
  prep: "designs",
};

function StudioAdminPage() {
  const { user, isPending, sessionError, retry } = useCurrentUserState();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const userId = user?.id;
  const owner = isStudioOwnerEmail(user?.primaryEmail);
  const [chairArtist, setChairArtist] = useState<StudioArtistCard | null>(null);
  const [accessReady, setAccessReady] = useState(false);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [requests, setRequests] = useState<TattooRequest[]>([]);
  const [occupiedDays, setOccupiedDays] = useState<string[]>([]);
  const [tab, setTabState] = useState<PanelTab>(search.tab ?? "calendar");
  const [menuOpen, setMenuOpen] = useState(false);
  const [filter, setFilter] = useState<RequestFilter>("active");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function setTab(next: PanelTab) {
    setTabState(next);
    setMenuOpen(false);
    void navigate({ search: { tab: next }, replace: true });
  }

  useEffect(() => {
    if (search.tab && search.tab !== tab) setTabState(search.tab);
  }, [search.tab, tab]);

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [nextBusinesses, nextBookings, nextOccupied] = await Promise.all([
        saveAction<Business[]>("mine"),
        saveAction<Booking[]>("ownerBookings"),
        saveAction<string[]>("studioOccupiedDays").catch(() => [] as string[]),
      ]);
      setBusinesses(nextBusinesses);
      setBookings(nextBookings);
      setOccupiedDays(nextOccupied);
      setLoading(false);
      try {
        const nextRequests = await saveAction<TattooRequest[]>("studioTattooRequests");
        setRequests(nextRequests);
      } catch (err) {
        setError(friendlyError(err));
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!userId) return;
    if (owner) {
      setChairArtist(null);
      setAccessReady(true);
      return;
    }
    let cancelled = false;
    void saveAction<StudioArtistCard | null>("studioWhoami")
      .then((row) => {
        if (!cancelled) setChairArtist(row);
      })
      .catch(() => {
        if (!cancelled) setChairArtist(null);
      })
      .finally(() => {
        if (!cancelled) setAccessReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, owner]);

  const staff = owner || Boolean(chairArtist);
  const ownPanel = !owner && Boolean(chairArtist);
  const panelName = chairArtist?.email?.toLowerCase() === "hanazibaeifar88h@gmail.com" ? "هانا زیبائی‌فر" : chairArtist?.name;

  useEffect(() => {
    if (!userId || !staff) return;
    let cancelled = false;
    void (async () => {
      try {
        await Promise.all([saveAction<Profile>("profile"), refresh()]);
      } catch (err) {
        if (!cancelled) setError(friendlyError(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, staff]);

  const filtered = useMemo(() => {
    const rows = requests.filter((request) => {
      if (!customerQueryMatch(query, request)) return false;
      if (filter === "consultation") return request.requestType === "consultation";
      if (filter === "receipt") return request.paymentStatus === "receipt_submitted";
      if (filter === "booked") return request.status === "booked";
      if (filter === "active")
        return (
          request.status === "submitted" ||
          request.status === "needs_info" ||
          request.status === "approved"
        );
      return true;
    });
    return [...rows].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  }, [filter, query, requests]);

  if (!user)
    return (
      <SignedOutPanel
        title="مدیریت تاتو"
        next="/studio/admin"
        loading={isPending}
        error={sessionError}
        onRetry={retry}
      />
    );

  if (!owner && !accessReady)
    return (
      <Shell variant="admin">
        <p className="text-sm text-muted">در حال بررسی دسترسی…</p>
      </Shell>
    );

  if (!staff)
    return (
      <Shell variant="admin">
        <h1 className="text-2xl font-bold">مدیریت تاتو</h1>
        <p className="mt-3 max-w-xl text-sm leading-7 text-muted">
          این صفحه فقط با ایمیل مدیر استودیو، یا ایمیلی که به‌عنوان همکار صندلی ثبت شده، باز می‌شود.
        </p>
        <Button asChild className="mt-6">
          <Link to="/studio/request">رفتن به فرم درخواست</Link>
        </Button>
      </Shell>
    );

  return (
    <Shell variant="admin">
      <div className="admin-tile relative overflow-hidden rounded-3xl border border-border bg-white p-4">
        <div className="admin-stripe absolute inset-x-0 top-0" aria-hidden />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/apps/tattoo-app-icon.png" alt="" className="size-12 shrink-0 rounded-2xl shadow-sm ring-2 ring-[#ece8ff]" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#7b61ff]">{ownPanel ? "پنل شخصی" : "استودیو"}</p>
              <h1 className="text-2xl font-black">{owner ? "میز کار" : panelName || "همکار"}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {owner ? (
              <>
                <a href="/studio/teach" className="inline-flex h-9 items-center rounded-full bg-[#f2f0ff] px-3 text-sm font-bold text-[#5b4ddb]">
                  آموزش تاتو
                </a>
                <a href="/studio/pocket-contacts" className="inline-flex h-9 items-center rounded-full bg-[#e8f6ff] px-3 text-sm font-bold text-[#0f6aa8]">
                  کد مخاطبین تقویم
                </a>
                <a href="/studio/stencil-ai" className="inline-flex h-9 items-center rounded-full bg-[#eefaf3] px-3 text-sm font-bold text-[#1a7a4c]">
                  هوش مصنوعی نقطه‌خط
                </a>
              </>
            ) : null}
            <Button variant="outline" size="sm" className="rounded-full bg-white" onClick={() => void refresh()}>
              <RefreshCw className="size-4" /> تازه‌سازی
            </Button>
          </div>
        </div>
        {owner ? (
          <a href="/studio/teach" className="admin-grad mt-4 flex h-14 items-center justify-center gap-2 rounded-2xl text-base font-black shadow-md">
            <Mark name="guide" className="size-5" />
            مدیریت آموزش تاتو
          </a>
        ) : null}
        {owner ? (
          <a
            href="/inkcare/admin/"
            className="mt-3 flex h-14 items-center justify-center gap-2 rounded-2xl text-base font-black text-white shadow-md"
            style={{ background: "linear-gradient(135deg, #e11d74, #7c3aed)" }}
          >
            مدیریت مراقبت تاتو (INKCARE)
          </a>
        ) : null}
      </div>
        <div className="admin-tile mt-3 flex w-full gap-1 overflow-x-auto rounded-2xl border border-border bg-white p-1">
          {(
            [
              ...(owner ? [["goals", "مدیریت اهداف من"] as const] : []),
              ["calendar", "امروز"],
              ["jobs", "نوبت‌ها"],
              ["requests", `ورودی ${new Intl.NumberFormat("fa-IR").format(requests.length)}`],
              ["money", owner || ownPanel ? "صندوق" : "سهم من"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => { setMenuOpen(false); setTab(id); }}
              className={cn(
                "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition-colors",
                tab === id ? "text-white shadow-sm" : "text-[#3a4466] hover:bg-[#f4f3ff]",
              )}
              style={tab === id ? { background: `linear-gradient(135deg, ${tabTint[id]}, ${tabTint[id]}cc)` } : undefined}
            >
              <span
                className="grid size-6 place-items-center rounded-lg"
                style={tab === id ? { background: "rgba(255,255,255,.22)" } : { background: `${tabTint[id]}1f`, color: tabTint[id] }}
              >
                <Mark name={tabMark[id]} className="size-4" />
              </span>
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-bold",
              menuOpen || !["calendar", "jobs", "requests", "money"].includes(tab) ? "bg-[#f2f0ff] text-[#5b4ddb] shadow-sm" : "text-[#3a4466]",
            )}
            aria-expanded={menuOpen}
            aria-label="منوی بخش‌ها"
          >
            <span className="flex w-4 flex-col gap-1" aria-hidden>
              <span className="h-0.5 rounded-full bg-current" />
              <span className="h-0.5 rounded-full bg-current" />
              <span className="h-0.5 rounded-full bg-current" />
            </span>
            منو
          </button>
        </div>
      {menuOpen ? (
        <div className="fixed inset-0 z-50">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="بستن منو" onClick={() => setMenuOpen(false)} />
          <nav className="absolute inset-y-0 right-0 flex w-[min(100%,20rem)] flex-col gap-4 overflow-y-auto bg-[#f6f7fc] p-4 text-[#1b2440] shadow-2xl">
            <div className="admin-stripe -mx-4 -mt-4 mb-1 h-1 rounded-none" aria-hidden />
            <div className="flex items-center justify-between">
              <p className="text-base font-black">بخش‌های پنل</p>
              <button type="button" className="h-11 rounded-xl px-3 text-sm font-bold" onClick={() => setMenuOpen(false)}>
                بستن
              </button>
            </div>
            {(
              [
                ["کار امروز", [
                  ["calendar", "امروز"],
                  ["jobs", "نوبت‌ها"],
                  ["requests", "ورودی"],
                  ["money", owner || ownPanel ? "صندوق" : "سهم من"],
                ]],
                ["مشتری", [
                  ["contacts", "مشتریان"],
                  ["fill", "انتظار"],
                  ["consent", "رضایت‌نامه"],
                  ["messages", "پیام‌ها"],
                ]],
                ["استودیو", [
                  ...(owner || ownPanel ? [["apprentices", "هنرجوها"] as const] : []),
                  ...(owner ? [["artists", "همکاران"] as const, ["club", "باشگاه"] as const, ["goals", "مدیریت اهداف من"] as const] : []),
                ]],
                ["ابزار", owner ? [["prep", "آماده‌سازی طرح"] as const] : []],
              ] as const
            ).map(([title, items]) =>
              items.length ? (
                <div key={title} className="grid gap-1">
                  <p className="px-2 text-xs font-bold text-[#616d87]">{title}</p>
                  {items.map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className={cn(
                        "flex h-12 items-center gap-2 rounded-2xl px-2 text-right text-sm font-bold shadow-sm",
                        tab === id ? "text-white" : "bg-white",
                      )}
                      style={tab === id ? { background: `linear-gradient(135deg, ${tabTint[id]}, ${tabTint[id]}cc)` } : undefined}
                    >
                      <span
                        className="grid size-8 place-items-center rounded-xl"
                        style={tab === id ? { background: "rgba(255,255,255,.22)" } : { background: `${tabTint[id]}1f`, color: tabTint[id] }}
                      >
                        <Mark name={tabMark[id]} className="size-4" />
                      </span>
                      {label}
                    </button>
                  ))}
                </div>
              ) : null,
            )}
            {owner ? (
              <>
                <a href="/studio/teach" className="admin-grad flex h-12 items-center gap-2 rounded-2xl px-3 text-sm font-bold shadow-sm">
                  <Mark name="guide" className="size-4" />
                  آموزش تاتو
                </a>
                <a href="/studio/pocket-contacts" className="flex h-12 items-center gap-2 rounded-2xl bg-[#e8f6ff] px-3 text-sm font-bold text-[#0f6aa8] shadow-sm">
                  کد مخاطبین تقویم
                </a>
                <a href="/studio/stencil-ai" className="flex h-12 items-center gap-2 rounded-2xl bg-[#eefaf3] px-3 text-sm font-bold text-[#1a7a4c] shadow-sm">
                  هوش مصنوعی نقطه‌خط
                </a>
              </>
            ) : null}
          </nav>
        </div>
      ) : null}

      {tab === "prep" && owner ? (
        <div className="mt-4">
          <TattooPrepDesk embedded />
        </div>
      ) : null}

      {tab === "goals" && owner ? <GoalsBoard /> : null}
      {tab === "goals" && owner ? <RadarResearchAccessCard /> : null}
      {tab === "goals" && owner ? <RadarResearchPairCard /> : null}
      {tab === "messages" ? <ReadyMessages /> : null}
      {tab === "consent" ? <ConsentBoard /> : null}
      {tab === "club" && owner ? <ReferralAdmin /> : null}

      {!loading && !error && (tab === "calendar" || tab === "jobs" || tab === "requests") ? (
        <StudioTomorrowDesk
          requests={requests}
          showToday={tab === "calendar" || tab === "jobs"}
          onOpenReceipts={() => {
            setTab("requests");
            setFilter("receipt");
          }}
        />
      ) : null}

      {error ? (
        <div className="mt-5 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-sm text-destructive">{error}</p>
          <Button className="mt-3" variant="outline" onClick={() => void refresh()}>
            تلاش دوباره
          </Button>
        </div>
      ) : null}
      {loading ? <p className="mt-6 text-sm text-muted">در حال دریافت اطلاعات…</p> : null}

      {!loading && !error && tab === "calendar" ? (
        <OwnerCalendar items={bookings} businesses={businesses} onChange={() => void refresh()} personal={ownPanel} />
      ) : null}

      {!loading && !error && tab === "jobs" ? (
        <MonthJobsPanel businesses={businesses} bookings={bookings} onChange={() => void refresh()} personal={ownPanel} canEnroll={owner} />
      ) : null}

      {!loading && !error && tab === "contacts" ? <YearContactsPanel /> : null}

      {!loading && !error && tab === "fill" ? <StudioFillInBoard bookings={bookings} onPlaced={() => void refresh()} /> : null}

      {!loading && !error && tab === "apprentices" && (owner || ownPanel) ? <StudioApprenticeBoard /> : null}

      {!loading && !error && tab === "artists" && owner ? <StudioArtistBoard /> : null}

      {!loading && !error && tab === "money" ? (owner || ownPanel ? <StudioMonthFinance /> : <StudioChairShare />) : null}

      {!loading && !error && tab === "money" && owner ? <RadarFinanceExportButton /> : null}

      {!loading && !error && tab === "requests" ? (
        <div className="mt-5">
          <CustomerTempPassword />
          <div className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-white p-1 shadow-sm">
            {(
              [
                ["active", "در جریان"],
                ["consultation", "مشاوره"],
                ["receipt", "رسیدها"],
                ["booked", "قطعی"],
                ["all", "همه"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={cn(
                  "h-10 shrink-0 rounded-xl px-4 text-sm font-bold",
                  filter === value ? "bg-[#fff1e3] text-[#b45f0e] shadow-sm" : "text-muted",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی اسم یا شماره"
            className="mt-3"
          />
          <p className="mt-2 text-xs leading-6 text-muted">
            چند نوبت برای یک نفر پاک نمی‌شود. فول‌هند و فول‌بک چند جلسهٔ واقعی است، نه تکرار اشتباه.
            {filter === "consultation" ? " مشاوره تخصصی همین‌جا جدا آمده تا با نوبت اجرا قاطی نشود." : ""}
          </p>
          {!filtered.length ? (
            <p className="mt-5 rounded-2xl border border-border bg-surface p-5 text-sm text-muted">
              در این بخش درخواستی وجود ندارد. پیام دایرکت اینستاگرام خودش به این لیست نمی‌آید.
            </p>
          ) : null}
          <div className="mt-4 grid gap-4">