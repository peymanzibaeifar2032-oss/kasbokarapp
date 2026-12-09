import { exportPocketTrainees } from "./pocket-trainees-export";
import { exportPocketFinance } from "./pocket-finance-export";
import { issueResearchToken, tokenSecret } from "./radar-research/token";
import { exportRadarFinance, parseRadarDay } from "./radar-finance-export";
import { exportPocketBookings, exportPocketPhotos, POCKET_PHOTO_MAX_IDS } from "./pocket-bookings-export";
import { exportPocketReferrals } from "./pocket-referrals-export";
import { z } from "zod";
import { DEFAULT_HOURS, KERMANSHAH_CENTER } from "@/lib/data/catalog";
import { getSql } from "@/lib/db";
import { attachReferral, performMarkReferralSms, performMyReferralClub, performReferralDesk, performReferralFile, performSaveReferralSettings, performSetReferralMember, performSetReferralOverride, performSetReferralReward, syncReferralRequest } from "@/lib/server/studio-referrals";
import { env, isStandalone, isWorkspacePreview } from "@/lib/env.server";
import { isIranMobile, normalizeIranPhone, normalizeInstagramHandle, parseToman, toWebsiteHref } from "@/lib/format";
import { shouldGrantBootstrapAdmin, shouldGrantPreviewStudioAdmin, isOccupancyConflict } from "@/lib/server/admin-bootstrap";
import { buildSlots, DEFAULT_BOOKING_HORIZON_DAYS, serviceBuffers, serviceDurationMinutes, swapDaySlots, tehranClock, tehranDayBounds, tehranDayKey, tehranLocalToIso, tehranWeekBounds } from "@/lib/hours";
import {
  RESOURCE_KINDS,
  assignResourceAtIso,
  eligibleResources,
  filterOccupancy,
  hasActiveResources,
  persistableResourceId,
  resolveRescheduleResource,
  slotsForResource,
  type BusinessResource,
  type OccupancyHit,
} from "@/lib/calendar/resources";
import { jalaliMonthLength, jalaliToGregorian, gregorianToJalali } from "@/lib/calendar/jalali";
import { fileLooseChatRequests, postTattooChat, postTattooChatFile, readTattooChat, readTattooChatFile } from "@/lib/server/tattoo-chat";
import { tattooBalance, STUDIO_ADDRESS, STUDIO_CONTACT_PHONE, STUDIO_OWNER_STAFF_NAME, isRetiredCollaborator, makeTattooTrackingCode, withPayNextStep, withStudioVisitDetails } from "@/lib/tattoo-flow";
import { closeThursdayHours, isThursdayIso, THURSDAY_CUSTOMER_BLOCK_MESSAGE } from "@/lib/studio-apprentices";
import {
  performAddApprentice,
  performAddApprenticePayment,
  performAssignApprenticeSlot,
  performDeleteApprenticePayment,
  performMarkApprenticeSlot,
  performSetApprenticeDebt,
  performSetApprenticeProgress,
  performStudioApprenticeBoard,
} from "@/lib/server/studio-apprentices";
import {
  performAddStudioFillIn,
  performListStudioFillIns,
  performMarkStudioFillIn,
  performCopyStudioJobToFillIn,
  performSetStudioFillIn,
  performSetStudioFillInMinutes,
  performSetStudioFillInPlan,
  performUpdateStudioFillIn,
} from "@/lib/server/studio-fill-ins";
import { finalizeNewTattooRequest, performExplainTattooPrice, performSaveTattooPriceAnchor, performSaveTattooPriceFeedback, performToggleTattooPriceAnchor } from "@/lib/server/tattoo-estimate";
import {
  performListStudioArtists,
  performSaveStudioArtist,
  performStudioChairLedger,
  performStudioWhoami,
  studioActor,
  emailOf as studioEmailOf,
  type StudioActor,
} from "@/lib/server/studio-artists";
import { normalizeOwnerEmail } from "@/lib/studio-owner";
import { dayAlreadyTaken, occupiedDayKeys } from "@/lib/server/studio-open-days";
import { performListStudioConsents, performSaveStudioConsent, performStudioConsent } from "@/lib/server/studio-consent";
import { summarizeCustomerFiles, type FileSample } from "@/lib/customer-file-summary";
import { STUDIO_EXPENSE_CATEGORIES, accountTotals, countedDailyDays, dailyExpenseNote, monthCustomerLines, normalizeLedgerName, openReceivable, paymentPlan, readDailyExpense, receiptPlan, samePersonWarnings, studioMonthSummary, type ReceivableJob, type StudioExpenseCategory } from "@/lib/studio-finance";
import { deriveVerificationLevel, nextVerificationLevel, type VerificationLevel } from "@/lib/search/verification";
import { shouldBumpRankingFresh } from "@/lib/search/ranking";
import {
  ACTIVE_OCCUPANCY_SQL,
  BOOKING_SELECT,
  BIZ_SELECT,
  VISIBLE_SQL,
  mapBooking,
  mapBusiness,
  mapCategory,
  mapReview,
  type BookingRow,
  type BizRow,
  type ReviewRow,
} from "@/lib/server/db-map";
import {
  expireTattooHoldSql,
  TATTOO_OVERDUE_REVIEW_SQL,
  TATTOO_PENDING_PROPOSAL_OVERLAP_SQL,
  TATTOO_SLOT_OVERLAP_SQL,
} from "@/lib/server/tattoo-holds";
import type { Booking, MehrLoanLead, OwnerStats, PriceItem, Profile, TattooPayment, TattooRequest, WorkHour } from "@/lib/types";

const hoursSchema = z.array(
  z.object({
    day: z.string(),
    open: z.string(),
    close: z.string(),
    closed: z.boolean().optional(),
    shifts: z.array(z.object({ open: z.string(), close: z.string() })).optional(),
  }),
);

const pricesSchema = z.array(
  z.object({
    title: z.string(),
    price: z.preprocess((v) => {
      if (typeof v === "number") return Number.isFinite(v) ? v : 0;
      if (typeof v === "string") return parseToman(v);
      return 0;
    }, z.number().nonnegative()),
    minutes: z.number().int().min(10).max(4320).optional(),
    bufferBefore: z.number().int().min(0).max(180).optional(),
    bufferAfter: z.number().int().min(0).max(180).optional(),
    depositType: z.enum(["none", "fixed", "percent"]).optional(),
    depositAmount: z.number().min(0).optional(),
    depositPercent: z.number().min(0).max(100).optional(),
  }),
);

const businessInput = z.object({
  name: z.string().min(2).max(80),
  jobTitle: z.string().max(80).optional(),
  phone: z.string().max(40).optional(),
  province: z.string().min(2),
  city: z.string().min(2),
  address: z.string().max(200).optional(),
  latitude: z.number(),
  longitude: z.number(),
  categoryId: z.number(),
  description: z.string().max(800).optional(),
  instagram: z.string().max(80).optional(),
  whatsapp: z.string().max(40).optional(),
  website: z.string().max(120).optional(),
  workHours: hoursSchema.optional(),
  slotMinutes: z.number().min(10).max(4320).optional(),
  prices: pricesSchema.optional(),
  offerText: z.string().max(80).optional(),
});

async function requireAdmin(userId: string) {
  const me = await performEnsureProfile(userId);
  if (!me.isAdmin) throw new Error("دسترسی مدیریت ندارید.");
}

async function requireStudioStaff(userId: string) {
  const actor = await studioActor(userId);
  if (!actor) throw new Error("دسترسی مدیریت ندارید.");
  if (actor.role === "owner") await requireAdmin(userId);
  return actor;
}

function assertOwnArtistJob(actor: StudioActor, artistId: string | null) {
  if (actor.role === "artist" && artistId !== actor.artistId) throw new Error("این کار برای تو نیست.");
}

const PREVIEW_STUDIO_ID = "biz-peyman-studio";

function rejectCustomerThursday(iso: string) {
  if (isThursdayIso(iso)) throw new Error(THURSDAY_CUSTOMER_BLOCK_MESSAGE);
}

function tehranHm(iso: string) {
  const clock = tehranClock(new Date(iso));
  return `${String(clock.hh).padStart(2, "0")}:${String(clock.mm).padStart(2, "0")}`;
}

async function findStudioClash(
  sql: Awaited<ReturnType<typeof getSql>>,
  businessId: string,
  startIso: string,
  endIso: string,
  exceptBookingId: string | null,
  resourceId: string | null,
  artistScope: string | null = null,
) {
  const rows = await sql.query<{ id: string; customer_name: string | null; customer_phone: string | null; slot_start: string; slot_end: string; kind: string }>(
    `select id, customer_name, customer_phone, slot_start, slot_end, kind
       from bookings
      where status in ('requested','confirmed')
        and kind in ('booking','block')
        and slot_end is not null
        and slot_start < $2 and slot_end > $1
        and id <> coalesce($3,'')
        and business_id = $4
        and (
          kind = 'block'
          or exists (select 1 from tattoo_requests t where t.booking_id = bookings.id and t.status = 'booked')
        )
        and (
          $5::text is null or btrim($5) = ''
          or resource_id is null or btrim(coalesce(resource_id,'')) = ''
          or resource_id = $5
        )
        and (
          $6::text is null
          or ($6 = 'owner' and artist_id is null)
          or ($6 <> 'owner' and artist_id = $6)
        )
      order by slot_start
      limit 1`,
    [startIso, endIso, exceptBookingId ?? "", businessId, resourceId, artistScope],
  );
  return rows[0] ?? null;
}

function panelClashScope(actor: { role: string; artistId: string | null; deal?: string }) {
  if (actor.role === "owner") return "owner";
  if (actor.deal === "own" && actor.artistId) return actor.artistId;
  return null;
}

function studioClashMessage(clash: { customer_name: string | null; slot_start: string; slot_end: string; kind: string }) {
  const when = `از ${tehranHm(clash.slot_start)} تا ${tehranHm(clash.slot_end)}`;
  if (clash.kind === "block") return `این ساعت با وقت آموزش یا بسته بودن استودیو تداخل دارد، ${when}.`;
  const name = (clash.customer_name || "").trim() || "نوبت دیگری";
  return `این ساعت با ${name} تداخل دارد، ${when}. روز می‌تواند دو کار داشته باشد، به شرطی که ساعت‌ها روی هم نیفتند.`;
}

async function lockStudioThursdays(sql: Awaited<ReturnType<typeof getSql>>, businessId: string) {
  const row = await sql.query<{ work_hours: unknown }>(`select work_hours from businesses where id=$1`, [businessId]);
  if (!row[0]) return;
  let hours = DEFAULT_HOURS;
  const raw = row[0].work_hours;
  if (Array.isArray(raw) && raw.length) hours = raw as typeof DEFAULT_HOURS;
  else if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as typeof DEFAULT_HOURS;
      if (Array.isArray(parsed) && parsed.length) hours = parsed;
    } catch {
      hours = DEFAULT_HOURS;
    }
  }
  await sql.query(`update businesses set work_hours=$2::jsonb, updated_at=now() where id=$1`, [
    businessId,
    JSON.stringify(closeThursdayHours(hours)),
  ]);
}

async function ensureStudioShop(sql: Awaited<ReturnType<typeof getSql>>, userId: string): Promise<string> {
  const mine = await sql.query<{ id: string }>(
    `select id from businesses
      where owner_id = $1
      order by case
        when name ilike '%پیمان%' then 0
        when name ilike '%تاتو%' then 1
        else 2
      end, created_at
      limit 1`,
    [userId],
  );
  if (mine[0]) {
    await removeRetiredCollaborators(sql, userId);
    await lockStudioThursdays(sql, mine[0].id);
    return mine[0].id;
  }
  const named = await sql.query<{ id: string }>(
    `select id from businesses
      where id = $1 or name ilike '%پیمان زیبائی%' or name ilike '%استودیو پیمان%'
      order by case when id = $1 then 0 else 1 end
      limit 1`,
    [PREVIEW_STUDIO_ID],
  );
  if (named[0]) {
    await sql.query(
      `update businesses
          set owner_id = $1, is_active = true, approval_status = 'approved',
              subscription_ends_at = '2099-12-31 23:59:59+00', updated_at = now()
        where id = $2`,
      [userId, named[0].id],
    );
    await removeRetiredCollaborators(sql, userId);
    await lockStudioThursdays(sql, named[0].id);
    return named[0].id;
  }
  await sql.query(
    `insert into businesses (
      id, owner_id, name, job_title, phone, province, city, address,
      latitude, longitude, category_id, description, instagram, work_hours, slot_minutes, prices,
      approval_status, is_active, trial_started_at, trial_ends_at, subscription_ends_at
    ) values (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 1, $11, $12, $13::jsonb, 180,
      $14::jsonb, 'approved', true, now(), now() + interval '30 days', '2099-12-31 23:59:59+00'
    )
    on conflict (id) do update set owner_id = excluded.owner_id, is_active = true, approval_status = 'approved'`,
    [
      PREVIEW_STUDIO_ID,
      userId,
      "استودیو پیمان زیبائی‌فر",
      "تاتو آرتیست",
      STUDIO_CONTACT_PHONE,
      "کرمانشاه",
      "کرمانشاه",
      STUDIO_ADDRESS,
      KERMANSHAH_CENTER.lat,
      KERMANSHAH_CENTER.lng,
      "طراحی و اجرای تاتو رئال، بلک‌اندگری و کاور.",
      "peyman_zibaeifar_tattoo",
      JSON.stringify(closeThursdayHours(DEFAULT_HOURS)),
      JSON.stringify([
        { title: "مشاوره طرح", price: 0 },
        { title: "جلسه تاتو", price: 3500000 },
      ]),
    ],
  );
  await removeRetiredCollaborators(sql, userId);
  await lockStudioThursdays(sql, PREVIEW_STUDIO_ID);
  return PREVIEW_STUDIO_ID;
}

async function expireOpenTattooHolds(sql: Awaited<ReturnType<typeof getSql>>, customerId?: string) {
  const q = expireTattooHoldSql({ customerScoped: Boolean(customerId) });
  const params = customerId ? [customerId] : [];
  const customer = customerId ? " and customer_id = $1" : "";
  const expiring = await sql.query<{ id: string }>(
    `select id from tattoo_requests
      where status='approved'
        and payment_status in ('awaiting_payment','rejected')
        and payment_hold_until is not null
        and payment_hold_until <= now()
        ${customer}`,
    params,
  );
  await sql.query(q.cancelBookings, params);
  await sql.query(q.expireRequests, params);
  for (const row of expiring) await syncReferralRequest(sql, row.id);
}

async function remindOverdueTattooReviews(sql: Awaited<ReturnType<typeof getSql>>) {
  const overdue = await sql.query<{
    id: string;
    customer_id: string;
    business_id: string | null;
    booking_id: string | null;
    customer_name: string;
    payment_review_deadline: string;
  }>(TATTOO_OVERDUE_REVIEW_SQL);
  if (!overdue.length) return;
  const admins = await sql.query<{ user_id: string }>("select user_id from profiles where is_admin=true");
  for (const row of overdue) {
    for (const admin of admins) {
      const exists = await sql.query<{ ok: number }>(
        `select 1 as ok from notifications
          where user_id=$1 and kind='tattoo_receipt_overdue'
            and created_at >= $2
            and coalesce(business_id,'') = coalesce($3,'')
          limit 1`,
        [admin.user_id, row.payment_review_deadline, row.business_id],
      );
      if (exists[0]) continue;
      await notify(
        sql,
        admin.user_id,
        "مهلت بررسی رسید گذشته",
        `رسید «${row.customer_name}» هنوز تعیین تکلیف نشده. زمان قفل مانده تا تأیید یا رد کنید.`,
        "tattoo_receipt_overdue",
        { bookingId: row.booking_id ?? undefined, businessId: row.business_id ?? undefined },
      );
    }
  }
}

async function hasMehrLoanAccess(userId: string) {
  const sql = await getSql();
  const rows = await sql.query<{ allowed: boolean }>(
    `select exists (
       select 1 from profiles where user_id = $1 and is_admin = true
       union all
       select 1 from mehr_loan_admins where user_id = $1
     ) as allowed`,
    [userId],
  );
  return Boolean(rows[0]?.allowed);
}

async function requireMehrLoanAccess(userId: string) {
  if (!(await hasMehrLoanAccess(userId))) {
    throw new Error("دسترسی پنل وام فعال نیست.");
  }
}

type MehrLoanLeadRow = {
  id: string;
  tracking_code: string;
  full_name: string;
  phone: string;
  request_type: MehrLoanLead["requestType"];
  score_amount_toman: string | number | null;
  repayment_months: number | null;
  branch_code: string | null;
  province: string | null;
  county: string | null;
  description: string | null;
  status: MehrLoanLead["status"];
  created_at: string;
  updated_at: string;
};

