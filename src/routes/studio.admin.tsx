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
            data-inkcare-full-navigation="true"
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              e.stopPropagation();
              window.location.assign("/inkcare/admin/");
            }}
            className="mt-3 flex min-h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-l from-[#e9407a] to-[#7c3aed] px-5 text-base font-bold text-white shadow-sm"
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
            {filtered.map((request) => (
              <TattooAdminCard
                key={request.id}
                request={request}
                requests={requests}
                businesses={businesses}
                bookings={bookings}
                occupiedDays={occupiedDays}
                canEnroll={owner}
                onChange={() => void refresh()}
              />
            ))}
          </div>
        </div>
      ) : null}
    </Shell>
  );
}

function tehranDateInput(iso: string | null) {
  if (!iso) return "";
  return tehranDayKey(new Date(iso));
}

function tehranTimeInput(iso: string | null) {
  if (!iso) return "12:00";
  const clock = tehranClock(new Date(iso));
  return `${String(clock.hh).padStart(2, "0")}:${String(clock.mm).padStart(2, "0")}`;
}

function oneMonthLaterKey(iso: string | null) {
  const clock = tehranClock(iso ? new Date(iso) : new Date());
  const next = new Date(Date.UTC(clock.y, clock.m, clock.day));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

function StoredConsent({ request }: { request: TattooRequest }) {
  const [image, setImage] = useState(request.consentImage || "");
  const [busy, setBusy] = useState(false);
  if (!request.hasConsentImage && !image) return null;
  return (
    <div className="mt-3">
      <p className="text-sm font-semibold">رضایت‌نامه</p>
      {image ? (
        <DesignThumbs images={[image]} filePrefix={`${request.customerName}-rezayat`} kindLabel="رضایت‌نامه" />
      ) : (
        <Button
          type="button"
          variant="outline"
          className="mt-2 h-11"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void saveAction<{ consentImage?: string }>("studioRequestImages", { id: request.id })
              .then((row) => setImage(row.consentImage || ""))
              .catch((err) => toast.error(friendlyError(err)))
              .finally(() => setBusy(false));
          }}
        >
          {busy ? "در حال باز کردن رضایت‌نامه…" : "نمایش رضایت‌نامه"}
        </Button>
      )}
    </div>
  );
}

function StoredDesigns({ request }: { request: TattooRequest }) {
  const ready = [...request.referenceImages, ...request.bodyImages];
  const [loaded, setLoaded] = useState<string[] | null>(ready.length ? ready : null);
  const [busy, setBusy] = useState(false);
  const count = request.imageCount ?? ready.length;
  if (!count && !loaded?.length) return null;
  return (
    <div className="mt-3">
      {loaded?.length ? (
        <DesignThumbs images={loaded} filePrefix={`${request.customerName}-${request.style}`} />
      ) : (
        <Button
          type="button"
          variant="outline"
          className="h-11"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void saveAction<{ referenceImages: string[]; bodyImages: string[] }>("studioRequestImages", { id: request.id })
              .then((row) => setLoaded([...(row.referenceImages ?? []), ...(row.bodyImages ?? [])]))
              .catch((err) => toast.error(friendlyError(err)))
              .finally(() => setBusy(false));
          }}
        >
          {busy ? "در حال باز کردن طرح…" : "نمایش طرح ذخیره‌شده"}
        </Button>
      )}
    </div>
  );
}

function sessionTitle(job: TattooRequest) {
  const match = (job.artistMessage || "").match(/^جلسه (\d+) از (\d+)$/);
  if (match) return `جلسه ${toFaDigits(Number(match[1]))} از ${toFaDigits(Number(match[2]))}`;
  if (job.artistMessage === "جلسه دوم") return "جلسه دوم";
  const total = job.sessionCount || 0;
  const index = job.sessionIndex || 0;
  if (total > 1 && index > 0) return `جلسه ${toFaDigits(index)} از ${toFaDigits(total)}`;
  if (total > 1) return `جلسه ${toFaDigits(1)} از ${toFaDigits(total)}`;
  return "";
}

function sessionState(status?: TattooRequest["sessionStatus"]) {
  if (status === "done") return "انجام شد";
  if (status === "cancelled") return "کنسل";
  return "مانده";
}

function SessionLine({ job, busy, onChange }: { job: TattooRequest; busy: boolean; onChange: () => void }) {
  const title = sessionTitle(job);
  const followUp = job.artistMessage === "جلسه دوم" || /^جلسه \d+ از \d+$/.test(job.artistMessage || "") || (job.sessionIndex || 0) > 1;
  if (!title && !followUp) return null;
  async function setStatus(status: "planned" | "done" | "cancelled") {
    try {
      await saveAction("setStudioSessionStatus", { id: job.id, status });
      toast.success(status === "done" ? "این جلسه انجام شد." : status === "cancelled" ? "این جلسه کنسل شد و ساعتش خالی شد." : "این جلسه مانده است.");
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    }
  }
  return (
    <div className="mt-2">
      <p className="text-sm font-semibold text-accent">
        {title || "جلسهٔ بعد"} · {sessionState(job.sessionStatus)}
        {followUp && job.priceMinToman ? ` · مانده این جلسه ${formatTattooToman(Math.max(0, (job.priceMinToman || 0) - (job.paidToman || 0)))}` : ""}
      </p>
      {followUp ? (
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void setStatus("done")}>انجام شد</Button>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void setStatus("planned")}>مانده</Button>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void setStatus("cancelled")}>کنسل</Button>
        </div>
      ) : null}
    </div>
  );
}

function ReplySeen({ request }: { request: TattooRequest }) {
  const text = (request.artistMessage || "").trim();
  if (!text || text === "ثبت دستی از تقویم کاری" || text === "جلسه دوم" || /^جلسه \d+ از \d+$/.test(text)) return null;
  if (request.messageSeenAt) {
    return (
      <p className="mt-2 text-sm font-semibold text-emerald-700">
        مشاهده شد · {formatFaDateTime(request.messageSeenAt)}
      </p>
    );
  }
  return <p className="mt-2 text-sm font-semibold text-amber-700">هنوز مشاهده نشده</p>;
}