function mapMehrLoanLead(row: MehrLoanLeadRow): MehrLoanLead {
  return {
    id: row.id,
    trackingCode: row.tracking_code,
    fullName: row.full_name,
    phone: row.phone,
    requestType: row.request_type,
    scoreAmountToman: row.score_amount_toman == null ? null : Number(row.score_amount_toman),
    repaymentMonths: row.repayment_months == null ? null : Number(row.repayment_months),
    branchCode: row.branch_code,
    province: row.province,
    county: row.county,
    description: row.description,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function performMehrLoanLeads(userId: string) {
  await requireMehrLoanAccess(userId);
  const sql = await getSql();
  const rows = await sql.query<MehrLoanLeadRow>(
    `select id, tracking_code, request_type, full_name, phone, score_amount_toman, repayment_months,
            branch_code, province, county, description, status, created_at, updated_at
       from mehr_loan_leads
      order by case status when 'reviewing' then 0 when 'contacted' then 1 when 'purchased' then 2 else 3 end,
               created_at desc`,
  );
  return rows.map(mapMehrLoanLead);
}

async function performUpdateMehrLoanLead(userId: string, raw: unknown) {
  await requireMehrLoanAccess(userId);
  const data = z.object({
    id: z.string().uuid(),
    status: z.enum(["reviewing", "contacted", "purchased", "rejected"]),
  }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{ id: string }>(
    `update mehr_loan_leads set status = $2, updated_at = now() where id = $1 returning id`,
    [data.id, data.status],
  );
  if (!rows[0]) throw new Error("درخواست پیدا نشد.");
  return { ok: true as const };
}

type TattooRequestRow = {
  id: string;
  customer_id: string;
  business_id: string | null;
  booking_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_phone_2: string | null;
  customer_instagram: string | null;
  request_type: "new" | "coverup" | "consultation";
  style: string;
  idea: string;
  placement: string;
  size_cm: string;
  preferred_dates: string | null;
  budget_toman: number | null;
  reference_images: unknown;
  design_quotes: unknown;
  body_images: unknown;
  status: TattooRequest["status"];
  price_min_toman: number | null;
  price_max_toman: number | null;
  session_minutes: number | null;
  session_count: number | null;
  session_index?: number | null;
  session_parent_id?: string | null;
  session_status?: string | null;
  deposit_toman: number | null;
  artist_message: string | null;
  message_seen_at: string | null;
  artist_id: string | null;
  estimate_min_toman: number | null;
  estimate_max_toman: number | null;
  estimate_minutes: number | null;
  estimate_sessions: number | null;
  complexity_score: number | null;
  estimate_confidence: string | null;
  color_mode: string | null;
  is_price_anchor: boolean | null;
  payment_status: TattooRequest["paymentStatus"];
  payment_hold_until: string | null;
  payment_submitted_at: string | null;
  payment_review_deadline: string | null;
  receipt_image: string | null;
  image_count?: number | string | null;
  payment_iban: string | null;
  payment_card_number: string | null;
  proposed_slot_start: string | null;
  proposed_slot_end: string | null;
  paid_toman: number | null;
  settled: boolean | null;
  is_continuation: boolean | null;
  carry_closed: boolean | null;
  created_at: string;
  updated_at: string;
};

function readDesignQuotes(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 3).map((item) => {
    const quote = item && typeof item === "object" ? (item as { priceToman?: unknown; sizeCm?: unknown }) : {};
    return {
      priceToman: Number(quote.priceToman) || 0,
      sizeCm: typeof quote.sizeCm === "string" ? quote.sizeCm : "",
    };
  });
}

function mapTattooPayments(rows: { id: string; request_id: string; amount_toman: number | string; note: string | null; created_at: string }[]): TattooPayment[] {
  return rows.map((row) => ({
    id: row.id,
    requestId: row.request_id,
    amountToman: Number(row.amount_toman) || 0,
    note: row.note,
    createdAt: row.created_at,
  }));
}

function mapTattooRequest(row: TattooRequestRow, payments: TattooPayment[] = []): TattooRequest {
  const images = (value: unknown) => Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : [];
  const paid = row.paid_toman == null ? 0 : Number(row.paid_toman);
  return {
    id: row.id,
    customerId: row.customer_id,
    businessId: row.business_id,
    bookingId: row.booking_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerPhone2: row.customer_phone_2 || "",
    customerInstagram: row.customer_instagram || "",
    requestType: row.request_type,
    style: row.style,
    idea: row.idea,
    placement: row.placement,
    sizeCm: row.size_cm,
    preferredDates: row.preferred_dates,
    budgetToman: row.budget_toman == null ? null : Number(row.budget_toman),
    referenceImages: images(row.reference_images),
    imageCount: row.image_count == null ? images(row.reference_images).length + images(row.body_images).length : Number(row.image_count),
    designQuotes: readDesignQuotes(row.design_quotes),
    bodyImages: images(row.body_images),
    status: row.status,
    priceMinToman: row.price_min_toman == null ? null : Number(row.price_min_toman),
    priceMaxToman: row.price_max_toman == null ? null : Number(row.price_max_toman),
    sessionMinutes: row.session_minutes == null ? null : Number(row.session_minutes),
    sessionCount: row.session_count == null ? null : Number(row.session_count),
    sessionIndex: row.session_index == null ? null : Number(row.session_index),
    sessionParentId: row.session_parent_id || null,
    sessionStatus: row.session_status === "done" || row.session_status === "cancelled" ? row.session_status : row.session_status ? "planned" : null,
    depositToman: row.deposit_toman == null ? null : Number(row.deposit_toman),
    artistMessage: row.artist_message,
    messageSeenAt: row.message_seen_at,
    estimateMinToman: row.estimate_min_toman == null ? null : Number(row.estimate_min_toman),
    estimateMaxToman: row.estimate_max_toman == null ? null : Number(row.estimate_max_toman),
    estimateMinutes: row.estimate_minutes == null ? null : Number(row.estimate_minutes),
    estimateSessions: row.estimate_sessions == null ? null : Number(row.estimate_sessions),
    complexityScore: row.complexity_score == null ? null : Number(row.complexity_score),
    estimateConfidence: row.estimate_confidence,
    colorMode: row.color_mode,
    isPriceAnchor: Boolean(row.is_price_anchor),
    paymentStatus: row.payment_status,
    paymentHoldUntil: row.payment_hold_until,
    paymentSubmittedAt: row.payment_submitted_at,
    paymentReviewDeadline: row.payment_review_deadline,
    receiptImage: row.receipt_image,
    paymentIban: row.payment_iban,
    paymentCardNumber: row.payment_card_number,
    proposedSlotStart: row.proposed_slot_start,
    proposedSlotEnd: row.proposed_slot_end,
    paidToman: paid,
    settled: Boolean(row.settled) || tattooBalance(row.price_min_toman, paid).settled,
    isContinuation: Boolean(row.is_continuation),
    carryClosed: Boolean(row.carry_closed),
    payments,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function loadTattooPayments(sql: Awaited<ReturnType<typeof getSql>>, requestIds: string[]) {
  if (!requestIds.length) return new Map<string, TattooPayment[]>();
  try {
    const rows = await sql.query<{
      id: string; request_id: string; amount_toman: number | string; note: string | null; created_at: string;
    }>(
      `select id, request_id, amount_toman, note, created_at from tattoo_payments
        where request_id = any($1::text[]) order by created_at`,
      [requestIds],
    );
    const map = new Map<string, TattooPayment[]>();
    for (const payment of mapTattooPayments(rows)) {
      const list = map.get(payment.requestId) ?? [];
      list.push(payment);
      map.set(payment.requestId, list);
    }
    return map;
  } catch {
    return new Map<string, TattooPayment[]>();
  }
}

async function mapTattooRequestRows(sql: Awaited<ReturnType<typeof getSql>>, rows: TattooRequestRow[]) {
  const payments = await loadTattooPayments(sql, rows.map((row) => row.id));
  return rows.map((row) => mapTattooRequest(row, payments.get(row.id) ?? []));
}

const tattooRequestSelect = `select id, customer_id, business_id, booking_id, customer_name, customer_phone,
  coalesce(customer_phone_2,'') as customer_phone_2,
  coalesce(customer_instagram,'') as customer_instagram,
  request_type, style, idea, placement, size_cm, preferred_dates, budget_toman,
  reference_images, coalesce(design_quotes,'[]'::jsonb) as design_quotes, body_images, status, price_min_toman, price_max_toman,
  session_minutes, session_count, session_index, session_parent_id, coalesce(session_status,'planned') as session_status, deposit_toman, artist_message, message_seen_at, artist_id,
  estimate_min_toman, estimate_max_toman, estimate_minutes, estimate_sessions, complexity_score, estimate_confidence,
  color_mode, coalesce(is_price_anchor,false) as is_price_anchor, payment_status, payment_hold_until,
  payment_submitted_at, payment_review_deadline, receipt_image, payment_iban, payment_card_number,
  proposed_slot_start, proposed_slot_end, coalesce(paid_toman,0) as paid_toman, coalesce(settled,false) as settled,
  coalesce(is_continuation,false) as is_continuation,
  coalesce(carry_closed,false) as carry_closed,
  created_at, updated_at
  from tattoo_requests`;

function isSessionFollowUp(message: string | null | undefined) {
  const text = (message || "").trim();
  return text === "جلسه دوم" || /^جلسه \d+ از \d+$/.test(text);
}

const sessionFollowUpSql = `(coalesce(artist_message,'') = 'جلسه دوم' or coalesce(artist_message,'') ~ '^جلسه [0-9]+ از [0-9]+$')`;

let sessionColumnsReady = false;

async function ensureSessionColumns(sql: Awaited<ReturnType<typeof getSql>>) {
  if (sessionColumnsReady) return;
  await sql.query(`alter table tattoo_requests add column if not exists session_parent_id text`);
  await sql.query(`alter table tattoo_requests add column if not exists session_index int`);
  await sql.query(`alter table tattoo_requests add column if not exists session_status text not null default 'planned'`);
  sessionColumnsReady = true;
}

const tattooRequestListSelect = tattooRequestSelect
  .replace(
    "reference_images, coalesce(design_quotes,'[]'::jsonb) as design_quotes, body_images,",
    "'[]'::jsonb as reference_images, coalesce(design_quotes,'[]'::jsonb) as design_quotes, '[]'::jsonb as body_images,",
  )
  .replace("receipt_image,", "case when payment_status = 'receipt_submitted' then receipt_image else null end as receipt_image,")
  .replace(
    "from tattoo_requests",
    `, (case when jsonb_typeof(reference_images) = 'array' then jsonb_array_length(reference_images) else 0 end + case when jsonb_typeof(body_images) = 'array' then jsonb_array_length(body_images) else 0 end) as image_count from tattoo_requests`,
  );

const imageDataSchema = z.string().max(1_000_000).refine(
  (value) => /^data:image\/(jpeg|png|webp);base64,/i.test(value),
  "فرمت تصویر معتبر نیست.",
);

const UNRELIABLE_ARRIVAL = "بدقول است";
let jobConsentReady = false;

async function ensureJobConsentColumn(sql: Awaited<ReturnType<typeof getSql>>) {
  if (jobConsentReady) return;
  await sql.query(`alter table tattoo_requests add column if not exists consent_image text`);
  jobConsentReady = true;
}

async function performCreateTattooRequest(userId: string, raw: unknown) {
  const data = z.object({
    customerName: z.string().trim().min(2, "نام را کامل بنویسید.").max(80),
    customerPhone: z.string().trim().max(40),
    customerPhone2: z.string().trim().max(40).optional(),
    customerInstagram: z.string().trim().max(80).optional(),
    requestType: z.enum(["new", "coverup", "consultation", "custom", "repair", "continuation"]),
    style: z.string().trim().min(2, "سبک را انتخاب کنید.").max(240),
    idea: z.string().trim().min(10, "ایده را کمی کامل‌تر توضیح دهید.").max(1500),
    placement: z.string().trim().min(2, "محل اجرا را بنویسید.").max(120),
    sizeCm: z.string().trim().min(1, "اندازه را بنویسید.").max(80),
    preferredDates: z.string().trim().max(200).optional(),
    colorMode: z.string().trim().max(40).optional(),
    bodySide: z.string().trim().max(20).optional(),
    sizeMode: z.string().trim().max(20).optional(),
    styles: z.array(z.string().trim().max(40)).max(8).optional(),
    referenceImages: z.array(imageDataSchema).max(3).default([]),
    bodyImages: z.array(imageDataSchema).max(2).default([]),
    images: z.array(z.object({ kind: z.string().max(20), data: imageDataSchema })).max(8).optional(),
    referralCode: z.string().trim().max(20).optional(),
  }).parse(raw);
  const phone = normalizeIranPhone(data.customerPhone);
  if (!isIranMobile(phone)) throw new Error("شماره موبایل ایرانی معتبر وارد کنید.");
  let phone2: string | null = null;
  if (data.customerPhone2?.trim()) {
    phone2 = normalizeIranPhone(data.customerPhone2);
    if (!isIranMobile(phone2)) throw new Error("شماره موبایل دوم معتبر نیست.");
  }
  const instagram = normalizeInstagramHandle(data.customerInstagram);
  const pictures = data.images || [];
  if ((data.requestType === "coverup" || data.requestType === "repair") && !pictures.some((image) => image.kind === "current") && !data.bodyImages.length) {
    throw new Error("برای کاور یا ترمیم، عکس تاتوی فعلی را اضافه کنید.");
  }
  const bytes = [...data.referenceImages, ...data.bodyImages, ...pictures.map((image) => image.data)].reduce((sum, value) => sum + value.length, 0);
  if (bytes > 3_500_000) throw new Error("حجم مجموع عکس‌ها زیاد است. عکس‌های کم‌حجم‌تر بفرستید.");
  const sql = await getSql();
  const id = crypto.randomUUID();
  let trackingCode = "";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    trackingCode = makeTattooTrackingCode();
    try {
      await sql.query(
        `insert into tattoo_requests
          (id, tracking_code, customer_id, customer_name, customer_phone, customer_phone_2, customer_instagram, request_type, style, idea, placement,
           size_cm, preferred_dates, budget_toman, reference_images, body_images)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16::jsonb)`,
        [id, trackingCode, userId, data.customerName, phone, phone2, instagram || null, data.requestType, data.style, data.idea, data.placement,
          data.sizeCm, data.preferredDates || null, null,
          JSON.stringify(data.referenceImages), JSON.stringify(data.bodyImages)],
      );
      break;
    } catch (error) {
      if (attempt === 5 || !/unique|duplicate/i.test(error instanceof Error ? error.message : "")) throw error;
    }
  }
  const admins = await sql.query<{ user_id: string }>("select user_id from profiles where is_admin = true");
  for (const admin of admins) {
    await notify(sql, admin.user_id, "درخواست جدید تاتو", `درخواست تازه از ${data.customerName} دریافت شد.`, "tattoo_request_new");
  }
  await notify(sql, userId, "درخواست تاتو ثبت شد", "درخواست شما برای بررسی پیمان زیبائی‌فر ارسال شد.", "tattoo_request_created");
  const referral = await attachReferral(sql, {
    requestId: id,
    customerName: data.customerName,
    customerPhone: phone,
    customerPhone2: phone2,
    customerUserId: userId,
    code: data.referralCode,
  });
  let estimateMin: number | null = null;
  let estimateMax: number | null = null;
  try {
    const priced = await finalizeNewTattooRequest(sql, id, {
      requestType: data.requestType,
      placement: data.placement,
      style: data.style,
      sizeCm: data.sizeCm,
      colorMode: data.colorMode || "",
      idea: data.idea,
      imageCount: (data.images?.length || 0) + data.referenceImages.length + data.bodyImages.length,
      bodySide: data.bodySide,
      sizeMode: data.sizeMode,
      styles: data.styles,
      images: data.images?.length
        ? data.images
        : [
            ...data.referenceImages.map((item) => ({ kind: "reference", data: item })),
            ...data.bodyImages.map((item) => ({ kind: "placement", data: item })),
          ],
    });
    estimateMin = priced.estimateMin;
    estimateMax = priced.estimateMax;
  } catch {
    /* the row is already in the inbox; a heavy photo must not hide it */
  }
  return { id, trackingCode, estimateMin, estimateMax, referralNote: referral.note };
}

async function performMyTattooRequests(userId: string) {
  const sql = await getSql();
  await ensureSessionColumns(sql);
  await expireOpenTattooHolds(sql, userId);
  await sql.query(
    `update tattoo_requests set message_seen_at = now()
      where customer_id = $1 and message_seen_at is null
        and artist_message is not null and btrim(artist_message) <> ''`,
    [userId],
  );
  const rows = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where customer_id = $1 order by created_at desc`, [userId]);
  return mapTattooRequestRows(sql, rows);
}

async function performStudioTattooRequests(userId: string) {
  const actor = await requireStudioStaff(userId);
  const sql = await getSql();
  await ensureSessionColumns(sql);
  await expireOpenTattooHolds(sql);
  await remindOverdueTattooReviews(sql);
  try {
    await fileLooseChatRequests(sql);
  } catch {
    /* an old chat must not blank the inbox */
  }
  const scope = actor.role === "artist"
    ? "where artist_id = $1"
    : `where (
        artist_id is null
        or not exists (
          select 1 from studio_artists a
           where a.id = tattoo_requests.artist_id and a.deal = 'own' and a.active = true
        )
      )`;
  const params = actor.role === "artist" ? [actor.artistId] : [];
  const rows = await sql.query<TattooRequestRow>(`${tattooRequestListSelect} ${scope} order by
    case
      when payment_status='receipt_submitted' and payment_review_deadline is not null and payment_review_deadline <= now() then 0
      when payment_status='receipt_submitted' then 1
      when payment_status='rejected' then 2
      when status='submitted' then 3
      when status='needs_info' then 4
      when payment_status='expired' then 5
      when status='approved' then 6
      else 7
    end, created_at desc`, params);
  return mapTattooRequestRows(sql, rows);
}

async function performStudioRequestImages(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({ id: z.string() }).parse(raw);
  const sql = await getSql();
  await ensureJobConsentColumn(sql);
  const scope = actor.role === "artist" ? "and artist_id = $2" : "and artist_id is null";
  const params = actor.role === "artist" ? [data.id, actor.artistId] : [data.id];
  const rows = await sql.query<{ reference_images: unknown; body_images: unknown; consent_image: string | null }>(
    `select reference_images, body_images, coalesce(consent_image, '') as consent_image
       from tattoo_requests where id = $1 ${scope}`,
    params,
  );
  const images = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
  if (!rows[0]) throw new Error("درخواست پیدا نشد.");
  return {
    referenceImages: images(rows[0].reference_images),
    bodyImages: images(rows[0].body_images),
    consentImage: rows[0].consent_image || "",
  };
}

async function performDecideTattooRequest(userId: string, raw: unknown) {
  await requireAdmin(userId);
  const data = z.object({
    id: z.string(),
    status: z.enum(["needs_info", "approved", "rejected", "booked"]),
    businessId: z.string().optional().nullable(),
    priceMinToman: z.number().int().min(0).optional().nullable(),
    priceMaxToman: z.number().int().min(0).optional().nullable(),
    sessionMinutes: z.number().int().min(10).max(4320).optional().nullable(),
    sessionCount: z.number().int().min(1).max(20).optional().nullable(),
    depositToman: z.number().int().min(0).optional().nullable(),
    paymentIban: z.string().trim().max(34).optional().nullable(),
    paymentCardNumber: z.string().trim().max(24).optional().nullable(),
    proposedSlotStart: z.string().optional().nullable(),
    artistMessage: z.string().trim().min(2).max(2000),
  }).parse(raw);
  const sql = await getSql();
  let businessId = data.businessId || null;
  if (data.status === "approved") {
    if (!businessId) businessId = await ensureStudioShop(sql, userId);
    if (data.priceMinToman == null || data.depositToman == null || !data.sessionMinutes || !data.proposedSlotStart) {
      throw new Error("برای تأیید، قیمت، بیعانه، مدت جلسه و زمان پیشنهادی را کامل کنید.");
    }
  }
  const paymentIban = data.paymentIban?.replace(/\s/g, "").toUpperCase() || null;
  const paymentCardNumber = data.paymentCardNumber?.replace(/\D/g, "") || null;
  if (data.status === "approved" && (data.depositToman ?? 0) > 0 && !paymentIban && !paymentCardNumber) {
    throw new Error("برای دریافت بیعانه، شماره کارت یا شماره شبا را وارد کنید.");
  }
  if (paymentIban && !/^IR\d{24}$/.test(paymentIban)) throw new Error("شماره شبا معتبر نیست.");
  if (paymentCardNumber && !/^\d{16}$/.test(paymentCardNumber)) throw new Error("شماره کارت باید ۱۶ رقم باشد.");
  const current = await sql.query<{ status: string; payment_status: string; booking_id: string | null }>(
    `select status, payment_status, booking_id from tattoo_requests where id=$1`,
    [data.id],
  );
  if (!current[0]) throw new Error("درخواست پیدا نشد.");
  if (current[0].status === "booked") throw new Error("این نوبت قطعی شده و از این مسیر قابل تغییر نیست.");
  if (data.status === "approved" && current[0].payment_status === "receipt_submitted") {
    throw new Error("ابتدا رسید واریز را بررسی کنید.");
  }
  if (data.status === "approved" && (current[0].payment_status === "awaiting_payment" || current[0].payment_status === "rejected")) {
    throw new Error("این زمان تا پایان مهلت پرداخت یا ارسال رسید قفل است.");
  }
  if (businessId) {
    const owned = await sql.query<{ id: string }>("select id from businesses where id = $1 and owner_id = $2", [businessId, userId]);
    if (!owned[0]) throw new Error("کسب‌وکار انتخاب‌شده متعلق به شما نیست.");
  }
  let proposedStart: string | null = null;
  let proposedEnd: string | null = null;
  if (data.status === "approved") {
    const start = new Date(data.proposedSlotStart!);
    if (Number.isNaN(start.getTime()) || start.getTime() < Date.now() + 10 * 60000) throw new Error("زمان پیشنهادی معتبر نیست.");
    rejectCustomerThursday(start.toISOString());
    const end = new Date(start.getTime() + data.sessionMinutes! * 60000);
    const overlap = await sql.query<{ id: string }>(
      TATTOO_SLOT_OVERLAP_SQL,
      [businessId, start.toISOString(), end.toISOString()],
    );
    if (overlap[0]) throw new Error("این زمان قبلاً رزرو شده است. زمان دیگری انتخاب کنید.");
    const pending = await sql.query<{ id: string }>(
      TATTOO_PENDING_PROPOSAL_OVERLAP_SQL,
      [businessId, start.toISOString(), end.toISOString(), data.id],
    );
    if (pending[0]) throw new Error("این زمان برای درخواست دیگری پیشنهاد شده است. زمان دیگری انتخاب کنید.");
    proposedStart = start.toISOString();
    proposedEnd = end.toISOString();
  }
  if (current[0].booking_id && (data.status === "approved" || data.status === "rejected" || data.status === "needs_info")) {
    await sql.query(
      `update bookings set status='cancelled' where id=$1 and status='requested'`,
      [current[0].booking_id],
    );
  }
  const artistMessage =
    data.status === "approved" ? withPayNextStep(withStudioVisitDetails(data.artistMessage)) : data.artistMessage;
  const updated = await sql.query<{ customer_id: string }>(
    `update tattoo_requests set status=$2, business_id=$3, price_min_toman=$4, price_max_toman=$5,
       session_minutes=$6, session_count=$7, deposit_toman=$8, artist_message=$9,
       payment_status=case when $2='approved' then 'proposal_pending' else 'not_required' end,
       payment_hold_until=null,
       payment_submitted_at=null, payment_review_deadline=null, receipt_image=null,
       payment_iban=$10, payment_card_number=$11,
       proposed_slot_start=$12, proposed_slot_end=$13, booking_id=null, message_seen_at=null, updated_at=now()
     where id=$1 returning customer_id`,
    [data.id, data.status, businessId, data.priceMinToman ?? null, data.priceMaxToman ?? null,
      data.sessionMinutes ?? null, data.sessionCount ?? null, data.depositToman ?? null, artistMessage,
      paymentIban, paymentCardNumber, proposedStart, proposedEnd],
  );
  if (!updated[0]) throw new Error("درخواست پیدا نشد.");
  const titles = { approved: "پیشنهاد قیمت و زمان تاتو", needs_info: "اطلاعات بیشتری لازم است", rejected: "نتیجه بررسی درخواست", booked: "رزرو تاتو قطعی شد" };
  await notify(sql, updated[0].customer_id, titles[data.status], artistMessage, `tattoo_request_${data.status}`);
  const who = await sql.query<{ customer_phone: string }>(`select customer_phone from tattoo_requests where id=$1`, [data.id]);
  if (who[0]?.customer_phone) await postTattooChat(sql, who[0].customer_phone, "desk", artistMessage, data.id);
  await syncReferralRequest(sql, data.id);
  return { ok: true as const };
}

async function performStudioChat(raw: unknown) {
  const data = z.object({ phone: z.string().trim().max(40) }).parse(raw);
  const sql = await getSql();
  return { lines: await readTattooChat(sql, data.phone) };
}

async function performStudioChatSheet(raw: unknown) {
  const data = z.object({
    phone: z.string().trim().max(40),
    requestId: z.string().min(1),
    image: z.string().max(1_200_000),
  }).parse(raw);
  const sql = await getSql();
  const id = await postTattooChatFile(sql, data.phone, data.requestId, "offer", data.image);
  await postTattooChat(sql, data.phone, "desk", "فرم رضایت‌نامه را فرستادم. امضای این فرم الزامی است.", data.requestId);
  await postTattooChat(sql, data.phone, "desk", `[[consent:${id}]]`, data.requestId);
  return { id, lines: await readTattooChat(sql, data.phone) };
}

async function performStudioChatFile(raw: unknown) {
  const data = z.object({ phone: z.string().trim().max(40), id: z.string().min(8) }).parse(raw);
  const row = await readTattooChatFile(await getSql(), data.phone, data.id);
  if (!row) throw new Error("برگه پیدا نشد.");
  return row;
}

async function performStudioChatSend(raw: unknown) {
  const data = z.object({
    phone: z.string().trim().max(40),
    requestId: z.string().min(1),
    text: z.string().trim().min(1).max(2000),
  }).parse(raw);
  const sql = await getSql();
  await postTattooChat(sql, data.phone, "desk", data.text, data.requestId);
  return { lines: await readTattooChat(sql, data.phone) };
}

async function performDeleteTattooRequest(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({ id: z.string().min(1) }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{
    status: string;
    payment_status: string;
    booking_id: string | null;
    artist_id: string | null;
  }>(`select status, payment_status, booking_id, artist_id from tattoo_requests where id=$1`, [data.id]);
  const row = rows[0];
  if (!row) throw new Error("درخواست پیدا نشد.");
  assertOwnArtistJob(actor, row.artist_id);
  if (row.status === "booked") {
    throw new Error("نوبت قطعی حذف نمی‌شود. اگر باید از تقویم برداشته شود، همان‌جا حذف کن.");
  }
  if (row.booking_id) {
    await sql.query(`update bookings set status='cancelled' where id=$1`, [row.booking_id]);
  }
  await sql.query(`delete from tattoo_request_files where request_id=$1`, [data.id]);
  await sql.query(`delete from tattoo_price_feedback where request_id=$1`, [data.id]);
  await sql.query(`delete from tattoo_requests where id=$1`, [data.id]);
  await syncReferralRequest(sql, data.id);
  return { ok: true as const };
}

async function performAcceptTattooProposal(userId: string, raw: unknown) {
  const data = z.object({ requestId: z.string() }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{
    id: string; customer_id: string; business_id: string; customer_name: string; customer_phone: string;
    idea: string; style: string; proposed_slot_start: string; proposed_slot_end: string; payment_status: string;
  }>(`select id, customer_id, business_id, customer_name, customer_phone, idea, style,
             proposed_slot_start, proposed_slot_end, payment_status
        from tattoo_requests where id=$1`, [data.requestId]);
  const r = rows[0];
  if (!r || r.customer_id !== userId) throw new Error("دسترسی ندارید.");
  if (r.payment_status !== "proposal_pending" || !r.proposed_slot_start || !r.proposed_slot_end) throw new Error("این پیشنهاد قابل تأیید نیست.");
  if (new Date(r.proposed_slot_start).getTime() < Date.now() + 10 * 60000) throw new Error("زمان پیشنهادی گذشته است. از آرتیست زمان تازه بخواهید.");
  const overlap = await sql.query<{ id: string }>(
    TATTOO_SLOT_OVERLAP_SQL,
    [r.business_id, r.proposed_slot_start, r.proposed_slot_end],
  );
  if (overlap[0]) throw new Error("این زمان دیگر آزاد نیست. از آرتیست زمان تازه بخواهید.");
  const bookingId = crypto.randomUUID();
  try {
    await sql.query(
      `insert into bookings (id, business_id, customer_id, customer_name, customer_phone, slot_start, slot_end, kind, source, event_type, note, status, service_title, party_size)
       values ($1,$2,$3,$4,$5,$6,$7,'booking','online','booking',$8,'requested',$9,1)`,
      [bookingId, r.business_id, userId, r.customer_name, normalizeIranPhone(r.customer_phone), r.proposed_slot_start, r.proposed_slot_end, r.idea, r.style],
    );
  } catch (err) {
    if (isOccupancyConflict(err)) throw new Error("این زمان همین الان رزرو شد. از آرتیست زمان تازه بخواهید.");
    throw err;
  }
  await sql.query(
    `update tattoo_requests set booking_id=$2, payment_status='awaiting_payment', payment_hold_until=now()+interval '6 hours', updated_at=now()
      where id=$1 and customer_id=$3 and payment_status='proposal_pending'`,
    [r.id, bookingId, userId],
  );
  await notify(sql, userId, "مهلت پرداخت آغاز شد", "زمان پیشنهادی تأیید شد. برای ارسال رسید بیعانه ۶ ساعت فرصت دارید.", "tattoo_proposal_accepted", { bookingId, businessId: r.business_id });
  const owners = await sql.query<{ owner_id: string }>("select owner_id from businesses where id=$1", [r.business_id]);
  if (owners[0]) await notify(sql, owners[0].owner_id, "زمان پیشنهادی پذیرفته شد", "مشتری زمان تاتو را پذیرفت؛ مهلت پرداخت ۶ ساعته آغاز شد.", "tattoo_proposal_accepted", { bookingId, businessId: r.business_id });
  await syncReferralRequest(sql, r.id);
  return { ok: true as const, bookingId };
}

const receiptImageSchema = z.string().max(1_400_000).refine((v) => /^data:image\/(jpeg|png|webp);base64,/i.test(v), "فرمت رسید معتبر نیست.");

async function performSubmitTattooReceipt(userId: string, raw: unknown) {
  const data = z.object({ requestId: z.string(), receiptImage: receiptImageSchema }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{ id: string; customer_id: string; business_id: string | null; payment_status: string; payment_hold_until: string | null }>(`select id, customer_id, business_id, payment_status, payment_hold_until from tattoo_requests where id=$1`, [data.requestId]);
  const r = rows[0];
  if (!r || r.customer_id !== userId) throw new Error("دسترسی ندارید.");
  if (r.payment_status !== "awaiting_payment" && r.payment_status !== "rejected") {
    throw new Error("این درخواست در وضعیت پرداخت نیست.");
  }
  if (!r.payment_hold_until || new Date(r.payment_hold_until).getTime() <= Date.now()) {
    await sql.query(`update bookings set status='cancelled' where id in (select booking_id from tattoo_requests where id=$1) and status='requested'`, [r.id]);
    await sql.query(`update tattoo_requests set payment_status='expired', booking_id=null, updated_at=now() where id=$1 and payment_status in ('awaiting_payment','rejected')`, [r.id]);
    await syncReferralRequest(sql, r.id);
    throw new Error("مهلت پرداخت تمام شد. وقت آزاد شد، اما درخواست شما همچنان باز است.");
  }
  await sql.query(`update tattoo_requests set payment_status='receipt_submitted', payment_submitted_at=now(), payment_review_deadline=now()+interval '12 hours', receipt_image=$2, updated_at=now() where id=$1`, [r.id, data.receiptImage]);
  const admins = await sql.query<{ user_id: string }>("select user_id from profiles where is_admin=true");
  for (const a of admins) await notify(sql, a.user_id, "رسید پرداخت جدید", "رسید بیعانه برای بررسی ارسال شد.", "tattoo_receipt_submitted", { businessId: r.business_id ?? undefined });
  await notify(sql, userId, "رسید در دست بررسی", "رسید شما دریافت شد و حداکثر تا ۱۲ ساعت آینده بررسی می‌شود.", "tattoo_receipt_review", { businessId: r.business_id ?? undefined });
  await syncReferralRequest(sql, r.id);
  return { ok: true as const };
}

async function performDecideTattooReceipt(userId: string, raw: unknown) {
  await requireAdmin(userId);
  const data = z.object({ requestId: z.string(), approved: z.boolean(), message: z.string().trim().min(2).max(1000) }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{ customer_id: string; booking_id: string | null; business_id: string | null; payment_status: string }>(`select customer_id, booking_id, business_id, payment_status from tattoo_requests where id=$1`, [data.requestId]);
  const r = rows[0];
  if (!r || r.payment_status !== "receipt_submitted") throw new Error("رسید قابل بررسی نیست.");
  if (data.approved) {
    if (!r.booking_id) throw new Error("ابتدا زمان رزرو باید انتخاب شود.");
    const current = await sql.query<{ deposit_toman: number | null; paid_toman: number | null; price_min_toman: number | null }>(
      `select deposit_toman, coalesce(paid_toman,0) as paid_toman, price_min_toman from tattoo_requests where id=$1`,
      [data.requestId],
    );
    const deposit = Number(current[0]?.deposit_toman) || 0;
    const recorded = Number(current[0]?.paid_toman) || 0;
    await sql.query(
      `create table if not exists tattoo_payments (
         id text primary key,
         request_id text not null references tattoo_requests(id) on delete cascade,
         amount_toman int not null check (amount_toman > 0),
         note text,
         created_at timestamptz not null default now()
       )`,
    );
    const summed = await sql.query<{ total: number | string }>(
      `select coalesce(sum(amount_toman), 0) as total from tattoo_payments where request_id=$1`,
      [data.requestId],
    );
    const already = await sql.query<{ id: string }>(
      `select id from tattoo_payments where request_id=$1 and note='بیعانه' limit 1`,
      [data.requestId],
    );
    const plan = receiptPlan(recorded, Number(summed[0]?.total) || 0, deposit, Boolean(already[0]));
    for (const row of plan.inserts) {
      await sql.query(
        `insert into tattoo_payments (id, request_id, amount_toman, note) values ($1,$2,$3,$4)`,
        [crypto.randomUUID(), data.requestId, row.amount, row.note === "واریز" ? "بیعانه" : row.note],
      );
    }
    const settled = tattooBalance(current[0]?.price_min_toman, plan.paid).settled;
    await sql.query(
      `update tattoo_requests set status='booked', payment_status='approved', paid_toman=$3, settled=$4, artist_message=$2, message_seen_at=null, updated_at=now() where id=$1`,
      [data.requestId, data.message, plan.paid, settled],
    );
    await sql.query(`update bookings set status='confirmed', finance_status=$2 where id=$1`, [
      r.booking_id,
      settled ? "fully_paid" : "deposit_paid",
    ]);
  } else {
    await sql.query(
      `update tattoo_requests set payment_status='rejected', payment_hold_until=now()+interval '6 hours',
         payment_submitted_at=null, payment_review_deadline=null, artist_message=$2, message_seen_at=null, updated_at=now()
       where id=$1`,
      [data.requestId, data.message],
    );
  }
  await notify(sql, r.customer_id, data.approved ? "رزرو تاتو قطعی شد" : "رسید نیاز به اصلاح دارد", data.message, data.approved ? "tattoo_receipt_approved" : "tattoo_receipt_rejected", { bookingId: r.booking_id ?? undefined, businessId: r.business_id ?? undefined });
  await syncReferralRequest(sql, data.requestId);
  return { ok: true as const };
}

export async function performEnsureProfile(userId: string, displayName = "کاربر"): Promise<Profile> {
  const sql = await getSql();
  let email: string | null = null;
  try {
    const users = await sql.query<{ email: string }>(`select email from "user" where id = $1`, [userId]);
    email = users[0]?.email ?? null;
  } catch {
    email = null;
  }
  const existingName = (
    await sql.query<{ display_name: string }>(`select display_name from profiles where user_id=$1`, [userId])
  )[0]?.display_name;
  const grant =
    shouldGrantBootstrapAdmin(email, env, displayName) ||
    shouldGrantBootstrapAdmin(email, env, existingName) ||
    shouldGrantPreviewStudioAdmin({
      workspacePreview: isWorkspacePreview(),
      standalone: isStandalone(),
    });
  await sql.query(
    `insert into profiles (user_id, display_name, is_admin)
     values ($1, $2, $3)
     on conflict (user_id) do nothing`,
    [userId, displayName.trim() || "کاربر", grant],
  );
  if (grant) {
    await sql.query(`update profiles set is_admin = true where user_id = $1`, [userId]);
    await sql.query(
      `update businesses set subscription_ends_at = '2099-12-31 23:59:59+00', updated_at = now()
       where owner_id = $1 and (subscription_ends_at is null or subscription_ends_at < '2099-12-31 23:59:59+00')`,
      [userId],
    );
    await ensureStudioShop(sql, userId);
  } else if (email) {
    await sql.query(`update profiles set is_admin = false where user_id = $1`, [userId]);
  }
  const rows = await sql.query<{
    user_id: string;
    display_name: string;
    phone: string | null;
    is_admin: boolean;
  }>("select user_id, display_name, phone, is_admin from profiles where user_id = $1", [userId]);
  const row = rows[0];
  return {
    userId: row.user_id,
    displayName: row.display_name,
    phone: row.phone,
    isAdmin: Boolean(row.is_admin),
  };
}

async function performUpdateProfile(userId: string, raw: unknown) {
  const data = z
    .object({
      displayName: z.string().trim().min(2, "نام را کامل بنویسید.").max(80),
      phone: z.string().max(40).optional(),
    })
    .parse(raw);
  const phone = data.phone?.trim() ? normalizeIranPhone(data.phone) : "";
  if (phone && !isIranMobile(phone)) {
    throw new Error("شماره موبایل ایرانی معتبر وارد کنید. مثل 09126812852");
  }
  const sql = await getSql();
  await sql.query(
    `insert into profiles (user_id, display_name, phone, is_admin)
     values ($1, $2, $3, false)
     on conflict (user_id) do update set display_name = excluded.display_name, phone = excluded.phone`,
    [userId, data.displayName.trim(), phone || null],
  );
  return performEnsureProfile(userId, data.displayName);
}

async function performUpsertReview(userId: string, raw: unknown) {
  const data = z
    .object({
      businessId: z.string(),
      rating: z.number().int().min(1).max(5),
      body: z.string().max(600).optional(),
      authorName: z.string().min(2).max(80),
    })
    .parse(raw);
  const sql = await getSql();
  const visible = await sql.query(`select id from businesses b where b.id = $1 and ${VISIBLE_SQL}`, [data.businessId]);
  if (!visible[0]) throw new Error("برای این کسب‌وکار نمی‌توان نظر ثبت کرد.");
  await sql.query(
    `insert into reviews (id, business_id, user_id, author_name, rating, body)
     values ($1,$2,$3,$4,$5,$6)
     on conflict (business_id, user_id) do update
       set rating = excluded.rating, body = excluded.body, author_name = excluded.author_name`,
    [crypto.randomUUID(), data.businessId, userId, data.authorName.trim(), data.rating, data.body?.trim() || null],
  );
  const rows = await sql.query<ReviewRow>(
    `select id, business_id, user_id, author_name, rating, body, owner_reply, owner_reply_at, created_at
     from reviews where business_id = $1 order by created_at desc`,
    [data.businessId],
  );
  return { ok: true as const, reviews: rows.map(mapReview) };
}

async function performReply(userId: string, raw: unknown) {
  const data = z
    .object({
      reviewId: z.string(),
      reply: z.string().min(2).max(400),
    })
    .parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{ id: string }>(
    `update reviews r
     set owner_reply = $3, owner_reply_at = now()
     from businesses b
     where r.id = $1 and r.business_id = b.id and b.owner_id = $2
     returning r.id`,
    [data.reviewId, userId, data.reply.trim()],
  );
  if (!rows[0]) throw new Error("فقط صاحب کسب‌وکار می‌تواند پاسخ بدهد.");
  return { ok: true as const };
}

function parseJsonField<T>(value: T | string | null | undefined, fallback: T): T {
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return (value ?? fallback) as T;
}

type Sql = Awaited<ReturnType<typeof getSql>>;

async function notify(
  sql: Sql,
  userId: string | null | undefined,
  title: string,
  body: string,
  kind: string,
  extra: { bookingId?: string; businessId?: string } = {},
) {
  if (!userId) return;
  await sql.query(
    `insert into notifications (id, user_id, title, body, kind, booking_id, business_id)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [crypto.randomUUID(), userId, title, body, kind, extra.bookingId ?? null, extra.businessId ?? null],
  );
}

async function audit(
  sql: Sql,
  bookingId: string,
  actorId: string | null,
  action: string,
  oldValue: unknown,
  newValue: unknown,
) {
  await sql.query(
    `insert into booking_events (id, booking_id, actor_id, action, old_value, new_value)
     values ($1,$2,$3,$4,$5::jsonb,$6::jsonb)`,
    [crypto.randomUUID(), bookingId, actorId, action, JSON.stringify(oldValue ?? null), JSON.stringify(newValue ?? null)],
  );
}

async function loadOccupancy(sql: Sql, businessId: string, untilIso: string): Promise<OccupancyHit[]> {
  const occ = await sql.query<{ slot_start: string; slot_end: string; resource_id: string | null }>(
    `select slot_start, slot_end, resource_id from (
       select (slot_start - make_interval(mins => coalesce(buffer_before, 0))) as slot_start,
              (slot_end + make_interval(mins => coalesce(buffer_after, 0))) as slot_end,
              coalesce(nullif(resource_id, ''), nullif(staff_id, '')) as resource_id
         from bookings
        where business_id = $1 and ${ACTIVE_OCCUPANCY_SQL} and slot_end > now() and slot_start < $2::timestamptz
       union all
       select slot_start, slot_end, coalesce(nullif(resource_id, ''), nullif(staff_id, ''))
         from booking_holds
        where business_id = $1 and expires_at > now()
     ) x`,
    [businessId, untilIso],
  );
  return occ.map((r) => ({ start: r.slot_start, end: r.slot_end, resourceId: r.resource_id }));
}

export async function loadResources(sql: Sql, businessId: string): Promise<BusinessResource[]> {
  const rows = await sql.query<{
    id: string;
    business_id: string;
    kind: string;
    name: string;
    color: string | null;
    active: boolean;
    sort_order: number;
    capacity: number | null;
  }>(
    `select r.id, r.business_id, r.kind, r.name, r.color, r.active, r.sort_order, r.capacity
       from business_resources r
      where r.business_id = $1
        and r.name not ilike '%مهرداد%'
        and r.name not ilike '%مهررداد%'
      order by r.sort_order, r.created_at`,
    [businessId],
  );
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const weekly = await sql.query<{ resource_id: string; day: string; open: string; close: string; closed: boolean }>(
    `select resource_id, day, open, close, closed from resource_work_hours
      where business_id = $1 and resource_id = any($2::text[])
      order by day`,
    [businessId, ids],
  );
  const special = await sql.query<{ resource_id: string; day: string; closed: boolean; shifts: unknown }>(
    `select resource_id, to_char(day, 'YYYY-MM-DD') as day, closed, shifts
       from resource_special_hours
      where business_id = $1 and resource_id = any($2::text[])`,
    [businessId, ids],
  );
  const hoursBy = new Map<string, WorkHour[]>();
  for (const row of weekly) {
    const list = hoursBy.get(row.resource_id) ?? [];
    list.push({ day: row.day, open: row.open, close: row.close, closed: Boolean(row.closed) });
    hoursBy.set(row.resource_id, list);
  }
  const specialBy = new Map<string, { dayKey: string; closed: boolean; shifts: { open: string; close: string }[] }[]>();
  for (const row of special) {
    const list = specialBy.get(row.resource_id) ?? [];
    list.push({
      dayKey: row.day,
      closed: Boolean(row.closed),
      shifts: Array.isArray(row.shifts) ? (row.shifts as { open: string; close: string }[]) : [],
    });
    specialBy.set(row.resource_id, list);
  }
  return rows.map((r) => ({
    id: r.id,
    businessId: r.business_id,
    kind: (RESOURCE_KINDS as readonly string[]).includes(r.kind) ? (r.kind as BusinessResource["kind"]) : "staff",
    name: r.name,
    color: r.color,
    active: Boolean(r.active),
    sortOrder: Number(r.sort_order) || 0,
    capacity: 1,
    workHours: hoursBy.get(r.id) ?? null,
    specialHours: specialBy.get(r.id) ?? null,
  }));
}

async function loadSpecialDays(sql: Sql, businessId: string) {
  const rows = await sql.query<{ day: string; closed: boolean; shifts: unknown }>(
    `select to_char(day, 'YYYY-MM-DD') as day, closed, shifts
     from business_special_hours
     where business_id = $1 and day >= (timezone('Asia/Tehran', now()))::date
     order by day asc`,
    [businessId],
  );
  return rows.map((r) => ({
    dayKey: r.day,
    closed: Boolean(r.closed),
    shifts: Array.isArray(r.shifts) ? (r.shifts as { open: string; close: string }[]) : [],
  }));
}

async function notifyWaitlist(sql: Sql, businessId: string, dayKey: string, businessName: string) {
  const rows = await sql.query<{ id: string; user_id: string }>(
    `select id, user_id from waitlist
     where business_id = $1 and day = $2::date and status = 'open'
     order by created_at asc
     limit 20`,
    [businessId, dayKey],
  );
  for (const row of rows) {
    await notify(
      sql,
      row.user_id,
      "وقت آزاد شد",
      `یک نوبت در «${businessName}» برای ${dayKey} آزاد شد. اگر هنوز می‌خواهید، زود رزرو کنید.`,
      "waitlist_open",
      { businessId },
    );
    await sql.query(`update waitlist set status = 'notified' where id = $1`, [row.id]);
  }
}

export async function performCreateBooking(userId: string, raw: unknown) {
  const data = z
    .object({
      businessId: z.string(),
      slotStart: z.string(),
      customerName: z.string().min(2).max(80),
      customerPhone: z.string().min(8).max(40),
      note: z.string().max(300).optional(),
      serviceTitle: z.string().max(80).optional(),
      partySize: z.number().int().min(1).max(20).optional(),
      resourceId: z.string().max(80).optional().nullable(),
      tattooRequestId: z.string().optional().nullable(),
    })
    .parse(raw);
  if (data.tattooRequestId) {
    throw new Error("زمان تاتو را آرتیست پیشنهاد می‌کند. از صفحه درخواست، زمان پیشنهادی را تأیید کنید.");
  }
  if (!isIranMobile(data.customerPhone)) throw new Error("شماره موبایل معتبر وارد کنید.");
  const start = new Date(data.slotStart);
  if (Number.isNaN(start.getTime()) || start.getTime() < Date.now() + 10 * 60000) {
    throw new Error("این ساعت قابل رزرو نیست.");
  }
  rejectCustomerThursday(start.toISOString());
  const sql = await getSql();
  const visible = await sql.query<{
    id: string;
    work_hours: unknown;
    slot_minutes: number;
    prices: unknown;
    name: string;
    owner_id: string;
  }>(
    `select id, work_hours, slot_minutes, prices, name, owner_id from businesses b where b.id = $1 and ${VISIBLE_SQL}`,
    [data.businessId],
  );
  if (!visible[0]) throw new Error("این کسب‌وکار الان نوبت نمی‌پذیرد.");
  const row = visible[0];
  const workHours = parseJsonField(row.work_hours as never, [] as WorkHour[]);
  const prices = parseJsonField(row.prices as never, [] as PriceItem[]);
  const slotMinutes = Number(row.slot_minutes) || 60;
  const duration = serviceDurationMinutes(prices, data.serviceTitle, slotMinutes);
  const buffers = serviceBuffers(prices, data.serviceTitle);
  const slotEnd = new Date(start.getTime() + duration.minutes * 60000).toISOString();
  const specialDays = await loadSpecialDays(sql, data.businessId);
  const busyInitial = await loadOccupancy(sql, data.businessId, slotEnd);
  const resources = await loadResources(sql, data.businessId);
  const staffed = hasActiveResources(resources);
  const opts = { specialDays, bufferBefore: buffers.before, bufferAfter: buffers.after };
  const requested = data.resourceId?.trim() || "";
  const anyStaff = staffed && !requested;
  const eligible = staffed ? eligibleResources(resources) : [];
  if (staffed && requested && !eligible.some((r) => r.id === requested)) {
    throw new Error("این منبع در دسترس نیست.");
  }

  const id = crypto.randomUUID();
  const consumed = new Set<string>();
  let busy = busyInitial;
  let resourceId: string | null = null;
  const maxAttempts = anyStaff ? Math.max(eligible.length, 1) : 1;
  let inserted = false;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    resourceId = requested || null;
    if (staffed) {
      if (anyStaff) {
        resourceId = assignResourceAtIso(
          { workHours, slotMinutes },
          busy,
          eligible,
          data.slotStart,
          14,
          new Date(),
          duration.minutes,
          opts,
          consumed,
        );
      }
      resourceId = persistableResourceId(true, resourceId);
      if (!resourceId) throw new Error("این ساعت قابل رزرو نیست.");
    } else {
      resourceId = null;
    }
    const rowResource = resourceId ? resources.find((r) => r.id === resourceId) : null;
    const allowed = rowResource
      ? slotsForResource({ workHours, slotMinutes }, busy, rowResource, true, 14, new Date(), duration.minutes, opts)
      : buildSlots(
          { workHours, slotMinutes },
          filterOccupancy(busy, resourceId, staffed),
          14,
          new Date(),
          duration.minutes,
          opts,
        );
    if (!allowed.some((s) => Math.abs(new Date(s.iso).getTime() - start.getTime()) < 1000)) {
      if (anyStaff && resourceId) {
        consumed.add(resourceId);
        continue;
      }
      throw new Error("این ساعت قابل رزرو نیست.");
    }
    try {
      await sql.query(
        `insert into bookings (id, business_id, customer_id, customer_name, customer_phone, slot_start, slot_end, kind, source, event_type, note, status, service_title, party_size, buffer_before, buffer_after, resource_id, staff_id)
         values ($1,$2,$3,$4,$5,$6,$7,'booking','online','booking',$8,'requested',$9,$10,$11,$12,$13,$13)`,
        [
          id,
          data.businessId,
          userId,
          data.customerName.trim(),
          normalizeIranPhone(data.customerPhone),
          data.slotStart,
          slotEnd,
          data.note?.trim() || null,
          data.serviceTitle?.trim() || null,
          data.partySize ?? 1,
          buffers.before,
          buffers.after,
          resourceId,
        ],
      );
      inserted = true;
      break;
    } catch (err) {
      if (!isOccupancyConflict(err)) throw err;
      if (!anyStaff || !resourceId) {
        throw new Error("این زمان همین الان توسط شخص دیگری رزرو شد. زمان‌های آزاد به‌روزرسانی شدند.");
      }
      consumed.add(resourceId);
      busy = await loadOccupancy(sql, data.businessId, slotEnd);
    }
  }
  if (!inserted) {
    throw new Error("این زمان همین الان توسط شخص دیگری رزرو شد. زمان‌های آزاد به‌روزرسانی شدند.");
  }
  if (staffed && !resourceId) {
    throw new Error("این ساعت قابل رزرو نیست.");
  }
  await audit(sql, id, userId, "created", null, { slotStart: data.slotStart, slotEnd, status: "requested", resourceId, tattooRequestId: null });
  await notify(sql, userId, "رزرو ثبت شد", `درخواست نوبت شما در «${row.name}» ثبت شد.`, "booking_created", {
    bookingId: id,
    businessId: data.businessId,
  });
  await notify(sql, row.owner_id, "رزرو جدید", `نوبت تازه‌ای برای «${row.name}» ثبت شد.`, "booking_new", {
    bookingId: id,
    businessId: data.businessId,
  });
  return { id, slotStart: data.slotStart, slotEnd, resourceId };
}

async function performBookingStatus(userId: string, raw: unknown) {
  const data = z
    .object({
      id: z.string(),
      status: z.enum(["requested", "confirmed", "cancelled", "done", "no_show"]),
    })
    .parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{
    kind: string;
    owner_id: string;
    customer_id: string | null;
    status: string;
    business_id: string;
    business_name: string;
    slot_start: string;
  }>(
    `select k.kind, b.owner_id, k.customer_id, k.status, k.business_id, b.name as business_name, k.slot_start
     from bookings k
     join businesses b on b.id = k.business_id
     where k.id = $1`,
    [data.id],
  );
  const row = rows[0];
  if (!row) throw new Error("رزرو پیدا نشد.");
  const kind = row.kind === "block" ? "block" : "booking";
  const isOwner = row.owner_id === userId;
  const isCustomer = Boolean(row.customer_id && row.customer_id === userId);
  if (kind === "block") {
    if (!isOwner || data.status !== "cancelled") {
      throw new Error("بازهٔ بسته فقط توسط صاحب کسب‌وکار قابل برداشتن است.");
    }
  } else if (isOwner) {
    /* owner may set any booking status */
  } else if (isCustomer) {
    if (data.status !== "cancelled") throw new Error("فقط می‌توانید رزرو خود را لغو کنید.");
  } else {
    throw new Error("دسترسی ندارید.");
  }
  await sql.query(`update bookings set status = $2 where id = $1`, [data.id, data.status]);
  await audit(sql, data.id, userId, data.status, { status: row.status }, { status: data.status });
  const titles: Record<string, [string, string]> = {
    confirmed: ["رزرو تأیید شد", "نوبت شما تأیید شد."],
    cancelled: ["رزرو لغو شد", "نوبت لغو شد."],
    done: ["نوبت انجام شد", "نوبت شما انجام‌شده ثبت شد."],
    no_show: ["عدم مراجعه", "این نوبت به‌عنوان عدم مراجعه ثبت شد."],
  };
  const msg = titles[data.status];
  if (msg && kind === "booking") {
    await notify(sql, row.customer_id, msg[0], `${msg[1]} «${row.business_name}»`, `booking_${data.status}`, {
      bookingId: data.id,
      businessId: row.business_id,
    });
    if (!isOwner) {
      await notify(sql, row.owner_id, msg[0], `${msg[1]} «${row.business_name}»`, `booking_${data.status}`, {
        bookingId: data.id,
        businessId: row.business_id,
      });
    }
  }
  if (data.status === "cancelled") {
    await notifyWaitlist(sql, row.business_id, tehranDayKey(new Date(row.slot_start)), row.business_name);
  }
  if (data.status === "no_show" && isOwner && kind === "booking") {
    try {
      const people = await sql.query<{ customer_name: string | null; customer_phone: string | null; customer_phone_2: string | null }>(
        `select k.customer_name, k.customer_phone, t.customer_phone_2
           from bookings k
           left join tattoo_requests t on t.booking_id = k.id
          where k.id = $1
          limit 1`,
        [data.id],
      );
      const person = people[0];
      if (person) await markCustomerUnreliable(sql, userId, person.customer_phone, person.customer_phone_2, person.customer_name);
    } catch {
      // The visit is already marked. The name badge can be set again from the appointment card.
    }
  }
  return { ok: true as const };
}

async function performMarkStudioNoShow(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({ id: z.string() }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{
    artist_id: string | null;
    booking_id: string | null;
    customer_name: string;
    customer_phone: string;
    customer_phone_2: string | null;
  }>(
    `select artist_id, booking_id, customer_name, customer_phone, customer_phone_2
       from tattoo_requests where id=$1`,
    [data.id],
  );
  const row = rows[0];
  if (!row) throw new Error("این نوبت پیدا نشد.");
  assertOwnArtistJob(actor, row.artist_id);
  await markCustomerUnreliable(sql, userId, row.customer_phone, row.customer_phone_2, row.customer_name);
  if (row.booking_id) {
    const current = await sql.query<{ status: string; customer_id: string | null; business_id: string }>(
      `select status, customer_id, business_id from bookings where id=$1`,
      [row.booking_id],
    );
    await sql.query(`update bookings set status='no_show' where id=$1 and status <> 'cancelled'`, [row.booking_id]);
    if (current[0]) {
      await audit(sql, row.booking_id, userId, "no_show", { status: current[0].status }, { status: "no_show" });
      await notify(sql, current[0].customer_id, "عدم مراجعه", "این نوبت به‌عنوان عدم مراجعه ثبت شد.", "booking_no_show", {
        bookingId: row.booking_id,
        businessId: current[0].business_id,
      });
    }
  }
  return { ok: true as const };
}

async function performCreateBlock(userId: string, raw: unknown) {
  const data = z
    .object({
      businessId: z.string(),
      slotStart: z.string(),
      slotEnd: z.string(),
      note: z.string().max(300).optional(),
      eventType: z.enum(["block", "break", "personal", "holiday"]).optional(),
      resourceId: z.string().max(80).optional().nullable(),
    })
    .parse(raw);
  const start = new Date(data.slotStart);
  const end = new Date(data.slotEnd);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end.getTime() - start.getTime() < 10 * 60000) {
    throw new Error("بازهٔ بستن باید حداقل ۱۰ دقیقه باشد.");
  }
  if (end.getTime() - start.getTime() > 24 * 3600 * 1000) {
    throw new Error("هر بستن حداکثر یک شبانه‌روز است.");
  }
  const sql = await getSql();
  const owned = await sql.query<{ id: string }>(
    `select id from businesses where id = $1 and owner_id = $2`,
    [data.businessId, userId],
  );
  if (!owned[0]) throw new Error("فقط صاحب کسب‌وکار می‌تواند بازه ببندد.");
  const eventType = data.eventType ?? "block";
  const resources = await loadResources(sql, data.businessId);
  const staffed = hasActiveResources(resources);
  let resourceId = data.resourceId?.trim() || null;
  if (resourceId && staffed && !resources.some((r) => r.id === resourceId && r.active !== false)) {
    throw new Error("این منبع در دسترس نیست.");
  }
  if (!staffed) resourceId = null;
  const id = crypto.randomUUID();
  try {
    await sql.query(
      `insert into bookings (id, business_id, customer_id, customer_name, customer_phone, slot_start, slot_end, kind, source, event_type, note, status, service_title, party_size, resource_id, staff_id)
       values ($1,$2,null,null,null,$3,$4,'block','manual',$5,$6,'confirmed',null,1,$7,$7)`,
      [id, data.businessId, data.slotStart, data.slotEnd, eventType, data.note?.trim() || null, resourceId],
    );
  } catch (err) {
    if (isOccupancyConflict(err)) throw new Error("این بازه با نوبت یا بستن دیگری تداخل دارد.");
    throw err;
  }
  await audit(sql, id, userId, "created", null, { eventType, slotStart: data.slotStart, slotEnd: data.slotEnd, resourceId });
  return { id, slotStart: data.slotStart, slotEnd: data.slotEnd, kind: "block" as const, eventType, resourceId };
}

async function performManualAppointment(userId: string, raw: unknown) {
  const data = z
    .object({
      businessId: z.string(),
      slotStart: z.string(),
      slotEnd: z.string().optional(),
      customerName: z.string().min(2).max(80),
      customerPhone: z.string().max(40).optional(),
      serviceTitle: z.string().max(80).optional(),
      note: z.string().max(300).optional(),
      durationMinutes: z.number().int().min(10).max(4320).optional(),
      resourceId: z.string().max(80).optional().nullable(),
    })
    .parse(raw);
  const sql = await getSql();
  const owned = await sql.query<{ id: string; slot_minutes: number; prices: unknown; work_hours: unknown; name: string }>(
    `select id, slot_minutes, prices, work_hours, name from businesses where id = $1 and owner_id = $2`,
    [data.businessId, userId],
  );
  if (!owned[0]) throw new Error("فقط صاحب کسب‌وکار می‌تواند نوبت دستی ثبت کند.");
  const start = new Date(data.slotStart);
  if (Number.isNaN(start.getTime())) throw new Error("ساعت نامعتبر است.");
  const prices = parseJsonField(owned[0].prices as never, [] as PriceItem[]);
  const duration = data.durationMinutes
    ?? serviceDurationMinutes(prices, data.serviceTitle, Number(owned[0].slot_minutes) || 60).minutes;
  const slotEnd = data.slotEnd ?? new Date(start.getTime() + duration * 60000).toISOString();
  if (new Date(slotEnd).getTime() <= start.getTime()) throw new Error("پایان نوبت باید بعد از شروع باشد.");
  const id = crypto.randomUUID();
  const resources = await loadResources(sql, data.businessId);
  const staffed = hasActiveResources(resources);
  let resourceId = data.resourceId?.trim() || null;
  const active = resources.filter((r) => r.active !== false);
  if (staffed && !resourceId && active.length === 1) resourceId = active[0].id;
  if (staffed) {
    if (!resourceId) throw new Error("منبع را انتخاب کنید.");
    if (!resources.some((r) => r.id === resourceId && r.active !== false)) {
      throw new Error("این منبع در دسترس نیست.");
    }
  } else {
    resourceId = null;
  }
  try {
    await sql.query(
      `insert into bookings (id, business_id, customer_id, customer_name, customer_phone, slot_start, slot_end, kind, source, event_type, note, status, service_title, party_size, resource_id, staff_id)
       values ($1,$2,null,$3,$4,$5,$6,'booking','manual','manual',$7,'confirmed',$8,1,$9,$9)`,
      [
        id,
        data.businessId,
        data.customerName.trim(),
        data.customerPhone ? normalizeIranPhone(data.customerPhone) : null,
        data.slotStart,
        slotEnd,
        data.note?.trim() || null,
        data.serviceTitle?.trim() || null,
        resourceId,
      ],
    );
  } catch (err) {
    if (isOccupancyConflict(err)) throw new Error("این بازه با نوبت یا بستن دیگری تداخل دارد.");
    throw err;
  }
  await audit(sql, id, userId, "created", null, { source: "manual", slotStart: data.slotStart, slotEnd, resourceId });
  return { id, slotStart: data.slotStart, slotEnd, source: "manual" as const, resourceId };
}

async function performReschedule(userId: string, raw: unknown) {
  const data = z.object({ id: z.string(), slotStart: z.string(), slotEnd: z.string().optional(), resourceId: z.string().max(80).optional().nullable() }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{
    id: string;
    owner_id: string;
    customer_id: string | null;
    business_id: string;
    slot_start: string;
    slot_end: string | null;
    service_title: string | null;
    kind: string;
    buffer_before: number;
    buffer_after: number;
    work_hours: unknown;
    slot_minutes: number;
    prices: unknown;
    name: string;
    resource_id: string | null;
  }>(
    `select k.id, b.owner_id, k.customer_id, k.business_id, k.slot_start, k.slot_end, k.service_title, k.kind,
            coalesce(k.buffer_before,0) as buffer_before, coalesce(k.buffer_after,0) as buffer_after,
            b.work_hours, b.slot_minutes, b.prices, b.name, k.resource_id
     from bookings k join businesses b on b.id = k.business_id
     where k.id = $1`,
    [data.id],
  );
  const row = rows[0];
  if (!row) throw new Error("رزرو پیدا نشد.");
  if (row.kind === "block") throw new Error("بازهٔ بسته را به‌جای جابجایی بردارید و دوباره ببندید.");
  const isOwner = row.owner_id === userId;
  const isCustomer = row.customer_id === userId;
  if (!isOwner && !isCustomer) throw new Error("دسترسی ندارید.");
  const start = new Date(data.slotStart);
  if (Number.isNaN(start.getTime()) || start.getTime() < Date.now() + 10 * 60000) {
    throw new Error("این ساعت قابل رزرو نیست.");
  }
  rejectCustomerThursday(start.toISOString());
  const prices = parseJsonField(row.prices as never, [] as PriceItem[]);
  const workHours = parseJsonField(row.work_hours as never, [] as WorkHour[]);
  const duration = serviceDurationMinutes(prices, row.service_title, Number(row.slot_minutes) || 60);
  const slotEnd = data.slotEnd ?? new Date(start.getTime() + duration.minutes * 60000).toISOString();
  const specialDays = await loadSpecialDays(sql, row.business_id);
  const resources = await loadResources(sql, row.business_id);
  const staffed = hasActiveResources(resources);
  const resourceId = resolveRescheduleResource(data.resourceId, row.resource_id);
  if (staffed && resourceId && !resources.some((r) => r.id === resourceId)) {
    throw new Error("این منبع در دسترس نیست.");
  }
  const busy = (await loadOccupancy(sql, row.business_id, slotEnd)).filter(
    (b) => Math.abs(new Date(b.start).getTime() - new Date(row.slot_start).getTime()) > 1000,
  );
  const resRow = resourceId ? resources.find((r) => r.id === resourceId) : null;
  const allowed = resRow
    ? slotsForResource(
        { workHours, slotMinutes: Number(row.slot_minutes) || 60 },
        busy,
        resRow,
        staffed,
        DEFAULT_BOOKING_HORIZON_DAYS,
        new Date(),
        duration.minutes,
        { specialDays, bufferBefore: Number(row.buffer_before) || 0, bufferAfter: Number(row.buffer_after) || 0 },
      )
    : buildSlots(
        { workHours, slotMinutes: Number(row.slot_minutes) || 60 },
        filterOccupancy(busy, resourceId, staffed),
        DEFAULT_BOOKING_HORIZON_DAYS,
        new Date(),
        duration.minutes,
        { specialDays, bufferBefore: Number(row.buffer_before) || 0, bufferAfter: Number(row.buffer_after) || 0 },
      );
  if (!allowed.some((s) => Math.abs(new Date(s.iso).getTime() - start.getTime()) < 1000)) {
    throw new Error("این ساعت قابل رزرو نیست.");
  }
  try {
    await sql.query(`update bookings set slot_start = $2, slot_end = $3, resource_id = $4, staff_id = $4 where id = $1`, [
      data.id,
      data.slotStart,
      slotEnd,
      resourceId,
    ]);
    await sql.query(
      `update tattoo_requests
          set proposed_slot_start = $2, proposed_slot_end = $3, updated_at = now()
        where booking_id = $1 and status = 'booked'`,
      [data.id, data.slotStart, slotEnd],
    );
  } catch (err) {
    if (isOccupancyConflict(err)) {
      throw new Error("این زمان همین الان توسط شخص دیگری رزرو شد. زمان‌های آزاد به‌روزرسانی شدند.");
    }
    throw err;
  }
  await audit(sql, data.id, userId, "rescheduled", { slotStart: row.slot_start, slotEnd: row.slot_end }, { slotStart: data.slotStart, slotEnd });
  await notify(sql, row.customer_id, "زمان رزرو تغییر کرد", `نوبت «${row.name}» جابه‌جا شد.`, "booking_rescheduled", {
    bookingId: data.id,
    businessId: row.business_id,
  });
  if (!isOwner) {
    await notify(sql, row.owner_id, "درخواست تغییر زمان", `یک نوبت در «${row.name}» جابه‌جا شد.`, "booking_rescheduled", {
      bookingId: data.id,
      businessId: row.business_id,
    });
  }
  return { ok: true as const, slotStart: data.slotStart, slotEnd };
}

async function performWaitlistJoin(userId: string, raw: unknown) {
  const data = z
    .object({
      businessId: z.string(),
      day: z.string(),
      serviceTitle: z.string().max(80).optional(),
      timeFrom: z.string().optional(),
      timeTo: z.string().optional(),
    })
    .parse(raw);
  const sql = await getSql();
  const vis = await sql.query(`select id from businesses b where b.id = $1 and ${VISIBLE_SQL}`, [data.businessId]);
  if (!vis[0]) throw new Error("این کسب‌وکار در دسترس نیست.");
  const id = crypto.randomUUID();
  await sql.query(
    `insert into waitlist (id, business_id, user_id, service_title, day, time_from, time_to, status)
     values ($1,$2,$3,$4,$5::date,$6,$7,'open')`,
    [id, data.businessId, userId, data.serviceTitle ?? null, data.day, data.timeFrom ?? null, data.timeTo ?? null],
  );
  return { id };
}

async function performNotifications(userId: string) {
  const sql = await getSql();
  const rows = await sql.query<{
    id: string;
    title: string;
    body: string;
    kind: string;
    booking_id: string | null;
    business_id: string | null;
    read_at: string | null;
    created_at: string;
  }>(
    `select id, title, body, kind, booking_id, business_id, read_at, created_at
     from notifications where user_id = $1 order by created_at desc limit 80`,
    [userId],
  );
  return {
    unread: rows.filter((r) => !r.read_at).length,
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      kind: r.kind,
      bookingId: r.booking_id,
      businessId: r.business_id,
      readAt: r.read_at,
      createdAt: r.created_at,
    })),
  };
}

async function performMarkNotificationsRead(userId: string, raw: unknown) {
  const data = z.object({ ids: z.array(z.string()).optional() }).parse(raw ?? {});
  const sql = await getSql();
  if (data.ids?.length) {
    await sql.query(
      `update notifications set read_at = now() where user_id = $1 and id = any($2::text[]) and read_at is null`,
      [userId, data.ids],
    );
  } else {
    await sql.query(`update notifications set read_at = now() where user_id = $1 and read_at is null`, [userId]);
  }
  return { ok: true as const };
}

async function performSpecialHours(userId: string, raw: unknown) {
  const data = z
    .object({
      businessId: z.string(),
      day: z.string(),
      closed: z.boolean(),
      shifts: z.array(z.object({ open: z.string(), close: z.string() })).optional(),
      note: z.string().max(200).optional(),
    })
    .parse(raw);
  const sql = await getSql();
  const owned = await sql.query(`select id from businesses where id = $1 and owner_id = $2`, [data.businessId, userId]);
  if (!owned[0]) throw new Error("دسترسی ندارید.");
  const id = crypto.randomUUID();
  await sql.query(
    `insert into business_special_hours (id, business_id, day, closed, shifts, note)
     values ($1,$2,$3::date,$4,$5::jsonb,$6)
     on conflict (business_id, day) do update set closed = excluded.closed, shifts = excluded.shifts, note = excluded.note`,
    [id, data.businessId, data.day, data.closed, JSON.stringify(data.shifts ?? []), data.note ?? null],
  );
  return { ok: true as const };
}