function RequestChat({
  phone,
  requestId,
  addressText,
  onBuildConsent,
  onSaveConsent,
  canOffer,
  summary,
  dayKey,
  dayLabel,
  busyKeys,
  onOffer,
}: {
  phone: string;
  requestId: string;
  addressText: string;
  onBuildConsent: () => Promise<void>;
  onSaveConsent: (image: string) => Promise<void>;
  canOffer: boolean;
  summary: string;
  dayKey: string;
  dayLabel: string;
  busyKeys: string[];
  onOffer: (offer: { price: string; deposit: string; minutes: string; sessions: string; day: string; time: string; card: string; iban: string; text: string }) => Promise<boolean>;
}) {
  const [lines, setLines] = useState<{ id: string; from: "customer" | "desk"; body: string }[]>([]);
  const [text, setText] = useState("");
  const [note, setNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  async function load() {
    const res = await saveAction<{ lines: { id: string; from: "customer" | "desk"; body: string }[] }>("studioChat", { phone });
    setLines(res.lines ?? []);
  }
  useEffect(() => {
    void load().catch(() => undefined);
    const timer = window.setInterval(() => void load().catch(() => undefined), 3000);
    return () => window.clearInterval(timer);
  }, [phone]);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [lines]);
  async function send() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await saveAction("studioChatSend", { phone, requestId, text: body });
      setText("");
      setNote(false);
      await load();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-4 rounded-3xl bg-slate-50 p-3">
      <div ref={box} className="grid max-h-96 content-start gap-2 overflow-y-auto">
        {lines.length ? lines.map((line) => {
          const mark = consentMark(line.body);
          if (mark) {
            return (
              <ConsentBubble
                key={line.id}
                phone={phone}
                fileId={mark.id}
                signed={mark.kind === "signed"}
                onSave={onSaveConsent}
              />
            );
          }
          return (
            <p key={line.id} className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-7 ${line.from === "desk" ? "justify-self-start bg-[#1C3D52] text-white" : "justify-self-end border border-[#2F6F68]/30 bg-[#F4EFE6] text-[#1C3D52]"}`}>
              {line.body}
            </p>
          );
        }) : <p className="text-sm text-slate-400">سؤال مشتری، رسید و رضایت‌نامه همین‌جا می‌آید.</p>}
      </div>
      <div className="mt-2 flex gap-2 overflow-x-auto">
        <button type="button" className="h-10 shrink-0 rounded-full bg-white px-3 text-sm font-bold" onClick={() => { setText(addressText); setNote(true); }}>آدرس</button>
        <button type="button" className="h-10 shrink-0 rounded-full bg-white px-3 text-sm font-bold" onClick={() => setNote(true)}>پیام</button>
        <button type="button" className="h-10 shrink-0 rounded-full bg-[#b7955b] px-3 text-sm font-bold text-white" disabled={busy} onClick={() => void onBuildConsent().then(() => load()).catch((err) => toast.error(friendlyError(err)))}>ساخت فرم رضایت‌نامه</button>
      </div>
      {canOffer && !note ? (
        <OfferSteps summary={summary} dayKey={dayKey} dayLabel={dayLabel} busyKeys={busyKeys} busy={busy} onSend={onOffer} />
      ) : (
      <div className="mt-2 flex gap-2">
        <textarea value={text} onChange={(event) => setText(event.target.value)} rows={2} className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm" placeholder="جواب را بنویس" />
        <Button className="h-12 bg-[#2f80ed] text-white" disabled={busy || !text.trim()} onClick={() => void send()}>ارسال</Button>
      </div>
      )}
    </div>
  );
}

const OFFER_HOURS = ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"];

function OfferSteps({
  summary,
  dayKey,
  dayLabel,
  busyKeys,
  busy,
  onSend,
}: {
  summary: string;
  dayKey: string;
  dayLabel: string;
  busyKeys: string[];
  busy: boolean;
  onSend: (offer: { price: string; deposit: string; minutes: string; sessions: string; day: string; time: string; card: string; iban: string; text: string }) => Promise<boolean>;
}) {
  const [step, setStep] = useState<"price" | "deposit" | "sessions" | "hours" | "day" | "time" | "bank" | "send">("price");
  const [price, setPrice] = useState("");
  const [deposit, setDeposit] = useState("");
  const [sessions, setSessions] = useState("1");
  const [hours, setHours] = useState("3");
  const [day, setDay] = useState(dayKey);
  const [time, setTime] = useState("12:00");
  const [bank, setBank] = useState<(typeof TATTOO_SETTLEMENT_PRESETS)[number] | null>(null);
  const [otherDay, setOtherDay] = useState(false);
  const question = {
    price: "قیمت نهایی را بنویس",
    deposit: "مبلغ بیعانه را بنویس",
    sessions: "تعداد جلسات",
    hours: "مدت هر جلسه، به ساعت",
    day: "روز انتخابی مشتری را تأیید کن",
    time: "ساعت شروع اجرا",
    bank: "کارت و شبا را انتخاب کن",
    send: "اگر درست است، یک‌جا بفرست",
  }[step];
  const [y, m, d] = day.split("-").map(Number);
  const chosenDay = y && m && d ? jalaliDayLabel(y, m, d) : dayLabel;
  const recap = [
    `قیمت ${formatTattooToman(Number(price || 0))}`,
    `بیعانه ${formatTattooToman(Number(deposit || 0))}`,
    `تعداد جلسات: ${sessions}`,
    `مدت هر جلسه: ${hours} ساعت`,
    `روز اجرا: ${chosenDay || "ثبت نشده"}`,
    `ساعت شروع: ${time}`,
    bank ? bank.title : "",
    bank ? `کارت ${formatCardNumber(bank.card)}` : "",
    bank ? `شبا ${bank.iban}` : "",
  ].filter(Boolean).join("\n");
  return (
    <div className="mt-2 grid gap-2">
      <p className="justify-self-end rounded-2xl border border-[#2F6F68]/30 bg-[#F4EFE6] px-3 py-2 text-sm leading-7 text-[#1C3D52]">{summary}</p>
      <p className="justify-self-start rounded-2xl bg-[#1C3D52] px-3 py-2 text-sm font-bold text-white">{question}</p>
      {step === "price" || step === "deposit" ? (
        <div className="flex gap-2">
          <Input
            inputMode="numeric"
            value={formatGroupedDigits(step === "price" ? price : deposit)}
            onChange={(event) => (step === "price" ? setPrice : setDeposit)(digitsOnly(event.target.value))}
            placeholder="تومان"
          />
          <Button className="bg-[#2f80ed] text-white" disabled={!(step === "price" ? price : deposit)} onClick={() => setStep(step === "price" ? "deposit" : "sessions")}>بعدی</Button>
        </div>
      ) : null}
      {step === "sessions" ? (
        <div className="flex gap-2 overflow-x-auto">{["1", "2", "3", "4"].map((n) => (
          <button key={n} type="button" className="h-11 min-w-14 shrink-0 rounded-full bg-white text-sm font-bold" onClick={() => { setSessions(n); setStep("hours"); }}>{n} جلسه</button>
        ))}</div>
      ) : null}
      {step === "hours" ? (
        <div className="flex gap-2 overflow-x-auto">{["1", "2", "3", "4", "5", "6"].map((n) => (
          <button key={n} type="button" className="h-11 min-w-16 shrink-0 rounded-full bg-white text-sm font-bold" onClick={() => { setHours(n); setStep("day"); }}>{n} ساعت</button>
        ))}</div>
      ) : null}
      {step === "day" ? (
        <div className="grid gap-2">
          {day ? <button type="button" className="h-11 rounded-full bg-[#1f8a4c] px-4 text-sm font-bold text-white" onClick={() => setStep("time")}>تأیید {chosenDay}</button> : null}
          <button type="button" className="h-11 rounded-full bg-white text-sm font-bold" onClick={() => setOtherDay((v) => !v)}>روز دیگر</button>
          {otherDay || !day ? <JalaliDatePicker value={day} onChange={(value) => { setDay(value); setStep("time"); }} label="انتخاب روز" busyKeys={busyKeys} /> : null}
        </div>
      ) : null}
      {step === "time" ? (
        <div className="grid gap-2">
          <div className="flex gap-2 overflow-x-auto">{OFFER_HOURS.map((hour) => (
            <button key={hour} type="button" className="h-11 shrink-0 rounded-full bg-white px-3 text-sm font-bold" onClick={() => { setTime(hour); setStep("bank"); }}>{hour}</button>
          ))}</div>
          <Input type="time" value={time} onChange={(event) => { setTime(event.target.value); if (event.target.value) setStep("bank"); }} />
        </div>
      ) : null}
      {step === "bank" ? (
        <div className="grid gap-2">{TATTOO_SETTLEMENT_PRESETS.map((preset) => (
          <button key={preset.id} type="button" className="rounded-2xl bg-white p-3 text-right" onClick={() => { setBank(preset); setStep("send"); }}>
            <span className="block text-sm font-bold">{preset.title}</span>
            <span className="mt-1 block text-xs" dir="ltr">{formatCardNumber(preset.card)}</span>
            <span className="block text-xs" dir="ltr">{preset.iban}</span>
          </button>
        ))}</div>
      ) : null}
      {step === "send" ? (
        <div className="grid gap-2">
          <p className="whitespace-pre-wrap rounded-2xl bg-white px-3 py-2 text-sm leading-7">{recap}</p>
          <Button className="h-12 bg-[#2f80ed] text-white" disabled={busy || !bank || !day} onClick={() => void onSend({
            price, deposit, sessions, minutes: String(Number(hours) * 60), day, time,
            card: bank?.card || "", iban: bank?.iban || "", text: recap,
          })}>ارسال نهایی</Button>
        </div>
      ) : null}
    </div>
  );
}

function consentMark(body: string) {
  const match = body.match(/^\[\[(consent|signed):([0-9a-f-]{8,})\]\]$/i);
  if (!match) return null;
  return { kind: match[1].toLowerCase() === "signed" ? "signed" as const : "offer" as const, id: match[2] };
}

function ConsentBubble({
  phone,
  fileId,
  signed,
  onSave,
}: {
  phone: string;
  fileId: string;
  signed: boolean;
  onSave: (image: string) => Promise<void>;
}) {
  const [image, setImage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void saveAction<{ image: string }>("studioChatFile", { phone, id: fileId })
      .then((row) => setImage(row.image || ""))
      .catch(() => setImage(""));
  }, [phone, fileId]);
  if (!image) return <p className="text-sm text-slate-400">برگه رضایت‌نامه…</p>;
  return (
    <div className="justify-self-start max-w-[92%] rounded-2xl bg-white p-2">
      <img src={image} alt="رضایت‌نامه" className="max-h-72 w-full rounded-xl object-contain" />
      {signed ? (
        <div className="mt-2 flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => downloadImage(image, `consent-${fileId.slice(0, 8)}.jpg`)}>دانلود</Button>
          <Button type="button" size="sm" disabled={busy} onClick={() => {
            setBusy(true);
            void onSave(image).finally(() => setBusy(false));
          }}>{busy ? "در حال ذخیره…" : "ذخیره در رضایت‌نامه‌ها"}</Button>
        </div>
      ) : <p className="mt-1 text-xs text-slate-500">برای مشتری فرستاده شد. امضایش الزامی است.</p>}
    </div>
  );
}

function blankConsentMark() {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 800;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#f6f1e7";
  ctx.fillRect(0, 0, 800, 800);
  ctx.fillStyle = "#6b5424";
  ctx.font = "32px Vazirmatn Variable";
  ctx.textAlign = "center";
  ctx.fillText("طرح در گفتگو فرستاده شده", 400, 420);
  return canvas.toDataURL("image/jpeg", 0.8);
}

function slotFrom(dayKey: string, clock: string) {
  const [y, m, d] = dayKey.split("-").map(Number);
  const [hh, mm] = clock.split(":").map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
  return tehranLocalToIso(y, m, d, hh, mm);
}

function requestBadge(request: TattooRequest) {
  return TATTOO_ADMIN_STAGE_LABEL[tattooStage(request)];
}

function TattooAdminCard({
  request,
  requests,
  businesses,
  bookings,
  occupiedDays,
  canEnroll,
  onChange,
}: {
  request: TattooRequest;
  requests: TattooRequest[];
  businesses: Business[];
  bookings: Booking[];
  occupiedDays: string[];
  canEnroll?: boolean;
  onChange: () => void;
}) {
  const [businessId, setBusinessId] = useState(request.businessId ?? businesses[0]?.id ?? "");
  const [price, setPrice] = useState(request.priceMinToman?.toString() ?? "");
  const [sessions, setSessions] = useState(request.sessionCount?.toString() ?? "1");
  const [minutes, setMinutes] = useState(request.sessionMinutes?.toString() ?? "180");
  const [deposit, setDeposit] = useState(request.depositToman?.toString() ?? "");
  const defaultBank = TATTOO_SETTLEMENT_PRESETS[0];
  const [cardNumber, setCardNumber] = useState(request.paymentCardNumber || defaultBank.card);
  const [iban, setIban] = useState(request.paymentIban || defaultBank.iban);
  const [message, setMessage] = useState(request.artistMessage || studioVisitText());
  const wantedDay = (request.preferredDates || "").match(/\d{4}-\d{2}-\d{2}/)?.[0] || "";
  const [day, setDay] = useState(tehranDateInput(request.proposedSlotStart) || wantedDay);
  const [time, setTime] = useState(tehranTimeInput(request.proposedSlotStart));
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const slotLocked =
    request.paymentStatus === "awaiting_payment" ||
    request.paymentStatus === "receipt_submitted" ||
    request.paymentStatus === "rejected";
  const showProposalForm =
    request.status !== "booked" && request.status !== "rejected" && !slotLocked;
  const busyKeys = useMemo(() => {
    const keys = new Set(occupiedDays);
    for (const booking of bookings) {
      if (booking.status === "cancelled" || booking.kind !== "booking") continue;
      const key = tehranDayKey(new Date(booking.slotStart));
      if (key) keys.add(key);
    }
    for (const other of requests) {
      if (other.id === request.id || other.status === "rejected" || !other.proposedSlotStart) continue;
      const held =
        other.status === "booked" ||
        other.status === "approved" ||
        other.paymentStatus === "proposal_pending" ||
        other.paymentStatus === "awaiting_payment" ||
        other.paymentStatus === "receipt_submitted" ||
        other.paymentStatus === "approved";
      if (!held) continue;
      const key = tehranDayKey(new Date(other.proposedSlotStart));
      if (key) keys.add(key);
    }
    return [...keys];
  }, [bookings, occupiedDays, request.id, requests]);
  useEffect(() => {
    if (day) return;
    setDay(firstOpenCustomerDay(busyKeys, thursdayBusyKeys()));
  }, [busyKeys, day]);
  const sameDayBookings = useMemo(
    () =>
      !day
        ? []
        : bookings.filter(
            (booking) =>
              booking.businessId === businessId &&
              booking.status !== "cancelled" &&
              booking.kind === "booking" &&
              tehranDayKey(new Date(booking.slotStart)) === day,
          ),
    [bookings, businessId, day],
  );
  const sameDayProposals = useMemo(
    () =>
      !day
        ? []
        : requests.filter(
            (other) =>
              other.id !== request.id &&
              other.businessId === businessId &&
              other.proposedSlotStart &&
              ["proposal_pending", "awaiting_payment", "receipt_submitted", "rejected"].includes(other.paymentStatus) &&
              tehranDayKey(new Date(other.proposedSlotStart)) === day,
          ),
    [businessId, day, request.id, requests],
  );

  function proposalIso() {
    if (!day || !time) return null;
    const [y, m, d] = day.split("-").map(Number);
    const [hh, mm] = time.split(":").map(Number);
    return tehranLocalToIso(y, m, d, hh, mm);
  }

  async function decide(
    status: "approved" | "needs_info" | "rejected",
    override?: string,
    offer?: { price: string; deposit: string; minutes: string; sessions: string; day: string; time: string; card: string; iban: string; text: string },
  ) {
    const artistMessage = (offer?.text ?? override ?? message).trim();
    const usePrice = offer?.price ?? price;
    const useDeposit = offer?.deposit ?? deposit;
    const useMinutes = offer?.minutes ?? minutes;
    const useSessions = offer?.sessions ?? sessions;
    const useDay = offer?.day ?? day;
    const useTime = offer?.time ?? time;
    const useCard = offer?.card ?? cardNumber;
    const useIban = offer?.iban ?? iban;
    const slot = useDay && useTime ? slotFrom(useDay, useTime) : null;
    if (artistMessage.length < 2) {
      toast.error("پیام کوتاهی برای مشتری بنویسید.");
      return false;
    }
    if (status === "approved" && (!usePrice || !useMinutes || !useDeposit || !slot)) {
      toast.error("قیمت، بیعانه، مدت جلسه و تاریخ و ساعت را کامل کنید.");
      return false;
    }
    setBusy(true);
    try {
      await saveAction("decideTattooRequest", {
        id: request.id,
        status,
        businessId: businessId || null,
        priceMinToman: usePrice ? Number(usePrice) : null,
        priceMaxToman: null,
        sessionMinutes: useMinutes ? Number(useMinutes) : null,
        sessionCount: useSessions ? Number(useSessions) : 1,
        depositToman: useDeposit ? Number(useDeposit) : null,
        paymentCardNumber: useCard || null,
        paymentIban: useIban || null,
        proposedSlotStart: status === "approved" ? slot : null,
        artistMessage,
      });
      toast.success(status === "approved" ? "پیشنهاد برای مشتری ارسال شد." : "نتیجه ثبت شد.");
      onChange();
      return true;
    } catch (err) {
      toast.error(friendlyError(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function removeRequest() {
    if (!window.confirm("این درخواست پاک شود؟")) return;
    setBusy(true);
    try {
      await saveAction("deleteTattooRequest", { id: request.id });
      toast.success("درخواست حذف شد.");
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  const type = TATTOO_REQUEST_LABEL[request.requestType] || "تاتوی جدید";
  return (
    <article className="rounded-3xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{request.customerName}</h2>
          <p className="text-sm text-muted">
            {type} · {request.style} · {request.placement}
          </p>
        </div>
        <Badge>{requestBadge(request)}</Badge>
      </div>
      <ReplySeen request={request} />
      <RequestChat
        phone={request.customerPhone}
        requestId={request.id}
        addressText={studioVisitText()}
        canOffer={showProposalForm}
        summary={[request.customerName, request.placement, request.sizeCm, request.customerPhone, (request.preferredDates || "").replace(/^\d{4}-\d{2}-\d{2}\s*/, "")].filter(Boolean).join(" · ")}
        dayKey={wantedDay || day}
        dayLabel={(request.preferredDates || "").replace(/^\d{4}-\d{2}-\d{2}\s*/, "")}
        busyKeys={busyKeys}
        onOffer={async (offer) => {
          setPrice(offer.price);
          setDeposit(offer.deposit);
          setSessions(offer.sessions);
          setMinutes(offer.minutes);
          setDay(offer.day);
          setTime(offer.time);
          setCardNumber(offer.card);
          setIban(offer.iban);
          setMessage(offer.text);
          return decide("approved", offer.text, offer);
        }}
        onBuildConsent={async () => {
          const row = await saveAction<{ referenceImages?: string[]; bodyImages?: string[] }>("studioRequestImages", { id: request.id });
          const photo = row.referenceImages?.[0] || row.bodyImages?.[0] || "";
          const base = {
            code: request.trackingCode || "—",
            customerName: request.customerName,
            nationalId: "ثبت نشده",
            phone: request.customerPhone,
            placement: request.placement || "ثبت نشده",
            sizeCm: request.sizeCm || "ثبت نشده",
            priceToman: Number(price || request.priceMinToman || 0),
            paidToman: request.paidToman || Number(deposit || 0),
            inkCode: "",
            needleCode: "",
            createdAt: new Date().toISOString(),
            sessionOn: request.proposedSlotStart
              ? formatFaDate(request.proposedSlotStart)
              : (request.preferredDates || "").replace(/^\d{4}-\d{2}-\d{2}\s*/, "") || "هنوز تعیین نشده",
          };
          let sheet = "";
          try {
            sheet = await shrinkConsentSheet(await drawConsentSheet({ ...base, designImage: photo || blankConsentMark() }));
          } catch {
            sheet = await shrinkConsentSheet(await drawConsentSheet({ ...base, designImage: blankConsentMark() }));
          }
          if (!sheet.startsWith("data:image/") || sheet.length > 1_100_000) throw new Error("فرم سنگین شد و برای مشتری فرستاده نشد. یک بار دیگر بزن.");
          await saveAction("studioChatSheet", { phone: request.customerPhone, requestId: request.id, image: sheet });
          toast.success("فرم داخل چت مشتری رفت. امضایش الزامی است.");
        }}
        onSaveConsent={async (image) => {
          const saved = await saveAction<{ code: string }>("saveStudioConsent", {
            customerName: request.customerName,
            nationalId: "ثبت نشده",
            phone: request.customerPhone,
            placement: request.placement || "ثبت نشده",
            sizeCm: request.sizeCm || "ثبت نشده",
            priceToman: Number(price || request.priceMinToman || 0),
            paidToman: request.paidToman || 0,
            designImage: image,
            sheetImage: image,
            ...(request.trackingCode && /^\d{4,8}$/.test(request.trackingCode) ? { code: request.trackingCode } : {}),
          });
          toast.success(`در رضایت‌نامه‌ها ذخیره شد. کد ${saved.code}`);
        }}
      />
      <p className="mt-3 text-sm leading-7">{request.idea}</p>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <span>اندازه: {request.sizeCm}</span>
        <a className="text-accent" href={`tel:${request.customerPhone}`}>
          {request.customerPhone}
        </a>
        {request.customerPhone2 ? (
          <a className="text-accent" href={`tel:${request.customerPhone2}`}>
            دوم: {request.customerPhone2}
          </a>
        ) : null}
        {request.customerInstagram ? <InstagramChip handle={request.customerInstagram} /> : null}
        {request.preferredDates ? <span>زمان مناسب مشتری: {request.preferredDates}</span> : null}
        {canEnroll ? (
          <button
            type="button"
            className="text-sm font-semibold text-accent"
            onClick={() => enrollReferrer(request.customerName, request.customerPhone)}
          >
            عضو باشگاه معرفین
          </button>
        ) : null}
      </div>
      <StoredDesigns request={request} />

      {request.paymentStatus === "expired" ? (
        <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          مهلت واریز تمام شد و این زمان آزاد شد. زمان تازه‌ای از روزهای آزاد بفرستید.
        </div>
      ) : null}
      {request.paymentStatus === "proposal_pending" && request.proposedSlotStart ? (
        <div className="mt-4 rounded-2xl border border-border bg-bg p-3 text-sm">
          <p className="font-semibold">پیشنهاد ارسال شده؛ هنوز روی تقویم قفل نشده است.</p>
          <p className="mt-1 text-muted">{formatFaDateTime(request.proposedSlotStart)}</p>
          {toSmsLink(request.customerPhone, " ") ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <a
                className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-3 text-sm font-bold text-primary-fg"
                href={toSmsLink(request.customerPhone, proposalSeenSms(request.customerName, request.customerPhone, "آقا")) ?? undefined}
              >
                پیامک برای آقا
              </a>
              <a
                className="inline-flex h-11 items-center justify-center rounded-xl border border-border px-3 text-sm font-bold"
                href={toSmsLink(request.customerPhone, proposalSeenSms(request.customerName, request.customerPhone, "خانم")) ?? undefined}
              >
                پیامک برای خانم
              </a>
            </div>
          ) : null}
        </div>
      ) : null}
      {request.paymentStatus === "awaiting_payment" && request.proposedSlotStart ? (
        <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <p className="font-semibold">مشتری زمان را تأیید کرد؛ این بازه ۶ ساعت قفل است.</p>
          <p className="mt-1">{formatFaDateTime(request.proposedSlotStart)}</p>
          {request.paymentHoldUntil ? <p className="mt-1">تا {formatFaDateTime(request.paymentHoldUntil)}</p> : null}
        </div>
      ) : null}
      {request.paymentStatus === "rejected" && request.proposedSlotStart ? (
        <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <p className="font-semibold">رسید رد شد؛ مشتری ۶ ساعت برای اصلاح فرصت دارد. زمان هنوز قفل است.</p>
          <p className="mt-1">{formatFaDateTime(request.proposedSlotStart)}</p>
          {request.paymentHoldUntil ? <p className="mt-1">تا {formatFaDateTime(request.paymentHoldUntil)}</p> : null}
        </div>
      ) : null}

      {request.paymentStatus === "receipt_submitted" ? (
        <ReceiptReview request={request} onChange={onChange} />
      ) : null}

      {/* eslint-disable-next-line no-constant-condition -- old price form kept switched off */}
      {false ? (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <NumberField label="قیمت نهایی" hint="تومان" value={price} onChange={setPrice} money />
            <NumberField label="مبلغ بیعانه" hint="تومان" value={deposit} onChange={setDeposit} money />
            <NumberField
              label="تعداد جلسات"
              hint="مثلاً ۱"
              value={sessions}
              onChange={setSessions}
            />
            <div className="grid gap-1.5 text-sm sm:col-span-2">
              <span className="font-medium">مدت هر جلسه</span>
              <DurationFields minutes={Number(minutes) || 0} onChange={(value) => setMinutes(String(value))} />
              <p className="text-xs text-muted">{formatSitting(Number(minutes))}</p>
            </div>
            <Field label="تاریخ پیشنهادی">
              <JalaliDatePicker
                value={day}
                onChange={setDay}
                label="انتخاب روز از تقویم شمسی"
                busyKeys={busyKeys}
              />
              {wantedDay ? <p className="text-xs text-[#1f8a4c]">روز انتخابی مشتری روی تقویم آمده. اگر همین است، تأیید کن و ارسال را بزن.</p> : null}
            </Field>
            <Field label="ساعت شروع">
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>
          <div className="mt-3">
            <p className="text-sm font-medium">حساب واریز</p>
            <p className="mt-1 text-xs leading-6 text-muted">
              روی عنوان بانک بزنید تا هم شبا و هم کارت با هم پر شود.
            </p>
            <BankPresetButtons
              selectedCard={cardNumber}
              selectedIban={iban}
              onPick={(preset) => {
                setCardNumber(preset.card);
                setIban(preset.iban);
              }}
            />
          </div>
          <div className="mt-1 grid gap-3 sm:grid-cols-2">
            <Field label="شماره کارت">
              <Input
                value={formatCardNumber(cardNumber)}
                onChange={(e) => setCardNumber(e.target.value.replace(/\D/g, "").slice(0, 16))}
                inputMode="numeric"
                dir="ltr"
                placeholder="۱۶ رقم"
              />
            </Field>
            <Field label="شماره شبا">
              <Input
                value={iban}
                onChange={(e) =>
                  setIban(e.target.value.toUpperCase().replace(/\s/g, "").slice(0, 26))
                }
                dir="ltr"
                placeholder="IR…"
              />
            </Field>
          </div>
          {day ? (
            <div className="mt-3 rounded-2xl border border-border bg-bg p-3">
              <p className="text-sm font-semibold">برنامه این روز</p>
              {sameDayBookings.length || sameDayProposals.length || busyKeys.includes(day) ? (
                <ul className="mt-2 space-y-1 text-sm text-muted">
                  {sameDayBookings.map((booking) => (
                    <li key={booking.id}>
                      {formatFaDateTime(booking.slotStart)} · {booking.customerName || "زمان بسته"}
                      {booking.status === "confirmed" ? " · قطعی" : " · قفل موقت"}
                    </li>
                  ))}
                  {sameDayProposals.map((other) => (
                    <li key={other.id}>
                      {formatFaDateTime(other.proposedSlotStart!)} · {other.customerName} · پیشنهاد
                      {other.paymentStatus === "proposal_pending" ? " (هنوز قفل نشده)" : ""}
                    </li>
                  ))}
                  {!sameDayBookings.length && !sameDayProposals.length ? <li>این روز مشتری دارد و بسته است.</li> : null}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-emerald-700">این روز هنوز نوبت ثبت‌شده ندارد.</p>
              )}
            </div>
          ) : null}
          <Field label="پیام برای مشتری">
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              placeholder="نتیجه بررسی. آدرس استودیو خودش به پیام مشتری اضافه می‌شود."
            />
          </Field>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => void decide("approved")}>
              ارسال قیمت و زمان پیشنهادی
            </Button>
            <Button disabled={busy} variant="outline" onClick={() => void decide("needs_info")}>
              درخواست اطلاعات بیشتر
            </Button>
            <Button disabled={busy} variant="outline" onClick={() => void decide("rejected")}>
              عدم پذیرش
            </Button>
          </div>
        </>
      ) : request.status === "booked" ? (
        <div className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-bold">این نوبت قطعی و در تقویم کاری ثبت شده است.</p>
          {request.proposedSlotStart ? (
            <p className="mt-1">{formatFaDateTime(request.proposedSlotStart)}</p>
          ) : null}
          <BookedSlotActions request={request} busyKeys={busyKeys} onChange={onChange} />
        </div>
      ) : null}
      {request.status !== "booked" ? (
        <div className="mt-4">
          <Button
            disabled={busy}
            variant="outline"
            className="border-destructive text-destructive"
            onClick={() => void removeRequest()}
          >
            حذف درخواست
          </Button>
        </div>
      ) : null}
    </article>
  );
}

function ReceiptReview({ request, onChange }: { request: TattooRequest; onChange: () => void }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const overdue = isTattooReviewOverdue(request.paymentStatus, request.paymentReviewDeadline);
  async function decide(approved: boolean) {
    const text = message.trim().length >= 2
      ? message.trim()
      : approved
        ? "رسید بررسی و تأیید شد. نوبت شما قطعی است."
        : "";
    if (!approved && text.length < 2) {
      toast.error("دلیل رد رسید را بنویسید تا مشتری بتواند اصلاح کند.");
      return;
    }
    setBusy(true);
    try {
      await saveAction("decideTattooReceipt", { requestId: request.id, approved, message: text });
      toast.success(approved ? "رسید تأیید و نوبت در تقویم قطعی شد." : "رسید رد شد؛ مشتری ۶ ساعت برای اصلاح فرصت دارد.");
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={cn("mt-4 rounded-2xl border-2 p-4", overdue ? "border-destructive/50 bg-destructive/5" : "border-accent/40 bg-accent/5")}>
      <div className="flex items-center gap-2">
        <CreditCard className="size-5 text-accent" />
        <p className="font-bold">رسید واریزی مشتری</p>
      </div>
      {request.paymentSubmittedAt ? (
        <p className="mt-1 text-xs text-muted">
          ارسال: {formatFaDateTime(request.paymentSubmittedAt)}
        </p>
      ) : null}
      {request.paymentReviewDeadline ? (
        <p className={cn("mt-1 text-sm", overdue ? "font-semibold text-destructive" : "text-muted")}>
          {overdue
            ? "مهلت ۱۲ ساعته بررسی گذشته — همین حالا تأیید یا رد کنید تا وقت بلاتکلیف نماند."
            : `مهلت بررسی: ${formatFaDateTime(request.paymentReviewDeadline)}`}
        </p>
      ) : (
        <p className="mt-1 text-xs text-muted">مهلت بررسی رسید: ۱۲ ساعت از زمان ارسال</p>
      )}
      {request.proposedSlotStart ? (
        <p className="mt-1 text-sm">زمان توافق‌شده: {formatFaDateTime(request.proposedSlotStart)}</p>
      ) : null}
      {request.receiptImage ? (
        <a href={request.receiptImage} target="_blank" rel="noreferrer">
          <img
            src={request.receiptImage}
            alt="رسید پرداخت"
            className="mt-3 max-h-72 rounded-xl object-contain"
          />
        </a>
      ) : null}
      <Textarea
        className="mt-3"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={2}
        placeholder="پیام تأیید، یا دلیل رد برای فرصت اصلاح"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void decide(true)}>
          تأیید رسید و ثبت قطعی در تقویم
        </Button>
        <Button disabled={busy} variant="outline" onClick={() => void decide(false)}>
          رد رسید و فرصت اصلاح
        </Button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mt-3 grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}
function NumberField({
  label,
  hint,
  value,
  onChange,
  money = false,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  money?: boolean;
}) {
  return (
    <Field label={label}>
      <Input
        value={money ? formatGroupedDigits(value) : value}
        onChange={(e) => onChange(money ? digitsOnly(e.target.value) : e.target.value.replace(/\D/g, ""))}
        inputMode="numeric"
        dir={money ? "ltr" : undefined}
        className={money ? "text-left tracking-wide" : undefined}
        placeholder={hint}
      />
    </Field>
  );
}

function BankPresetButtons({
  selectedCard,
  selectedIban,
  onPick,
}: {
  selectedCard: string;
  selectedIban: string;
  onPick: (preset: (typeof TATTOO_SETTLEMENT_PRESETS)[number]) => void;
}) {
  return (
    <div className="mt-2 grid gap-2 sm:grid-cols-2">
      {TATTOO_SETTLEMENT_PRESETS.map((preset) => {
        const active =
          selectedCard.replace(/\D/g, "") === preset.card &&
          selectedIban.replace(/\s/g, "").toUpperCase() === preset.iban;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onPick(preset)}
            className={cn(
              "min-h-11 rounded-2xl border p-3 text-right",
              active ? "border-primary bg-primary/10" : "border-border bg-bg",
            )}
          >
            <span className="block text-sm font-semibold leading-6">{preset.title}</span>
            <span className="mt-1 block text-xs text-muted" dir="ltr">
              {formatCardNumber(preset.card)}
            </span>
            <span className="block text-xs text-muted" dir="ltr">
              {preset.iban}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function customerQueryMatch(query: string, request: Pick<TattooRequest, "customerName" | "customerPhone" | "customerPhone2" | "customerInstagram">) {
  const needle = query.trim().toLowerCase().replace(/\s+/g, "");
  if (!needle) return true;
  const hay = [request.customerName, request.customerPhone, request.customerPhone2, request.customerInstagram]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/\s+/g, "");
  const fold = (value: string) =>
    value.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  return fold(hay).includes(fold(needle));
}

function CustomerTempPassword() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/customer-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
      if (!res.ok) throw new Error(data?.error || "ذخیره نشد.");
      toast.success(data?.message || "رمز موقت ذخیره شد.");
      setPassword("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ذخیره نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="mb-4 rounded-2xl border border-border bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <h2 className="text-sm font-semibold">رمز موقت مشتری</h2>
      <p className="mt-1 text-xs leading-6 text-muted">
        اگر مشتری گفت ایمیل ثبت است ولی رمز را ندارد و نامهٔ بازیابی هم نرسیده، همین‌جا رمز جدید بگذار و به خودش بگو. نوبت‌ها و لیست پاک نمی‌شود.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ایمیل مشتری" dir="ltr" />
        <Input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="رمز موقت، حداقل ۸ حرف" dir="ltr" />
        <Button type="submit" disabled={busy}>
          {busy ? "..." : "ذخیره"}
        </Button>
      </div>
    </form>
  );
}

function CustomerFileSummaryPanel() {
  const [data, setData] = useState<CustomerFileSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void saveAction<CustomerFileSummary>("studioCustomerFileSummary")
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch((err) => {
        if (!cancelled) setError(friendlyError(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="rounded-3xl border border-border bg-surface p-4 sm:p-5">
      <h2 className="text-lg font-bold">جمع‌بندی پرونده‌ها</h2>
      <p className="mt-1 text-sm leading-7 text-muted">
        ارتباط بین پوست، درد، رنگ و گروه خونی. اسم کسی اینجا نیست. این تجربهٔ پرونده‌های خودت است، نه قانون پزشکی.
      </p>
      {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
      {!data ? <p className="mt-3 text-sm text-muted">در حال سنجیدن ارتباط‌ها…</p> : null}
      {data && !data.relations.length ? (
        <p className="mt-3 text-sm leading-7 text-muted">برای مقایسه هنوز حداقل دو گروه، مثلاً پوست روشن و سبزه، با هم پر نشده.</p>
      ) : null}
      {data?.relations.map((item) => (
        <article key={item.title} className="mt-4 rounded-2xl border border-border bg-bg p-3">
          <h3 className="text-sm font-bold">{item.title}</h3>
          <p className="mt-2 text-sm font-semibold leading-7">{item.finding}</p>
          <div className="mt-2 grid gap-1">
            {item.rows.map((row) => (
              <p key={row} className="text-sm leading-7 text-muted">{row}</p>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}

function YearContactsPanel() {
  const clock = tehranClock();
  const todayJ = gregorianToJalali(clock.y, clock.m, clock.day);
  const [span, setSpan] = useState<"year" | "month" | "week">("year");
  const [year, setYear] = useState(todayJ.jy);
  const [month, setMonth] = useState(todayJ.jm);
  const [weekOffset, setWeekOffset] = useState(0);
  const [nameQuery, setNameQuery] = useState("");
  const [phoneQuery, setPhoneQuery] = useState("");
  const [rows, setRows] = useState<YearContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const week = tehranWeekBounds(weekOffset);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    const payload =
      span === "week"
        ? { jy: year, start: week.start, end: week.end, mine: true }
        : span === "month"
          ? { jy: year, jm: month, mine: true }
          : { jy: year, mine: true };
    void saveAction<YearContact[]>("studioYearContacts", payload)
      .then((next) => {
        if (!cancelled) setRows(next);
      })
      .catch((err) => {
        if (!cancelled) setError(friendlyError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [span, year, month, weekOffset, week.start, week.end]);

  const nameNeedle = nameQuery.trim();
  const phoneDigits = digitsOnly(phoneQuery);
  const visible = rows.filter((row) => {
    if (phoneDigits.length >= 3 && !`${row.phone}${row.phone2}`.includes(phoneDigits)) return false;
    if (!nameNeedle) return true;
    const hay = [row.name, row.instagram, row.placements.join(" "), fileSummary(row.file).join(" "), row.file.notes].join(" ");
    return hay.includes(nameNeedle);
  });
  const paid = visible.reduce((sum, row) => sum + row.paidToman, 0);
  const period =
    span === "week" ? `هفته ${weekRangeLabel(week.startKey)}` : span === "month" ? `${JALALI_MONTHS[month - 1]} ${toFaDigits(year)}` : `سال ${toFaDigits(year)}`;

  return (
    <div className="mt-5 grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">مشتریان</h2>
        <div className="flex rounded-2xl bg-slate-100 p-1 text-sm font-bold">
          {(
            [
              ["year", "سال"],
              ["month", "ماه"],
              ["week", "هفته"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" className={`rounded-xl px-3 py-2 ${span === id ? "bg-white shadow-sm" : "text-muted"}`} onClick={() => setSpan(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-center text-sm font-semibold text-muted">{period}</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-[#2f80ed] p-4 text-white">
          <p className="text-sm text-white/80">مشتری</p>
          <p className="mt-2 text-2xl font-bold">{toFaDigits(visible.length)}</p>
        </div>
        <div className="rounded-3xl bg-[#1f8a4c] p-4 text-white">
          <p className="text-sm text-white/80">دریافتی</p>
          <p className="mt-2 text-xl font-bold">{formatTattooToman(paid)}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
          {span === "week" ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setWeekOffset((value) => value - 1)}>
                هفته قبل
              </Button>
              <p className="min-w-28 text-center text-sm font-semibold">{weekRangeLabel(week.startKey)}</p>
              <Button variant="outline" size="sm" onClick={() => setWeekOffset((value) => value + 1)}>
                هفته بعد
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={() => setYear((value) => value - 1)}>
                سال قبل
              </Button>
              <p className="min-w-16 text-center text-sm font-semibold">{toFaDigits(year)}</p>
              <Button variant="outline" size="sm" onClick={() => setYear((value) => value + 1)}>
                سال بعد
              </Button>
              {span === "month" ? (
                <label className="text-sm">
                  <span className="sr-only">ماه</span>
                  <select
                    className="h-9 rounded-xl border border-border bg-bg px-3"
                    value={month}
                    onChange={(event) => setMonth(Number(event.target.value))}
                  >
                    {JALALI_MONTHS.map((name, index) => (
                      <option key={name} value={index + 1}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </>
          )}
      </div>
      <CustomerFileSummaryPanel />
      <Input value={nameQuery} onChange={(event) => setNameQuery(event.target.value)} placeholder="جستجو با اسم، اینستاگرام یا محل تاتو" />
      <Input
        value={phoneQuery}
        onChange={(event) => setPhoneQuery(event.target.value)}
        placeholder="جستجو با شماره تماس یا موبایل"
        inputMode="tel"
        dir="ltr"
      />
      {error ? <p className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</p> : null}
      {loading ? <p className="text-sm text-muted">در حال جمع کردن مخاطبین…</p> : null}
      {!loading && !rows.length ? (
        <p className="rounded-2xl border border-border bg-surface p-5 text-sm leading-7 text-muted">در این بازه مشتری ثبت‌شده‌ای نیست.</p>
      ) : null}
      {!loading && rows.length > 0 && !visible.length ? (
        <p className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">با این اسم یا شماره کسی پیدا نشد.</p>
      ) : null}
      {visible.map((row) => (
        <ContactCard
          key={row.key}
          row={row}
          onSaved={(file) => setRows((list) => list.map((item) => (item.key === row.key ? { ...item, file } : item)))}
        />
      ))}
    </div>
  );
}

type CustomerFile = {
  skinTone: string;
  inkHold: string;
  fade: string;
  alcohol: string;
  sleepNote: string;
  arrival: string;
  pain: string;
  healing: string;
  inflammation: string;
  notes: string;
  numbing: string;
  bleeding: string;
  sensitivity: string;
  bloodType: string;
  toleranceHours: string;
  hydration: string;
  healedImage: string;
  hasHealedImage: boolean;
};

type YearContact = {
  key: string;
  name: string;
  phone: string;
  phone2: string;
  instagram: string;
  sessions: number;
  paidToman: number;
  placements: string[];
  lastSlot: string;
  file: CustomerFile;
};

function fileSummary(file: CustomerFile) {
  return [
    file.skinTone ? `پوست ${file.skinTone}` : "",
    file.inkHold,
    file.fade,
    file.alcohol,
    file.sleepNote ? `خواب: ${file.sleepNote}` : "",
    file.arrival,
    file.pain,
    file.healing,
    file.inflammation,
    file.numbing,
    file.bleeding ? `خونریزی ${file.bleeding}` : "",
    file.bloodType ? `گروه ${file.bloodType}` : "",
    file.toleranceHours ? `تحمل ${file.toleranceHours}` : "",
    file.hydration,
    file.sensitivity,
  ].filter(Boolean);
}

function ContactCard({ row, onSaved }: { row: YearContact; onSaved: (file: CustomerFile) => void }) {
  const [open, setOpen] = useState(false);
  const summary = fileSummary(row.file);
  return (
    <article className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="flex flex-wrap items-center gap-2 text-base font-bold">
          {isUnreliableCustomer(row.file.arrival) ? <UnreliableBadge /> : null}
          <span>{row.name}</span>
        </h3>
        <p className="text-sm font-semibold">{toFaDigits(row.sessions)} جلسه</p>
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-sm">
        {row.phone ? (
          <a className="font-semibold text-accent" href={`tel:${row.phone}`} dir="ltr">
            {row.phone}
          </a>
        ) : (
          <span className="text-muted">شماره ندارد</span>
        )}
        {row.phone2 ? (
          <a className="text-accent" href={`tel:${row.phone2}`} dir="ltr">
            دوم: {row.phone2}
          </a>
        ) : null}
      </div>
      {row.instagram ? <p className="mt-1 text-sm text-muted" dir="ltr">{row.instagram}</p> : null}
      <p className="mt-2 text-sm">دریافتی: {formatTattooToman(row.paidToman)}</p>
      <p className="mt-1 text-sm leading-7 text-muted">
        محل تاتو: {row.placements.length ? row.placements.join("، ") : "ثبت نشده"}
      </p>
      {row.lastSlot ? <p className="mt-1 text-xs text-muted">آخرین جلسه: {formatFaDateTime(row.lastSlot)}</p> : null}
      <p className="mt-2 text-sm leading-7 text-muted">
        {summary.length ? summary.join(" · ") : "پرونده هنوز نوشته نشده"}
      </p>
      <Button className="mt-3" size="sm" variant="outline" onClick={() => setOpen((value) => !value)}>
        {open ? "بستن پرونده" : "پرونده و ویرایش"}
      </Button>
      {open ? <CustomerFileForm contactKey={row.key} file={row.file} onSaved={onSaved} /> : null}
    </article>
  );
}

function CustomerFileForm({
  contactKey,
  file,
  onSaved,
}: {
  contactKey: string;
  file: CustomerFile;
  onSaved: (file: CustomerFile) => void;
}) {
  const [draft, setDraft] = useState(file);
  const [busy, setBusy] = useState(false);
  const [imageTouched, setImageTouched] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!file.hasHealedImage) return;
    let cancelled = false;
    void saveAction<{ image: string }>("studioCustomerHealedImage", { contactKey })
      .then((result) => {
        if (!cancelled && result.image) setDraft((current) => ({ ...current, healedImage: result.image, hasHealedImage: true }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [contactKey, file.hasHealedImage]);

  function setField(field: keyof CustomerFile, value: string) {
    setDraft((current) => ({ ...current, [field]: current[field] === value ? "" : value }));
  }

  async function pickHealed(list: FileList | null) {
    const picked = list?.[0];
    if (!picked) return;
    try {
      const image = await compressImage(picked);
      setImageTouched(true);
      setDraft((current) => ({ ...current, healedImage: image, hasHealedImage: true }));
    } catch (err) {
      toast.error(friendlyError(err));
    }
  }

  async function save() {
    setBusy(true);
    try {
      const { hasHealedImage, healedImage, ...rest } = draft;
      await saveAction("saveStudioCustomerFile", {
        contactKey,
        ...rest,
        ...(imageTouched ? { healedImage } : {}),
      });
      onSaved({ ...draft, hasHealedImage: imageTouched ? Boolean(healedImage) : hasHealedImage });
      toast.success("پرونده ذخیره شد و برای کار بعدی می‌ماند.");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  const steps = ["پوست و رنگ", "جلسه", "ترمیم", "بقیه"];
  const hours = digitsOnly(draft.toleranceHours).slice(0, 2);

  return (
    <div className="mt-4 border-t border-border pt-4">
      <div className="grid grid-cols-4 gap-1">
        {steps.map((label, index) => (
          <button
            key={label}
            type="button"
            className={cn("h-10 rounded-xl px-1 text-[11px] font-bold", step === index ? "bg-primary text-primary-fg" : "border border-border text-muted")}
            onClick={() => setStep(index)}
          >
            {label}
          </button>
        ))}
      </div>
      {step === 0 ? (
        <>
          <Choice label="رنگ پوست" value={draft.skinTone} options={["روشن", "گندمی", "تیره"]} onChange={(value) => setField("skinTone", value)} />
          <Choice label="گرفتن رنگ" value={draft.inkHold} options={["خوب رنگ می‌گیرد", "معمولی بود", "سخت رنگ می‌گیرد", "رنگ نمی‌گیرد"]} onChange={(value) => setField("inkHold", value)} />
          <Choice label="ماندن رنگ روی بدن" value={draft.fade} options={["ماندگار می‌ماند", "معمولی بود", "کمی کمرنگ می‌شود", "زود کمرنگ می‌شود"]} onChange={(value) => setField("fade", value)} />
          <Choice label="آب پوست" value={draft.hydration} options={["پوست کم‌آب", "پوست معمولی", "پوست آبدار"]} onChange={(value) => setField("hydration", value)} />
        </>
      ) : null}
      {step === 1 ? (
        <>
          <Choice label="آمدن به استودیو" value={draft.arrival} options={["سر وقت می‌آید", "معمولاً دیر می‌آید", "زودتر می‌آید", "بدقول است"]} onChange={(value) => setField("arrival", value)} />
          <Choice label="تحمل درد" value={draft.pain} options={["درد را راحت تحمل می‌کند", "تحمل معمولی", "درد داشت"]} onChange={(value) => setField("pain", value)} />
          <label className="mt-3 block text-sm font-semibold">
            تحمل جلسه، ساعت
            <Input
              className="mt-2"
              inputMode="numeric"
              dir="ltr"
              value={hours}
              placeholder="مثلاً ۱۰ یا ۱۲"
              onChange={(event) => {
                const next = Math.min(16, Number(digitsOnly(event.target.value).slice(0, 2)) || 0);
                setDraft((current) => ({ ...current, toleranceHours: next ? `${toFaDigits(next)} ساعت` : "" }));
              }}
            />
            <span className="mt-1 block text-xs font-normal text-muted">هر ساعتی که جلسه طول کشید، حتی ۱۰ یا ۱۲. گزینه‌های دیگر این بخش سر جایش است.</span>
          </label>
          <Choice label="بی‌حسی" value={draft.numbing} options={["نزدم", "زدم و خوب بود", "زدم و پوست را خراب کرد"]} onChange={(value) => setField("numbing", value)} />
          <Choice label="خونریزی" value={draft.bleeding} options={["کم", "معمولی", "زیاد"]} onChange={(value) => setField("bleeding", value)} />
        </>
      ) : null}
      {step === 2 ? (
        <>
          <Choice label="مراقبت و ترمیم" value={draft.healing} options={["مراقبت خوب", "مراقبت معمولی", "مراقبت بد", "مراقبت خیلی بد"]} onChange={(value) => setField("healing", value)} />
          <Choice label="التهاب" value={draft.inflammation} options={["التهاب نداشت", "التهاب داشت", "در آخر کار التهاب پیدا کرد", "از همان ابتدا التهاب داشت"]} onChange={(value) => setField("inflammation", value)} />
        </>
      ) : null}
      {step === 3 ? (
        <>
          <Choice label="مشروب" value={draft.alcohol} options={["مشروب نمی‌خورد", "گاهی می‌خورد", "قبل از جلسه خورده بود"]} onChange={(value) => setField("alcohol", value)} />
          <label className="mt-3 block text-sm font-semibold">
            ساعت خواب
            <Input
              className="mt-2"
              value={draft.sleepNote}
              onChange={(event) => setDraft((current) => ({ ...current, sleepNote: event.target.value }))}
              placeholder="مثلاً ۵ ساعت، شب قبل دیر خوابیده"
            />
          </label>
          <Choice label="گروه خونی" value={draft.bloodType} options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "نمی‌داند"]} onChange={(value) => setField("bloodType", value)} />
          <p className="mt-1 text-xs leading-6 text-muted">برای مقایسه تحمل و سرعت ترمیم بین مشتری‌هاست، نه برای کار پزشکی.</p>
          <label className="mt-3 block text-sm font-semibold">
            دارو یا حساسیت پوست
            <Input
              className="mt-2"
              value={draft.sensitivity}
              onChange={(event) => setDraft((current) => ({ ...current, sensitivity: event.target.value }))}
              placeholder="مثلاً آسپرین می‌خورد، یا پوستش به چسب حساس است"
            />
          </label>
          <div className="mt-3">
            <p className="text-sm font-semibold">عکس بعد از ترمیم</p>
            {draft.healedImage ? <img src={draft.healedImage} alt="تاتو بعد از ترمیم" className="mt-2 max-h-64 rounded-2xl object-contain" /> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <label className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-border px-3 text-sm">
                انتخاب عکس
                <input type="file" accept="image/*" className="hidden" onChange={(event) => void pickHealed(event.target.files)} />
              </label>
              {draft.healedImage || draft.hasHealedImage ? (
                <Button type="button" size="sm" variant="outline" onClick={() => { setImageTouched(true); setDraft((current) => ({ ...current, healedImage: "", hasHealedImage: false })); }}>
                  حذف عکس
                </Button>
              ) : null}
            </div>
          </div>
          <label className="mt-3 block text-sm font-semibold">
            نکته برای کار بعدی
            <Textarea className="mt-2" rows={3} value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} placeholder="هر چیزی که جلسه بعد باید یادت بماند" />
          </label>
        </>
      ) : null}
      <div className="mt-4 flex gap-2">
        {step > 0 ? (
          <Button type="button" variant="outline" onClick={() => setStep((value) => value - 1)}>
            قبلی
          </Button>
        ) : null}
        {step < 3 ? (
          <Button type="button" onClick={() => setStep((value) => value + 1)}>
            بعدی
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => void save()}>
            {busy ? "در حال ذخیره…" : "ذخیره پرونده"}
          </Button>
        )}
      </div>
    </div>
  );
}

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="mt-3">
      <p className="text-sm font-semibold">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs",
              value === option ? "border-primary bg-primary text-primary-fg" : "border-border text-muted",
            )}
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

function daysBetweenKeys(fromKey: string, toKey: string) {
  const [y, m, d] = fromKey.split("-").map(Number);
  const [ty, tm, td] = toKey.split("-").map(Number);
  if (!y || !ty) return -1;
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(y, m - 1, d)) / 86400000);
}

function AftercareReminders({ jobs }: { jobs: Array<TattooRequest & { customerFile?: CustomerFileBrief | null }> }) {
  const today = tehranDayKey();
  const due = jobs
    .map((job) => {
      const day = jobDayKey(job);
      const age = daysBetweenKeys(day, today);
      const stage = age === 1 ? "wash" : age === 4 ? "itch" : age === 5 ? "month" : null;
      return stage ? { job, stage, age } : null;
    })
    .filter((row): row is { job: TattooRequest & { customerFile?: CustomerFileBrief | null }; stage: "wash" | "itch" | "month"; age: number } => Boolean(row))
    .sort((a, b) => a.age - b.age || jobStamp(a.job) - jobStamp(b.job));
  if (!due.length) return null;
  return (
    <section className="rounded-3xl border border-amber-400 bg-amber-50 p-4 text-amber-950">
      <h2 className="text-base font-bold">مراقبت بعد تاتو را تذکر بده</h2>
      <p className="mt-1 text-sm leading-7">این‌ها مشتری امروز نیستند. رنگ این بخش با نوبت امروز فرق دارد.</p>
      <div className="mt-3 grid gap-3">
        {due.map(({ job, stage, age }) => {
          const phone = job.customerPhone && job.customerPhone !== "09000000000" ? job.customerPhone : "";
          const label = age === 1 ? "مشتری دیروز" : age === 4 ? "چهار روز بعد از اجرا" : "پنج روز بعد از اجرا";
          return (
            <article key={`${job.id}-${stage}`} className="rounded-2xl border border-amber-300 bg-white/70 p-3">
              <p className="text-xs font-bold text-amber-800">{label}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 font-bold">
                {isUnreliableCustomer(job.customerFile?.arrival) ? <UnreliableBadge /> : null}
                <span>{job.customerName}</span>
              </p>
              <p className="text-sm text-amber-900">{formatFaDateTime(job.proposedSlotStart || job.updatedAt)}</p>
              {phone ? (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a className="inline-flex h-11 items-center justify-center rounded-xl bg-amber-900 px-3 text-sm font-bold text-amber-50" href={toSmsLink(phone, aftercareSms(stage, job.customerName, "آقا")) ?? undefined}>
                    پیامک برای آقا
                  </a>
                  <a className="inline-flex h-11 items-center justify-center rounded-xl border border-amber-800 px-3 text-sm font-bold text-amber-950" href={toSmsLink(phone, aftercareSms(stage, job.customerName, "خانم")) ?? undefined}>
                    پیامک برای خانم
                  </a>
                </div>
              ) : (
                <p className="mt-2 text-sm">شماره ندارد.</p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function enrollReferrer(name: string, phone: string) {
  void saveAction<{ code: string }>("setReferralMember", {
    name,
    phone,
    active: true,
    tier: "active",
  })
    .then((saved) => toast.success(`عضو باشگاه شد. کد ${saved.code}`))
    .catch((err) => toast.error(friendlyError(err)));
}

function jobVisitStatus(job: TattooRequest, bookings: Booking[], whenIso: string) {
  const booking = job.bookingId ? bookings.find((row) => row.id === job.bookingId) : undefined;
  if (booking?.status === "cancelled" || job.status === "rejected") return { label: "لغو", tone: "muted" as const };
  if (booking?.status === "no_show") return { label: "نیامد", tone: "danger" as const };
  const day = whenIso ? tehranDayKey(new Date(whenIso)) : "";
  if (day && day < tehranDayKey()) return { label: "انجام شد", tone: "accent" as const };
  return { label: "قطعی", tone: "primary" as const };
}

function TomorrowReminders({ bookings }: { bookings: Booking[] }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<TattooRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    setLoading(true);
    setError("");
    try {
      const day = shiftTehranDayKey(tehranDayKey(), 1);
      const next = shiftTehranDayKey(day, 1);
      const [y, m, d] = day.split("-").map(Number);
      const [ey, em, ed] = next.split("-").map(Number);
      const jobs = await saveAction<TattooRequest[]>("studioMonthJobs", {
        start: tehranLocalToIso(y, m, d, 0, 0),
        end: tehranLocalToIso(ey, em, ed, 0, 0),
        mine: true,
      });
      setRows(jobs);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  const dayLabel = dayHeading(shiftTehranDayKey(tehranDayKey(), 1));
  const listed = rows
    .filter((job) => {
      const booking = job.bookingId ? bookings.find((row) => row.id === job.bookingId) : undefined;
      return booking?.status !== "cancelled" && booking?.status !== "no_show";
    })
    .sort((a, b) => jobStamp(a, bookings) - jobStamp(b, bookings));

  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <Button type="button" onClick={() => void load()}>
        {open ? "بستن یادآوری فردا" : "یادآوری فردا"}
      </Button>
      {open ? (
        <div className="mt-3 grid gap-3">
          <p className="text-sm leading-7 text-muted">نوبت‌های {dayLabel}. با زدن پیامک، متن یادآوری داخل پیامک گوشی باز می‌شود. خودبه‌خود ارسال نمی‌شود.</p>
          {loading ? <p className="text-sm text-muted">در حال آوردن نوبت‌های فردا…</p> : null}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {!loading && !listed.length ? <p className="text-sm text-muted">برای فردا نوبتی نیست.</p> : null}
          {listed.map((job) => {
            const when = job.proposedSlotStart
              || (job.bookingId ? bookings.find((row) => row.id === job.bookingId)?.slotStart : "")
              || "";
            const money = tattooBalance(job.priceMinToman, job.paidToman);
            const phone = usablePhone(job.customerPhone) || usablePhone(job.customerPhone2);
            const text = bookingReminderSms({
              honorific: honorificForName(job.customerName),
              name: job.customerName,
              when,
              remainingToman: money.remaining,
            });
            const href = phone ? toSmsLink(phone, text) : null;
            const clock = when
              ? new Date(when).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tehran" })
              : "";
            return (
              <article key={job.id} className="rounded-2xl border border-border p-3">
                <div className="flex items-start justify-between gap-3">
                  <strong>{job.customerName}</strong>
                  <span className="text-sm text-muted">{clock}</span>
                </div>
                <p className="mt-1 text-sm text-muted">{job.placement || job.style}</p>
                {href ? (
                  <a className="mt-3 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-fg" href={href}>
                    پیامک یادآوری
                  </a>
                ) : (
                  <p className="mt-2 text-sm text-muted">شماره‌ای برای پیامک نیست.</p>
                )}
              </article>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

function MonthJobsPanel({
  businesses,
  bookings,
  onChange,
  personal = false,
  canEnroll = false,
}: {
  businesses: Business[];
  bookings: Booking[];
  onChange: () => void;
  personal?: boolean;
  canEnroll?: boolean;
}) {
  const clock = tehranClock();
  const todayJ = gregorianToJalali(clock.y, clock.m, clock.day);
  const [span, setSpan] = useState<"month" | "week" | "yesterday">("month");
  const [weekOffset, setWeekOffset] = useState(0);
  const [month, setMonth] = useState({ jy: todayJ.jy, jm: todayJ.jm });
  const [jobs, setJobs] = useState<Array<TattooRequest & { customerFile?: CustomerFileBrief | null }>>([]);
  const [careJobs, setCareJobs] = useState<Array<TattooRequest & { customerFile?: CustomerFileBrief | null }>>([]);
  const [waiting, setWaiting] = useState<StudioFillIn[]>([]);
  const [briefs, setBriefs] = useState<Record<string, CustomerFileBrief>>({});
  const [jobQuery, setJobQuery] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    let rows: TattooRequest[] = [];
    try {
      const week = tehranWeekBounds(weekOffset);
      const yesterdayKey = shiftTehranDayKey(tehranDayKey(), -1);
      const [yy, ym, yd] = yesterdayKey.split("-").map(Number);
      const yEnd = shiftTehranDayKey(yesterdayKey, 1);
      const [ey, em, ed] = yEnd.split("-").map(Number);
      const range =
        search.trim().length >= 2
          ? { q: search.trim(), mine: true }
          : span === "yesterday"
            ? { start: tehranLocalToIso(yy, ym, yd, 0, 0), end: tehranLocalToIso(ey, em, ed, 0, 0), mine: true }
            : span === "week"
              ? { start: week.start, end: week.end, mine: true }
              : { jy: month.jy, jm: month.jm, mine: true };
      const today = tehranDayKey();
      const startKey = shiftTehranDayKey(today, -5);
      const [sy, sm, sd] = startKey.split("-").map(Number);
      const [ty, tm, td] = today.split("-").map(Number);
      const [loaded, recent, fills] = await Promise.all([
        saveAction<TattooRequest[]>("studioMonthJobs", range),
        saveAction<TattooRequest[]>("studioMonthJobs", {
          start: tehranLocalToIso(sy, sm, sd, 0, 0),
          end: tehranLocalToIso(ty, tm, td, 0, 0),
          mine: true,
        }).catch(() => [] as TattooRequest[]),
        saveAction<StudioFillIn[]>("listStudioFillIns").catch(() => [] as StudioFillIn[]),
      ]);
      rows = loaded;
      setJobs(rows);
      setCareJobs(recent);
      setWaiting(fills.filter((row) => row.status === "waiting"));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
    try {
      const phones = rows.flatMap((job) => [job.customerPhone, job.customerPhone2 || ""]);
      const names = rows.map((job) => job.customerName);
      if (!phones.length && !names.length) return;
      const nextBriefs = await saveAction<Record<string, CustomerFileBrief>>("studioCustomerFileBriefs", { phones, names });
      setBriefs(nextBriefs);
    } catch {
      /* نشان بدقولی می‌تواند کمی دیرتر بیاید؛ فهرست نوبت معطل آن نمی‌ماند */
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(jobQuery.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [jobQuery]);

  useEffect(() => {
    void load();
  }, [span, weekOffset, month.jy, month.jm, search]);

  const week = tehranWeekBounds(weekOffset);
  const weekTitle = weekRangeLabel(week.startKey);
  const visibleJobs = jobs.filter((job) => customerQueryMatch(jobQuery, job));
  const todayKey = tehranDayKey();
  const upcomingJobs = visibleJobs
    .filter((job) => jobDayKey(job, bookings) >= todayKey)
    .sort((a, b) => jobStamp(a, bookings) - jobStamp(b, bookings));
  const pastJobs = visibleJobs
    .filter((job) => jobDayKey(job, bookings) < todayKey)
    .sort((a, b) => jobStamp(a, bookings) - jobStamp(b, bookings));
  const searching = jobQuery.trim().length > 0;
  const chronological = searching || span === "month" || (span === "week" && weekOffset >= 0);
  const orderedJobs = [...visibleJobs].sort((a, b) => jobStamp(a, bookings) - jobStamp(b, bookings));
  const startAtToday = span === "month" && month.jy === todayJ.jy && month.jm === todayJ.jm && !jobQuery.trim();
  const listedJobs = startAtToday
    ? orderedJobs.filter((job) => jobDayKey(job, bookings) >= todayKey)
    : chronological
      ? orderedJobs
      : upcomingJobs;
  const dayGroups = groupByDay(listedJobs, bookings);
  const pastWeek = span === "week" && weekOffset < 0;
  const focusedPast = !searching && (pastWeek || span === "yesterday");
  const viewingToday = !focusedPast && (span === "week" ? weekOffset === 0 : month.jy === todayJ.jy && month.jm === todayJ.jm);
  const monthDays = span === "month" ? jalaliMonthGrid(month.jy, month.jm).filter((cell) => cell.inMonth).map((cell) => cell.dayKey) : [];
  const monthStart = monthDays[0] || "";
  const monthEnd = monthDays[monthDays.length - 1] || "";
  const leadDays =
    span === "month" && !searching && !viewingToday && dayGroups[0] && monthStart
      ? openDaysUntil(monthStart > todayKey ? monthStart : todayKey, dayGroups[0].day)
      : [];
  const lastListedDay = dayGroups[dayGroups.length - 1]?.day || "";
  const trailDays =
    span === "month" && !searching && lastListedDay && monthEnd
      ? openDaysUntil(shiftTehranDayKey(lastListedDay, 1), shiftTehranDayKey(monthEnd, 1))
      : [];
  const takenDays = [...new Set([
    ...bookings
      .filter((booking) => booking.status !== "cancelled" && booking.status !== "no_show" && booking.kind === "booking" && booking.slotStart)
      .map((booking) => tehranDayKey(new Date(booking.slotStart))),
    ...jobs.flatMap((job) => {
      const key = jobDayKey(job, bookings);
      return key ? [key] : [];
    }),
  ])];
  const pastWeekLabel =
    span === "yesterday"
      ? "دیروز"
      : weekOffset === -1
        ? "هفته قبل"
        : weekOffset === -2
          ? "۲ هفته قبل"
          : weekOffset === -3
            ? "۳ هفته قبل"
            : weekTitle;

  async function refreshAll() {
    await load();
    onChange();
  }

  const jobDue = visibleJobs.reduce((sum, job) => sum + Math.max(0, (job.priceMinToman || 0) - (job.paidToman || 0)), 0);

  return (
    <div className="mt-5 grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">نوبت‌ها</h2>
        <div className="flex gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1 text-sm font-bold">
          <button type="button" className={`shrink-0 rounded-xl px-3 py-2 ${span === "yesterday" ? "bg-white shadow-sm" : "text-muted"}`} onClick={() => setSpan("yesterday")}>دیروز</button>
          {(
            [
              [0, "این هفته"],
              [-1, "هفته قبل"],
            ] as const
          ).map(([offset, label]) => (
            <button
              key={offset}
              type="button"
              className={`shrink-0 rounded-xl px-3 py-2 ${span === "week" && weekOffset === offset ? "bg-white shadow-sm" : "text-muted"}`}
              onClick={() => {
                setWeekOffset(offset);
                setSpan("week");
              }}
            >
              {label}
            </button>
          ))}
          <button type="button" className={`shrink-0 rounded-xl px-3 py-2 ${span === "month" ? "bg-white shadow-sm" : "text-muted"}`} onClick={() => setSpan("month")}>این ماه</button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-muted">
          {span === "yesterday" ? "دیروز" : span === "week" ? weekTitle : `${JALALI_MONTHS[month.jm - 1]} ${toFaDigits(month.jy)}`}
        </p>
        <div className="flex items-center gap-2">
          {span === "week" ? (
            <>
              <Button variant="outline" size="sm" onClick={() => { setSpan("week"); setWeekOffset((value) => value - 1); }}>قبل</Button>
              <Button variant="outline" size="sm" onClick={() => { setSpan("week"); setWeekOffset((value) => value + 1); }}>بعد</Button>
            </>
          ) : span === "month" ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setMonth((m) => shiftJalaliMonth(m.jy, m.jm, -1))}>ماه قبل</Button>
              <Button variant="outline" size="sm" onClick={() => setMonth((m) => shiftJalaliMonth(m.jy, m.jm, 1))}>ماه بعد</Button>
            </>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            disabled={!orderedJobs.length}
            onClick={() => {
              try {
                const mode = downloadStudioJobsPdf(
                  chronological ? orderedJobs : [...upcomingJobs, ...pastJobs],
                  span === "yesterday" ? "لیست دیروز" : span === "week" ? `لیست هفته ${weekTitle}` : `لیست مشتری ${JALALI_MONTHS[month.jm - 1]} ${toFaDigits(month.jy)}`,
                );
                toast.success(
                  mode === "apk"
                    ? "در حال ذخیره PDF در پوشه دانلود گوشی."
                    : "پنجره چاپ باز شد. ذخیره به‌صورت PDF را بزن.",
                );
              } catch (err) {
                toast.error(friendlyError(err));
              }
            }}
          >
            <FileDown className="size-4" />
            PDF
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-[#2f80ed] p-4 text-white">
          <p className="text-sm text-white/80">نوبت</p>
          <p className="mt-2 text-2xl font-bold">{toFaDigits(visibleJobs.length)}</p>
        </div>
        <div className="rounded-3xl bg-[#eb5757] p-4 text-white">
          <p className="text-sm text-white/80">ماندهٔ تسویه</p>
          <p className="mt-2 text-xl font-bold">{formatTattooToman(jobDue)}</p>
        </div>
      </div>

      <AftercareReminders jobs={careJobs} />

      <TomorrowReminders bookings={bookings} />

      {focusedPast ? (
        <section className="grid gap-3">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <h3 className="font-bold">{pastWeekLabel}</h3>
            <p className="mt-1 text-sm text-muted">
              {span === "yesterday" ? "کارهای دیروز. همین‌جا می‌توانی ویرایش یا منتقل کنی." : `${weekTitle}. همین‌جا می‌توانی مشخصات را ویرایش کنی.`}
            </p>
          </div>
          {!loading && !pastJobs.length ? (
            <p className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">
              {span === "yesterday" ? "دیروز نوبتی ثبت نشده." : "در این هفته نوبتی ثبت نشده."}
            </p>
          ) : null}
          {pastJobs.map((job) => (
            <MonthJobCard
              key={`past-${job.id}-${job.updatedAt}-${job.paidToman}`}
              job={job}
              busyKeys={takenDays}
              bookings={bookings}
              peers={jobs}
              onChange={() => void refreshAll()}
              file={fileForJob(briefs, job)}
              canEnroll={canEnroll}
            />
          ))}
        </section>
      ) : null}

      <StudioJobForm
        businesses={businesses}
        bookings={bookings}
        extraBusyKeys={takenDays}
        onCreated={() => void refreshAll()}
        personal={personal}
      />

      <Input
        value={jobQuery}
        onChange={(e) => setJobQuery(e.target.value)}
        placeholder="جستجوی اسم یا شماره در همه ماه‌ها"
      />
      {searching ? (
        <p className="text-sm leading-7 text-muted">
          {jobQuery.trim().length < 2
            ? "حداقل دو حرف بنویس تا نوبت‌های همه ماه‌ها بیاید."
            : loading
              ? ""
              : `${toFaDigits(visibleJobs.length)} نوبت پیدا شد. تاریخ هر کدام بالای کارت است.`}
        </p>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}
      {loading ? <p className="text-sm text-muted">{searching ? "در حال جستجو در همه ماه‌ها…" : span === "yesterday" ? "در حال دریافت دیروز…" : span === "week" ? "در حال دریافت لیست هفته…" : "در حال دریافت لیست ماه…"}</p> : null}
      {span === "month" && viewingToday && !jobQuery.trim() ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-muted">{dayHeading(todayKey)} · امروز</p>
          <button type="button" className="rounded-xl border border-border bg-surface px-3 py-2 text-sm font-bold" onClick={() => setSpan("yesterday")}>دیروز</button>
        </div>
      ) : null}
      {startAtToday && !loading && !listedJobs.length ? (
        <p className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">از امروز به بعد در این ماه نوبتی نیست. دیروز را از دکمهٔ بالا ببین.</p>
      ) : null}
      {span === "yesterday" ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-muted">دیروز</p>
          <button type="button" className="rounded-xl border border-border bg-surface px-3 py-2 text-sm font-bold" onClick={() => setSpan("month")}>امروز</button>
        </div>
      ) : null}
      {!loading && searching && search.trim().length >= 2 && !jobs.length ? (
        <p className="rounded-2xl border border-border bg-surface p-5 text-sm leading-7 text-muted">با این اسم یا شماره در هیچ ماهی نوبتی ثبت نشده.</p>
      ) : null}
      {!loading && !searching && !jobs.length && !focusedPast ? (
        <p className="rounded-2xl border border-border bg-surface p-5 text-sm leading-7 text-muted">
          {span === "week"
            ? "در این هفته کار رزرو‌شده‌ای نیست."
            : "در این ماه کار رزرو‌شده‌ای نیست. کارهای عقب‌افتاده را از فرم بالا دستی وارد کنید. تاریخ‌های سه‌شنبه ۵ آبان، شنبه ۹ آبان و جمعه ۱۴ آبان را هم همین‌جا ثبت کنید."}
        </p>
      ) : null}
      {!loading && !searching && jobs.length > 0 && !upcomingJobs.length && !pastJobs.length ? (
        <p className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">
          {span === "week"
            ? "با این اسم یا شماره در این هفته نوبتی نیست."
            : "با این اسم یا شماره در این ماه نوبتی نیست. نوبت‌های دیگر همان مشتری حذف نشده‌اند."}
        </p>
      ) : null}
      {leadDays.map((day) => (
        <EmptyDayOffer key={`month-lead-${day}`} day={day} waiting={waiting} businesses={businesses} bookings={bookings} personal={personal} onBooked={() => void refreshAll()} />
      ))}
      {chronological ? null : viewingToday && !dayGroups.some((group) => group.day === todayKey) ? (
        <EmptyDayOffer day={todayKey} waiting={waiting} businesses={businesses} bookings={bookings} personal={personal} onBooked={() => void refreshAll()} />
      ) : null}
      {dayGroups.map((group, index) => {
        const previous = dayGroups[index - 1];
        const next = dayGroups[index + 1];
        const holes = !jobQuery.trim() && next ? daysBetween(group.day, next.day) : [];
        const todayMissing = chronological && viewingToday && !dayGroups.some((item) => item.day === todayKey);
        const showTodayBefore = todayMissing && !previous && group.day > todayKey;
        return (
        <div key={group.day} className="grid gap-4">
          {showTodayBefore ? (
            <>
              <EmptyDayOffer day={todayKey} waiting={waiting} businesses={businesses} bookings={bookings} personal={personal} onBooked={() => void refreshAll()} />
              {daysBetween(todayKey, group.day).map((day) => (
                <EmptyDayOffer key={`lead-${day}`} day={day} waiting={waiting} businesses={businesses} bookings={bookings} personal={personal} onBooked={() => void refreshAll()} />
              ))}
            </>
          ) : null}
          {chronological && !(span === "month" && viewingToday && !jobQuery.trim() && group.day === todayKey) ? (
            <p className="text-sm font-bold text-muted">{dayHeading(group.day)}</p>
          ) : null}
          {group.jobs.map((job) => (
            <MonthJobCard
              key={`${job.id}-${job.updatedAt}-${job.paidToman}`}
              job={job}
              busyKeys={takenDays}
              bookings={bookings}
              peers={jobs}
              onChange={() => void refreshAll()}
              file={fileForJob(briefs, job)}
              canEnroll={canEnroll}
            />
          ))}
          <DayGap day={group.day} jobs={group.jobs} />
          {holes.map((day) => (
            <EmptyDayOffer key={day} day={day} waiting={waiting} businesses={businesses} bookings={bookings} personal={personal} onBooked={() => void refreshAll()} />
          ))}
        </div>
        );
      })}
      {trailDays.map((day) => (
        <EmptyDayOffer key={`month-trail-${day}`} day={day} waiting={waiting} businesses={businesses} bookings={bookings} personal={personal} onBooked={() => void refreshAll()} />
      ))}
      {chronological && viewingToday && !dayGroups.some((group) => group.day >= todayKey) ? (
        <EmptyDayOffer day={todayKey} waiting={waiting} businesses={businesses} bookings={bookings} personal={personal} onBooked={() => void refreshAll()} />
      ) : null}
      {!chronological && !focusedPast && pastJobs.length ? <p className="pt-2 text-sm font-semibold text-muted">قبل از امروز</p> : null}
      {!chronological && !focusedPast
        ? pastJobs.map((job) => (
            <MonthJobCard
              key={`${job.id}-${job.updatedAt}-${job.paidToman}`}
              job={job}
              busyKeys={takenDays}
              bookings={bookings}
              peers={jobs}
              onChange={() => void refreshAll()}
              file={fileForJob(briefs, job)}
              canEnroll={canEnroll}
            />
          ))
        : null}

    </div>
  );
}

function openDaysUntil(from: string, until: string) {
  const out: string[] = [];
  let cursor = from;
  for (let guard = 0; cursor && until && cursor < until && guard < 31; guard += 1) {
    if (cursor >= tehranDayKey()) out.push(cursor);
    cursor = shiftTehranDayKey(cursor, 1);
  }
  return out;
}

function daysBetween(from: string, to: string) {
  const out: string[] = [];
  let cursor = shiftTehranDayKey(from, 1);
  for (let guard = 0; cursor && cursor < to && guard < 40; guard += 1) {
    if (cursor >= tehranDayKey()) out.push(cursor);
    cursor = shiftTehranDayKey(cursor, 1);
  }
  return out;
}

function dayHeading(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return jalaliDayLabel(y, m, d);
}

function EmptyDayOffer({
  day,
  waiting,
  businesses,
  bookings,
  personal,
  onBooked,
}: {
  day: string;
  waiting: StudioFillIn[];
  businesses: Business[];
  bookings: Booking[];
  personal: boolean;
  onBooked: () => void;
}) {
  const [fresh, setFresh] = useState(false);
  const [time, setTime] = useState("10:30");
  const [busy, setBusy] = useState(false);
  const title = dayHeading(day);
  if (isTehranThursday(day)) {
    return (
      <aside className="rounded-2xl border border-violet-400/40 bg-violet-50 p-4 text-violet-950">
        <p className="font-bold">این روز خالی از مشتری است</p>
        <p className="mt-1 text-sm leading-7">{title} · پنجشنبه، روز هنرجوها. مشتری اینجا ثبت نمی‌شود.</p>
      </aside>
    );
  }
  const open = waiting
    .filter((row) => {
      const minutes = row.sessionMinutes >= 30 ? row.sessionMinutes : row.historyMinutes;
      return minutes >= 30;
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  async function book(row: StudioFillIn) {
    const [y, m, d] = day.split("-").map(Number);
    const [hh, mm] = time.split(":").map(Number);
    if (!y || Number.isNaN(hh)) return toast.error("ساعت این روز را مشخص کن.");
    const minutes = row.sessionMinutes >= 30 ? row.sessionMinutes : row.historyMinutes;
    setBusy(true);
    try {
      const created = await saveAction<{ paidToman?: number }>("createStudioJob", {
        customerName: row.customerName,
        customerPhone: row.customerPhone,
        customerPhone2: row.customerPhone2 || undefined,
        style: "سایر",
        idea: row.note || row.idea || "پر کردن روز خالی",
        placement: row.placement || "هماهنگ در استودیو",
        sizeCm: row.designs?.map((design) => design.sizeCm).filter(Boolean).join(" / ") || row.sizeCm || undefined,
        priceMinToman: row.designs?.length ? row.designs.reduce((sum, design) => sum + (design.priceToman || 0), 0) : row.priceToman || 0,
        paidToman: row.paidToman || 0,
        fillInId: row.id,
        sessionMinutes: minutes,
        slotStart: tehranLocalToIso(y, m, d, hh || 10, mm || 0),
        referenceImages: (row.designs?.map((design) => design.image).filter((image) => image.startsWith("data:image/") && image.length <= 900_000) || (row.designImage?.startsWith("data:image/") ? [row.designImage] : [])).slice(0, 3),
        customerInstagram: row.customerInstagram || undefined,
      });
      await saveAction("markStudioFillIn", { id: row.id, mark: "came" });
      toast.success(
        (created?.paidToman || 0) > 0
          ? `${row.customerName} برای ${title} ثبت شد. واریزی هم آمد و در لیست انتظار ماند.`
          : `${row.customerName} برای ${title} ثبت شد و در لیست انتظار ماند.`,
      );
      onBooked();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside className="rounded-2xl border border-emerald-700/30 bg-emerald-50 p-4 text-emerald-950">
      <p className="font-bold">این روز خالی است</p>
      <p className="mt-1 text-sm leading-7">{title}</p>
      <label className="mt-3 block text-sm font-semibold">
        ساعت شروع
        <Input className="mt-2 max-w-[140px] bg-white" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
      </label>
      {open.length ? (
        <div className="mt-3 grid gap-2">
          {open.slice(0, 3).map((row) => {
            const minutes = row.sessionMinutes >= 30 ? row.sessionMinutes : row.historyMinutes;
            return (
              <div key={row.id} className="rounded-xl border border-emerald-800/15 bg-white/70 p-3">
                <p className="text-sm leading-7">
                  {row.customerName} · {formatSitting(minutes)}
                  {row.placement ? ` · ${row.placement}` : ""}
                </p>
                <Button className="mt-2" size="sm" disabled={busy} onClick={() => void book(row)}>
                  ثبت این روز برای این مشتری
                </Button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-2 text-sm leading-7">اگر از لیست انتظار کسی را نمی‌خواهی، پایین مشتری جدید را ثبت کن.</p>
      )}
      <Button className="mt-3" size="sm" variant="outline" onClick={() => setFresh((value) => !value)}>
        {fresh ? "بستن ثبت نوبت" : "ثبت نوبت جدید برای این روز"}
      </Button>
      {fresh ? (
        <div className="mt-3 rounded-2xl bg-white p-3 text-slate-900">
          <StudioJobForm
            businesses={businesses}
            bookings={bookings}
            personal={personal}
            embedded
            lockedDay={day}
            onCreated={() => {
              setFresh(false);
              onBooked();
            }}
          />
        </div>
      ) : null}
    </aside>
  );
}

function groupByDay(jobs: TattooRequest[], bookings: Booking[] = []) {
  const groups: { day: string; jobs: TattooRequest[] }[] = [];
  for (const job of jobs) {
    const day = jobDayKey(job, bookings);
    const last = groups[groups.length - 1];
    if (!last || last.day !== day) groups.push({ day, jobs: [job] });
    else last.jobs.push(job);
  }
  return groups;
}

function DayGap({ day, jobs }: { day: string; jobs: TattooRequest[] }) {
  if (day < tehranDayKey() || isTehranThursday(day) || !jobs.length) return null;
  return (
    <p className="rounded-2xl border border-amber-300/60 bg-amber-50 p-4 text-sm leading-7 text-amber-950">
      این روز مشتری دارد و بسته است، حتی اگر جلسه‌اش یک ساعت باشد. نفر بعدی را فقط خودت از بخش انتظار به همین روز اضافه می‌کنی.
    </p>
  );
}

function jobStamp(job: TattooRequest, bookings: Booking[] = []) {
  const linked = job.bookingId
    ? bookings.find((row) => row.id === job.bookingId && row.kind === "booking" && row.status !== "cancelled")
    : undefined;
  const when = job.proposedSlotStart || linked?.slotStart || job.updatedAt;
  const time = Date.parse(when);
  return Number.isFinite(time) ? time : 0;
}

function jobDayKey(job: TattooRequest, bookings: Booking[] = []) {
  const stamp = jobStamp(job, bookings);
  return stamp ? tehranDayKey(new Date(stamp)) : "";
}

function weekRangeLabel(startKey: string) {
  const [y, m, d] = startKey.split("-").map(Number);
  const start = gregorianToJalali(y, m, d);
  const endKey = shiftTehranDayKey(startKey, 6);
  const [ey, em, ed] = endKey.split("-").map(Number);
  const end = gregorianToJalali(ey, em, ed);
  const startText = `${toFaDigits(start.jd)} ${JALALI_MONTHS[start.jm - 1]}`;
  const endText = `${toFaDigits(end.jd)} ${JALALI_MONTHS[end.jm - 1]}`;
  return `${startText} تا ${endText}`;
}

function usablePhone(raw: string | null | undefined) {
  const phone = (raw || "").trim();
  return phone && phone !== "09000000000" ? phone : "";
}

function BookingSmsActions({ request }: { request: TattooRequest }) {
  const phone = usablePhone(request.customerPhone);
  const phone2 = usablePhone(request.customerPhone2);
  if (!phone && !phone2) return null;
  const paid = (request.paidToman ?? 0) > 0 ? request.paidToman : request.depositToman;
  const honorific = honorificForName(request.customerName);

  function open(raw: string, kind: "confirm" | "food" | "card" | "care" | "balance" | "prep") {
    if (!request.proposedSlotStart && kind === "confirm") {
      toast.error("اول تاریخ و ساعت اجرا را ثبت کن، بعد پیامک را بفرست.");
      return;
    }
    const text =
      kind === "food"
        ? sessionFoodSms(request.customerName)
        : kind === "card"
          ? depositCardSms(request.customerName)
          : kind === "care"
            ? aftercareGuideSms(request.customerName)
            : kind === "prep"
              ? prepBeforeTattooSms(request.customerName)
              : kind === "balance"
              ? balanceSms(request.customerName, request.priceMinToman, request.paidToman)
              : bookingConfirmSms({
                  honorific,
                  name: request.customerName,
                  when: request.proposedSlotStart,
                  paidToman: paid,
                });
    const href = toSmsLink(raw, text);
    if (!href) {
      toast.error("شماره برای پیامک معتبر نیست.");
      return;
    }
    window.location.assign(href);
  }

  return (
    <div className="mb-3 rounded-2xl border border-border bg-bg p-3">
      <p className="text-sm font-semibold">پیامک از گوشی خودت</p>
      <p className="mt-1 text-xs leading-6 text-muted">خطاب از روی اسم انتخاب می‌شود. ارسال را خودت در پیامک تأیید می‌کنی.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {phone ? (
          <>
            <Button type="button" size="sm" onClick={() => open(phone, "confirm")}>
              پیامک قطعی نوبت
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone, "food")}>
              تغذیه زمان اجرا
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone, "card")}>
              کارت و شبا
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone, "care")}>
              مراقبت بعد تاتو
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone, "prep")}>
              آماده‌سازی قبل تاتو
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone, "balance")}>
              مبلغ و مانده
            </Button>
          </>
        ) : null}
        {phone2 ? (
          <>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone2, "confirm")}>
              شماره دوم، قطعی
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone2, "food")}>
              شماره دوم، تغذیه
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone2, "card")}>
              شماره دوم، کارت
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone2, "care")}>
              شماره دوم، مراقبت
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone2, "prep")}>
              شماره دوم، قبل تاتو
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => open(phone2, "balance")}>
              شماره دوم، مانده
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}

function BookedSlotActions({
  request,
  busyKeys,
  onChange,
  showSms = true,
}: {
  request: TattooRequest;
  busyKeys: string[];
  onChange: () => void;
  showSms?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [follow, setFollow] = useState(false);
  const [carryOn, setCarryOn] = useState(false);
  const [carry, setCarry] = useState<{ price: number; paid: number; remaining: number; settled: boolean } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [day, setDay] = useState(tehranDateInput(request.proposedSlotStart));
  const [time, setTime] = useState(tehranTimeInput(request.proposedSlotStart));
  const [followDay, setFollowDay] = useState(oneMonthLaterKey(request.proposedSlotStart));
  const [followTime, setFollowTime] = useState(tehranTimeInput(request.proposedSlotStart));
  const [minutes, setMinutes] = useState(request.sessionMinutes?.toString() ?? "180");
  const [sessionAmount, setSessionAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [newDesignMode, setNewDesignMode] = useState(false);

  async function saveTime() {
    if (!day || !time) return toast.error("تاریخ و ساعت را انتخاب کنید.");
    const [y, m, d] = day.split("-").map(Number);
    const [hh, mm] = time.split(":").map(Number);
    setBusy(true);
    try {
      await saveAction("updateStudioJob", {
        id: request.id,
        slotStart: tehranLocalToIso(y, m, d, hh, mm),
        sessionMinutes: minutes ? Number(minutes) : undefined,
      });
      toast.success("زمان نوبت عوض شد و به مشتری خبر داده شد.");
      setEditing(false);
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function saveFollow(continuation = false, newDesign = false) {
    if (!followDay || !followTime) return toast.error("تاریخ و ساعت را انتخاب کنید.");
    if (newDesign && !toEnDigits(sessionAmount).replace(/\D/g, "")) {
      return toast.error("برای طرح جدید قیمت را وارد کنید.");
    }
    const [y, m, d] = followDay.split("-").map(Number);
    const [hh, mm] = followTime.split(":").map(Number);
    setBusy(true);
    try {
      await saveAction("followUpStudioJob", {
        id: request.id,
        slotStart: tehranLocalToIso(y, m, d, hh, mm),
        sessionMinutes: minutes ? Number(minutes) : undefined,
        continuation,
        newDesign,
        carryToman: continuation ? carry?.remaining ?? 0 : undefined,
        amountToman: !continuation && toEnDigits(sessionAmount).replace(/\D/g, "") ? Number(toEnDigits(sessionAmount).replace(/\D/g, "")) : undefined,
      });
      toast.success(
        continuation
          ? "ادامه کار ثبت شد."
          : newDesign
            ? "جلسه جدید با طرح جدید ثبت شد."
            : "جلسهٔ بعد برای همین مشتری ثبت شد.",
      );
      setFollow(false);
      setCarryOn(false);
      setNewDesignMode(false);
      setSessionAmount("");
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function openCarry() {
    setCarryOn(true);
    setFollow(false);
    setEditing(false);
    try {
      const next = await saveAction<{ price: number; paid: number; remaining: number; settled: boolean }>("studioContinuationBalance", {
        phone: request.customerPhone,
        phone2: request.customerPhone2,
      });
      setCarry(next);
    } catch (err) {
      toast.error(friendlyError(err));
    }
  }

  async function remove() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    try {
      await saveAction("cancelStudioJob", { id: request.id });
      toast.success("نوبت از تقویم حذف شد.");
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      {showSms ? <BookingSmsActions request={request} /> : null}
      {editing ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="تاریخ جدید">
            <JalaliDatePicker value={day} onChange={setDay} label="انتخاب روز" busyKeys={busyKeys} />
          </Field>
          <Field label="ساعت شروع">
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
          <div className="grid gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium">مدت جلسه</span>
            <DurationFields minutes={Number(minutes) || 0} onChange={(value) => setMinutes(String(value))} />
            <p className="text-xs text-muted">{formatSitting(Number(minutes))}</p>
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <Button disabled={busy} size="sm" onClick={() => void saveTime()}>
              ذخیره زمان جدید
            </Button>
            <Button disabled={busy} size="sm" variant="outline" onClick={() => setEditing(false)}>
              انصراف
            </Button>
          </div>
        </div>
      ) : follow || carryOn || newDesignMode ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <p className="text-sm leading-7 text-muted sm:col-span-3">
            {newDesignMode
              ? "جلسه جدید با طرح جدید. قیمت این کار جداگانه ثبت می‌شود و مانده کار قبلی منتقل نمی‌شود."
              : carryOn
                ? carry?.settled
                  ? "این کار تسویه شده. ادامهٔ کار بدون مبلغ ثبت می‌شود."
                  : carry
                    ? `مانده ${formatTattooToman(carry.remaining)} روی نوبت جدید می‌ماند تا بعداً بگیریش.`
                    : "در حال حساب مانده…"
                : "جلسهٔ بعد برای همین مشتری است. اسم و شماره عوض نمی‌شود و نفر تازه‌ای ساخته نمی‌شود."}
          </p>
          <Field label={newDesignMode ? "تاریخ جلسه جدید" : carryOn ? "تاریخ ادامه" : "تاریخ جلسهٔ بعد"}>
            <JalaliDatePicker value={followDay} onChange={setFollowDay} label="انتخاب روز" busyKeys={busyKeys} />
          </Field>
          <Field label="ساعت شروع">
            <Input type="time" value={followTime} onChange={(e) => setFollowTime(e.target.value)} />
          </Field>
          <div className="grid gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium">مدت جلسه</span>
            <DurationFields minutes={Number(minutes) || 0} onChange={(value) => setMinutes(String(value))} />
            <p className="text-xs text-muted">{formatSitting(Number(minutes))}</p>
          </div>
          {carryOn ? null : (
            <Field label={newDesignMode ? "قیمت طرح جدید" : "مانده این جلسه"}>
              <Input
                inputMode="numeric"
                value={sessionAmount}
                placeholder={newDesignMode ? "قیمت کل طرح جدید (تومان)" : "خالی یعنی همان ماندهٔ کل"}
                onChange={(e) => setSessionAmount(e.target.value)}
              />
            </Field>
          )}
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <Button disabled={busy} size="sm" onClick={() => void saveFollow(carryOn, newDesignMode)}>
              {newDesignMode ? "ثبت طرح جدید" : carryOn ? "ثبت ادامه کار" : "ثبت جلسهٔ بعد"}
            </Button>
            <Button disabled={busy} size="sm" variant="outline" onClick={() => { setFollow(false); setCarryOn(false); setNewDesignMode(false); }}>
              انصراف
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} size="sm" variant="outline" onClick={() => setEditing(true)}>
            ویرایش زمان
          </Button>
          <Button disabled={busy} size="sm" variant="outline" onClick={() => { setFollow(true); setCarryOn(false); setNewDesignMode(false); }}>
            جلسهٔ بعد
          </Button>
          <Button disabled={busy} size="sm" variant="outline" onClick={() => void openCarry()}>
            ادامه کار
          </Button>
          <Button disabled={busy} size="sm" variant="outline" onClick={() => { setNewDesignMode(true); setFollow(false); setCarryOn(false); }}>
            جلسه جدید طرح جدید
          </Button>
          <Button
            disabled={busy}
            size="sm"
            variant="outline"
            className={confirmDelete ? "border-destructive text-destructive" : ""}
            onClick={() => void remove()}
          >
            {confirmDelete ? "مطمئنی؟ حذف شود" : "حذف نوبت"}
          </Button>
        </div>
      )}
    </div>
  );
}

function fileForJob(briefs: Record<string, CustomerFileBrief>, job: TattooRequest) {
  const name = job.customerName.replace(/\s+/g, " ").trim();
  const keys = [briefPhoneKey(job.customerPhone), briefPhoneKey(job.customerPhone2 || ""), name ? `name:${name}` : ""].filter(Boolean);
  return keys.map((key) => briefs[key]).find(Boolean) ?? null;
}

function briefPhoneKey(raw: string) {
  const digits = digitsOnly(raw);
  if (!digits || digits === "09000000000") return "";
  return digits.length > 10 ? `0${digits.slice(-10)}` : digits;
}

function RealDurationFix({ job, onChange }: { job: TattooRequest; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(job.sessionMinutes ?? 180);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (minutes < 10) return toast.error("مدت واقعی را کامل بنویس.");
    setBusy(true);
    try {
      await saveAction("updateStudioJob", { id: job.id, sessionMinutes: minutes });
      toast.success("مدت واقعی ذخیره شد. ساعت نوبت جابه‌جا نشد.");
      setOpen(false);
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2">
      <Button size="sm" variant="outline" onClick={() => setOpen((value) => !value)}>
        {open ? "بستن ساعت واقعی" : "ساعت واقعی این جلسه"}
      </Button>
      {open ? (
        <div className="mt-2 max-w-sm">
          <DurationFields minutes={minutes} onChange={setMinutes} />
          <p className="mt-1 text-xs leading-6 text-muted">{formatSitting(minutes) || "ساعت و دقیقه را بنویس."} ساعت شروع همان می‌ماند و به مشتری پیام نمی‌رود.</p>
          <Button className="mt-2" size="sm" disabled={busy} onClick={() => void save()}>
            {busy ? "در حال ذخیره…" : "ذخیره ساعت واقعی"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function jobFileKey(job: { customerName: string; customerPhone: string; customerPhone2?: string }) {
  const primary = (job.customerPhone || "").replace(/\D/g, "");
  const second = (job.customerPhone2 || "").replace(/\D/g, "");
  const digits = primary && primary !== "09000000000" ? primary : second;
  if (digits) return digits.length > 10 ? `0${digits.slice(-10)}` : digits;
  return `name:${job.customerName.replace(/\s+/g, " ").trim()}`;
}

function briefToCustomerFile(file: CustomerFileBrief | null): CustomerFile {
  return {
    skinTone: file?.skinTone || "",
    inkHold: file?.inkHold || "",
    fade: file?.fade || "",
    alcohol: file?.alcohol || "",
    sleepNote: file?.sleepNote || "",
    arrival: file?.arrival || "",
    pain: file?.pain || "",
    healing: file?.healing || "",
    inflammation: file?.inflammation || "",
    notes: file?.notes || "",
    numbing: file?.numbing || "",
    bleeding: file?.bleeding || "",
    sensitivity: file?.sensitivity || "",
    bloodType: file?.bloodType || "",
    toleranceHours: file?.toleranceHours || "",
    hydration: file?.hydration || "",
    healedImage: "",
    hasHealedImage: false,
  };
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 overflow-hidden rounded-2xl border border-border">
      <button type="button" className="flex h-11 w-full items-center justify-between px-3 text-right text-sm font-semibold" onClick={() => setOpen((value) => !value)}>
        <span>{title}</span>
        <span className="text-xs text-muted">{open ? "بستن" : "باز کردن"}</span>
      </button>
      {open ? <div className="border-t border-border px-3 py-3">{children}</div> : null}
    </div>
  );
}

function MonthJobCard({
  job,
  busyKeys,
  bookings,
  peers = [],
  onChange,
  file,
  canEnroll = false,
}: {
  job: TattooRequest & { customerFile?: CustomerFileBrief | null };
  busyKeys: string[];
  bookings: Booking[];
  peers?: TattooRequest[];
  onChange: () => void;
  file: CustomerFileBrief | null;
  canEnroll?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const [name, setName] = useState(job.customerName);
  const [style, setStyle] = useState(job.style);
  const [placement, setPlacement] = useState(job.placement);
  const [idea, setIdea] = useState(job.idea);
  const [sizeCm, setSizeCm] = useState(job.sizeCm);
  const [price, setPrice] = useState(job.priceMinToman?.toString() ?? "");
  const [phoneEdit, setPhoneEdit] = useState(job.customerPhone && job.customerPhone !== "09000000000" ? job.customerPhone : "");
  const [phone2Edit, setPhone2Edit] = useState(job.customerPhone2 || "");
  const [instagramEdit, setInstagramEdit] = useState(job.customerInstagram || "");
  const [images, setImages] = useState<string[]>([...(job.referenceImages ?? [])]);
  const [consentImage, setConsentImage] = useState<string | undefined>(undefined);
  const [shotQuotes, setShotQuotes] = useState<{ price: string; sizeCm: string }[]>(
    (job.referenceImages ?? []).map((_, index) => ({
      price: job.designQuotes?.[index]?.priceToman ? String(job.designQuotes[index].priceToman) : "",
      sizeCm: job.designQuotes?.[index]?.sizeCm || "",
    })),
  );
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [payEdit, setPayEdit] = useState<{ id: string; amount: string; note: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moveDay, setMoveDay] = useState(tehranDateInput(job.proposedSlotStart));
  const [moveTime, setMoveTime] = useState(tehranTimeInput(job.proposedSlotStart));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [details, setDetails] = useState(false);
  const [actions, setActions] = useState(false);
  const balance = tattooBalance(job.priceMinToman, job.paidToman);
  const linked = bookings.find((booking) => booking.id === job.bookingId && booking.kind === "booking" && booking.status !== "cancelled");
  const when = job.proposedSlotStart || linked?.slotStart || job.updatedAt;
  const visit = jobVisitStatus(job, bookings, when);
  const phone = job.customerPhone && job.customerPhone !== "09000000000" ? job.customerPhone : "";
  const phone2 = job.customerPhone2 || "";
  const unreliable = isUnreliableCustomer((job.customerFile ?? file)?.arrival) || bookings.some((booking) => booking.id === job.bookingId && (booking.status === "no_show" || booking.unreliable));
  const missedVisit = bookings.some((booking) => booking.id === job.bookingId && booking.status === "no_show");

  async function copyToWaitlist() {
    setBusy(true);
    try {
      const saved = await saveAction<{ already?: boolean }>("copyStudioJobToFillIn", { id: job.id });
      toast.success(saved?.already ? "این مشتری همین حالا در لیست انتظار هست. نوبت دست نخورده." : "یک نسخه در لیست انتظار نشست. نوبت سر جایش ماند.");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function markMissed() {
    setBusy(true);
    try {
      await saveAction("markStudioNoShow", { id: job.id });
      toast.success("ثبت شد. از این به بعد جلوی اسمش می‌ماند: مشتری بدقول");
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    try {
      await saveAction("updateStudioJob", {
        id: job.id,
        customerName: name.trim(),
        customerPhone: phoneEdit.trim() || undefined,
        customerPhone2: phone2Edit.trim() || "",
        customerInstagram: instagramEdit.trim() || "",
        style: style.trim(),
        placement: placement.trim(),
        idea: idea.trim() || undefined,
        sizeCm: sizeCm.trim() || undefined,
        priceMinToman: price ? Number(price) : undefined,
        ...(images.length
          ? {
              referenceImages: images,
              designQuotes: shotQuotes.map((quote) => ({
                priceToman: quote.price ? Number(String(quote.price).replace(/[^\d]/g, "")) : 0,
                sizeCm: quote.sizeCm.trim(),
              })),
            }
          : {}),
        ...(consentImage !== undefined ? { consentImage } : {}),
      });
      toast.success("کار به‌روز شد.");
      setEditing(false);
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function addPayment() {
    const toman = Number(digitsOnly(amount));
    if (!toman) return toast.error("مبلغ واریز را بنویسید.");
    setBusy(true);
    try {
      const saved = await saveAction<TattooRequest>("addStudioPayment", {
        requestId: job.id,
        amountToman: toman,
        note: note.trim() || "واریز بعدی",
      });
      const next = tattooBalance(saved.priceMinToman ?? job.priceMinToman, saved.paidToman);
      toast.success(`واریز ثبت شد. مجموع ${formatTattooToman(next.paid)} و مانده ${formatTattooToman(next.remaining)}.`);
      setAmount("");
      setNote("");
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function savePaymentEdit() {
    if (!payEdit) return;
    const toman = Number(digitsOnly(payEdit.amount));
    if (!toman) return toast.error("مبلغ واریز را بنویسید.");
    setBusy(true);
    try {
      await saveAction("updateStudioPayment", { id: payEdit.id, amountToman: toman, note: payEdit.note.trim() });
      toast.success("واریز اصلاح شد.");
      setPayEdit(null);
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function moveJob() {
    if (!moveDay || !moveTime) return toast.error("تاریخ و ساعت جدید را انتخاب کن.");
    const partner = swapPartners.length === 1 ? swapPartners[0] : null;
    if (partner) {
      await swapJob(partner.id, partner.customerName || "این مشتری");
      return;
    }
    const [y, m, d] = moveDay.split("-").map(Number);
    const [hh, mm] = moveTime.split(":").map(Number);
    setBusy(true);
    try {
      const saved = await saveAction<{ rightName?: string }>("updateStudioJob", {
        id: job.id,
        slotStart: tehranLocalToIso(y, m, d, hh, mm),
        sessionMinutes: job.sessionMinutes ?? undefined,
        exchangeDay: true,
      });
      toast.success(
        saved?.rightName
          ? `روز ${job.customerName} با ${saved.rightName} عوض شد. مشخصات هر کدام سر جایش ماند.`
          : "منتقل شد. روز قبلی در تقویم و لیست خالی شد.",
      );
      setMoving(false);
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function swapJob(otherBookingId: string, otherName: string) {
    setBusy(true);
    try {
      await saveAction("swapStudioJobs", { id: job.id, otherBookingId });
      toast.success(`روز ${job.customerName} با ${otherName} عوض شد. ساعت هر کدام سر جای خودش ماند.`);
      setMoving(false);
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  const swapPartners = (() => {
    const rows = new Map<string, { id: string; customerName: string }>();
    for (const booking of bookings) {
      if (booking.kind !== "booking" || booking.status === "cancelled" || booking.id === job.bookingId) continue;
      if (tehranDayKey(new Date(booking.slotStart)) !== moveDay) continue;
      rows.set(booking.id, { id: booking.id, customerName: booking.customerName || "این مشتری" });
    }
    for (const peer of peers) {
      if (peer.id === job.id || !peer.bookingId || !peer.proposedSlotStart) continue;
      if (tehranDayKey(new Date(peer.proposedSlotStart)) !== moveDay) continue;
      if (!rows.has(peer.bookingId)) rows.set(peer.bookingId, { id: peer.bookingId, customerName: peer.customerName });
    }
    return [...rows.values()];
  })();

  async function removeJob() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    try {
      await saveAction("cancelStudioJob", { id: job.id });
      toast.success("این نوبت حذف شد و روز در تقویم خالی شد.");
      onChange();
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  const isToday = tehranDayKey(new Date(when)) === tehranDayKey();

  return (
    <article className={`relative overflow-hidden rounded-3xl border bg-surface p-4 ${isToday ? "border-[#1C3D52]" : "border-border"}`}>
      {isToday ? <span className="absolute inset-y-0 right-0 w-1.5 bg-[#1C3D52]" /> : null}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 text-lg font-bold">
            <Badge tone={visit.tone}>{visit.label}</Badge>
            {unreliable ? <UnreliableBadge /> : null}
            <span>{job.customerName}</span>
          </h3>
          <p className="mt-1 text-base font-semibold">{formatFaDateTime(when)}</p>
          <p className="mt-1 text-xs text-muted">
            {job.style}
            {job.placement ? ` · ${job.placement}` : ""}
          </p>
          <p className="mt-2 text-sm">
            <span className="font-bold text-[#1f8a4c]">واریزی {formatTattooToman(balance.paid)}</span>
            <span className="mx-2 text-muted">·</span>
            <span className={balance.settled ? "text-muted" : "font-bold text-[#eb5757]"}>{balance.settled ? "تسویه" : `مانده ${formatTattooToman(balance.remaining)}`}</span>
          </p>
          {job.hasConsentImage ? <p className="mt-2 text-xs font-semibold text-accent">رضایت‌نامه ذخیره شده</p> : null}
        </div>
      </div>
      <Button size="sm" variant="outline" className="mt-3" onClick={() => setActions((value) => !value)}>
        {actions ? "بستن کارها" : "کارها"}
      </Button>
      {actions ? (
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => { setMoving((value) => !value); setConfirmDelete(false); }}>
          {moving ? "بستن انتقال" : "انتقال به روز دیگر"}
        </Button>
        {missedVisit ? null : (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void markMissed()}>
            مشتری نیامد
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => setDetails((value) => !value)}>
          {details ? "بستن جزئیات" : "جزئیات بیشتر"}
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void copyToWaitlist()}>
          کپی در لیست انتظار
        </Button>
      </div>
      ) : null}
      {moving ? (
        <div className="mt-3 grid gap-3 rounded-2xl border border-border p-3">
          <p className="text-xs leading-6 text-muted">
            {swapPartners.length
              ? `اگر ذخیره را بزنی، فقط روز ${job.customerName} با ${swapPartners.map((partner) => partner.customerName).join(" و ")} عوض می‌شود. طرح، عکس و واریزی هر کدام سر جایش می‌ماند.`
              : "اگر این روز خالی باشد فقط همین مشتری منتقل می‌شود. اگر مشتری دیگری همان ساعت را داشته باشد، روزشان با هم عوض می‌شود و مشخصات قاطی نمی‌شود."}
          </p>
          <Field label="تاریخ جدید">
            <JalaliDatePicker value={moveDay} onChange={setMoveDay} label="انتخاب روز" busyKeys={busyKeys} />
          </Field>
          <Field label="ساعت شروع">
            <Input type="time" value={moveTime} onChange={(e) => setMoveTime(e.target.value)} />
          </Field>
          <Button size="sm" disabled={busy} onClick={() => void moveJob()}>
            {busy
              ? "در حال جابه‌جایی…"
              : swapPartners.length === 1
                ? `جابه‌جایی روز با ${swapPartners[0]?.customerName}`
                : "ذخیره در روز جدید"}
          </Button>
        </div>
      ) : null}
      {details ? (
      <>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          className={confirmDelete ? "border-destructive text-destructive" : ""}
          onClick={() => void removeJob()}
        >
          {confirmDelete ? "مطمئنی؟ این روز حذف شود" : "حذف این نوبت"}
        </Button>
        {canEnroll && phone ? (
          <Button size="sm" variant="outline" onClick={() => enrollReferrer(job.customerName, phone)}>
            عضو باشگاه معرفین
          </Button>
        ) : null}
      </div>
      <Fold title="امضای رضایت‌نامه">
        <ConsentSignature
          sheet={consentImage || ""}
          loadSheet={
            consentImage === undefined && job.hasConsentImage
              ? async () => {
                  const row = await saveAction<{ consentImage?: string }>("studioRequestImages", { id: job.id });
                  return row.consentImage || "";
                }
              : undefined
          }
          busy={busy}
          onPick={(url) => {
            setBusy(true);
            void saveAction("updateStudioJob", { id: job.id, consentImage: url })
              .then(() => {
                toast.success("امضا داخل کادر برگه نشست. متن برگه سر جایش ماند.");
                onChange();
              })
              .catch((err) => toast.error(friendlyError(err)))
              .finally(() => setBusy(false));
          }}
        />
        <StoredConsent request={job} />
      </Fold>
      <Fold title="مشخصات">
        <ReplySeen request={job} />
        {job.sessionMinutes ? <p className="text-sm">مدت ثبت‌شده: {formatSitting(job.sessionMinutes)}</p> : null}
        <RealDurationFix job={job} onChange={onChange} />
        <SessionLine job={job} busy={busy} onChange={onChange} />
        {job.isContinuation ? (
          <p className="mt-1 text-xs font-semibold text-accent">
            ادامه کار · {balance.remaining > 0 ? `مانده ${formatTattooToman(balance.remaining)}` : "قبلاً تسویه شده"}
          </p>
        ) : null}
        {job.carryClosed ? <p className="mt-1 text-xs font-semibold text-accent">مانده این کار به نوبت ادامه منتقل شده</p> : null}
        {phone ? (
          <a className="mt-2 inline-block text-sm font-semibold text-accent" href={`tel:${phone}`} dir="ltr">
            {phone}
          </a>
        ) : null}
        {phone2 ? (
          <a className="mt-1 mr-3 inline-block text-sm text-accent" href={`tel:${phone2}`}>
            دوم: {phone2}
          </a>
        ) : null}
        {job.customerInstagram ? <InstagramChip handle={job.customerInstagram} /> : null}
        {job.sizeCm ? <p className="mt-2 text-sm">اندازه: {job.sizeCm}</p> : null}
        {job.idea ? <p className="mt-1 text-sm leading-7">{job.idea}</p> : null}
        <StoredDesigns request={job} />
        {(job.designQuotes ?? []).some((quote) => quote.priceToman || quote.sizeCm) ? (
          <div className="mt-2 grid gap-1">
            {(job.designQuotes ?? []).map((quote, index) => {
              if (!quote?.priceToman && !quote?.sizeCm) return null;
              return (
                <p key={index} className="text-sm">
                  طرح {index + 1}
                  {quote.sizeCm ? ` · اندازه ${quote.sizeCm}` : ""}
                  {quote.priceToman ? ` · قیمت ${formatTattooToman(quote.priceToman)}` : ""}
                </p>
              );
            })}
          </div>
        ) : null}
        <div className="mt-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditing((value) => !value);
              if (!images.length && (job.imageCount ?? 0) > 0) {
                void saveAction<{ referenceImages: string[] }>("studioRequestImages", { id: job.id })
                  .then((row) => {
                    const next = row.referenceImages ?? [];
                    if (!next.length) return;
                    setImages(next);
                    setShotQuotes(
                      next.map((_, index) => ({
                        price: job.designQuotes?.[index]?.priceToman ? String(job.designQuotes[index].priceToman) : "",
                        sizeCm: job.designQuotes?.[index]?.sizeCm || "",
                      })),
                    );
                  })
                  .catch((err) => toast.error(friendlyError(err)));
              }
            }}
          >
            {editing ? "بستن ویرایش" : "ویرایش طرح و محل اجرا"}
          </Button>
        </div>
        {editing ? (
          <div className="mt-3 border-t border-border pt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="نام">
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="شماره تماس">
                <Input value={phoneEdit} onChange={(e) => setPhoneEdit(e.target.value)} dir="ltr" />
              </Field>
              <Field label="شماره دوم">
                <Input value={phone2Edit} onChange={(e) => setPhone2Edit(e.target.value)} dir="ltr" />
              </Field>
              <Field label="اینستاگرام">
                <Input value={instagramEdit} onChange={(e) => setInstagramEdit(e.target.value)} dir="ltr" placeholder="بدون @" />
              </Field>
              <Field label="طرح">
                <Input value={style} onChange={(e) => setStyle(e.target.value)} />
              </Field>
              <Field label="محل اجرا">
                <Input value={placement} onChange={(e) => setPlacement(e.target.value)} />
              </Field>
              <Field label="اندازه">
                <Input value={sizeCm} onChange={(e) => setSizeCm(e.target.value)} />
              </Field>
              <NumberField label="مبلغ کل" hint="تومان" value={price} onChange={setPrice} money />
              <Field label="توضیح طرح">
                <Textarea value={idea} onChange={(e) => setIdea(e.target.value)} rows={2} />
              </Field>
            </div>
            <DesignThumbs
              images={images}
              filePrefix={`${name}-${style}`}
              onFiles={(urls) => {
                setImages((current) => [...current, ...urls].slice(0, 3));
                setShotQuotes((current) => [...current, ...urls.map(() => ({ price: "", sizeCm: "" }))].slice(0, 3));
              }}
              onRemove={(index) => {
                setImages((current) => current.filter((_, i) => i !== index));
                setShotQuotes((current) => current.filter((_, i) => i !== index));
              }}
            />
            {images.map((src, index) => (
              <div key={`${src.slice(-16)}-${index}`} className="mt-2 grid gap-2 rounded-xl border border-border p-3">
                <p className="text-sm font-semibold">طرح {index + 1}</p>
                <Input
                  value={shotQuotes[index]?.sizeCm || ""}
                  onChange={(e) => setShotQuotes((current) => current.map((item, i) => (i === index ? { ...item, sizeCm: e.target.value } : item)))}
                  placeholder="اندازه این طرح"
                />
                <Input
                  value={formatGroupedDigits(shotQuotes[index]?.price || "")}
                  onChange={(e) => setShotQuotes((current) => current.map((item, i) => (i === index ? { ...item, price: digitsOnly(e.target.value) } : item)))}
                  inputMode="numeric"
                  dir="ltr"
                  placeholder="قیمت گفته‌شده"
                />
              </div>
            ))}
            <p className="mt-3 text-sm font-medium">رضایت‌نامه، اختیاری</p>
            <p className="mt-1 text-xs text-muted">برای ذخیره نوبت لازم نیست. اگر برگه تازه بگذاری، قبلی عوض می‌شود.</p>
            <DesignThumbs
              images={consentImage ? [consentImage] : []}
              filePrefix={`${name}-rezayat`}
              max={1}
              uploadLabel="آپلود رضایت‌نامه"
              kindLabel="رضایت‌نامه"
              onFiles={(urls) => setConsentImage(urls[0] || "")}
              onRemove={() => setConsentImage("")}
            />
            {job.hasConsentImage && consentImage === undefined ? (
              <Button className="mt-2" type="button" variant="outline" size="sm" onClick={() => setConsentImage("")}>
                حذف رضایت‌نامه ذخیره‌شده
              </Button>
            ) : null}
            <Button className="mt-3" disabled={busy} onClick={() => void save()}>
              ذخیره تغییرات
            </Button>
          </div>
        ) : null}
      </Fold>
      <Fold title="پرونده">
        <CustomerFileDetails file={job.customerFile ?? file} showEmpty editing={fileOpen} onEdit={() => setFileOpen((value) => !value)} />
        {fileOpen ? (
          <CustomerFileForm
            contactKey={jobFileKey(job)}
            file={briefToCustomerFile(job.customerFile ?? file)}
            onSaved={() => {
              setFileOpen(false);
              onChange();
            }}
          />
        ) : null}
      </Fold>
      <Fold title="پیامک">
        <BookingSmsActions request={job} />
      </Fold>
      <Fold title="واریزی">
        <dl className="grid gap-2 text-sm sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-bg p-3">
            <dt className="text-muted">مجموع واریزی</dt>
            <dd className="mt-1 font-semibold">{formatTattooToman(balance.paid)}</dd>
          </div>
          <div className="rounded-2xl border border-border bg-bg p-3">
            <dt className="text-muted">مبلغ کل</dt>
            <dd className="mt-1">
              <Input
                value={formatGroupedDigits(price)}
                onChange={(e) => setPrice(digitsOnly(e.target.value))}
                inputMode="numeric"
                dir="ltr"
                className="h-8 text-left text-sm font-semibold"
                placeholder="تومان"
              />
              <button type="button" className="mt-1 text-xs font-bold text-[#1C3D52]" disabled={busy} onClick={() => void save()}>
                ذخیره
              </button>
            </dd>
          </div>
          <div className="rounded-2xl border border-border bg-bg p-3">
            <dt className="text-muted">مانده</dt>
            <dd className={`mt-1 font-semibold ${balance.remaining > 0 ? "text-destructive" : ""}`}>{formatTattooToman(balance.remaining)}</dd>
          </div>
        </dl>
        {job.payments?.length ? (
          <ul className="mt-3 space-y-1 text-sm text-muted">
            {job.payments.map((payment) => (
              <li key={payment.id} className="rounded-xl bg-bg px-3 py-2">
                {payEdit?.id === payment.id ? (
                  <div className="grid gap-2">
                    <Input inputMode="numeric" dir="ltr" className="text-left" value={formatGroupedDigits(payEdit.amount)} onChange={(event) => setPayEdit({ ...payEdit, amount: digitsOnly(event.target.value) })} />
                    <Input value={payEdit.note} onChange={(event) => setPayEdit({ ...payEdit, note: event.target.value })} placeholder="یادداشت" />
                    <button type="button" className="text-sm font-bold text-[#1C3D52]" disabled={busy} onClick={() => void savePaymentEdit()}>ذخیره اصلاح</button>
                  </div>
                ) : (
                  <span className="flex items-center justify-between gap-2">
                    <span>
                      {formatTattooToman(payment.amountToman)}
                      {payment.note ? ` · ${payment.note}` : ""}
                    </span>
                    <button type="button" className="text-xs font-bold text-[#1C3D52]" onClick={() => setPayEdit({ id: payment.id, amount: String(payment.amountToman), note: payment.note || "" })}>ویرایش</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-3 rounded-2xl border border-border bg-bg p-3">
          <p className="text-sm font-semibold">ثبت واریز بعدی</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumberField label="مبلغ واریز" hint="تومان" value={amount} onChange={setAmount} money />
            <Field label="یادداشت">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً واریز دوم" />
            </Field>
          </div>
          <Button className="mt-3" variant="outline" disabled={busy} onClick={() => void addPayment()}>
            افزودن به مجموع واریزی
          </Button>
        </div>
      </Fold>
      <Fold title="زمان و جلسه بعد">
        <BookedSlotActions request={job} busyKeys={busyKeys} onChange={onChange} showSms={false} />
      </Fold>
      </>
      ) : null}
    </article>
  );
}