async function performTodaySummary(userId: string) {
  const sql = await getSql();
  const rows = await sql.query<{
    total: string;
    next_start: string | null;
    cancelled: string;
  }>(
    `select
       count(*) filter (where k.kind = 'booking' and k.status in ('requested','confirmed'))::text as total,
       min(k.slot_start) filter (where k.kind = 'booking' and k.status in ('requested','confirmed') and k.slot_start > now()) as next_start,
       count(*) filter (where k.kind = 'booking' and k.status = 'cancelled' and k.slot_start >= date_trunc('day', timezone('Asia/Tehran', now()) at time zone 'Asia/Tehran'))::text as cancelled
     from bookings k
     join businesses b on b.id = k.business_id
     where b.owner_id = $1
       and k.slot_start >= date_trunc('day', timezone('Asia/Tehran', now()) at time zone 'Asia/Tehran')
       and k.slot_start < date_trunc('day', timezone('Asia/Tehran', now()) at time zone 'Asia/Tehran') + interval '1 day'`,
    [userId],
  );
  return {
    todayCount: Number(rows[0]?.total) || 0,
    nextStart: rows[0]?.next_start ?? null,
    cancelledToday: Number(rows[0]?.cancelled) || 0,
  };
}

async function performCreateBusiness(userId: string, raw: unknown) {
  const data = businessInput.parse(raw);
  const sql = await getSql();
  const id = crypto.randomUUID();
  const hours: WorkHour[] = data.workHours?.length ? data.workHours : DEFAULT_HOURS;
  const prices: PriceItem[] = data.prices?.length ? data.prices : [];
  const level = deriveVerificationLevel(data);
  const evidence = level === "basic" ? { source: "listing_fields", phase: 2 } : {};
  await sql.query(
    `insert into businesses (
      id, owner_id, name, job_title, phone, province, city, address,
      latitude, longitude, category_id, description, instagram, whatsapp, website,
      work_hours, slot_minutes, prices, offer_text, approval_status, is_active,
      verification_level, verification_evidence, ranking_fresh_at
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17,$18::jsonb,$19,'pending', true,
      $20, $21::jsonb, now()
    )`,
    [
      id,
      userId,
      data.name.trim(),
      data.jobTitle?.trim() || null,
      data.phone?.trim() || null,
      data.province,
      data.city,
      data.address?.trim() || null,
      data.latitude,
      data.longitude,
      data.categoryId,
      data.description?.trim() || null,
      data.instagram?.trim() || null,
      data.whatsapp?.trim() || null,
      toWebsiteHref(data.website),
      JSON.stringify(hours),
      data.slotMinutes ?? 60,
      JSON.stringify(prices),
      data.offerText?.trim() || null,
      level,
      JSON.stringify(evidence),
    ],
  );
  return { id };
}

async function performUpdateBusiness(userId: string, raw: unknown) {
  const data = businessInput.extend({ id: z.string() }).parse(raw);
  const sql = await getSql();
  const hours: WorkHour[] = data.workHours?.length ? data.workHours : DEFAULT_HOURS;
  const prices: PriceItem[] = data.prices?.length ? data.prices : [];
  const prev = await sql.query<{
    verification_level: string | null;
    category_id: number;
    prices: PriceItem[] | string;
  }>(`select verification_level, category_id, prices from businesses where id = $1 and owner_id = $2`, [
    data.id,
    userId,
  ]);
  if (!prev[0]) return { ok: true as const };
  const prevPrices = typeof prev[0].prices === "string" ? JSON.parse(prev[0].prices) : prev[0].prices;
  const bump = shouldBumpRankingFresh(
    { categoryId: Number(prev[0].category_id), priceCount: Array.isArray(prevPrices) ? prevPrices.length : 0 },
    { categoryId: data.categoryId, priceCount: prices.length },
  );
  const derived = deriveVerificationLevel(data);
  const level = nextVerificationLevel(
    (prev[0].verification_level as VerificationLevel) || "unverified",
    derived,
  );
  const evidence = level === "basic" ? { source: "listing_fields", phase: 2 } : {};
  await sql.query(
    `update businesses set
      name = $3, job_title = $4, phone = $5, province = $6, city = $7, address = $8,
      latitude = $9, longitude = $10, category_id = $11, description = $12,
      instagram = $13, whatsapp = $14, website = $15, work_hours = $16::jsonb,
      slot_minutes = $17, prices = $18::jsonb, offer_text = $19, updated_at = now(),
      verification_level = $20,
      verification_evidence = case when $20 = verification_level then verification_evidence else $21::jsonb end,
      ranking_fresh_at = case when $22 then now() else coalesce(ranking_fresh_at, created_at) end
     where id = $1 and owner_id = $2`,
    [
      data.id,
      userId,
      data.name.trim(),
      data.jobTitle?.trim() || null,
      data.phone?.trim() || null,
      data.province,
      data.city,
      data.address?.trim() || null,
      data.latitude,
      data.longitude,
      data.categoryId,
      data.description?.trim() || null,
      data.instagram?.trim() || null,
      data.whatsapp?.trim() || null,
      toWebsiteHref(data.website),
      JSON.stringify(hours),
      data.slotMinutes ?? 60,
      JSON.stringify(prices),
      data.offerText?.trim() || null,
      level,
      JSON.stringify(evidence),
      bump,
    ],
  );
  return { ok: true as const };
}

async function performSetActive(userId: string, raw: unknown) {
  const data = z.object({ id: z.string(), isActive: z.boolean() }).parse(raw);
  const sql = await getSql();
  await sql.query(`update businesses set is_active = $3, updated_at = now() where id = $1 and owner_id = $2`, [
    data.id,
    userId,
    data.isActive,
  ]);
  return { ok: true as const };
}

async function performDemoPlan(_userId: string, _raw: unknown) {
  throw new Error("فعال‌سازی اشتراک فقط از مسیر پرداخت انجام می‌شود.");
}

async function performAdminDecide(userId: string, raw: unknown) {
  const data = z.object({ id: z.string(), decision: z.enum(["approved", "rejected"]) }).parse(raw);
  await requireAdmin(userId);
  const sql = await getSql();
  if (data.decision === "approved") {
    await sql.query(
      `update businesses
       set approval_status = 'approved',
           is_active = true,
           trial_started_at = coalesce(trial_started_at, now()),
           trial_ends_at = coalesce(trial_ends_at, now() + interval '7 days'),
           updated_at = now()
       where id = $1`,
      [data.id],
    );
  } else {
    await sql.query(`update businesses set approval_status = 'rejected', updated_at = now() where id = $1`, [data.id]);
  }
  return { ok: true as const };
}

async function performMine(userId: string) {
  const sql = await getSql();
  const rows = await sql.query<BizRow>(
    `select ${BIZ_SELECT}
     from businesses b
     join categories c on c.id = b.category_id
     where b.owner_id = $1
     order by b.created_at desc`,
    [userId],
  );
  return rows.map(mapBusiness);
}

async function performOwnerBookings(userId: string) {
  const sql = await getSql();
  await rememberUnreliableCustomers(sql, userId);
  const actor = await studioActor(userId);
  if (actor?.role === "artist") {
    const rows = await sql.query<BookingRow>(
      `select ${BOOKING_SELECT}
       from bookings k
       join businesses b on b.id = k.business_id
       left join business_resources r on r.id = k.resource_id
       left join tattoo_requests tr on tr.booking_id = k.id
       where k.artist_id = $1
       order by k.slot_start desc`,
      [actor.artistId],
    );
    return annotateUnreliableBookings(userId, rows.map(mapBooking));
  }
  const rows = await sql.query<BookingRow>(
    `select ${BOOKING_SELECT}
     from bookings k
     join businesses b on b.id = k.business_id
     left join business_resources r on r.id = k.resource_id
     left join tattoo_requests tr on tr.booking_id = k.id
     where b.owner_id = $1
     order by k.slot_start desc`,
    [userId],
  );
  return annotateUnreliableBookings(userId, rows.map(mapBooking));
}

async function annotateUnreliableBookings(userId: string, bookings: Booking[]) {
  if (!bookings.length) return bookings;
  try {
    const briefs = await loadCustomerFileBriefs(
      userId,
      bookings.map((row) => row.customerPhone || ""),
      bookings.map((row) => row.customerName || ""),
    );
    return bookings.map((row) => ({
      ...row,
      unreliable: customerIsUnreliable(briefs, row.customerPhone, row.customerName) || row.status === "no_show",
    }));
  } catch {
    return bookings;
  }
}

async function performOwnerStats(userId: string): Promise<OwnerStats> {
  const sql = await getSql();
  const rows = await sql.query<{
    requested: number | string;
    confirmed: number | string;
    done: number | string;
    cancelled: number | string;
    reviews: number | string;
    rating_avg: number | string | null;
  }>(
    `select
       (select count(*) from bookings k join businesses b on b.id = k.business_id where b.owner_id = $1 and k.kind = 'booking' and k.status = 'requested') as requested,
       (select count(*) from bookings k join businesses b on b.id = k.business_id where b.owner_id = $1 and k.kind = 'booking' and k.status = 'confirmed') as confirmed,
       (select count(*) from bookings k join businesses b on b.id = k.business_id where b.owner_id = $1 and k.kind = 'booking' and k.status = 'done') as done,
       (select count(*) from bookings k join businesses b on b.id = k.business_id where b.owner_id = $1 and k.kind = 'booking' and k.status = 'cancelled') as cancelled,
       (select count(*) from reviews r join businesses b2 on b2.id = r.business_id where b2.owner_id = $1) as reviews,
       (select avg(r.rating) from reviews r join businesses b2 on b2.id = r.business_id where b2.owner_id = $1) as rating_avg`,
    [userId],
  );
  const row = rows[0];
  return {
    requested: Number(row?.requested) || 0,
    confirmed: Number(row?.confirmed) || 0,
    done: Number(row?.done) || 0,
    cancelled: Number(row?.cancelled) || 0,
    reviews: Number(row?.reviews) || 0,
    ratingAvg: Number(row?.rating_avg) || 0,
  };
}

async function performMyBookings(userId: string) {
  const sql = await getSql();
  const rows = await sql.query<BookingRow>(
    `select ${BOOKING_SELECT}
     from bookings k
     join businesses b on b.id = k.business_id
     left join business_resources r on r.id = k.resource_id
     left join tattoo_requests tr on tr.booking_id = k.id
     where k.customer_id = $1 and k.kind = 'booking'
     order by k.slot_start desc`,
    [userId],
  );
  return rows.map(mapBooking);
}

async function performAdminList(userId: string) {
  await requireAdmin(userId);
  const sql = await getSql();
  const rows = await sql.query<BizRow>(
    `select ${BIZ_SELECT}
     from businesses b
     join categories c on c.id = b.category_id
     order by
       case when b.approval_status = 'pending' then 0 else 1 end,
       b.created_at desc`,
  );
  return rows.map(mapBusiness);
}

async function performCategories() {
  const sql = await getSql();
  const rows = await sql.query<{
    id: number;
    name: string;
    slug: string;
    icon: string;
    sort_order: number;
  }>("select id, name, slug, icon, sort_order from categories order by sort_order, id");
  return rows.map(mapCategory);
}

async function performBusiness(raw: unknown, viewerId?: string) {
  const data = z.object({ id: z.string() }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<BizRow>(
    `select ${BIZ_SELECT}
     from businesses b
     join categories c on c.id = b.category_id
     where b.id = $1
       and (${VISIBLE_SQL} or b.owner_id = $2)
     limit 1`,
    [data.id, viewerId || ""],
  );
  return rows[0] ? mapBusiness(rows[0]) : null;
}

async function performReviews(raw: unknown) {
  const data = z.object({ businessId: z.string() }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<ReviewRow>(
    `select id, business_id, user_id, author_name, rating, body, owner_reply, owner_reply_at, created_at
     from reviews where business_id = $1 order by created_at desc`,
    [data.businessId],
  );
  return rows.map(mapReview);
}

async function performBusy(raw: unknown) {
  const data = z.object({ businessId: z.string() }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{ slot_start: string; slot_end: string; resource_id: string | null }>(
    `select slot_start, slot_end, resource_id from (
       select (slot_start - make_interval(mins => coalesce(buffer_before, 0))) as slot_start,
              (slot_end + make_interval(mins => coalesce(buffer_after, 0))) as slot_end,
              coalesce(nullif(resource_id, ''), nullif(staff_id, '')) as resource_id
         from bookings
        where business_id = $1 and ${ACTIVE_OCCUPANCY_SQL} and slot_end > now()
       union all
       select slot_start, slot_end, coalesce(nullif(resource_id, ''), nullif(staff_id, ''))
         from booking_holds
        where business_id = $1 and expires_at > now()
     ) x`,
    [data.businessId],
  );
  return rows.map((r) => ({ start: r.slot_start, end: r.slot_end, resourceId: r.resource_id }));
}

async function collapseDuplicateStaff(sql: Sql, businessId: string) {
  const rows = await sql.query<{ id: string; name: string }>(
    `select id, name from business_resources
      where business_id = $1 and kind = 'staff'
      order by sort_order, created_at`,
    [businessId],
  );
  const seen = new Map<string, string>();
  for (const row of rows) {
    const key = row.name.replace(/\s+/g, "").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/‌/g, "");
    const keep = seen.get(key);
    if (!keep) {
      seen.set(key, row.id);
      continue;
    }
    await sql.query(
      `update bookings
          set resource_id = $1,
              staff_id = case when staff_id = $2 then $1 else staff_id end
        where resource_id = $2 or staff_id = $2`,
      [keep, row.id],
    );
    await sql.query(
      `update booking_holds
          set resource_id = $1,
              staff_id = case when staff_id = $2 then $1 else staff_id end
        where resource_id = $2 or staff_id = $2`,
      [keep, row.id],
    );
    await sql.query(`delete from business_resources where id = $1 and business_id = $2`, [row.id, businessId]);
  }
}

async function performListResources(userId: string, raw: unknown) {
  const data = z.object({ businessId: z.string() }).parse(raw);
  const sql = await getSql();
  const owned = await sql.query(`select id from businesses where id = $1 and owner_id = $2`, [data.businessId, userId]);
  if (!owned[0]) return [];
  const shops = await sql.query<{ id: string }>(`select id from businesses where owner_id = $1`, [userId]);
  for (const shop of shops) await collapseDuplicateStaff(sql, shop.id);
  return loadResources(sql, data.businessId);
}

async function performUpsertResource(userId: string, raw: unknown) {
  const data = z
    .object({
      businessId: z.string(),
      id: z.string().optional(),
      name: z.string().trim().min(1).max(80),
      kind: z.enum(["staff", "chair", "room", "equipment"]).optional(),
      color: z.string().max(20).optional().nullable(),
      active: z.boolean().optional(),
    })
    .parse(raw);
  const sql = await getSql();
  const owned = await sql.query(`select id from businesses where id = $1 and owner_id = $2`, [data.businessId, userId]);
  if (!owned[0]) throw new Error("دسترسی ندارید.");
  const id = data.id || crypto.randomUUID();
  const kind = data.kind ?? "staff";
  if (!(RESOURCE_KINDS as readonly string[]).includes(kind)) {
    throw new Error("نوع منبع نامعتبر است.");
  }
  await sql.query(
    `insert into business_resources (id, business_id, kind, name, color, active, capacity)
     values ($1,$2,$3,$4,$5,coalesce($6, true), 1)
     on conflict (id) do update set name = excluded.name, kind = excluded.kind, color = excluded.color,
       active = coalesce($6, business_resources.active), capacity = 1
     where business_resources.business_id = $2`,
    [id, data.businessId, kind, data.name.trim(), data.color ?? null, data.active ?? null],
  );
  return { id, resources: await loadResources(sql, data.businessId) };
}

async function removeRetiredCollaborators(sql: Awaited<ReturnType<typeof getSql>>, userId: string) {
  await sql.query(
    `update bookings set status='cancelled'
      where status in ('requested','confirmed')
        and resource_id in (
          select id from business_resources
           where (name ilike '%مهرداد%' or name ilike '%مهررداد%')
             and business_id in (select id from businesses where owner_id = $1)
        )`,
    [userId],
  );
  await sql.query(
    `delete from business_resources
      where (name ilike '%مهرداد%' or name ilike '%مهررداد%')
        and business_id in (select id from businesses where owner_id = $1)`,
    [userId],
  );
  const shops = await sql.query<{ id: string }>(
    `select id from businesses where owner_id = $1`,
    [userId],
  );
  for (const shop of shops) {
    const named = await sql.query<{ id: string }>(
      `select id from business_resources where business_id = $1 and name ilike '%پیمان%' limit 1`,
      [shop.id],
    );
    if (!named[0]) {
      await sql.query(
        `insert into business_resources (id, business_id, kind, name, active, capacity, sort_order)
         values ($1,$2,'staff',$3,true,1,0)`,
        [crypto.randomUUID(), shop.id, STUDIO_OWNER_STAFF_NAME],
      );
    }
  }
}

async function performDeleteResource(userId: string, raw: unknown) {
  const data = z.object({ businessId: z.string(), id: z.string() }).parse(raw);
  const sql = await getSql();
  const owned = await sql.query(`select id from businesses where id = $1 and owner_id = $2`, [data.businessId, userId]);
  if (!owned[0]) throw new Error("دسترسی ندارید.");
  await sql.query(`delete from business_resources where id = $1 and business_id = $2`, [data.id, data.businessId]);
  return { resources: await loadResources(sql, data.businessId) };
}

function jalaliMonthRange(jy: number, jm: number) {
  const start = jalaliToGregorian(jy, jm, 1);
  const last = jalaliToGregorian(jy, jm, jalaliMonthLength(jy, jm));
  const next = new Date(Date.UTC(last.gy, last.gm - 1, last.gd + 1));
  return {
    start: tehranLocalToIso(start.gy, start.gm, start.gd, 0, 0),
    end: tehranLocalToIso(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), 0, 0),
  };
}

function jalaliYearRange(jy: number) {
  const start = jalaliToGregorian(jy, 1, 1);
  const next = jalaliToGregorian(jy + 1, 1, 1);
  return {
    start: tehranLocalToIso(start.gy, start.gm, start.gd, 0, 0),
    end: tehranLocalToIso(next.gy, next.gm, next.gd, 0, 0),
  };
}

async function performStudioYearContacts(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z
    .object({
      jy: z.number().int(),
      jm: z.number().int().min(1).max(12).optional(),
      start: z.string().optional(),
      end: z.string().optional(),
      mine: z.boolean().optional(),
    })
    .parse(raw);
  const sql = await getSql();
  let range = jalaliYearRange(data.jy);
  if (data.start && data.end) {
    const startMs = Date.parse(data.start);
    const endMs = Date.parse(data.end);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) throw new Error("بازه هفته درست نیست.");
    range = { start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString() };
  } else if (data.jm) {
    range = jalaliMonthRange(data.jy, data.jm);
  }
  const scope = actor.role === "artist" ? "and t.artist_id = $3" : data.mine ? "and t.artist_id is null" : "";
  const params = actor.role === "artist" ? [range.start, range.end, actor.artistId] : [range.start, range.end];
  const rows = await sql.query<{
    customer_name: string;
    customer_phone: string;
    customer_phone_2: string;
    customer_instagram: string;
    placement: string;
    paid_toman: number | string;
    slot_start: string;
  }>(
    `select t.customer_name, t.customer_phone, coalesce(t.customer_phone_2,'') as customer_phone_2,
            coalesce(t.customer_instagram,'') as customer_instagram, coalesce(t.placement,'') as placement,
            case when coalesce(t.artist_message,'') = 'جلسه دوم' or coalesce(t.artist_message,'') ~ '^جلسه [0-9]+ از [0-9]+$' or coalesce(t.is_continuation,false) then 0 else coalesce(t.paid_toman,0) end as paid_toman,
            b.slot_start
       from tattoo_requests t
       join bookings b on b.id = t.booking_id
      where b.status not in ('cancelled')
        and b.kind = 'booking'
        and b.slot_start >= $1 and b.slot_start < $2
        ${scope}
      order by b.slot_start`,
    params,
  );
  const grouped = new Map<string, {
    key: string;
    name: string;
    phone: string;
    phone2: string;
    instagram: string;
    sessions: number;
    paidToman: number;
    placements: string[];
    lastSlot: string;
    file: ReturnType<typeof emptyCustomerFile>;
  }>();
  const countedPaid = new Set<string>();
  for (const row of rows) {
    const phone = contactPhone(row.customer_phone);
    const phone2 = contactPhone(row.customer_phone_2);
    const name = (row.customer_name || "").trim() || "بدون نام";
    const key = phone || phone2 || `name:${name.replace(/\s+/g, " ")}`;
    const current = grouped.get(key) ?? {
      key,
      name,
      phone,
      phone2: "",
      instagram: "",
      sessions: 0,
      paidToman: 0,
      placements: [],
      lastSlot: row.slot_start,
      file: emptyCustomerFile(),
    };
    current.sessions += 1;
    const paidNow = Number(row.paid_toman) || 0;
    const paidKey = `${key}|${paidNow}`;
    if (paidNow > 0 && !countedPaid.has(paidKey)) {
      countedPaid.add(paidKey);
      current.paidToman += paidNow;
    }
    current.name = name;
    current.lastSlot = row.slot_start;
    if (phone) current.phone = phone;
    if (phone2 && phone2 !== current.phone) current.phone2 = phone2;
    const instagram = (row.customer_instagram || "").trim();
    if (instagram) current.instagram = instagram;
    const placement = (row.placement || "").trim();
    if (placement && !current.placements.includes(placement)) current.placements.push(placement);
    grouped.set(key, current);
  }
  await attachCustomerFiles(sql, userId, grouped);
  return [...grouped.values()].sort((a, b) => b.paidToman - a.paidToman || b.sessions - a.sessions || a.name.localeCompare(b.name, "fa"));
}

let inflammationReady = false;

async function ensureInflammationColumn(sql: Awaited<ReturnType<typeof getSql>>) {
  if (inflammationReady) return;
  await sql.query(`alter table studio_customer_files add column if not exists inflammation text not null default ''`);
  inflammationReady = true;
}

function emptyCustomerFile() {
  return {
    skinTone: "",
    inkHold: "",
    fade: "",
    alcohol: "",
    sleepNote: "",
    arrival: "",
    pain: "",
    healing: "",
    inflammation: "",
    notes: "",
    numbing: "",
    bleeding: "",
    sensitivity: "",
    bloodType: "",
    toleranceHours: "",
    hydration: "",
    healedImage: "",
    hasHealedImage: false,
  };
}

async function attachCustomerFiles(
  sql: Awaited<ReturnType<typeof getSql>>,
  userId: string,
  grouped: Map<string, { file: ReturnType<typeof emptyCustomerFile> }>,
) {
  const keys = [...grouped.keys()];
  if (!keys.length) return;
  try {
    await ensureInflammationColumn(sql);
    const files = await sql.query<{
      contact_key: string;
      skin_tone: string;
      ink_hold: string;
      fade: string;
      alcohol: string;
      sleep_note: string;
      arrival: string;
      pain: string;
      healing: string;
      inflammation: string;
      notes: string;
      numbing: string;
      bleeding: string;
      sensitivity: string;
      blood_type: string;
      tolerance_hours: string;
      hydration: string;
      has_healed_image: boolean;
    }>(
      `select contact_key, skin_tone, ink_hold, fade, alcohol, sleep_note, arrival, pain, healing, coalesce(inflammation, '') as inflammation, notes,
              numbing, bleeding, sensitivity, blood_type, tolerance_hours, hydration,
              (healed_image <> '') as has_healed_image
         from studio_customer_files where user_id=$1 and contact_key = any($2::text[])`,
      [userId, keys],
    );
    for (const file of files) {
      const row = grouped.get(file.contact_key);
      if (!row) continue;
      row.file = {
        skinTone: file.skin_tone || "",
        inkHold: file.ink_hold || "",
        fade: file.fade || "",
        alcohol: file.alcohol || "",
        sleepNote: file.sleep_note || "",
        arrival: file.arrival || "",
        pain: file.pain || "",
        healing: file.healing || "",
        inflammation: file.inflammation || "",
        notes: file.notes || "",
        numbing: file.numbing || "",
        bleeding: file.bleeding || "",
        sensitivity: file.sensitivity || "",
        bloodType: file.blood_type || "",
        toleranceHours: file.tolerance_hours || "",
        hydration: file.hydration || "",
        healedImage: "",
        hasHealedImage: Boolean(file.has_healed_image),
      };
    }
  } catch {
    // The file table arrives with the next migration. The contact list still opens.
  }
}

const customerFileSchema = z.object({
  contactKey: z.string().trim().min(2).max(160),
  skinTone: z.string().trim().max(40),
  inkHold: z.string().trim().max(40),
  fade: z.string().trim().max(40),
  alcohol: z.string().trim().max(40),
  sleepNote: z.string().trim().max(160),
  arrival: z.string().trim().max(40),
  pain: z.string().trim().max(40),
  healing: z.string().trim().max(80),
  inflammation: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(1500),
  numbing: z.string().trim().max(40),
  bleeding: z.string().trim().max(40),
  sensitivity: z.string().trim().max(200),
  bloodType: z.string().trim().max(20),
  toleranceHours: z.string().trim().max(40),
  hydration: z.string().trim().max(40),
  healedImage: z.union([z.literal(""), imageDataSchema]).optional(),
});

async function performStudioCustomerFileSummary(userId: string) {
  await requireStudioStaff(userId);
  const sql = await getSql();
  const rows = await sql.query<{
    skin_tone: string;
    ink_hold: string;
    fade: string;
    alcohol: string;
    arrival: string;
    pain: string;
    healing: string;
    numbing: string;
    bleeding: string;
    blood_type: string;
    tolerance_hours: string;
    hydration: string;
    sensitivity: string;
    notes: string;
    has_healed_image: boolean;
  }>(
    `select skin_tone, ink_hold, fade, alcohol, arrival, pain, healing, numbing, bleeding,
            blood_type, tolerance_hours, hydration, sensitivity, notes,
            (healed_image <> '') as has_healed_image
       from studio_customer_files
      where user_id=$1`,
    [userId],
  );
  const samples: FileSample[] = rows.map((row) => ({
    skinTone: row.skin_tone || "",
    inkHold: row.ink_hold || "",
    fade: row.fade || "",
    alcohol: row.alcohol || "",
    arrival: row.arrival || "",
    pain: row.pain || "",
    healing: row.healing || "",
    numbing: row.numbing || "",
    bleeding: row.bleeding || "",
    bloodType: row.blood_type || "",
    toleranceHours: row.tolerance_hours || "",
    hydration: row.hydration || "",
    sensitivity: row.sensitivity || "",
    notes: row.notes || "",
    hasHealedImage: Boolean(row.has_healed_image),
  }));
  return summarizeCustomerFiles(samples);
}

async function performSaveStudioCustomerFile(userId: string, raw: unknown) {
  await requireStudioStaff(userId);
  const data = customerFileSchema.parse(raw);
  const sql = await getSql();
  const updateImage = data.healedImage !== undefined;
  await ensureInflammationColumn(sql);
  await sql.query(
    `insert into studio_customer_files
       (id, user_id, contact_key, skin_tone, ink_hold, fade, alcohol, sleep_note, arrival, pain, healing, notes,
        numbing, bleeding, sensitivity, blood_type, tolerance_hours, hydration, healed_image, inflammation)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$21)
     on conflict (user_id, contact_key) do update set
       skin_tone=excluded.skin_tone, ink_hold=excluded.ink_hold, fade=excluded.fade, alcohol=excluded.alcohol,
       sleep_note=excluded.sleep_note, arrival=excluded.arrival, pain=excluded.pain, healing=excluded.healing,
       notes=excluded.notes, numbing=excluded.numbing, bleeding=excluded.bleeding, sensitivity=excluded.sensitivity,
       blood_type=excluded.blood_type, tolerance_hours=excluded.tolerance_hours, hydration=excluded.hydration,
       inflammation=excluded.inflammation,
       healed_image=case when $20 then excluded.healed_image else studio_customer_files.healed_image end,
       updated_at=now()`,
    [
      crypto.randomUUID(),
      userId,
      data.contactKey,
      data.skinTone,
      data.inkHold,
      data.fade,
      data.alcohol,
      data.sleepNote,
      data.arrival,
      data.pain,
      data.healing,
      data.notes,
      data.numbing,
      data.bleeding,
      data.sensitivity,
      data.bloodType,
      data.toleranceHours,
      data.hydration,
      updateImage ? data.healedImage : "",
      updateImage,
      data.inflammation || "",
    ],
  );
  return { ok: true as const, hasHealedImage: updateImage ? Boolean(data.healedImage) : undefined };
}

async function performStudioCustomerHealedImage(userId: string, raw: unknown) {
  await requireStudioStaff(userId);
  const data = z.object({ contactKey: z.string().trim().min(2).max(160) }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{ healed_image: string }>(
    `select healed_image from studio_customer_files where user_id=$1 and contact_key=$2`,
    [userId, data.contactKey],
  );
  return { image: rows[0]?.healed_image || "" };
}

type CustomerFileBriefRow = {
  contact_key: string;
  skin_tone: string;
  ink_hold: string;
  fade: string;
  alcohol: string;
  sleep_note: string;
  arrival: string;
  pain: string;
  healing: string;
  inflammation?: string;
  notes: string;
  numbing: string;
  bleeding: string;
  sensitivity: string;
  blood_type: string;
  tolerance_hours: string;
  hydration: string;
};

function mapCustomerFileBrief(row: CustomerFileBriefRow) {
  return {
    skinTone: row.skin_tone || "",
    inkHold: row.ink_hold || "",
    fade: row.fade || "",
    alcohol: row.alcohol || "",
    sleepNote: row.sleep_note || "",
    arrival: row.arrival || "",
    pain: row.pain || "",
    healing: row.healing || "",
    inflammation: row.inflammation || "",
    notes: row.notes || "",
    numbing: row.numbing || "",
    bleeding: row.bleeding || "",
    sensitivity: row.sensitivity || "",
    bloodType: row.blood_type || "",
    toleranceHours: row.tolerance_hours || "",
    hydration: row.hydration || "",
  };
}

async function loadCustomerFileBriefs(userId: string, phones: string[], names: string[] = []) {
  const keys = new Set<string>();
  for (const raw of phones) {
    const plain = contactPhone(raw);
    const normalized = normalizeIranPhone(raw || "");
    const canonical = contactPhone(normalized);
    if (plain) keys.add(plain);
    if (canonical) keys.add(canonical);
    if (normalized && normalized !== "09000000000") keys.add(normalized);
  }
  for (const raw of names) {
    const name = raw.replace(/\s+/g, " ").trim();
    if (name) keys.add(`name:${name}`);
  }
  if (!keys.size) return {} as Record<string, ReturnType<typeof mapCustomerFileBrief>>;
  const sql = await getSql();
  await ensureInflammationColumn(sql);
  const rows = await sql.query<CustomerFileBriefRow>(
    `select contact_key, skin_tone, ink_hold, fade, alcohol, sleep_note, arrival, pain, healing, coalesce(inflammation, '') as inflammation, notes,
            numbing, bleeding, sensitivity, blood_type, tolerance_hours, hydration
       from studio_customer_files where user_id=$1 and contact_key = any($2::text[])`,
    [userId, [...keys]],
  );
  const mapped: Record<string, ReturnType<typeof mapCustomerFileBrief>> = {};
  for (const row of rows) {
    const brief = mapCustomerFileBrief(row);
    mapped[row.contact_key] = brief;
    const canonical = contactPhone(normalizeIranPhone(row.contact_key));
    if (canonical) mapped[canonical] = brief;
  }
  return mapped;
}

async function performLookupStudioCustomerFile(userId: string, raw: unknown) {
  await requireStudioStaff(userId);
  const data = z.object({
    phone: z.string().max(40).optional(),
    phone2: z.string().max(40).optional(),
  }).parse(raw);
  const briefs = await loadCustomerFileBriefs(userId, [data.phone || "", data.phone2 || ""]);
  return Object.values(briefs)[0] ?? null;
}

async function performStudioCustomerFileBriefs(userId: string, raw: unknown) {
  await requireStudioStaff(userId);
  const data = z.object({
    phones: z.array(z.string().max(40)).max(800).optional(),
    names: z.array(z.string().max(160)).max(400).optional(),
  }).parse(raw);
  return loadCustomerFileBriefs(userId, data.phones ?? [], data.names ?? []);
}

async function performStudioDesignTimes(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({
    style: z.string().trim().max(80),
    sizeCm: z.string().trim().max(60).optional(),
  }).parse(raw);
  const style = data.style.replace(/\s+/g, " ").trim();
  const size = compactSize(data.sizeCm || "");
  if (style.length < 2 || !size) return { count: 0, typicalMinutes: null as number | null, shortest: null as number | null, longest: null as number | null, samples: [] as { minutes: number; placement: string; factors: string[] }[] };
  const sql = await getSql();
  const scope = actor.role === "artist" ? "and t.artist_id = $3" : "and t.artist_id is null";
  const params = actor.role === "artist" ? [style, size, actor.artistId] : [style, size];
  const rows = await sql.query<{ session_minutes: number | null; placement: string | null; customer_phone: string | null }>(
    `select t.session_minutes, coalesce(t.placement,'') as placement, coalesce(t.customer_phone,'') as customer_phone
       from tattoo_requests t
       join bookings b on b.id = t.booking_id
      where t.status = 'booked'
        and b.status not in ('cancelled')
        and b.kind = 'booking'
        and lower(btrim(t.style)) = lower($1)
        and translate(replace(replace(replace(lower(regexp_replace(btrim(coalesce(t.size_cm,'')), '\\s+', '', 'g')), '×', 'x'), '*', 'x'), 'X', 'x'), '۰۱۲۳۴۵۶۷۸۹', '0123456789') = $2
        and coalesce(t.session_minutes, 0) > 0
        ${scope}
      order by b.slot_start desc
      limit 12`,
    params,
  );
  const briefs = await loadCustomerFileBriefs(userId, rows.map((row) => row.customer_phone || ""));
  const samples = rows.map((row) => {
    const phone = contactPhone(normalizeIranPhone(row.customer_phone || "") || row.customer_phone || "");
    const file = phone ? briefs[phone] : undefined;
    const factors = file
      ? [file.hydration, file.alcohol, file.numbing ? `بی‌حسی: ${file.numbing}` : "", file.inkHold, file.toleranceHours ? `تحمل ${file.toleranceHours}` : ""].filter(Boolean)
      : [];
    return { minutes: Number(row.session_minutes) || 0, placement: row.placement || "", factors };
  });
  const sorted = samples.map((row) => row.minutes).sort((a, b) => a - b);
  return {
    count: samples.length,
    typicalMinutes: sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : null,
    shortest: sorted[0] ?? null,
    longest: sorted[sorted.length - 1] ?? null,
    samples: samples.slice(0, 5),
  };
}

function compactSize(value: string) {
  return value
    .replace(/\s+/g, "")
    .replace(/[×xX*]/g, "x")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .toLowerCase();
}

function phoneTail(raw: string | null | undefined) {
  const phone = contactPhone(raw);
  return phone.length >= 10 ? phone.slice(-10) : "";
}

async function findRepeatDeposit(
  sql: Awaited<ReturnType<typeof getSql>>,
  phone: string | null | undefined,
  phone2: string | null | undefined,
  amount: number,
  exceptRequestId?: string,
) {
  const keys = [...new Set([phoneTail(phone), phoneTail(phone2)].filter(Boolean))];
  if (!keys.length || amount <= 0) return null;
  const rows = await sql.query<{ customer_name: string | null }>(
    `select t.customer_name
       from tattoo_payments p
       join tattoo_requests t on t.id = p.request_id
      where t.status not in ('rejected','cancelled')
        and p.amount_toman = $2
        and t.id <> coalesce($3, '')
        and (
          right(regexp_replace(coalesce(t.customer_phone,''), '\\D', '', 'g'), 10) = any($1::text[])
          or right(regexp_replace(coalesce(t.customer_phone_2,''), '\\D', '', 'g'), 10) = any($1::text[])
        )
      limit 1`,
    [keys, amount, exceptRequestId ?? ""],
  );
  return rows[0] ? { name: (rows[0].customer_name || "").trim() || "همین مشتری" } : null;
}

function repeatDepositMessage(name: string, amount: number) {
  const money = Math.round(amount).toLocaleString("fa-IR");
  return `مبلغ ${money} تومان برای ${name} با همین شماره قبلاً ثبت شده. دوباره حساب نمی‌شود. جلسه را بدون واریزی ذخیره کن.`;
}

function contactPhone(raw: string | null | undefined) {
  const digits = (raw || "").replace(/\D/g, "");
  if (!digits || digits === "09000000000") return "";
  return digits.length > 10 ? `0${digits.slice(-10)}` : digits;
}

function personContactKey(phone?: string | null, phone2?: string | null, name?: string | null) {
  const first = contactPhone(normalizeIranPhone(phone || "") || phone || "");
  if (first) return first;
  const second = contactPhone(normalizeIranPhone(phone2 || "") || phone2 || "");
  if (second) return second;
  const trimmed = (name || "").replace(/\s+/g, " ").trim();
  return trimmed ? `name:${trimmed}` : "";
}

function customerIsUnreliable(
  briefs: Record<string, { arrival: string }>,
  phone?: string | null,
  name?: string | null,
) {
  const key = personContactKey(phone, null, null);
  if (key && briefs[key]?.arrival === UNRELIABLE_ARRIVAL) return true;
  const tail = (key || "").replace(/\D/g, "").slice(-10);
  if (tail.length === 10) {
    for (const [stored, brief] of Object.entries(briefs)) {
      if (stored.replace(/\D/g, "").slice(-10) === tail && brief.arrival === UNRELIABLE_ARRIVAL) return true;
    }
  }
  const trimmed = (name || "").replace(/\s+/g, " ").trim();
  return Boolean(trimmed && briefs[`name:${trimmed}`]?.arrival === UNRELIABLE_ARRIVAL);
}

async function markCustomerUnreliable(
  sql: Awaited<ReturnType<typeof getSql>>,
  userId: string,
  phone?: string | null,
  phone2?: string | null,
  name?: string | null,
  force = true,
) {
  const key = personContactKey(phone, phone2, name);
  if (!key) return;
  await ensureInflammationColumn(sql);
  await sql.query(
    `insert into studio_customer_files (id, user_id, contact_key, arrival)
     values ($1,$2,$3,$4)
     on conflict (user_id, contact_key) do update set
       arrival = case when $5 then excluded.arrival when studio_customer_files.arrival = '' then excluded.arrival else studio_customer_files.arrival end,
       updated_at = now()`,
    [crypto.randomUUID(), userId, key, UNRELIABLE_ARRIVAL, force],
  );
}

const rememberedUnreliable = new Set<string>();

async function rememberUnreliableCustomers(sql: Awaited<ReturnType<typeof getSql>>, userId: string) {
  if (rememberedUnreliable.has(userId)) return;
  rememberedUnreliable.add(userId);
  try {
    const visits = await sql.query<{ customer_name: string | null; customer_phone: string | null; customer_phone_2: string | null }>(
      `select k.customer_name, k.customer_phone, t.customer_phone_2
         from bookings k
         join businesses b on b.id = k.business_id
         left join tattoo_requests t on t.booking_id = k.id
        where k.status = 'no_show' and k.kind = 'booking' and b.owner_id = $1
        limit 300`,
      [userId],
    );
    const waiting = await sql.query<{ customer_name: string | null; customer_phone: string | null; customer_phone_2: string | null }>(
      `select customer_name, customer_phone, customer_phone_2
         from studio_fill_ins
        where owner_id = $1 and coalesce(missed_count, 0) > 0
        limit 300`,
      [userId],
    );
    const keys = [...new Set(
      [...visits, ...waiting]
        .map((person) => personContactKey(person.customer_phone, person.customer_phone_2, person.customer_name))
        .filter(Boolean),
    )];
    if (!keys.length) return;
    await ensureInflammationColumn(sql);
    await sql.query(
      `insert into studio_customer_files (id, user_id, contact_key, arrival)
       select id, $1, contact_key, $2
         from unnest($3::text[], $4::text[]) as incoming(id, contact_key)
       on conflict (user_id, contact_key) do update set
         arrival = case when studio_customer_files.arrival = '' then excluded.arrival else studio_customer_files.arrival end,
         updated_at = now()`,
      [userId, UNRELIABLE_ARRIVAL, keys.map(() => crypto.randomUUID()), keys],
    );
  } catch {
    rememberedUnreliable.delete(userId);
  }
}

let paidReconciled = false;

async function reconcilePaidFromPayments(sql: Awaited<ReturnType<typeof getSql>>) {
  if (paidReconciled) return;
  paidReconciled = true;
  try {
    await sql.query(
      `update tattoo_requests t
          set paid_toman = s.total,
              settled = s.total >= coalesce(t.price_min_toman, 0) and coalesce(t.price_min_toman, 0) > 0,
              updated_at = now()
         from (
           select request_id, sum(amount_toman)::int as total
             from tattoo_payments
            group by request_id
         ) s
        where t.id = s.request_id
          and s.total > coalesce(t.paid_toman, 0)`,
    );
  } catch {
    paidReconciled = false;
  }
}

function studioSearchNeedle(raw: string) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[أإآ]/g, "ا")
    .replace(/[ۀة]/g, "ه")
    .replace(/[%_\\]/g, "");
}

const studioSearchSql = `translate(replace(lower(coalesce(%COL%, '')), ' ', ''), 'يككۀةأإآ۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', 'یککههااا01234567890123456789')`;

async function performStudioMonthJobs(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z
    .object({
      jy: z.number().int().optional(),
      jm: z.number().int().min(1).max(12).optional(),
      mine: z.boolean().optional(),
      start: z.string().optional(),
      end: z.string().optional(),
      q: z.string().trim().max(80).optional(),
    })
    .parse(raw);
  const sql = await getSql();
  await ensureSessionColumns(sql);
  await rememberUnreliableCustomers(sql, userId);
  await reconcilePaidFromPayments(sql);
  const queryText = studioSearchNeedle(data.q || "");
  const searching = queryText.length >= 2;
  let range: { start: string; end: string } | null = null;
  if (!searching) {
    if (data.start && data.end) {
      const startMs = Date.parse(data.start);
      const endMs = Date.parse(data.end);
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) throw new Error("بازه هفته درست نیست.");
      range = { start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString() };
    } else if (data.jy && data.jm) {
      range = jalaliMonthRange(data.jy, data.jm);
    } else {
      throw new Error("ماه یا هفته را مشخص کن.");
    }
  }
  const scope = searching
    ? actor.role === "artist"
      ? "and artist_id = $2"
      : data.mine
        ? `and (
            artist_id is null
            or not exists (
              select 1 from studio_artists a
               where a.id = tattoo_requests.artist_id and a.deal = 'own' and a.active = true
            )
          )`
        : ""
    : actor.role === "artist"
      ? "and artist_id = $3"
      : data.mine
        ? `and (
            artist_id is null
            or not exists (
              select 1 from studio_artists a
               where a.id = tattoo_requests.artist_id and a.deal = 'own' and a.active = true
            )
          )`
        : "";
  const params = searching
    ? actor.role === "artist"
      ? [queryText, actor.artistId]
      : [queryText]
    : actor.role === "artist"
      ? [range!.start, range!.end, actor.artistId]
      : [range!.start, range!.end];
  if (!searching && range) {
    await sql.query(
      `update bookings b
          set slot_start = t.proposed_slot_start,
              slot_end = coalesce(t.proposed_slot_end, b.slot_end, t.proposed_slot_start + interval '3 hours')
         from tattoo_requests t
        where t.booking_id = b.id
          and t.status = 'booked'
          and t.proposed_slot_start is not null
          and b.status <> 'cancelled'
          and (b.slot_start at time zone 'Asia/Tehran')::date
              is distinct from (t.proposed_slot_start at time zone 'Asia/Tehran')::date
          and t.proposed_slot_start >= $1
          and t.proposed_slot_start < $2`,
      [range.start, range.end],
    );
  }
  const nameSql = studioSearchSql.replace("%COL%", "customer_name");
  const phoneSql = studioSearchSql.replace("%COL%", "customer_phone");
  const phone2Sql = studioSearchSql.replace("%COL%", "customer_phone_2");
  const instagramSql = studioSearchSql.replace("%COL%", "customer_instagram");
  const where = searching
    ? `and (
        ${nameSql} like '%' || $1 || '%'
        or ${phoneSql} like '%' || $1 || '%'
        or ${phone2Sql} like '%' || $1 || '%'
        or ${instagramSql} like '%' || $1 || '%'
      )`
    : `and (
        (proposed_slot_start >= $1 and proposed_slot_start < $2)
        or (
          proposed_slot_start is null
          and booking_id in (
            select id from bookings
             where status not in ('cancelled')
               and kind = 'booking'
               and slot_start >= $1 and slot_start < $2
          )
        )
      )`;
  const rows = await sql.query<TattooRequestRow>(
    `${tattooRequestListSelect}
      where status = 'booked'
      ${where}
      ${scope}
      order by coalesce(proposed_slot_start, created_at)
      limit 300`,
    params,
  );
  const mapped = await mapTattooRequestRows(sql, rows);
  const files = await filesForJobs(sql, userId, mapped);
  let consentIds = new Set<string>();
  if (mapped.length) {
    try {
      await ensureJobConsentColumn(sql);
      const flags = await sql.query<{ id: string }>(
        `select id from tattoo_requests where id = any($1::text[]) and coalesce(consent_image, '') <> ''`,
        [mapped.map((job) => job.id)],
      );
      consentIds = new Set(flags.map((row) => row.id));
    } catch {
      consentIds = new Set();
    }
  }
  return mapped.map((job, index) => ({ ...job, customerFile: files[index], hasConsentImage: consentIds.has(job.id) }));
}

async function filesForJobs(
  sql: Awaited<ReturnType<typeof getSql>>,
  userId: string,
  jobs: { customerName: string; customerPhone: string; customerPhone2: string }[],
) {
  if (!jobs.length) return [] as Array<ReturnType<typeof mapCustomerFileBrief> | null>;
  try {
    await ensureInflammationColumn(sql);
    const stored = await sql.query<CustomerFileBriefRow>(
      `select contact_key, skin_tone, ink_hold, fade, alcohol, sleep_note, arrival, pain, healing, coalesce(inflammation, '') as inflammation, notes,
              numbing, bleeding, sensitivity, blood_type, tolerance_hours, hydration
         from studio_customer_files where user_id=$1`,
      [userId],
    );
    return jobs.map((job) => {
      const tails = new Set([phoneTail(job.customerPhone), phoneTail(job.customerPhone2)].filter(Boolean));
      const name = job.customerName.replace(/\s+/g, " ").trim();
      const hit = stored.find((file) => {
        const tail = phoneTail(file.contact_key);
        if (tail && tails.has(tail)) return true;
        const savedName = file.contact_key.startsWith("name:") ? file.contact_key.slice(5).trim() : "";
        if (!name || !savedName) return false;
        return name === savedName || name.includes(savedName) || savedName.includes(name);
      });
      return hit ? mapCustomerFileBrief(hit) : null;
    });
  } catch {
    return jobs.map(() => null);
  }
}

const expenseCategoryIds = STUDIO_EXPENSE_CATEGORIES.map((row) => row.id) as [StudioExpenseCategory, ...StudioExpenseCategory[]];

function mapStudioExpense(row: {
  id: string;
  category: string;
  title: string;
  amount_toman: number | string;
  month_jy: number;
  month_jm: number;
  recurring: boolean;
  note: string | null;
  created_at: string;
}) {
  return {
    id: row.id,
    category: row.category as StudioExpenseCategory,
    title: row.title,
    amountToman: Number(row.amount_toman) || 0,
    monthJy: row.month_jy,
    monthJm: row.month_jm,
    recurring: Boolean(row.recurring),
    note: row.note || "",
    createdAt: row.created_at,
  };
}

let expenseCadenceReady = false;

async function ensureExpenseCadence(sql: Awaited<ReturnType<typeof getSql>>) {
  if (expenseCadenceReady) return;
  await sql.query(`alter table studio_expense_templates add column if not exists cadence text not null default 'month'`);
  expenseCadenceReady = true;
}

async function applyStudioExpenseTemplates(
  sql: Awaited<ReturnType<typeof getSql>>,
  userId: string,
  jy: number,
  jm: number,
) {
  await ensureExpenseCadence(sql);
  const templates = await sql.query<{
    category: string;
    title: string;
    amount_toman: number | string;
    cadence: string | null;
  }>(
    `select category, title, amount_toman, coalesce(cadence, 'month') as cadence
       from studio_expense_templates where user_id=$1 and active=true`,
    [userId],
  );
  if (!templates.length) return;
  const clock = tehranClock();
  const today = gregorianToJalali(clock.y, clock.m, clock.day);
  const existing = await sql.query<{ id: string; category: string; title: string; note: string | null }>(
    `select id, category, title, note from studio_expenses where user_id=$1 and month_jy=$2 and month_jm=$3`,
    [userId, jy, jm],
  );
  const have = new Map(existing.map((row) => [`${row.category}\0${row.title}`, row]));
  for (const template of templates) {
    const key = `${template.category}\0${template.title}`;
    const per = Number(template.amount_toman) || 0;
    if (template.cadence === "day") {
      const days = countedDailyDays({ jy, jm }, today, jalaliMonthLength(jy, jm));
      if (days < 1 || per < 1) continue;
      const note = dailyExpenseNote(per, days);
      const found = have.get(key);
      if (found) {
        await sql.query(
          `update studio_expenses set amount_toman=$2, note=$3, recurring=true where id=$1 and user_id=$4`,
          [found.id, per * days, note, userId],
        );
      } else {
        await sql.query(
          `insert into studio_expenses (id, user_id, category, title, amount_toman, month_jy, month_jm, recurring, note)
           values ($1,$2,$3,$4,$5,$6,$7,true,$8)`,
          [crypto.randomUUID(), userId, template.category, template.title, per * days, jy, jm, note],
        );
      }
      continue;
    }
    if (have.has(key)) continue;
    await sql.query(
      `insert into studio_expenses (id, user_id, category, title, amount_toman, month_jy, month_jm, recurring)
       values ($1,$2,$3,$4,$5,$6,$7,true)`,
      [crypto.randomUUID(), userId, template.category, template.title, per, jy, jm],
    );
  }
}

function financeWho(phone: string | null | undefined, phone2: string | null | undefined, name: string | null | undefined) {
  const tail = (raw: string | null | undefined) => {
    const digits = (raw || "").replace(/\D/g, "");
    if (digits.length < 10 || digits.endsWith("9000000000")) return "";
    return digits.slice(-10);
  };
  return tail(phone) || tail(phone2) || normalizeLedgerName(name || "") || "بدون نام";
}

async function loadOpenReceivable(sql: Awaited<ReturnType<typeof getSql>>, actor: { role: string; artistId: string | null }, start: string, end: string) {
  const artist = actor.role === "artist";
  const scope = artist
    ? "and t.artist_id = $1"
    : "and not exists (select 1 from studio_artists a where a.id = t.artist_id and a.deal = 'own')";
  const params = artist ? [actor.artistId] : [];
  const rows = await sql.query<{
    customer_name: string | null;
    customer_phone: string | null;
    customer_phone_2: string | null;
    style: string;
    placement: string;
    price_min_toman: number | string;
    paid_toman: number | string;
    is_continuation: boolean;
    artist_message: string;
    carry_closed: boolean;
    slot_start: string | null;
  }>(
    `select t.customer_name, t.customer_phone, coalesce(t.customer_phone_2,'') as customer_phone_2,
            coalesce(t.style,'') as style, coalesce(t.placement,'') as placement,
            coalesce(t.price_min_toman,0) as price_min_toman, coalesce(t.paid_toman,0) as paid_toman,
            coalesce(t.is_continuation,false) as is_continuation, coalesce(t.artist_message,'') as artist_message,
            coalesce(t.carry_closed,false) as carry_closed,
            coalesce(b.slot_start, t.proposed_slot_start) as slot_start
       from tattoo_requests t
       left join bookings b on b.id = t.booking_id and b.status not in ('cancelled') and b.kind = 'booking'
      where t.status not in ('rejected','cancelled')
        ${scope}`,
    params,
  );
  const startMs = Date.parse(start);
  const endMs = Date.parse(end);
  const jobs: Array<ReceivableJob & { name: string; phone: string; phone2: string }> = rows.map((row) => {
    const slotMs = row.slot_start ? Date.parse(row.slot_start) : NaN;
    return {
      who: financeWho(row.customer_phone, row.customer_phone_2, row.customer_name),
      name: row.customer_name || "",
      phone: row.customer_phone || "",
      phone2: row.customer_phone_2 || "",
      style: row.style,
      placement: row.placement,
      price: Number(row.price_min_toman) || 0,
      paid: Number(row.paid_toman) || 0,
      continuation: Boolean(row.is_continuation),
      followUp: isSessionFollowUp(row.artist_message),
      closed: Boolean(row.carry_closed),
      inMonth: Number.isFinite(slotMs) && slotMs >= startMs && slotMs < endMs,
    };
  });
  return { month: openReceivable(jobs, true), all: openReceivable(jobs, false), jobs };
}

async function performStudioMonthFinance(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({ jy: z.number().int(), jm: z.number().int().min(1).max(12) }).parse(raw);
  const sql = await getSql();
  const range = jalaliMonthRange(data.jy, data.jm);
  await applyStudioExpenseTemplates(sql, userId, data.jy, data.jm);
  const paymentScope = actor.role === "artist"
    ? "and r.artist_id = $3"
    : "and not exists (select 1 from studio_artists a where a.id = r.artist_id and a.deal = 'own')";
  const paymentParams = actor.role === "artist" ? [range.start, range.end, actor.artistId] : [range.start, range.end];
  const [payments, receivable, expenses] = await Promise.all([
    sql.query<{
      id: string;
      request_id: string;
      amount_toman: number | string;
      note: string | null;
      created_at: string;
      customer_name: string;
      customer_phone: string | null;
      customer_phone_2: string | null;
      style: string;
      placement: string;
    }>(
      `select p.id, p.request_id, p.amount_toman, p.note, p.created_at,
              r.customer_name, r.customer_phone, coalesce(r.customer_phone_2,'') as customer_phone_2,
              r.style, r.placement
         from tattoo_payments p
         join tattoo_requests r on r.id = p.request_id
        where p.created_at >= $1 and p.created_at < $2
          ${paymentScope}
        order by p.created_at`,
      paymentParams,
    ),
    loadOpenReceivable(sql, actor, range.start, range.end),
    sql.query<{
      id: string;
      category: string;
      title: string;
      amount_toman: number | string;
      month_jy: number;
      month_jm: number;
      recurring: boolean;
      note: string | null;
      created_at: string;
    }>(
      `select id, category, title, amount_toman, month_jy, month_jm, recurring, note, created_at
         from studio_expenses
        where user_id=$1 and month_jy=$2 and month_jm=$3
        order by created_at`,
      [userId, data.jy, data.jm],
    ),
  ]);
  const mappedExpenses = expenses.map(mapStudioExpense);
  const mappedPayments = payments.map((row) => ({
    id: row.id,
    amountToman: Number(row.amount_toman) || 0,
    note: row.note,
    createdAt: row.created_at,
    customerName: row.customer_name,
    style: row.style,
    placement: row.placement,
  })).reverse();
  const paid = mappedPayments.reduce((sum, row) => sum + row.amountToman, 0);
  const customers = monthCustomerLines(
    receivable.jobs,
    payments.map((row) => ({
      who: financeWho(row.customer_phone, row.customer_phone_2, row.customer_name),
      amount: Number(row.amount_toman) || 0,
      name: row.customer_name,
    })),
  );
  const warnings = samePersonWarnings(receivable.jobs);
  return {
    payments: mappedPayments,
    expenses: mappedExpenses,
    customers,
    warnings,
    summary: studioMonthSummary(paid, receivable.month, receivable.all, mappedExpenses),
  };
}

async function performStudioYearChart(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({ jy: z.number().int().min(1300).max(1600) }).parse(raw);
  const sql = await getSql();
  const clock = tehranClock();
  const today = gregorianToJalali(clock.y, clock.m, clock.day);
  const lastMonth = data.jy < today.jy ? 12 : data.jy === today.jy ? today.jm : 0;
  for (let jm = 1; jm <= lastMonth; jm += 1) {
    await applyStudioExpenseTemplates(sql, userId, data.jy, jm);
  }
  const range = jalaliYearRange(data.jy);
  const paymentScope = actor.role === "artist"
    ? "and r.artist_id = $3"
    : "and not exists (select 1 from studio_artists a where a.id = r.artist_id and a.deal = 'own')";
  const paymentParams = actor.role === "artist" ? [range.start, range.end, actor.artistId] : [range.start, range.end];
  const [payments, expenses] = await Promise.all([
    sql.query<{ amount_toman: number | string; created_at: string }>(
      `select p.amount_toman, p.created_at
         from tattoo_payments p
         join tattoo_requests r on r.id = p.request_id
        where p.created_at >= $1 and p.created_at < $2
          ${paymentScope}`,
      paymentParams,
    ),
    sql.query<{ month_jm: number; total: number | string }>(
      `select month_jm, coalesce(sum(amount_toman), 0) as total
         from studio_expenses
        where user_id=$1 and month_jy=$2
        group by month_jm`,
      [userId, data.jy],
    ),
  ]);
  const income = new Array<number>(12).fill(0);
  for (const row of payments) {
    const clockRow = tehranClock(new Date(row.created_at));
    const jalali = gregorianToJalali(clockRow.y, clockRow.m, clockRow.day);
    if (jalali.jy !== data.jy || jalali.jm < 1 || jalali.jm > 12) continue;
    income[jalali.jm - 1] += Number(row.amount_toman) || 0;
  }
  const spent = new Array<number>(12).fill(0);
  for (const row of expenses) {
    const index = Number(row.month_jm) - 1;
    if (index >= 0 && index < 12) spent[index] = Number(row.total) || 0;
  }
  return {
    jy: data.jy,
    months: income.map((paid, index) => ({ jm: index + 1, income: paid, expense: spent[index] })),
  };
}

async function performAddStudioExpense(userId: string, raw: unknown) {
  await requireStudioStaff(userId);
  const data = z.object({
    category: z.enum(expenseCategoryIds),
    title: z.string().trim().min(2).max(80),
    amountToman: z.number().int().min(1).max(2_000_000_000),
    jy: z.number().int(),
    jm: z.number().int().min(1).max(12),
    recurring: z.boolean().optional(),
    cadence: z.enum(["once", "month", "day"]).optional(),
    note: z.string().trim().max(200).optional(),
  }).parse(raw);
  const cadence = data.cadence ?? (data.recurring ? "month" : "once");
  const sql = await getSql();
  await ensureExpenseCadence(sql);
  const clock = tehranClock();
  const today = gregorianToJalali(clock.y, clock.m, clock.day);
  const days = cadence === "day" ? countedDailyDays({ jy: data.jy, jm: data.jm }, today, jalaliMonthLength(data.jy, data.jm)) : 0;
  const storedAmount = cadence === "day" ? data.amountToman * Math.max(days, 1) : data.amountToman;
  const note = cadence === "day" ? dailyExpenseNote(data.amountToman, Math.max(days, 0)) : data.note || null;
  const id = crypto.randomUUID();
  if (cadence !== "day" || days > 0) {
    await sql.query(
      `insert into studio_expenses (id, user_id, category, title, amount_toman, month_jy, month_jm, recurring, note)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id, userId, data.category, data.title, storedAmount, data.jy, data.jm, cadence !== "once", note],
    );
  }
  if (cadence !== "once") {
    await sql.query(
      `insert into studio_expense_templates (id, user_id, category, title, amount_toman, active, cadence)
       values ($1,$2,$3,$4,$5,true,$6)
       on conflict (user_id, category, title) do update set amount_toman=excluded.amount_toman, active=true, cadence=excluded.cadence`,
      [crypto.randomUUID(), userId, data.category, data.title, data.amountToman, cadence],
    );
  }
  return { id, days };
}

async function performDeleteStudioExpense(userId: string, raw: unknown) {
  await requireStudioStaff(userId);
  const data = z.object({
    id: z.string(),
    stopRecurring: z.boolean().optional(),
  }).parse(raw);
  const sql = await getSql();
  const row = await sql.query<{ category: string; title: string }>(
    `delete from studio_expenses where id=$1 and user_id=$2 returning category, title`,
    [data.id, userId],
  );
  if (!row[0]) throw new Error("هزینه پیدا نشد.");
  if (data.stopRecurring) {
    await sql.query(
      `update studio_expense_templates set active=false where user_id=$1 and category=$2 and title=$3`,
      [userId, row[0].category, row[0].title],
    );
  }
  return { ok: true as const };
}

async function performUpdateStudioExpense(userId: string, raw: unknown) {
  await requireStudioStaff(userId);
  const data = z.object({
    id: z.string().min(1),
    title: z.string().trim().min(2).max(80),
    amountToman: z.number().int().min(1).max(2_000_000_000),
  }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{ category: string; title: string; note: string | null; recurring: boolean }>(
    `select category, title, note, recurring from studio_expenses where id=$1 and user_id=$2`,
    [data.id, userId],
  );
  const current = rows[0];
  if (!current) throw new Error("هزینه پیدا نشد.");
  const daily = readDailyExpense(current.note);
  const stored = daily ? data.amountToman * Math.max(daily.days, 1) : data.amountToman;
  const note = daily ? dailyExpenseNote(data.amountToman, daily.days) : current.note;
  await sql.query(
    `update studio_expenses set title=$2, amount_toman=$3, note=$4 where id=$1 and user_id=$5`,
    [data.id, data.title, stored, note, userId],
  );
  if (current.recurring) {
    await sql.query(
      `update studio_expense_templates set title=$4, amount_toman=$5
        where user_id=$1 and category=$2 and title=$3`,
      [userId, current.category, current.title, data.title, data.amountToman],
    );
  }
  return { ok: true as const };
}

async function performDeleteStudioPayment(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({ id: z.string().min(1) }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{
    id: string;
    request_id: string;
    artist_id: string | null;
    price_min_toman: number | null;
    booking_id: string | null;
  }>(
    `select p.id, p.request_id, r.artist_id, r.price_min_toman, r.booking_id
       from tattoo_payments p
       join tattoo_requests r on r.id = p.request_id
      where p.id=$1`,
    [data.id],
  );
  if (!rows[0]) throw new Error("واریز پیدا نشد.");
  assertOwnArtistJob(actor, rows[0].artist_id);
  await sql.query(`delete from tattoo_payments where id=$1`, [data.id]);
  const summed = await sql.query<{ total: number | string }>(
    `select coalesce(sum(amount_toman), 0) as total from tattoo_payments where request_id=$1`,
    [rows[0].request_id],
  );
  const paid = Number(summed[0]?.total) || 0;
  const settled = tattooBalance(rows[0].price_min_toman, paid).settled;
  await sql.query(
    `update tattoo_requests set paid_toman=$2, settled=$3, updated_at=now() where id=$1`,
    [rows[0].request_id, paid, settled],
  );
  if (rows[0].booking_id) {
    await sql.query(`update bookings set finance_status=$2 where id=$1`, [
      rows[0].booking_id,
      settled ? "fully_paid" : paid > 0 ? "deposit_paid" : "awaiting_payment",
    ]);
  }
  return { ok: true as const };
}

async function performUpdateStudioPayment(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({
    id: z.string().min(1),
    amountToman: z.coerce.number().int().min(1).max(2_000_000_000),
    note: z.string().trim().max(200).optional(),
  }).parse(raw);
  const sql = await getSql();
  const rows = await sql.query<{
    id: string;
    request_id: string;
    artist_id: string | null;
    price_min_toman: number | null;
    booking_id: string | null;
  }>(
    `select p.id, p.request_id, r.artist_id, r.price_min_toman, r.booking_id
       from tattoo_payments p
       join tattoo_requests r on r.id = p.request_id
      where p.id=$1`,
    [data.id],
  );
  if (!rows[0]) throw new Error("واریز پیدا نشد.");
  assertOwnArtistJob(actor, rows[0].artist_id);
  await sql.query(`update tattoo_payments set amount_toman=$2, note=case when $4 then $3 else note end where id=$1`, [
    data.id,
    data.amountToman,
    data.note ?? "",
    data.note !== undefined,
  ]);
  const summed = await sql.query<{ total: number | string }>(
    `select coalesce(sum(amount_toman), 0) as total from tattoo_payments where request_id=$1`,
    [rows[0].request_id],
  );
  const paid = Number(summed[0]?.total) || 0;
  const settled = tattooBalance(rows[0].price_min_toman, paid).settled;
  await sql.query(
    `update tattoo_requests set paid_toman=$2, settled=$3, updated_at=now() where id=$1`,
    [rows[0].request_id, paid, settled],
  );
  if (rows[0].booking_id) {
    await sql.query(`update bookings set finance_status=$2 where id=$1`, [
      rows[0].booking_id,
      settled ? "fully_paid" : "deposit_paid",
    ]);
  }
  return { ok: true as const };
}

// RADAR Research: owner-only pairing code for one phone. HMAC-signed, nothing stored in the DB.
async function performRadarResearchPairToken(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  if (actor.role !== "owner") throw new Error("کد اتصال رادار فقط برای صاحب استودیو است.");
  const secret = tokenSecret();
  if (!secret) throw new Error("تحقیق رادار روی سرور هنوز راه‌اندازی نشده است.");
  const device = typeof (raw as { device?: unknown })?.device === "string" ? (raw as { device: string }).device : "phone";
  const { token, payload } = issueResearchToken(secret, device);
  return { token, id: payload.jti, device: payload.dev, expiresAt: new Date(payload.exp * 1000).toISOString() };
}

// RADAR Research access (Google login list): owner-only; reads/writes ONLY the new radar_research_access table.
async function performRadarAccessList(userId: string) {
  const actor = await requireStudioStaff(userId);
  if (actor.role !== "owner") throw new Error("فقط صاحب استودیو.");
  const { listAccess } = await import("./radar-research/access");
  return { people: await listAccess(await getSql()) };
}

async function performRadarAccessSet(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  if (actor.role !== "owner") throw new Error("فقط صاحب استودیو.");
  const body = (raw && typeof raw === "object" ? raw : {}) as { id?: unknown; status?: unknown; dailyLimit?: unknown };
  const id = typeof body.id === "string" ? body.id.slice(0, 40) : "";
  const status = body.status === "approved" || body.status === "blocked" || body.status === "pending" ? body.status : null;
  if (!id || !status) throw new Error("درخواست نامعتبر است.");
  const n = body.dailyLimit === null || body.dailyLimit === "" || body.dailyLimit === undefined ? null : Math.round(Number(body.dailyLimit));
  if (n !== null && (!Number.isFinite(n) || n < 0 || n > 500)) throw new Error("سقف روزانه باید بین ۰ تا ۵۰۰ باشد.");
  const { setAccess } = await import("./radar-research/access");
  const row = await setAccess(await getSql(), id, status, n);
  if (!row) throw new Error("پیدا نشد.");
  return row;
}

// RADAR finance file: owner-only, read-only (SELECT only, no template materialization), no customer data.
async function performRadarFinanceExport(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  // Authorization happens BEFORE any data query; nothing from the request body selects whose data is read.
  if (actor.role !== "owner") throw new Error("خروجی رادار فقط برای صاحب استودیو فعال است.");
  const body = (raw && typeof raw === "object" ? raw : {}) as { from?: unknown; to?: unknown };
  const from = parseRadarDay(body.from);
  const to = parseRadarDay(body.to);
  if (from && to && from > to) throw new Error("ابتدای بازه بعد از انتهای آن است.");
  const sql = await getSql();
  return exportRadarFinance(sql, userId, { from, to });
}

async function performStudioPocketExport(userId: string, options: { full?: boolean } = {}) {
  const actor = await requireStudioStaff(userId);
  // Pocket server sync is owner-email only (Peyman). Collaborating artists stay offline-only here.
  // Authorization happens BEFORE any data query; nothing from the request body is trusted.
  if (actor.role !== "owner") {
    throw new Error("بارگذاری از سرور فقط برای صاحب استودیو با ایمیل ثبت‌شده فعال است.");
  }
  const sql = await getSql();
  const bookings = await exportPocketBookings(sql);
  if (!options.full) return { schemaVersion: 2, bookings };
  // Each section is independent: one failing section is reported, never a silent empty/zero section.
  let training: Awaited<ReturnType<typeof exportPocketTrainees>> | null = null;
  let trainingError: string | undefined;
  try {
    training = await exportPocketTrainees(sql, userId);
  } catch (error) {
    console.error("[pocket-export] trainees", error);
    trainingError = "خطا در خواندن هنرجوهای سایت";
  }
  let finance: Awaited<ReturnType<typeof exportPocketFinance>> | null = null;
  let financeError: string | undefined;
  try {
    const clock = tehranClock();
    const today = gregorianToJalali(clock.y, clock.m, clock.day);
    const range = jalaliMonthRange(today.jy, today.jm);
    // Same as opening the site's money tab for this month: materialize recurring expense templates.
    await applyStudioExpenseTemplates(sql, userId, today.jy, today.jm);
    const receivable = await loadOpenReceivable(sql, actor, range.start, range.end);
    finance = await exportPocketFinance(sql, userId, { month: receivable.month, all: receivable.all });
  } catch (error) {
    console.error("[pocket-export] finance", error);
    financeError = "خطا در خواندن صندوق سایت";
  }
  // Referral club: same requireAdmin gate as the site's club panel; read-only SELECTs, never the referred friends.
  let referralClub: Awaited<ReturnType<typeof exportPocketReferrals>> | null = null;
  let referralError: string | undefined;
  try {
    await requireAdmin(userId);
    referralClub = await exportPocketReferrals(sql);
  } catch (error) {
    console.error("[pocket-export] referrals", error);
    referralError = "خطا در خواندن باشگاه مشتریان سایت";
  }
  // Identity flags come only from the verified session + server-side role checks, never from the payload.
  const email = normalizeOwnerEmail(await studioEmailOf(sql, userId));
  let appStats: unknown = null;
  let canViewAppStats = false;
  try {
    const analytics = await import("@/lib/server/app-analytics");
    appStats = await analytics.performAppAnalyticsReport(userId, requireAdmin);
    canViewAppStats = true;
  } catch {
    canViewAppStats = false;
    appStats = null;
  }
  return {
    schemaVersion: 2,
    account: { isOwner: true, canViewAppStats, accountEmail: email },
    ...(training ?? {}),
    ...(trainingError ? { trainingError } : {}),
    finance,
    ...(financeError ? { financeError } : {}),
    appStats,
    referralClub,
    ...(referralError ? { referralError } : {}),
    bookings,
  };
}

/** Design photos for exported jobs, a few per call (owner only, read-only; same gate as the export). */
async function performStudioPocketPhotos(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  if (actor.role !== "owner") {
    throw new Error("بارگذاری از سرور فقط برای صاحب استودیو با ایمیل ثبت‌شده فعال است.");
  }
  const data = z
    .object({ ids: z.array(z.string().regex(/^[A-Za-z0-9_.:-]{1,100}$/)).min(1).max(POCKET_PHOTO_MAX_IDS) })
    .parse(raw);
  const sql = await getSql();
  return exportPocketPhotos(sql, data.ids);
}

/**
 * Lightweight role probe for the Pocket app. Flags derive ONLY from the verified session user id
 * (studioActor + requireAdmin + app-analytics owner check); the request payload is ignored.
 * Non-owners get all-false flags and no owner data.
 */
async function performStudioPocketAccess(userId: string) {
  const sql = await getSql();
  const email = normalizeOwnerEmail(await studioEmailOf(sql, userId));
  const actor = await studioActor(userId);
  let isOwner = false;
  if (actor?.role === "owner") {
    try {
      await requireAdmin(userId);
      isOwner = true;
    } catch {
      isOwner = false;
    }
  }
  let appStats: unknown = null;
  let canViewAppStats = false;
  if (isOwner) {
    try {
      const analytics = await import("@/lib/server/app-analytics");
      appStats = await analytics.performAppAnalyticsReport(userId, requireAdmin);
      canViewAppStats = true;
    } catch {
      canViewAppStats = false;
      appStats = null;
    }
  }
  return { account: { isOwner, canViewAppStats, accountEmail: email }, appStats: canViewAppStats ? appStats : null };
}

async function performStudioPocketImport(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  if (actor.role !== "owner") {
    throw new Error("بارگذاری از سرور فقط برای صاحب استودیو با ایمیل ثبت‌شده فعال است.");
  }
  const data = z.object({
    rows: z.array(z.object({
      id: z.string().max(80),
      serverId: z.string().max(80).nullable().optional(),
      day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      time: z.string().max(8).optional(),
      name: z.string().trim().min(2).max(80),
      phone: z.string().max(40).optional(),
      style: z.string().max(80).optional(),
      placement: z.string().max(120).optional(),
      size: z.string().max(60).optional(),
      price: z.string().max(24).optional(),
      deposit: z.string().max(24).optional(),
      sessions: z.string().max(8).optional(),
      note: z.string().max(500).optional(),
      color: z.string().max(40).optional(),
      needle: z.string().max(40).optional(),
    })).max(400),
  }).parse(raw);
  const sql = await getSql();
  const current = await performStudioPocketExport(userId);
  const occupied = new Set(current.bookings.map((row) => row.day));
  const known = new Set(current.bookings.map((row) => row.serverId));
  const businessId = await ensureStudioShop(sql, userId);
  const used = new Map<string, Set<number>>();
  const linked: { id: string; serverId: string }[] = [];
  const errors: string[] = [];
  let created = 0;
  let skippedDay = 0;
  let skippedKnown = 0;
  for (const row of data.rows) {
    if (row.serverId && known.has(row.serverId)) {
      skippedKnown += 1;
      continue;
    }
    if (occupied.has(row.day)) {
      skippedDay += 1;
      continue;
    }
    try {
      const serverId = await insertPocketBooking(sql, actor, userId, businessId, row, used);
      created += 1;
      linked.push({ id: row.id, serverId });
    } catch (error) {
      const message = error instanceof Error ? error.message : "ثبت نشد";
      if (errors.length < 6) errors.push(`${row.name}: ${message}`);
    }
  }
  return { created, skippedDay, skippedKnown, linked, errors };
}

async function insertPocketBooking(
  sql: Awaited<ReturnType<typeof getSql>>,
  actor: Awaited<ReturnType<typeof requireStudioStaff>>,
  userId: string,
  businessId: string,
  row: {
    day: string;
    time?: string;
    name: string;
    phone?: string;
    style?: string;
    placement?: string;
    size?: string;
    price?: string;
    deposit?: string;
    sessions?: string;
    note?: string;
    color?: string;
    needle?: string;
  },
  used: Map<string, Set<number>>,
) {
  const [jy, jm, jd] = row.day.split("-").map(Number);
  const gregorian = jalaliToGregorian(jy, jm, jd);
  const match = /^(\d{1,2}):(\d{2})/.exec(row.time || "");
  let minutes = match ? Math.min(23, Number(match[1])) * 60 + Math.min(59, Number(match[2])) : 11 * 60;
  const taken = used.get(row.day) || new Set<number>();
  while (taken.has(minutes) && minutes < 23 * 60) minutes += 180;
  taken.add(minutes);
  used.set(row.day, taken);
  const start = tehranLocalToIso(gregorian.gy, gregorian.gm, gregorian.gd, Math.floor(minutes / 60), minutes % 60);
  const end = new Date(Date.parse(start) + 180 * 60000).toISOString();
  const price = Math.min(2_000_000_000, Math.max(0, Number(String(row.price || "").replace(/\D/g, "")) || 0));
  const paid = Math.min(price || 2_000_000_000, Math.max(0, Number(String(row.deposit || "").replace(/\D/g, "")) || 0));
  const sessions = Math.min(20, Math.max(1, Number(String(row.sessions || "").replace(/\D/g, "")) || 1));
  let phone: string | null = null;
  if (row.phone?.trim()) {
    const normalized = normalizeIranPhone(row.phone);
    if (isIranMobile(normalized)) phone = normalized;
  }
  if (!phone) throw new Error("شماره موبایل معتبر نیست و منتقل نشد");
  const style = (row.style || "").trim().length >= 2 ? row.style!.trim() : "طرح";
  const placement = (row.placement || "").trim().length >= 2 ? row.placement!.trim() : "بدن";
  const idea = [row.note, row.color ? `رنگ ${row.color}` : "", row.needle ? `سوزن ${row.needle}` : ""].filter(Boolean).join("\n") || null;
  const settled = price > 0 && paid >= price;
  const bookingId = crypto.randomUUID();
  const requestId = crypto.randomUUID();
  const paymentId = crypto.randomUUID();
  let tracking = makeTattooTrackingCode();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await sql.query(
        `with book as (
           insert into bookings (id, business_id, customer_id, customer_name, customer_phone, slot_start, slot_end, kind, source, event_type, note, status, service_title, party_size, resource_id, staff_id, finance_status, artist_id)
           values ($1,$2,null,$3,$4,$5,$6,'booking','manual','manual',$7,'confirmed',$8,1,null,null,$9,$10)
           returning id
         ),
         req as (
           insert into tattoo_requests
             (id, tracking_code, customer_id, business_id, booking_id, customer_name, customer_phone, request_type, style, idea, placement,
              size_cm, status, price_min_toman, session_minutes, session_count, deposit_toman, artist_message,
              payment_status, proposed_slot_start, proposed_slot_end, paid_toman, settled, reference_images, artist_id, is_continuation)
           select $11,$12,$13,$2,book.id,$3,$4,'new',$8,$14,$15,$16,'booked',$17,180,$18,$19,$20,'approved',$5,$6,$19,$21,'[]'::jsonb,$10,false
           from book
           returning id
         )
         insert into tattoo_payments (id, request_id, amount_toman, note)
         select $22, req.id, $19, 'واریز منتقل‌شده از تقویم گوشی' from req where $19 > 0`,
        [
          bookingId,
          businessId,
          row.name.trim(),
          phone,
          start,
          end,
          idea,
          style,
          settled ? "fully_paid" : paid > 0 ? "deposit_paid" : "no_payment_required",
          actor.artistId,
          requestId,
          tracking,
          userId,
          idea,
          placement,
          (row.size || "").trim() || "نامشخص",
          price,
          sessions,
          paid,
          "انتقال از تقویم گوشی",
          settled,
          paymentId,
        ],
      );
      return requestId;
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (attempt < 3 && /unique|duplicate/i.test(message)) {
        tracking = makeTattooTrackingCode();
        continue;
      }
      throw error;
    }
  }
  throw new Error("ثبت نشد");
}

async function performUpdateStudioJob(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({
    id: z.string(),
    customerName: z.string().trim().min(2).max(80).optional(),
    customerPhone: z.string().trim().max(40).optional(),
    customerPhone2: z.string().trim().max(40).optional().nullable(),
    customerInstagram: z.string().trim().max(80).optional().nullable(),
    style: z.string().trim().min(2).max(80).optional(),
    idea: z.string().trim().max(1500).optional(),
    placement: z.string().trim().min(2).max(120).optional(),
    sizeCm: z.string().trim().max(60).optional(),
    priceMinToman: z.number().int().min(0).max(2_000_000_000).optional(),
    settled: z.boolean().optional(),
    referenceImages: z.array(imageDataSchema).max(3).optional(),
    consentImage: z.union([z.literal(""), imageDataSchema]).optional(),
    designQuotes: z.array(z.object({
      priceToman: z.number().int().min(0).max(2_000_000_000).optional(),
      sizeCm: z.string().trim().max(60).optional(),
    })).max(3).optional(),
    slotStart: z.string().optional(),
    sessionMinutes: z.number().int().min(10).max(4320).optional(),
    exchangeDay: z.boolean().optional(),
  }).parse(raw);
  const sql = await getSql();
  const current = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [data.id]);
  if (!current[0]) throw new Error("کار پیدا نشد.");
  assertOwnArtistJob(actor, current[0].artist_id);
  const price = data.priceMinToman ?? current[0].price_min_toman;
  const settled = data.settled ?? tattooBalance(price, current[0].paid_toman).settled;
  let phone: string | null = null;
  if (data.customerPhone?.trim()) {
    phone = normalizeIranPhone(data.customerPhone);
    if (!isIranMobile(phone)) throw new Error("شماره موبایل معتبر نیست.");
  }
  let phone2: string | null | undefined = data.customerPhone2 === undefined ? undefined : null;
  if (data.customerPhone2?.trim()) {
    phone2 = normalizeIranPhone(data.customerPhone2);
    if (!isIranMobile(phone2)) throw new Error("شماره موبایل دوم معتبر نیست.");
  }
  const instagram =
    data.customerInstagram === undefined ? undefined : normalizeInstagramHandle(data.customerInstagram) || null;
  await sql.query(
    `update tattoo_requests set
       customer_name=coalesce($2, customer_name),
       customer_phone=coalesce($3, customer_phone),
       customer_phone_2=case when $11 then $4 else customer_phone_2 end,
       style=coalesce($5, style),
       idea=coalesce($6, idea),
       placement=coalesce($7, placement),
       size_cm=coalesce($8, size_cm),
       price_min_toman=coalesce($9, price_min_toman),
       settled=$10,
       reference_images=coalesce($12::jsonb, reference_images),
       design_quotes=case when $15::jsonb is null then design_quotes else $15::jsonb end,
       customer_instagram=case when $13 then $14 else customer_instagram end,
       updated_at=now()
     where id=$1`,
    [
      data.id,
      data.customerName ?? null,
      phone,
      phone2 === undefined ? null : phone2,
      data.style ?? null,
      data.idea ?? null,
      data.placement ?? null,
      data.sizeCm ?? null,
      data.priceMinToman ?? null,
      settled,
      data.customerPhone2 !== undefined,
      data.referenceImages ? JSON.stringify(data.referenceImages) : null,
      data.customerInstagram !== undefined,
      instagram ?? null,
      data.designQuotes
        ? JSON.stringify(
            (data.referenceImages || []).map((_, index) => ({
              priceToman: data.designQuotes?.[index]?.priceToman || 0,
              sizeCm: data.designQuotes?.[index]?.sizeCm?.trim() || "",
            })),
          )
        : null,
    ],
  );
  if (data.consentImage !== undefined) {
    await ensureJobConsentColumn(sql);
    await sql.query(`update tattoo_requests set consent_image = nullif($2, ''), updated_at = now() where id = $1`, [
      data.id,
      data.consentImage,
    ]);
  }
  if (data.slotStart) {
    if (!current[0].business_id) throw new Error("این کار به استودیو وصل نیست.");
    const start = new Date(data.slotStart);
    if (Number.isNaN(start.getTime())) throw new Error("زمان نامعتبر است.");
    rejectCustomerThursday(start.toISOString());
    const minutes = data.sessionMinutes ?? current[0].session_minutes ?? 180;
    const end = new Date(start.getTime() + minutes * 60000);
    const seat = current[0].booking_id
      ? await sql.query<{ resource_id: string | null }>("select resource_id from bookings where id=$1", [current[0].booking_id])
      : [];
    const clash = await findStudioClash(
      sql,
      current[0].business_id,
      start.toISOString(),
      end.toISOString(),
      current[0].booking_id,
      seat[0]?.resource_id ?? null,
      panelClashScope(actor),
    );
    if (clash) {
      const ownDay = current[0].proposed_slot_start ? tehranDayKey(new Date(current[0].proposed_slot_start)) : "";
      const otherDay = tehranDayKey(new Date(clash.slot_start));
      if (data.exchangeDay && clash.kind !== "block" && clash.id && ownDay && ownDay !== otherDay) {
        return performSwapStudioJobs(userId, { id: data.id, otherBookingId: clash.id });
      }
      throw new Error(studioClashMessage(clash));
    }
    const taken = await dayAlreadyTaken(sql, start.toISOString(), current[0].booking_id, panelClashScope(actor));
    if (taken) throw new Error(`این روز را ${taken.customer_name || "یک مشتری"} گرفته، حتی برای یک ساعت. روز دیگری را انتخاب کن.`);
    await sql.query(
      `update tattoo_requests
          set proposed_slot_start=$2, proposed_slot_end=$3, session_minutes=$4, updated_at=now()
        where id=$1`,
      [data.id, start.toISOString(), end.toISOString(), minutes],
    );
    if (current[0].booking_id) {
      await sql.query(
        `update bookings set slot_start=$2, slot_end=$3 where id=$1 and status <> 'cancelled'`,
        [current[0].booking_id, start.toISOString(), end.toISOString()],
      );
    }
    await notify(
      sql,
      current[0].customer_id,
      "زمان نوبت تاتو تغییر کرد",
      "زمان جدید را در بررسی وضعیت ببینید.",
      "tattoo_rescheduled",
      { bookingId: current[0].booking_id ?? undefined, businessId: current[0].business_id ?? undefined },
    );
  } else if (data.sessionMinutes) {
    const minutes = data.sessionMinutes;
    const startIso = current[0].proposed_slot_start;
    const start = startIso ? new Date(startIso) : null;
    if (start && !Number.isNaN(start.getTime()) && current[0].booking_id && current[0].business_id) {
      const end = new Date(start.getTime() + minutes * 60000);
      const seat = await sql.query<{ resource_id: string | null }>("select resource_id from bookings where id=$1", [current[0].booking_id]);
      const clash = await findStudioClash(
        sql,
        current[0].business_id,
        start.toISOString(),
        end.toISOString(),
        current[0].booking_id,
        seat[0]?.resource_id ?? null,
      );
      if (clash) throw new Error(studioClashMessage(clash));
      await sql.query(
        `update tattoo_requests set session_minutes=$2, proposed_slot_end=$3, updated_at=now() where id=$1`,
        [data.id, minutes, end.toISOString()],
      );
      await sql.query(
        `update bookings set slot_end=$2 where id=$1 and status in ('requested','confirmed')`,
        [current[0].booking_id, end.toISOString()],
      );
    } else {
      await sql.query(`update tattoo_requests set session_minutes=$2, updated_at=now() where id=$1`, [data.id, minutes]);
    }
  }
  const rows = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [data.id]);
  const mapped = await mapTattooRequestRows(sql, rows);
  return mapped[0];
}

function slotMinutes(start: string | null, end: string | null, fallback: number | null) {
  const from = start ? Date.parse(start) : NaN;
  const to = end ? Date.parse(end) : NaN;
  if (Number.isFinite(from) && Number.isFinite(to) && to > from) return Math.max(10, Math.round((to - from) / 60000));
  return fallback && fallback >= 10 ? fallback : 180;
}

async function performSwapStudioJobs(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({ id: z.string(), otherBookingId: z.string() }).parse(raw);
  const sql = await getSql();
  const mine = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [data.id]);
  const other = await sql.query<TattooRequestRow>(
    `${tattooRequestSelect} where booking_id=$1 and status='booked' order by created_at desc limit 1`,
    [data.otherBookingId],
  );
  const left = mine[0];
  const right = other[0];
  if (!left || !right) throw new Error("یکی از این دو نوبت پیدا نشد.");
  if (left.id === right.id) throw new Error("یک نوبت را نمی‌شود با خودش جابه‌جا کرد.");
  assertOwnArtistJob(actor, left.artist_id);
  assertOwnArtistJob(actor, right.artist_id);
  if (!left.booking_id || !right.booking_id || !left.business_id || left.business_id !== right.business_id) {
    throw new Error("این دو نوبت به یک تقویم وصل نیستند.");
  }
  const leftStart = left.proposed_slot_start;
  const rightStart = right.proposed_slot_start;
  if (!leftStart || !rightStart) throw new Error("یکی از این دو نوبت تاریخ ندارد.");
  const next = swapDaySlots(leftStart, slotMinutes(leftStart, left.proposed_slot_end, left.session_minutes), rightStart, slotMinutes(rightStart, right.proposed_slot_end, right.session_minutes));
  if (!next) throw new Error("هر دو نوبت در یک روز هستند. برای جابه‌جایی باید دو روز مختلف باشند.");
  rejectCustomerThursday(next.a.start);
  rejectCustomerThursday(next.b.start);
  const scope = panelClashScope(actor);
  const leftSeat = await sql.query<{ resource_id: string | null }>("select resource_id from bookings where id=$1", [left.booking_id]);
  const rightSeat = await sql.query<{ resource_id: string | null }>("select resource_id from bookings where id=$1", [right.booking_id]);
  const clashLeft = await findStudioClash(sql, left.business_id, next.a.start, next.a.end, left.booking_id, leftSeat[0]?.resource_id ?? null, scope);
  if (clashLeft && clashLeft.id !== right.booking_id) throw new Error(studioClashMessage(clashLeft));
  const clashRight = await findStudioClash(sql, left.business_id, next.b.start, next.b.end, right.booking_id, rightSeat[0]?.resource_id ?? null, scope);
  if (clashRight && clashRight.id !== left.booking_id) throw new Error(studioClashMessage(clashRight));
  await sql.query(`update bookings set status='cancelled' where id in ($1,$2)`, [left.booking_id, right.booking_id]);
  try {
    await sql.query(
      `update bookings
          set slot_start = case id when $1 then $2::timestamptz else $4::timestamptz end,
              slot_end = case id when $1 then $3::timestamptz else $5::timestamptz end
        where id in ($1,$6)`,
      [left.booking_id, next.a.start, next.a.end, next.b.start, next.b.end, right.booking_id],
    );
    await sql.query(`update bookings set status='confirmed' where id in ($1,$2)`, [left.booking_id, right.booking_id]);
  } catch (error) {
    await sql.query(
      `update bookings
          set status='confirmed',
              slot_start = case id when $1 then $2::timestamptz else $4::timestamptz end,
              slot_end = case id when $1 then $3::timestamptz else $5::timestamptz end
        where id in ($1,$6)`,
      [left.booking_id, leftStart, left.proposed_slot_end, rightStart, right.proposed_slot_end, right.booking_id],
    );
    if (isOccupancyConflict(error)) throw new Error("این جابه‌جایی با نوبت دیگری تداخل دارد.");
    throw error;
  }
  await sql.query(
    `update tattoo_requests
        set proposed_slot_start = case id when $1 then $3::timestamptz else $5::timestamptz end,
            proposed_slot_end = case id when $1 then $4::timestamptz else $6::timestamptz end,
            updated_at = now()
      where id in ($1,$2)`,
    [left.id, right.id, next.a.start, next.a.end, next.b.start, next.b.end],
  );
  return { ok: true as const, leftName: left.customer_name, rightName: right.customer_name };
}

async function performCancelStudioJob(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({ id: z.string() }).parse(raw);
  const sql = await getSql();
  const current = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [data.id]);
  if (!current[0]) throw new Error("کار پیدا نشد.");
  assertOwnArtistJob(actor, current[0].artist_id);
  if (current[0].booking_id) {
    await sql.query(`update bookings set status='cancelled' where id=$1`, [current[0].booking_id]);
  }
  const message = "نوبت لغو شد. برای زمان تازه با استودیو هماهنگ کنید.";
  await sql.query(
    `update tattoo_requests
        set status='rejected', payment_status='not_required', booking_id=null,
            proposed_slot_start=null, proposed_slot_end=null,
            artist_message=$2, message_seen_at=null, updated_at=now()
      where id=$1`,
    [data.id, message],
  );
  await notify(
    sql,
    current[0].customer_id,
    "نوبت تاتو لغو شد",
    message,
    "tattoo_cancelled",
    { businessId: current[0].business_id ?? undefined },
  );
  await syncReferralRequest(sql, data.id);
  return { ok: true as const };
}

async function performAddStudioPayment(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({
    requestId: z.string(),
    amountToman: z.coerce.number().int().min(1).max(2_000_000_000),
    note: z.string().trim().max(200).optional(),
  }).parse(raw);
  const sql = await getSql();
  const current = await sql.query<{
    id: string;
    paid_toman: number | null;
    price_min_toman: number | null;
    booking_id: string | null;
    artist_id: string | null;
    artist_message: string | null;
    customer_phone: string | null;
    customer_phone_2: string | null;
    opened_at: string;
  }>(
    `select id, coalesce(paid_toman,0) as paid_toman, price_min_toman, booking_id, artist_id,
            coalesce(artist_message,'') as artist_message, customer_phone, customer_phone_2,
            coalesce(created_at, proposed_slot_start, now()) as opened_at
       from tattoo_requests where id=$1`,
    [data.requestId],
  );
  if (!current[0]) throw new Error("کار پیدا نشد.");
  assertOwnArtistJob(actor, current[0].artist_id);
  let target = current[0];
  if (isSessionFollowUp(current[0].artist_message)) {
    const tail = phoneTail(current[0].customer_phone) || phoneTail(current[0].customer_phone_2);
    if (tail) {
      const primary = await sql.query<typeof current[0]>(
        `select id, coalesce(paid_toman,0) as paid_toman, price_min_toman, booking_id, artist_id,
                coalesce(artist_message,'') as artist_message, customer_phone, customer_phone_2,
                coalesce(created_at, proposed_slot_start, now()) as opened_at
           from tattoo_requests
          where status = 'booked'
            and id <> $1
            and not (coalesce(artist_message,'') = 'جلسه دوم' or coalesce(artist_message,'') ~ '^جلسه [0-9]+ از [0-9]+$')
            and coalesce(is_continuation, false) = false
            and coalesce(carry_closed, false) = false
            and (
              right(regexp_replace(coalesce(customer_phone,''), '\\D', '', 'g'), 10) = $2
              or right(regexp_replace(coalesce(customer_phone_2,''), '\\D', '', 'g'), 10) = $2
            )
          order by coalesce(price_min_toman,0) desc
          limit 1`,
        [data.requestId, tail],
      );
      if (primary[0]) target = primary[0];
    }
  }
  await sql.query(
    `create table if not exists tattoo_payments (
       id text primary key,
       request_id text not null references tattoo_requests(id) on delete cascade,
       amount_toman int not null check (amount_toman > 0),
       note text,
       created_at timestamptz not null default now()
     )`,
  );
  const summed = await sql.query<{ total: number | string }>(
    `select coalesce(sum(amount_toman), 0) as total from tattoo_payments where request_id=$1`,
    [target.id],
  );
  const ledger = Number(summed[0]?.total) || 0;
  const recorded = Number(target.paid_toman) || 0;
  const plan = paymentPlan(recorded, ledger, data.amountToman);
  for (const row of plan.inserts) {
    await sql.query(
      `insert into tattoo_payments (id, request_id, amount_toman, note, created_at) values ($1,$2,$3,$4,$5)`,
      [
        crypto.randomUUID(),
        target.id,
        row.amount,
        row.note === "واریز" ? data.note?.trim() || "واریز بعدی" : row.note,
        row.note === "واریز قبلی" ? target.opened_at : new Date().toISOString(),
      ],
    );
  }
  const paid = plan.paid;
  const settled = tattooBalance(target.price_min_toman, paid).settled;
  await sql.query(`update tattoo_requests set paid_toman=$2, settled=$3, updated_at=now() where id=$1`, [target.id, paid, settled]);
  if (target.id !== current[0].id) {
    await sql.query(`update tattoo_requests set paid_toman=$2, updated_at=now() where id=$1`, [current[0].id, paid]);
  }
  if (target.booking_id) {
    await sql.query(`update bookings set finance_status=$2 where id=$1`, [target.booking_id, settled ? "fully_paid" : "deposit_paid"]);
  }
  const rows = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [data.requestId]);
  const mapped = await mapTattooRequestRows(sql, rows);
  return mapped[0];
}

async function customerCarry(
  sql: Awaited<ReturnType<typeof getSql>>,
  actor: { role: string; artistId: string | null },
  phone: string | null | undefined,
  phone2: string | null | undefined,
) {
  const keys = [phone, phone2]
    .map((value) => contactPhone(normalizeIranPhone(value || "") || value || ""))
    .filter((value) => value.length >= 10)
    .map((value) => value.slice(-10));
  const unique = [...new Set(keys)];
  if (!unique.length) return { price: 0, paid: 0, remaining: 0, settled: false, sessions: 0 };
  const scope = actor.role === "artist" ? "and artist_id = $2" : "and artist_id is null";
  const params = actor.role === "artist" ? [unique, actor.artistId] : [unique];
  const rows = await sql.query<{
    customer_name: string | null;
    style: string | null;
    placement: string | null;
    price_min_toman: number | string | null;
    paid_toman: number | string | null;
    is_continuation: boolean | null;
    artist_message: string | null;
    carry_closed: boolean | null;
  }>(
    `select customer_name, coalesce(style,'') as style, coalesce(placement,'') as placement,
            coalesce(price_min_toman,0) as price_min_toman, coalesce(paid_toman,0) as paid_toman,
            coalesce(is_continuation,false) as is_continuation, coalesce(artist_message,'') as artist_message,
            coalesce(carry_closed,false) as carry_closed
       from tattoo_requests
      where status = 'booked'
        and (
          right(regexp_replace(customer_phone, '\\D', '', 'g'), 10) = any($1::text[])
          or right(regexp_replace(coalesce(customer_phone_2,''), '\\D', '', 'g'), 10) = any($1::text[])
        )
        ${scope}`,
    params,
  );
  const jobs: ReceivableJob[] = rows.map((row) => ({
    who: unique[0] || "",
    style: row.style || "",
    placement: row.placement || "",
    price: Number(row.price_min_toman) || 0,
    paid: Number(row.paid_toman) || 0,
    continuation: Boolean(row.is_continuation),
    followUp: isSessionFollowUp(row.artist_message),
    closed: Boolean(row.carry_closed),
    inMonth: true,
  }));
  const totals = accountTotals(jobs);
  return { ...totals, sessions: rows.length };
}

async function performStudioContinuationBalance(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({
    phone: z.string().max(40).optional(),
    phone2: z.string().max(40).optional(),
  }).parse(raw);
  const sql = await getSql();
  return customerCarry(sql, actor, data.phone, data.phone2);
}

async function performCreateStudioJob(userId: string, raw: unknown) {
  const data = z.object({
    businessId: z.string().optional(),
    customerName: z.string().trim().min(2).max(80),
    customerPhone: z.string().trim().max(40).optional(),
    customerPhone2: z.string().trim().max(40).optional(),
    customerInstagram: z.string().trim().max(80).optional(),
    style: z.string().trim().min(2).max(80),
    idea: z.string().trim().max(1500).optional(),
    placement: z.string().trim().min(2).max(120),
    sizeCm: z.string().trim().max(60).optional(),
    priceMinToman: z.number().int().min(0).max(2_000_000_000),
    paidToman: z.number().int().min(0).max(2_000_000_000).optional(),
    sessionMinutes: z.number().int().min(10).max(4320).optional(),
    slotStart: z.string(),
    resourceId: z.string().max(80).optional().nullable(),
    referenceImages: z.array(imageDataSchema).max(3).default([]),
    consentImage: z.union([z.literal(""), imageDataSchema]).optional(),
    designQuotes: z.array(z.object({
      priceToman: z.number().int().min(0).max(2_000_000_000).optional(),
      sizeCm: z.string().trim().max(60).optional(),
    })).max(3).optional(),
    continuation: z.boolean().optional(),
    fillInId: z.string().max(80).optional(),
  }).parse(raw);
  const sql = await getSql();
  const actor = await requireStudioStaff(userId);
  const businessId =
    actor.role === "artist"
      ? await ensureStudioShop(sql, actor.ownerUserId)
      : data.businessId || (await ensureStudioShop(sql, userId));
  if (actor.role === "owner") {
    const owned = await sql.query<{ id: string }>("select id from businesses where id=$1 and owner_id=$2", [businessId, userId]);
    if (!owned[0]) throw new Error("کسب‌وکار انتخاب‌شده متعلق به شما نیست.");
  }
  const start = new Date(data.slotStart);
  if (Number.isNaN(start.getTime())) throw new Error("زمان نامعتبر است.");
  rejectCustomerThursday(start.toISOString());
  const minutes = data.sessionMinutes ?? 180;
  const slotEnd = new Date(start.getTime() + minutes * 60000).toISOString();
  const resources = await loadResources(sql, businessId);
  const staffed = hasActiveResources(resources);
  const active = resources.filter((row) => row.active !== false);
  let resourceId = data.resourceId?.trim() || null;
  if (actor.role === "artist" && actor.deal === "own") {
    resourceId = null;
  } else if (staffed && !resourceId && active.length === 1) resourceId = active[0].id;
  if (actor.role === "artist" && actor.deal === "own") {
    resourceId = null;
  } else if (staffed) {
    if (!resourceId) throw new Error("منبع را انتخاب کنید.");
    if (!resources.some((row) => row.id === resourceId && row.active !== false)) {
      throw new Error("این منبع در دسترس نیست.");
    }
  } else {
    resourceId = null;
  }
  let phone = "09000000000";
  if (data.customerPhone?.trim()) {
    phone = normalizeIranPhone(data.customerPhone);
    if (!isIranMobile(phone)) throw new Error("شماره موبایل ایرانی معتبر وارد کنید.");
  }
  let phone2: string | null = null;
  if (data.customerPhone2?.trim()) {
    phone2 = normalizeIranPhone(data.customerPhone2);
    if (!isIranMobile(phone2)) throw new Error("شماره موبایل دوم معتبر نیست.");
  }
  const instagram = normalizeInstagramHandle(data.customerInstagram);
  const images = data.referenceImages ?? [];
  const consentImage = data.consentImage || "";
  const bytes = images.reduce((sum, value) => sum + value.length, 0) + consentImage.length;
  if (bytes > 4_500_000) throw new Error("حجم عکس‌ها زیاد است. عکس کم‌حجم‌تر بفرستید.");
  const carry = data.continuation ? await customerCarry(sql, actor, phone, phone2) : null;
  const priceMin = data.continuation ? (carry?.settled ? 0 : data.priceMinToman || carry?.remaining || 0) : data.priceMinToman;
  let paid = data.continuation ? (carry?.settled ? 0 : data.paidToman ?? 0) : data.paidToman ?? 0;
  if (!data.continuation && data.fillInId) {
    const listed = await sql.query<{ paid_toman: number | null }>(
      `select paid_toman from studio_fill_ins where id = $1 and owner_id = $2`,
      [data.fillInId, userId],
    );
    const fromList = Number(listed[0]?.paid_toman) || 0;
    if (fromList > paid) paid = fromList;
  }
  let settled = tattooBalance(priceMin, paid).settled;
  const bookingId = crypto.randomUUID();
  const requestId = crypto.randomUUID();
  const note = data.continuation ? "ادامه کار" : "ثبت دستی از تقویم کاری";
  const clash = await findStudioClash(sql, businessId, start.toISOString(), slotEnd, null, resourceId, panelClashScope(actor));
  if (clash) throw new Error(studioClashMessage(clash));
  const taken = await dayAlreadyTaken(sql, start.toISOString(), null, panelClashScope(actor));
  if (taken) throw new Error(`این روز را ${taken.customer_name || "یک مشتری"} گرفته، حتی برای یک ساعت. روز دیگری را انتخاب کن.`);
  if (paid > 0 && !data.continuation) {
    const repeat = await findRepeatDeposit(sql, phone, phone2, paid);
    if (repeat && !data.fillInId) throw new Error(repeatDepositMessage(repeat.name, paid));
    if (repeat && data.fillInId) {
      paid = 0;
      settled = tattooBalance(priceMin, paid).settled;
    }
  }
  let trackingCode = makeTattooTrackingCode();
  const paymentId = crypto.randomUUID();
  const paymentNote = data.continuation ? "دریافت مانده ادامه کار" : "واریز ثبت‌شده هنگام ورود دستی";
  let stored = false;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      await sql.query(
        `with book as (
           insert into bookings (id, business_id, customer_id, customer_name, customer_phone, slot_start, slot_end, kind, source, event_type, note, status, service_title, party_size, resource_id, staff_id, finance_status, artist_id)
           values ($1,$2,null,$3,$4,$5,$6,'booking','manual','manual',$7,'confirmed',$8,1,$9,$9,$10,$11)
           returning id
         ),
         req as (
           insert into tattoo_requests
             (id, tracking_code, customer_id, business_id, booking_id, customer_name, customer_phone, customer_phone_2, customer_instagram, request_type, style, idea, placement,
              size_cm, status, price_min_toman, session_minutes, session_count, deposit_toman, artist_message,
              payment_status, proposed_slot_start, proposed_slot_end, paid_toman, settled, reference_images, artist_id, is_continuation)
           select $12,$13,$14,$2,book.id,$3,$15,$16,$17,'new',$8,$18,$19,$20,'booked',$21,$22,1,$23,$24,'approved',$5,$6,$23,$25,$26::jsonb,$11,$27
           from book
           returning id
         )
         insert into tattoo_payments (id, request_id, amount_toman, note)
         select $28, req.id, $23, $29 from req where $23 > 0`,
        [
          bookingId,
          businessId,
          data.customerName,
          data.customerPhone ? phone : null,
          start.toISOString(),
          slotEnd,
          data.idea || null,
          data.style,
          resourceId,
          settled ? "fully_paid" : paid > 0 ? "deposit_paid" : "no_payment_required",
          actor.artistId,
          requestId,
          trackingCode,
          userId,
          phone,
          phone2,
          instagram || null,
          data.idea || data.style,
          data.placement,
          data.sizeCm || "نامشخص",
          priceMin,
          minutes,
          paid,
          note,
          settled,
          JSON.stringify(images),
          Boolean(data.continuation),
          paymentId,
          paymentNote,
        ],
      );
      stored = true;
      if (data.designQuotes?.length) {
        const quotes = images.map((_, index) => ({
          priceToman: data.designQuotes?.[index]?.priceToman || 0,
          sizeCm: data.designQuotes?.[index]?.sizeCm?.trim() || "",
        }));
        await sql.query(`update tattoo_requests set design_quotes=$2::jsonb where id=$1`, [requestId, JSON.stringify(quotes)]);
      }
      if (consentImage) {
        await ensureJobConsentColumn(sql);
        await sql.query(`update tattoo_requests set consent_image=$2 where id=$1`, [requestId, consentImage]);
      }
      break;
    } catch (error) {
      if (isOccupancyConflict(error)) throw new Error("این بازه با نوبت دیگری تداخل دارد.");
      const message = error instanceof Error ? error.message : "";
      if (attempt < 5 && /unique|duplicate/i.test(message)) {
        trackingCode = makeTattooTrackingCode();
        continue;
      }
      throw error;
    }
  }
  if (!stored) throw new Error("ثبت در تقویم انجام نشد. یک بار دیگر بزن.");
  if (data.continuation && priceMin > paid) {
    await sql.query(
      `update tattoo_requests
          set carry_closed = true, updated_at = now()
        where status = 'booked'
          and id <> $1
          and coalesce(is_continuation, false) = false
          and coalesce(carry_closed, false) = false
          and coalesce(price_min_toman,0) > coalesce(paid_toman,0)
          and (
            right(regexp_replace(customer_phone, '\\D', '', 'g'), 10) = right(regexp_replace($2, '\\D', '', 'g'), 10)
            or right(regexp_replace(coalesce(customer_phone_2,''), '\\D', '', 'g'), 10) = right(regexp_replace($2, '\\D', '', 'g'), 10)
          )`,
      [requestId, phone],
    );
  }
  const rows = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [requestId]);
  const mapped = await mapTattooRequestRows(sql, rows);
  return mapped[0];
}

async function performFollowUpStudioJob(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({
    id: z.string(),
    slotStart: z.string(),
    sessionMinutes: z.number().int().min(10).max(4320).optional(),
    continuation: z.boolean().optional(),
    newDesign: z.boolean().optional(),
    carryToman: z.number().int().min(0).max(2_000_000_000).optional(),
    amountToman: z.number().int().min(0).max(2_000_000_000).optional(),
  }).parse(raw);
  const sql = await getSql();
  await ensureSessionColumns(sql);
  const rows = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [data.id]);
  const src = rows[0];
  if (!src) throw new Error("این کار پیدا نشد.");
  assertOwnArtistJob(actor, src.artist_id);
  const owned = src.business_id
    ? await sql.query<{ id: string }>("select id from businesses where id=$1 and owner_id=$2", [src.business_id, actor.role === "artist" ? actor.ownerUserId : userId])
    : [];
  const businessId = owned[0] ? src.business_id! : await ensureStudioShop(sql, actor.role === "artist" ? actor.ownerUserId : userId);
  const start = new Date(data.slotStart);
  if (Number.isNaN(start.getTime())) throw new Error("زمان نامعتبر است.");
  rejectCustomerThursday(start.toISOString());
  const previous = src.booking_id
    ? await sql.query<{ customer_id: string | null; resource_id: string | null }>(
        "select customer_id, resource_id from bookings where id=$1",
        [src.booking_id],
      )
    : [];
  const minutes = data.sessionMinutes ?? src.session_minutes ?? 180;
  const slotEnd = new Date(start.getTime() + minutes * 60000).toISOString();
  const resources = await loadResources(sql, businessId);
  const active = resources.filter((row) => row.active !== false && !isRetiredCollaborator(row.name));
  let resourceId = previous[0]?.resource_id ?? null;
  if (hasActiveResources(resources)) {
    if (resourceId && !active.some((row) => row.id === resourceId)) resourceId = null;
    if (!resourceId && active.length >= 1) resourceId = active[0].id;
  } else {
    resourceId = null;
  }
  const paid = src.paid_toman == null ? 0 : Number(src.paid_toman);
  const price = src.price_min_toman == null ? 0 : Number(src.price_min_toman);
  const settled = tattooBalance(price, paid).settled;
  const phoneDigits = (src.customer_phone || "").replace(/\D/g, "");
  const clash = await findStudioClash(sql, businessId, start.toISOString(), slotEnd, null, resourceId, panelClashScope(actor));
  const clashDigits = (clash?.customer_phone || "").replace(/\D/g, "");
  const samePerson = Boolean(
    clash && (
      (phoneDigits.length >= 10 && clashDigits.endsWith(phoneDigits.slice(-10)))
      || (clash.customer_name || "").trim() === src.customer_name.trim()
    ),
  );
  if (clash && !samePerson) throw new Error(studioClashMessage(clash));
  const own = samePerson ? clash : null;
  const taken = await dayAlreadyTaken(sql, start.toISOString(), own?.id ?? null, panelClashScope(actor));
  if (taken && !samePerson) throw new Error(`این روز را ${taken.customer_name || "یک مشتری"} گرفته، حتی برای یک ساعت. روز دیگری را انتخاب کن.`);
  const bookingId = own?.id ?? crypto.randomUUID();
  let createdBooking = false;
  if (own) {
    const linked = await sql.query<TattooRequestRow>(
      `${tattooRequestSelect} where booking_id=$1 and status='booked' order by created_at desc limit 1`,
      [own.id],
    );
    if (linked[0]) {
      if (actor.role === "owner") {
        await sql.query(`update tattoo_requests set artist_id=null, updated_at=now() where id=$1`, [linked[0].id]);
      }
      const fresh = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [linked[0].id]);
      const mapped = await mapTattooRequestRows(sql, fresh);
      return mapped[0];
    }
  } else {
    try {
      await sql.query(
        `insert into bookings (id, business_id, customer_id, customer_name, customer_phone, slot_start, slot_end, kind, source, event_type, note, status, service_title, party_size, resource_id, staff_id, finance_status, artist_id)
         values ($1,$2,$3,$4,$5,$6,$7,'booking','manual','manual',$8,'confirmed',$9,1,$10,$10,$11,$12)`,
        [
          bookingId,
          businessId,
          previous[0]?.customer_id ?? null,
          src.customer_name,
          src.customer_phone && src.customer_phone !== "09000000000" ? src.customer_phone : null,
          start.toISOString(),
          slotEnd,
          src.idea || null,
          src.style,
          resourceId,
          settled ? "fully_paid" : paid > 0 ? "deposit_paid" : "no_payment_required",
          actor.role === "owner" ? null : src.artist_id,
        ],
      );
      createdBooking = true;
    } catch (err) {
      if (isOccupancyConflict(err)) throw new Error("این ساعت با نوبت دیگری تداخل دارد. ساعت دیگری را انتخاب کن.");
      throw err;
    }
  }
  const requestId = crypto.randomUUID();
  let trackingCode = makeTattooTrackingCode();
  const rootId = src.session_parent_id || src.id;
  const rootRows = rootId === src.id ? [src] : await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [rootId]);
  const root = rootRows[0] || src;
  const counted = await sql.query<{ n: number }>(
    `select count(*)::int as n from tattoo_requests where id=$1 or session_parent_id=$1`,
    [rootId],
  );
  const nextIndex = (Number(counted[0]?.n) || 1) + 1;
  const sessionTotal = Math.max(Number(root.session_count) || 1, nextIndex);
  const leftover = Math.max(0, (Number(root.price_min_toman) || 0) - (Number(root.paid_toman) || 0));
  const sessionAmount = data.amountToman ?? leftover;
  const sessionLabel = `جلسه ${nextIndex} از ${sessionTotal}`;
  try {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      trackingCode = makeTattooTrackingCode();
      try {
        await sql.query(
          `insert into tattoo_requests (
             id, tracking_code, customer_id, business_id, booking_id, customer_name, customer_phone, customer_phone_2, customer_instagram,
             request_type, style, idea, placement, size_cm, status, price_min_toman, price_max_toman,
             session_minutes, session_count, deposit_toman, artist_message, payment_status,
             proposed_slot_start, proposed_slot_end, paid_toman, settled, reference_images, body_images, artist_id
           )
           select $1, $8, customer_id, $7, $2, customer_name, customer_phone, customer_phone_2, customer_instagram,
             request_type, style, idea, placement, size_cm, 'booked', price_min_toman, price_max_toman,
             $3, coalesce(session_count, 1), deposit_toman, 'جلسه دوم', payment_status,
             $4, $5, paid_toman, settled, reference_images, body_images, $9
             from tattoo_requests where id=$6`,
          [
            requestId,
            bookingId,
            minutes,
            start.toISOString(),
            slotEnd,
            src.id,
            businessId,
            trackingCode,
            actor.role === "owner" ? null : src.artist_id,
          ],
        );
        break;
      } catch (error) {
        if (attempt === 5 || !/unique|duplicate/i.test(error instanceof Error ? error.message : "")) throw error;
      }
    }
    try {
      await ensureJobConsentColumn(sql);
      await sql.query(
        `update tattoo_requests dst
            set consent_image = src.consent_image
           from tattoo_requests src
          where dst.id = $1 and src.id = $2 and coalesce(src.consent_image, '') <> ''`,
        [requestId, src.id],
      );
    } catch {
      // A missing consent sheet must not block the next session.
    }
  } catch (err) {
    if (createdBooking) await sql.query(`delete from bookings where id=$1`, [bookingId]);
    throw err;
  }
  if (data.continuation) {
    const carry = await customerCarry(sql, actor, src.customer_phone, src.customer_phone_2);
    const price = data.carryToman ?? (carry.settled ? 0 : carry.remaining);
    const settledNow = price <= 0;
    await sql.query(
      `update tattoo_requests
          set is_continuation=true, price_min_toman=$2, price_max_toman=$2, paid_toman=0, settled=$3,
              deposit_toman=0, artist_message='ادامه کار', updated_at=now()
        where id=$1`,
      [requestId, price, settledNow],
    );
    if (createdBooking) {
      await sql.query(
        `update bookings set finance_status=$2 where id=$1`,
        [bookingId, settledNow ? "fully_paid" : "deposit_paid"],
      );
    }
    if (price > 0) {
      await sql.query(
        `update tattoo_requests
            set carry_closed = true, updated_at = now()
          where status = 'booked'
            and id <> $1
            and coalesce(is_continuation, false) = false
            and coalesce(carry_closed, false) = false
            and coalesce(price_min_toman,0) > coalesce(paid_toman,0)
            and (
              right(regexp_replace(customer_phone, '\\D', '', 'g'), 10) = right(regexp_replace($2, '\\D', '', 'g'), 10)
              or right(regexp_replace(coalesce(customer_phone_2,''), '\\D', '', 'g'), 10) = right(regexp_replace($2, '\\D', '', 'g'), 10)
            )`,
        [requestId, src.customer_phone || ""],
      );
    }
  } else if (data.newDesign) {
    const price = data.amountToman ?? 0;
    const settledNow = price <= 0;
    await sql.query(
      `update tattoo_requests
          set is_continuation=false, session_parent_id=null, session_index=1, session_count=1,
              price_min_toman=$2, price_max_toman=$2, paid_toman=0, settled=$3,
              deposit_toman=0, artist_message='طرح جدید', updated_at=now()
        where id=$1`,
      [requestId, price, settledNow],
    );
    if (createdBooking) {
      await sql.query(
        `update bookings set finance_status=$2 where id=$1`,
        [bookingId, settledNow ? "fully_paid" : "no_payment_required"],
      );
    }
  } else {
    const settledNow = sessionAmount <= 0;
    await sql.query(
      `update tattoo_requests
          set session_parent_id=$2, session_index=$3, session_count=$4, session_status='planned',
              artist_message=$5, price_min_toman=$6, price_max_toman=$6, paid_toman=0, settled=$7,
              deposit_toman=0, is_continuation=false, updated_at=now()
        where id=$1`,
      [requestId, rootId, nextIndex, sessionTotal, sessionLabel, sessionAmount, settledNow],
    );
    await sql.query(
      `update tattoo_requests
          set session_count=$2,
              session_index=case when id=$1 then coalesce(session_index, 1) else session_index end,
              session_status=case when session_status is null or session_status='' then 'planned' else session_status end,
              updated_at=now()
        where id=$1 or session_parent_id=$1`,
      [rootId, sessionTotal],
    );
  }
  const created = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [requestId]);
  const mapped = await mapTattooRequestRows(sql, created);
  return mapped[0];
}

async function performSetStudioSessionStatus(userId: string, raw: unknown) {
  const actor = await requireStudioStaff(userId);
  const data = z.object({
    id: z.string(),
    status: z.enum(["planned", "done", "cancelled"]),
  }).parse(raw);
  const sql = await getSql();
  await ensureSessionColumns(sql);
  const rows = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [data.id]);
  if (!rows[0]) throw new Error("این جلسه پیدا نشد.");
  assertOwnArtistJob(actor, rows[0].artist_id);
  const followUp = isSessionFollowUp(rows[0].artist_message) || (Number(rows[0].session_index) || 0) > 1;
  if (!followUp) throw new Error("وضعیت را روی جلسهٔ بعد عوض کن، نه روی جلسهٔ اول.");
  await sql.query(`update tattoo_requests set session_status=$2, updated_at=now() where id=$1`, [data.id, data.status]);
  if (rows[0].booking_id) {
    await sql.query(
      `update bookings set status=$2 where id=$1`,
      [rows[0].booking_id, data.status === "cancelled" ? "cancelled" : "confirmed"],
    );
  }
  const fresh = await sql.query<TattooRequestRow>(`${tattooRequestSelect} where id=$1`, [data.id]);
  const mapped = await mapTattooRequestRows(sql, fresh);
  return mapped[0];
}

async function performClearStudioCalendar(userId: string, raw: unknown) {
  await requireAdmin(userId);
  z.object({ confirm: z.literal("پاک شود") }).parse(raw);
  const sql = await getSql();
  await sql.query(
    `update bookings set status='cancelled'
      where business_id in (select id from businesses where owner_id=$1)
        and status in ('requested','confirmed')`,
    [userId],
  );
  await sql.query(
    `update tattoo_requests set booking_id=null, updated_at=now()
      where business_id in (select id from businesses where owner_id=$1)
        and booking_id is not null`,
    [userId],
  );
  return { ok: true as const };
}

async function performFavorites(userId: string) {
  const sql = await getSql();
  const rows = await sql.query<{ business_id: string }>(
    "select business_id from favorites where user_id = $1 order by created_at desc",
    [userId],
  );
  return rows.map((r) => r.business_id);
}

async function performFavoriteToggle(userId: string, raw: unknown) {
  const data = z.object({ id: z.string().min(1).max(80) }).parse(raw);
  const sql = await getSql();
  const existing = await sql.query<{ business_id: string }>(
    "select business_id from favorites where user_id = $1 and business_id = $2",
    [userId, data.id],
  );
  if (existing[0]) {
    await sql.query("delete from favorites where user_id = $1 and business_id = $2", [userId, data.id]);
  } else {
    await sql.query(
      "insert into favorites (user_id, business_id) values ($1,$2) on conflict do nothing",
      [userId, data.id],
    );
  }
  return performFavorites(userId);
}

/**
 * Owner-only license administration. Identity comes ONLY from the verified session user id
 * (studioActor owner + requireAdmin), never from the payload. Non-owners get 403.
 */
async function performPocketLicenseOwnerAction(userId: string, type: string, payload: unknown) {
  const actor = await studioActor(userId);
  if (actor?.role !== "owner") throw new Error("Forbidden: دسترسی مدیریت مجوز ندارید.");
  await requireAdmin(userId);
  const lic = await import("@/lib/server/pocket-license");
  const sql = await getSql();
  const raw = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  try {
    switch (type) {
      case "pocketLicenseList": return await lic.ownerList(sql);
      case "pocketLicenseIssue": return await lic.ownerIssue(sql, userId, raw);
      case "pocketLicenseUpdate": return await lic.ownerUpdate(sql, raw);
      case "pocketLicenseRevoke": return await lic.ownerRevoke(sql, raw);
      case "pocketLicenseReissueCode": return await lic.ownerReissueCode(sql, raw);
      case "pocketLicenseReleaseDevice": return await lic.ownerReleaseDevice(sql, raw);
      case "pocketLicenseReactivate": return await lic.ownerReactivate(sql, raw);
      case "pocketLicenseNote": return await lic.ownerNote(sql, raw);
      case "pocketLicenseSelf": return await lic.selfLicense(sql, userId, { device: raw.device });
    }
  } catch (err) {
    if (err instanceof lic.LicenseError) throw new Error(err.message);
    throw err;
  }
  throw new Error("نوع درخواست مشخص نیست.");
}

export async function dispatchSave(userId: string, type: string, payload: unknown, displayName?: string) {
  switch (type) {
    case "profile":
      return performEnsureProfile(userId, displayName);
    case "updateProfile":
      return performUpdateProfile(userId, payload);
    case "review":
      return performUpsertReview(userId, payload);
    case "reply":
      return performReply(userId, payload);
    case "booking":
      return performCreateBooking(userId, payload);
    case "createTattooRequest":
      return performCreateTattooRequest(userId, payload);
    case "myReferralClub":
      return performMyReferralClub(await getSql(), userId, payload);
    case "referralDesk":
      await requireAdmin(userId);
      return performReferralDesk(await getSql());
    case "referralFile":
      await requireAdmin(userId);
      return performReferralFile(await getSql(), payload);
    case "setReferralMember":
      await requireAdmin(userId);
      return performSetReferralMember(await getSql(), payload);
    case "setReferralOverride":
      await requireAdmin(userId);
      return performSetReferralOverride(await getSql(), payload);
    case "setReferralReward":
      await requireAdmin(userId);
      return performSetReferralReward(await getSql(), payload);
    case "saveReferralSettings":
      await requireAdmin(userId);
      return performSaveReferralSettings(await getSql(), payload);
    case "markReferralSms":
      await requireAdmin(userId);
      return performMarkReferralSms(await getSql(), payload);
    case "myTattooRequests":
      return performMyTattooRequests(userId);
    case "studioTattooRequests":
      return performStudioTattooRequests(userId);
    case "studioRequestImages":
      return performStudioRequestImages(userId, payload);
    case "decideTattooRequest":
      return performDecideTattooRequest(userId, payload);
    case "studioChat":
      await requireAdmin(userId);
      return performStudioChat(payload);
    case "studioChatSend":
      await requireAdmin(userId);
      return performStudioChatSend(payload);
    case "studioChatSheet":
      await requireAdmin(userId);
      return performStudioChatSheet(payload);
    case "studioChatFile":
      await requireAdmin(userId);
      return performStudioChatFile(payload);
    case "deleteTattooRequest":
      return performDeleteTattooRequest(userId, payload);
    case "acceptTattooProposal":
      return performAcceptTattooProposal(userId, payload);
    case "mehrLoanLeads":
      return performMehrLoanLeads(userId);
    case "mehrLoanAccess":
      return { allowed: await hasMehrLoanAccess(userId) };
    case "updateMehrLoanLead":
      return performUpdateMehrLoanLead(userId, payload);
    case "submitTattooReceipt":
      return performSubmitTattooReceipt(userId, payload);
    case "decideTattooReceipt":
      return performDecideTattooReceipt(userId, payload);
    case "blockInterval":
      return performCreateBlock(userId, payload);
    case "bookingStatus":
      return performBookingStatus(userId, payload);
    case "markStudioNoShow":
      return performMarkStudioNoShow(userId, payload);
    case "manualAppointment":
      return performManualAppointment(userId, payload);
    case "reschedule":
      return performReschedule(userId, payload);
    case "waitlistJoin":
      return performWaitlistJoin(userId, payload);
    case "notifications":
      return performNotifications(userId);
    case "notificationsRead":
      return performMarkNotificationsRead(userId, payload);
    case "specialHours":
      return performSpecialHours(userId, payload);
    case "todaySummary":
      return performTodaySummary(userId);
    case "createBusiness":
      return performCreateBusiness(userId, payload);
    case "updateBusiness":
      return performUpdateBusiness(userId, payload);
    case "setActive":
      return performSetActive(userId, payload);
    case "demoPlan":
      return performDemoPlan(userId, payload);
    case "adminDecide":
      return performAdminDecide(userId, payload);
    case "mine":
      return performMine(userId);
    case "ownerBookings":
      return performOwnerBookings(userId);
    case "ownerStats":
      return performOwnerStats(userId);
    case "myBookings":
      return performMyBookings(userId);
    case "adminList":
      return performAdminList(userId);
    case "categories":
      return performCategories();
    case "business":
      return performBusiness(payload, userId);
    case "reviews":
      return performReviews(payload);
    case "busySlots":
      return performBusy(payload);
    case "listResources":
      return performListResources(userId, payload);
    case "upsertResource":
      return performUpsertResource(userId, payload);
    case "deleteResource":
      return performDeleteResource(userId, payload);
    case "radarResearchPairToken":
      return performRadarResearchPairToken(userId, payload);
    case "radarFinanceExport":
      return performRadarFinanceExport(userId, payload);
    case "radarAccessList":
      return performRadarAccessList(userId);
    case "radarAccessSet":
      return performRadarAccessSet(userId, payload);
    case "studioMonthJobs":
      return performStudioMonthJobs(userId, payload);
    case "studioYearContacts":
      return performStudioYearContacts(userId, payload);
    case "studioCustomerFileSummary":
      return performStudioCustomerFileSummary(userId);
    case "saveStudioCustomerFile":
      return performSaveStudioCustomerFile(userId, payload);
    case "studioCustomerHealedImage":
      return performStudioCustomerHealedImage(userId, payload);
    case "lookupStudioCustomerFile":
      return performLookupStudioCustomerFile(userId, payload);
    case "studioCustomerFileBriefs":
      return performStudioCustomerFileBriefs(userId, payload);
    case "studioDesignTimes":
      return performStudioDesignTimes(userId, payload);
    case "studioContinuationBalance":
      return performStudioContinuationBalance(userId, payload);
    case "studioMonthFinance":
      return performStudioMonthFinance(userId, payload);
    case "studioYearChart":
      return performStudioYearChart(userId, payload);
    case "addStudioExpense":
      return performAddStudioExpense(userId, payload);
    case "deleteStudioExpense":
      return performDeleteStudioExpense(userId, payload);
    case "updateStudioExpense":
      return performUpdateStudioExpense(userId, payload);
    case "deleteStudioPayment":
      return performDeleteStudioPayment(userId, payload);
    case "updateStudioPayment":
      return performUpdateStudioPayment(userId, payload);
    case "studioPocketExport":
      return performStudioPocketExport(userId, { full: true });
    case "studioPocketAccess":
      return performStudioPocketAccess(userId);
    case "studioPocketPhotos":
      return performStudioPocketPhotos(userId, payload);
    case "pocketLicenseList":
    case "pocketLicenseIssue":
    case "pocketLicenseUpdate":
    case "pocketLicenseRevoke":
    case "pocketLicenseReissueCode":
    case "pocketLicenseReleaseDevice":
    case "pocketLicenseReactivate":
    case "pocketLicenseNote":
    case "pocketLicenseSelf":
      return performPocketLicenseOwnerAction(userId, type, payload);
    case "studioPocketImport":
      return performStudioPocketImport(userId, payload);
    case "updateStudioJob":
      return performUpdateStudioJob(userId, payload);
    case "swapStudioJobs":
      return performSwapStudioJobs(userId, payload);
    case "cancelStudioJob":
      return performCancelStudioJob(userId, payload);
    case "addStudioPayment":
      return performAddStudioPayment(userId, payload);
    case "createStudioJob":
      return performCreateStudioJob(userId, payload);
    case "studioOccupiedDays": {
      const actor = await requireStudioStaff(userId);
      const sql = await getSql();
      return occupiedDayKeys(sql, actor.role === "artist" ? actor.artistId : null);
    }
    case "saveStudioConsent": {
      await requireStudioStaff(userId);
      const sql = await getSql();
      return performSaveStudioConsent(sql, userId, payload);
    }
    case "listStudioConsents": {
      await requireStudioStaff(userId);
      const sql = await getSql();
      return performListStudioConsents(sql, userId);
    }
    case "studioConsent": {
      await requireStudioStaff(userId);
      const sql = await getSql();
      return performStudioConsent(sql, userId, payload);
    }
    case "followUpStudioJob":
      return performFollowUpStudioJob(userId, payload);
    case "setStudioSessionStatus":
      return performSetStudioSessionStatus(userId, payload);
    case "studioApprenticeBoard":
      return performStudioApprenticeBoard(userId, payload, { requireAdmin, ensureStudioShop });
    case "addApprentice":
      return performAddApprentice(userId, payload, requireAdmin);
    case "setApprenticeProgress":
      return performSetApprenticeProgress(userId, payload, requireAdmin);
    case "addApprenticePayment":
      return performAddApprenticePayment(userId, payload, requireAdmin);
    case "deleteApprenticePayment":
      return performDeleteApprenticePayment(userId, payload, requireAdmin);
    case "setApprenticeDebt":
      return performSetApprenticeDebt(userId, payload, requireAdmin);
    case "markApprenticeSlot":
      return performMarkApprenticeSlot(userId, payload, { requireAdmin, ensureStudioShop });
    case "assignApprenticeSlot":
      return performAssignApprenticeSlot(userId, payload, { requireAdmin, ensureStudioShop });
    case "clearStudioCalendar":
      return performClearStudioCalendar(userId, payload);
    case "listStudioFillIns":
      return performListStudioFillIns(userId, requireStudioStaff);
    case "addStudioFillIn":
      return performAddStudioFillIn(userId, payload, requireStudioStaff);
    case "copyStudioJobToFillIn":
      return performCopyStudioJobToFillIn(userId, payload, requireStudioStaff);
    case "setStudioFillIn":
      return performSetStudioFillIn(userId, payload, requireStudioStaff);
    case "setStudioFillInMinutes":
      return performSetStudioFillInMinutes(userId, payload, requireStudioStaff);
    case "markStudioFillIn": {
      const saved = await performMarkStudioFillIn(userId, payload, requireStudioStaff);
      const marked = z.object({ id: z.string(), mark: z.enum(["called", "missed", "came"]) }).safeParse(payload);
      if (marked.success && marked.data.mark === "missed") {
        try {
          const sql = await getSql();
          const people = await sql.query<{ customer_name: string; customer_phone: string; customer_phone_2: string | null }>(
            `select customer_name, customer_phone, customer_phone_2 from studio_fill_ins where id=$1 and owner_id=$2`,
            [marked.data.id, userId],
          );
          const person = people[0];
          if (person) await markCustomerUnreliable(sql, userId, person.customer_phone, person.customer_phone_2, person.customer_name);
        } catch {
          // The waitlist mark is already saved.
        }
      }
      return saved;
    }
    case "setStudioFillInPlan":
      return performSetStudioFillInPlan(userId, payload, requireStudioStaff);
    case "updateStudioFillIn":
      return performUpdateStudioFillIn(userId, payload, requireStudioStaff);
    case "studioWhoami":
      return performStudioWhoami(userId);
    case "listStudioArtists":
      return performListStudioArtists(userId);
    case "saveStudioArtist":
      return performSaveStudioArtist(userId, payload);
    case "studioChairLedger":
      return performStudioChairLedger(userId, payload);
    case "explainTattooPrice":
      return performExplainTattooPrice(userId, payload, requireAdmin);
    case "saveTattooPriceFeedback":
      return performSaveTattooPriceFeedback(userId, payload, requireAdmin);
    case "saveTattooPriceAnchor":
      return performSaveTattooPriceAnchor(userId, payload, requireAdmin);
    case "toggleTattooPriceAnchor":
      return performToggleTattooPriceAnchor(userId, payload, requireAdmin);
    case "personalGoalBoard":
    case "savePersonalGoal":
    case "personalGoalStatus":
    case "personalGoalArchive":
    case "personalGoalDelete":
    case "savePersonalTask":
    case "togglePersonalTask":
    case "savePersonalAction":
    case "movePersonalAction":
    case "savePersonalDayNote":
    case "savePersonalDelay":
    case "changePersonalDeadline":
    case "savePersonalWeek": {
      await requireAdmin(userId);
      const goals = await import("@/lib/server/personal-goals");
      if (type === "personalGoalBoard") return goals.performPersonalGoalBoard(userId);
      if (type === "savePersonalGoal") return goals.performSavePersonalGoal(userId, payload);
      if (type === "personalGoalStatus") return goals.performPersonalGoalStatus(userId, payload);
      if (type === "personalGoalArchive") return goals.performPersonalGoalArchive(userId, payload);
      if (type === "personalGoalDelete") return goals.performPersonalGoalDelete(userId, payload);
      if (type === "savePersonalTask") return goals.performSavePersonalTask(userId, payload);
      if (type === "togglePersonalTask") return goals.performTogglePersonalTask(userId, payload);
      if (type === "savePersonalAction") return goals.performSavePersonalAction(userId, payload);
      if (type === "movePersonalAction") return goals.performMovePersonalAction(userId, payload);
      if (type === "savePersonalDayNote") return goals.performSavePersonalDayNote(userId, payload);
      if (type === "savePersonalDelay") return goals.performSavePersonalDelay(userId, payload);
      if (type === "changePersonalDeadline") return goals.performChangePersonalDeadline(userId, payload);
      return goals.performSavePersonalWeek(userId, payload);
    }
    case "favorites":
      return performFavorites(userId);
    case "favoriteToggle":
      return performFavoriteToggle(userId, payload);
    case "financeMine": {
      const { performBusinessFinance } = await import("@/lib/finance/server");
      return performBusinessFinance(userId, false);
    }
    case "financeAdmin": {
      const { performAdminFinance } = await import("@/lib/finance/server");
      return performAdminFinance(userId);
    }
    case "myPayments": {
      const { performMyPayments } = await import("@/lib/finance/server");
      return performMyPayments(userId);
    }
    case "saveIban": {
      const { performSaveIban } = await import("@/lib/finance/server");
      return performSaveIban(userId, payload as { businessId: string; iban: string; ownerName: string; cardNumber?: string });
    }
    case "requestSettlement": {
      const { performRequestSettlement } = await import("@/lib/finance/server");
      return performRequestSettlement(userId, payload as { businessId: string; amountIrr: number });
    }
    case "createCheckout": {
      const { performCreateCheckout } = await import("@/lib/finance/server");
      return performCreateCheckout(userId, payload as { bookingId: string; clientAmountIrr?: number });
    }
    case "financeCsv": {
      const { performFinanceCsv } = await import("@/lib/finance/server");
      const p = (payload ?? {}) as { businessId?: string };
      const admin = await performEnsureProfile(userId);
      return performFinanceCsv(userId, Boolean(admin.isAdmin), p.businessId);
    }
    case "providerStatus": {
      const { financeProviderStatus } = await import("@/lib/finance/server");
      return financeProviderStatus();
    }
    case "appTelemetryInstall": {
      const analytics = await import("@/lib/server/app-analytics");
      return analytics.performAppTelemetryInstall(userId, payload);
    }
    case "appTelemetryRevenue": {
      const analytics = await import("@/lib/server/app-analytics");
      return analytics.performAppTelemetryRevenue(userId, payload);
    }
    case "appAnalyticsReport": {
      const analytics = await import("@/lib/server/app-analytics");
      return analytics.performAppAnalyticsReport(userId, requireAdmin);
    }
    default:
      throw new Error("درخواست نامعتبر است.");
  }
}
