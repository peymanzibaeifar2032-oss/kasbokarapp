import express from "express";
import { createHmac, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { generateRecoveryCode, makeId, randomToken, sha256, signAdminToken, verifyAdminToken, verifyPassword, } from "./auth.js";
import { DEFAULT_STUDIO_ID, DEFAULT_TEMPLATE_ID, DEFAULT_VERSION_ID } from "./seed-content.js";
import { computeSessionSchedule } from "../shared/scheduler.js";
import { bookingReadConfigured, readBookingAppointments } from "./booking-read.js";
import { saveValidatedMedia, readStoredMedia } from "./media.js";
import { unlinkSync } from "node:fs";
import { generateResearchDraft } from "./research.js";
const __dirname = dirname(fileURLToPath(import.meta.url));
// Simple in-memory sliding-window rate limiter
function createRateLimiter(maxPerMin = 180) {
    const hits = new Map();
    return (req, res, next) => {
        const key = req.ip || "local";
        const now = Date.now();
        const cur = hits.get(key);
        if (!cur || cur.resetAt < now) {
            hits.set(key, { count: 1, resetAt: now + 60_000 });
            return next();
        }
        cur.count++;
        if (cur.count > maxPerMin) {
            return res.status(429).json({ error: "تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی صبر کنید." });
        }
        return next();
    };
}
export function createApp(opts) {
    const { db, sessionSecret } = opts;
    const app = express();
    app.disable("x-powered-by");
    app.use(express.json({ limit: "35mb" }));
    // Security headers
    app.use((_req, res, next) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        res.setHeader("X-Frame-Options", "SAMEORIGIN");
        next();
    });
    const api = express.Router();
    api.use(createRateLimiter(300));
    api.use((_req, res, next) => {
        res.setHeader("Cache-Control", "no-store");
        next();
    });
    async function audit(studioId, actorType, actorId, action, entityType, entityId, details = {}) {
        await db.query(`INSERT INTO audit_logs (id, studio_id, actor_type, actor_id, action, entity_type, entity_id, details_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`, [makeId("aud"), studioId, actorType, actorId, action, entityType, entityId, JSON.stringify(details)]);
    }
    async function getGuest(req) {
        const authHeader = req.header("authorization") || "";
        const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
        const token = bearer || (req.header("x-guest-token") || "").trim();
        if (!token)
            return null;
        const hash = sha256(token);
        const res = await db.query("SELECT customer_id, studio_id FROM guest_identities WHERE token_hash = $1", [hash]);
        const row = res.rows[0];
        if (!row)
            return null;
        await db.query("UPDATE guest_identities SET last_seen_at = NOW() WHERE token_hash = $1", [hash]);
        return { customerId: row.customer_id, studioId: row.studio_id };
    }
    function getAdmin(req) {
        const authHeader = req.header("authorization") || "";
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : (req.header("x-admin-token") || "").trim();
        if (!token)
            return null;
        return verifyAdminToken(token, sessionSecret);
    }
    async function loadStudioTasks(studioId, templateId = DEFAULT_TEMPLATE_ID) {
        const res = await db.query(`SELECT id, stage_type, day_offset, domain, title_fa, title_en, body_fa, body_en,
              importance_fa, importance_en, checklist_json, warning_fa, warning_en,
              display_time, notification_title_fa, notification_title_en,
              notification_body_fa, notification_body_en, has_notification,
              points, weight, is_educational_only, status, current_version, sort_order
       FROM care_tasks
       WHERE studio_id = $1 AND template_id = $2
       ORDER BY day_offset ASC, sort_order ASC`, [studioId, templateId]);
        return res.rows;
    }
    async function rebuildNotificationSchedules(studioId, customerId, session) {
        // Cancel old scheduled notifications for this session so no stale/duplicate alarms remain
        await db.query("UPDATE notification_schedules SET status = 'cancelled' WHERE session_id = $1 AND status = 'scheduled'", [session.id]);
        if (session.status === "cancelled")
            return;
        const tasks = await loadStudioTasks(studioId);
        const schedule = computeSessionSchedule({
            session,
            tasks,
            completedKeys: new Set(),
        });
        const hour = String(session.notification_hour || 10).padStart(2, "0");
        // Schedule up to 62 day-level reminders (avoiding spam: max 1 daily summary reminder per day)
        for (const day of schedule.all_stage_days) {
            if (day.is_due && !day.is_today)
                continue; // skip already-past days
            const first = day.tasks[0];
            if (!first)
                continue;
            const fireAt = `${day.date_iso}T${hour}:00:00+03:30`;
            const dedupeKey = `${session.id}:${day.stage_type}:${day.day_offset}:${day.date_iso}`;
            await db.query(`INSERT INTO notification_schedules (
          id, studio_id, customer_id, session_id, dedupe_key, stage_type, day_offset,
          title_fa, title_en, body_fa, body_en, deep_link, fire_at, status
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'scheduled')
        ON CONFLICT (dedupe_key) DO UPDATE SET status = 'scheduled', fire_at = EXCLUDED.fire_at`, [
                makeId("ns"),
                studioId,
                customerId,
                session.id,
                dedupeKey,
                day.stage_type,
                day.day_offset,
                first.task.notification_title_fa || first.task.title_fa,
                first.task.notification_title_en || first.task.title_en,
                first.task.notification_body_fa || first.task.body_fa.slice(0, 120),
                first.task.notification_body_en || first.task.body_en.slice(0, 120),
                `/inkcare/?session=${session.id}&day=${day.day_offset}`,
                fireAt,
            ]);
        }
    }
    async function completeTaskTx(studioId, customerId, sessionId, taskId, taskDayKey, completedOffline = false, completedAt) {
        return db.transaction(async (tx) => {
            // Verify session belongs to customer & studio
            const sRes = await tx.query(`SELECT s.id, cp.id AS care_plan_id
         FROM sessions s
         JOIN care_plans cp ON cp.session_id = s.id
         WHERE s.id = $1 AND s.customer_id = $2 AND s.studio_id = $3`, [sessionId, customerId, studioId]);
            const sess = sRes.rows[0];
            if (!sess)
                throw new Error("SESSION_NOT_FOUND");
            const tRes = await tx.query("SELECT id, points, title_fa, title_en, domain FROM care_tasks WHERE id = $1 AND studio_id = $2", [taskId, studioId]);
            const task = tRes.rows[0];
            if (!task)
                throw new Error("TASK_NOT_FOUND");
            // Idempotent insert into task_completions
            const ins = await tx.query(`INSERT INTO task_completions (
          id, studio_id, customer_id, session_id, care_plan_id, task_id, task_day_key,
          points_awarded, completed_offline, completed_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, COALESCE($10::timestamptz, NOW()))
        ON CONFLICT (care_plan_id, task_id, task_day_key) DO NOTHING
        RETURNING id`, [
                makeId("cmp"),
                studioId,
                customerId,
                sessionId,
                sess.care_plan_id,
                taskId,
                taskDayKey,
                task.points,
                completedOffline,
                completedAt ?? null,
            ]);
            let awarded = false;
            let pointsAwarded = 0;
            const unlockedBadges = [];
            if (ins.rows.length > 0) {
                awarded = true;
                pointsAwarded = task.points;
                const idemKey = `task:${sess.care_plan_id}:${taskId}:${taskDayKey}`;
                await tx.query(`INSERT INTO reward_transactions (
            id, studio_id, customer_id, session_id, idempotency_key, kind, points, description_fa, description_en
          ) VALUES ($1,$2,$3,$4,$5,'task_completion',$6,$7,$8)
          ON CONFLICT (idempotency_key) DO NOTHING`, [makeId("rtx"), studioId, customerId, sessionId, idemKey, pointsAwarded, task.title_fa, task.title_en]);
                await tx.query("UPDATE customers SET total_points = total_points + $1, updated_at = NOW() WHERE id = $2", [
                    pointsAwarded,
                    customerId,
                ]);
                await tx.query("UPDATE sessions SET session_points = session_points + $1, updated_at = NOW() WHERE id = $2", [
                    pointsAwarded,
                    sessionId,
                ]);
                // Check badge unlocks
                const countRes = await tx.query(`SELECT
             COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE ct.domain = 'nutrition')::int AS nutrition
           FROM task_completions tc
           JOIN care_tasks ct ON ct.id = tc.task_id
           WHERE tc.customer_id = $1`, [customerId]);
                const totalDone = countRes.rows[0]?.total ?? 0;
                const nutritionDone = countRes.rows[0]?.nutrition ?? 0;
                const rewardsRes = await tx.query("SELECT id, code, title_fa, title_en, bonus_points, rule_type, rule_threshold FROM rewards WHERE studio_id = $1", [studioId]);
                for (const r of rewardsRes.rows) {
                    const qualifies = (r.rule_type === "completions" && totalDone >= r.rule_threshold) ||
                        (r.rule_type === "nutrition_completions" && nutritionDone >= r.rule_threshold);
                    if (!qualifies)
                        continue;
                    const badgeKey = `badge:${customerId}:${r.code}`;
                    const bIns = await tx.query(`INSERT INTO reward_transactions (
              id, studio_id, customer_id, session_id, reward_id, idempotency_key, kind, points, description_fa, description_en
            ) VALUES ($1,$2,$3,$4,$5,$6,'badge_unlock',$7,$8,$9)
            ON CONFLICT (idempotency_key) DO NOTHING
            RETURNING id`, [makeId("rtx"), studioId, customerId, sessionId, r.id, badgeKey, r.bonus_points, `نشان افتخار: ${r.title_fa}`, `Badge: ${r.title_en}`]);
                    if (bIns.rows.length > 0) {
                        await tx.query("UPDATE customers SET total_points = total_points + $1 WHERE id = $2", [r.bonus_points, customerId]);
                        unlockedBadges.push({ code: r.code, title_fa: r.title_fa, title_en: r.title_en, bonus_points: r.bonus_points });
                    }
                }
            }
            const totals = await tx.query(`SELECT c.total_points, s.session_points
         FROM customers c JOIN sessions s ON s.customer_id = c.id
         WHERE c.id = $1 AND s.id = $2`, [customerId, sessionId]);
            return {
                awarded,
                duplicate: !awarded,
                points_awarded: pointsAwarded,
                total_points: totals.rows[0]?.total_points ?? 0,
                session_points: totals.rows[0]?.session_points ?? 0,
                unlocked_badges: unlockedBadges,
            };
        });
    }
    // ==================== PUBLIC ENDPOINTS ====================
    api.get("/health", async (_req, res) => {
        const sRes = await db.query("SELECT slug, name_fa FROM studios WHERE id = $1", [DEFAULT_STUDIO_ID]);
        res.json({
            ok: true,
            service: "inkcare",
            version: "1.0.0-rc1",
            db_backend: db.backend,
            studio: sRes.rows[0] ?? null,
        });
    });
    api.get("/studio", async (_req, res) => {
        const sRes = await db.query(`SELECT id, slug, name_fa, name_en, tagline_fa, tagline_en, logo_url, primary_color, accent_color,
              contact_phone, contact_instagram, contact_telegram, contact_address_fa, contact_address_en, timezone,
              default_aftercare_days, long_term_after_hours
       FROM studios WHERE id = $1`, [DEFAULT_STUDIO_ID]);
        res.json({ studio: sRes.rows[0] ?? null });
    });
    // ==================== GUEST ENTRY & RECOVERY ====================
    const guestStartSchema = z.object({
        session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        session_type: z.enum(["new_tattoo", "touch_up", "cover_up", "multi_part"]).default("new_tattoo"),
        title: z.string().max(120).optional().default(""),
        placement: z.string().max(120).optional().default(""),
        display_name: z.string().max(80).optional().default(""),
        preferred_lang: z.enum(["fa", "en"]).optional().default("fa"),
        notification_hour: z.number().int().min(6).max(22).optional().default(10),
    });
    api.post("/guest/start", async (req, res) => {
        const parsed = guestStartSchema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی نامعتبر است.", details: parsed.error.flatten() });
        const data = parsed.data;
        const studioRes = await db.query("SELECT default_aftercare_days, long_term_after_hours FROM studios WHERE id = $1", [DEFAULT_STUDIO_ID]);
        const aftercareDays = studioRes.rows[0]?.default_aftercare_days ?? 30;
        const longTermHours = studioRes.rows[0]?.long_term_after_hours ?? 96;
        const customerId = makeId("cust");
        const guestId = makeId("gst");
        const sessionId = makeId("ses");
        const planId = makeId("pln");
        const token = randomToken(32);
        const recoveryCode = generateRecoveryCode();
        await db.transaction(async (tx) => {
            await tx.query(`INSERT INTO customers (id, studio_id, display_name, preferred_lang)
         VALUES ($1, $2, $3, $4)`, [customerId, DEFAULT_STUDIO_ID, data.display_name, data.preferred_lang]);
            await tx.query(`INSERT INTO guest_identities (id, studio_id, customer_id, token_hash, recovery_code_hash)
         VALUES ($1, $2, $3, $4, $5)`, [guestId, DEFAULT_STUDIO_ID, customerId, sha256(token), sha256(recoveryCode)]);
            await tx.query(`INSERT INTO sessions (
          id, studio_id, customer_id, session_number, title, session_type, placement,
          session_date, aftercare_days, notification_hour
        ) VALUES ($1,$2,$3,1,$4,$5,$6,$7,$8,$9)`, [
                sessionId,
                DEFAULT_STUDIO_ID,
                customerId,
                data.title || "جلسهٔ اول تاتو",
                data.session_type,
                data.placement,
                data.session_date,
                aftercareDays,
                data.notification_hour,
            ]);
            await tx.query(`INSERT INTO care_plans (id, studio_id, session_id, template_id, plan_version_id)
         VALUES ($1,$2,$3,$4,$5)`, [planId, DEFAULT_STUDIO_ID, sessionId, DEFAULT_TEMPLATE_ID, DEFAULT_VERSION_ID]);
            await tx.query(`INSERT INTO notifications (id, studio_id, customer_id, session_id, kind, title_fa, title_en, body_fa, body_en, deep_link)
         VALUES ($1,$2,$3,$4,'welcome','برنامهٔ مراقبت شما ساخته شد','Your care plan is ready',
           'یادآوری مهم: انتخاب تاریخ در INKCARE فقط برای برنامهٔ مراقبت است و نوبت استودیو رزرو نمی‌کند.',
           'Note: Picking a date in INKCARE builds your care plan and does not book a studio appointment.',
           $5)`, [makeId("ntf"), DEFAULT_STUDIO_ID, customerId, sessionId, `/inkcare/?session=${sessionId}`]);
        });
        const sessRes = await db.query("SELECT * FROM sessions WHERE id = $1", [sessionId]);
        const session = sessRes.rows[0];
        await rebuildNotificationSchedules(DEFAULT_STUDIO_ID, customerId, session);
        const tasks = await loadStudioTasks(DEFAULT_STUDIO_ID);
        const schedule = computeSessionSchedule({ session, tasks, completedKeys: new Set(), longTermAfterHours: longTermHours });
        res.status(201).json({
            token,
            recovery_code: recoveryCode,
            customer: { id: customerId, display_name: data.display_name, preferred_lang: data.preferred_lang, total_points: 0 },
            session,
            schedule,
        });
    });
    api.post("/guest/recover", async (req, res) => {
        const code = typeof req.body?.recovery_code === "string" ? req.body.recovery_code.trim().toUpperCase() : "";
        if (!code)
            return res.status(400).json({ error: "کد بازیابی وارد نشده است." });
        const gRes = await db.query("SELECT id, customer_id, studio_id FROM guest_identities WHERE recovery_code_hash = $1", [sha256(code)]);
        const found = gRes.rows[0];
        if (!found)
            return res.status(404).json({ error: "کد بازیابی معتبر نیست." });
        const newToken = randomToken(32);
        await db.query("UPDATE guest_identities SET token_hash = $1, last_seen_at = NOW() WHERE id = $2", [
            sha256(newToken),
            found.id,
        ]);
        res.json({ token: newToken, customer_id: found.customer_id });
    });
    api.get("/guest/me", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "شناسهٔ مشتری یافت نشد." });
        const [cRes, sRes, bRes, nRes] = await Promise.all([
            db.query("SELECT * FROM customers WHERE id = $1 AND studio_id = $2", [guest.customerId, guest.studioId]),
            db.query("SELECT * FROM sessions WHERE customer_id = $1 AND studio_id = $2 ORDER BY session_number ASC", [guest.customerId, guest.studioId]),
            db.query(`SELECT rt.id, rt.kind, rt.points, rt.description_fa, rt.description_en, rt.created_at, r.code AS badge_code, r.icon
         FROM reward_transactions rt
         LEFT JOIN rewards r ON r.id = rt.reward_id
         WHERE rt.customer_id = $1 ORDER BY rt.created_at DESC LIMIT 60`, [guest.customerId]),
            db.query("SELECT * FROM notifications WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 30", [guest.customerId]),
        ]);
        const codeRes = await db.query("SELECT code FROM care_codes WHERE customer_id = $1 AND is_active = TRUE ORDER BY created_at DESC LIMIT 1", [guest.customerId]);
        res.json({
            customer: { ...cRes.rows[0], care_code: codeRes.rows[0]?.code ?? "" },
            sessions: sRes.rows,
            reward_history: bRes.rows,
            notifications: nRes.rows,
        });
    });
    api.patch("/guest/profile", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const schema = z.object({
            display_name: z.string().max(80).optional(),
            phone: z.string().max(30).optional(),
            preferred_lang: z.enum(["fa", "en"]).optional(),
            theme_mode: z.enum(["dark", "light"]).optional(),
            sound_enabled: z.boolean().optional(),
            haptics_enabled: z.boolean().optional(),
            animations_enabled: z.boolean().optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی نامعتبر" });
        const d = parsed.data;
        await db.query(`UPDATE customers SET
        display_name = COALESCE($1, display_name),
        phone = COALESCE($2, phone),
        preferred_lang = COALESCE($3, preferred_lang),
        theme_mode = COALESCE($4, theme_mode),
        sound_enabled = COALESCE($5, sound_enabled),
        haptics_enabled = COALESCE($6, haptics_enabled),
        animations_enabled = COALESCE($7, animations_enabled),
        updated_at = NOW()
       WHERE id = $8 AND studio_id = $9`, [d.display_name ?? null, d.phone ?? null, d.preferred_lang ?? null, d.theme_mode ?? null, d.sound_enabled ?? null, d.haptics_enabled ?? null, d.animations_enabled ?? null, guest.customerId, guest.studioId]);
        const updated = await db.query("SELECT * FROM customers WHERE id = $1", [guest.customerId]);
        res.json({ customer: updated.rows[0] });
    });
    api.delete("/guest/account", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        await db.query("DELETE FROM customers WHERE id = $1 AND studio_id = $2", [guest.customerId, guest.studioId]);
        await audit(guest.studioId, "customer", guest.customerId, "delete_account", "customer", guest.customerId);
        res.json({ ok: true, deleted: true });
    });
    // ==================== MULTI-SESSION & SCHEDULE ====================
    api.get("/sessions", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const sRes = await db.query("SELECT * FROM sessions WHERE customer_id = $1 AND studio_id = $2 ORDER BY session_number ASC", [guest.customerId, guest.studioId]);
        res.json({ sessions: sRes.rows });
    });
    api.post("/sessions", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const schema = z.object({
            session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            session_type: z.enum(["new_tattoo", "touch_up", "cover_up", "multi_part"]).default("new_tattoo"),
            title: z.string().max(120).optional().default(""),
            placement: z.string().max(120).optional().default(""),
            dressing_type: z.enum(["standard", "second_skin", "plastic_wrap", "custom"]).optional().default("standard"),
            dressing_notes: z.string().max(500).optional().default(""),
            notification_hour: z.number().int().min(6).max(22).optional().default(10),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی نامعتبر" });
        const d = parsed.data;
        const countRes = await db.query("SELECT COUNT(*)::int AS cnt FROM sessions WHERE customer_id = $1", [guest.customerId]);
        const nextNum = (countRes.rows[0]?.cnt ?? 0) + 1;
        const studioRes = await db.query("SELECT default_aftercare_days FROM studios WHERE id = $1", [guest.studioId]);
        const aftercareDays = studioRes.rows[0]?.default_aftercare_days ?? 30;
        const sessionId = makeId("ses");
        const planId = makeId("pln");
        await db.transaction(async (tx) => {
            await tx.query(`INSERT INTO sessions (
          id, studio_id, customer_id, session_number, title, session_type, placement,
          session_date, dressing_type, dressing_notes, aftercare_days, notification_hour
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, [
                sessionId, guest.studioId, guest.customerId, nextNum,
                d.title || `جلسهٔ شماره ${nextNum}`, d.session_type, d.placement,
                d.session_date, d.dressing_type, d.dressing_notes, aftercareDays, d.notification_hour,
            ]);
            await tx.query(`INSERT INTO care_plans (id, studio_id, session_id, template_id, plan_version_id)
         VALUES ($1,$2,$3,$4,$5)`, [planId, guest.studioId, sessionId, DEFAULT_TEMPLATE_ID, DEFAULT_VERSION_ID]);
        });
        const sRes = await db.query("SELECT * FROM sessions WHERE id = $1", [sessionId]);
        const session = sRes.rows[0];
        await rebuildNotificationSchedules(guest.studioId, guest.customerId, session);
        res.status(201).json({ session });
    });
    api.patch("/sessions/:id", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const sessionId = String(String(req.params.id));
        const schema = z.object({
            session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
            title: z.string().max(120).optional(),
            placement: z.string().max(120).optional(),
            status: z.enum(["scheduled", "in_aftercare", "completed", "cancelled"]).optional(),
            dressing_type: z.enum(["standard", "second_skin", "plastic_wrap", "custom"]).optional(),
            dressing_notes: z.string().max(500).optional(),
            notification_hour: z.number().int().min(6).max(22).optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی نامعتبر" });
        const d = parsed.data;
        const up = await db.query(`UPDATE sessions SET
        session_date = COALESCE($1, session_date),
        title = COALESCE($2, title),
        placement = COALESCE($3, placement),
        status = COALESCE($4, status),
        dressing_type = COALESCE($5, dressing_type),
        dressing_notes = COALESCE($6, dressing_notes),
        notification_hour = COALESCE($7, notification_hour),
        updated_at = NOW()
       WHERE id = $8 AND customer_id = $9 AND studio_id = $10
       RETURNING *`, [d.session_date ?? null, d.title ?? null, d.placement ?? null, d.status ?? null, d.dressing_type ?? null, d.dressing_notes ?? null, d.notification_hour ?? null, sessionId, guest.customerId, guest.studioId]);
        if (!up.rows[0])
            return res.status(404).json({ error: "جلسه یافت نشد." });
        await rebuildNotificationSchedules(guest.studioId, guest.customerId, up.rows[0]);
        res.json({ session: up.rows[0] });
    });
    api.post("/sessions/:id/end", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const endedAt = typeof req.body?.ended_at === "string" ? req.body.ended_at : new Date().toISOString();
        const up = await db.query(`UPDATE sessions SET session_ended_at = $1::timestamptz, status = 'in_aftercare', updated_at = NOW()
       WHERE id = $2 AND customer_id = $3 AND studio_id = $4 RETURNING *`, [endedAt, String(req.params.id), guest.customerId, guest.studioId]);
        if (!up.rows[0])
            return res.status(404).json({ error: "جلسه یافت نشد." });
        await rebuildNotificationSchedules(guest.studioId, guest.customerId, up.rows[0]);
        res.json({ session: up.rows[0] });
    });
    api.get("/sessions/:id/schedule", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const sessionId = String(String(req.params.id));
        const [allSessRes, compRes, studioRes] = await Promise.all([
            db.query("SELECT * FROM sessions WHERE customer_id = $1 AND studio_id = $2", [guest.customerId, guest.studioId]),
            db.query("SELECT task_id, task_day_key FROM task_completions WHERE session_id = $1 AND customer_id = $2", [sessionId, guest.customerId]),
            db.query("SELECT long_term_after_hours FROM studios WHERE id = $1", [guest.studioId]),
        ]);
        const session = allSessRes.rows.find((s) => s.id === sessionId);
        if (!session)
            return res.status(404).json({ error: "جلسه یافت نشد." });
        const tasks = await loadStudioTasks(guest.studioId);
        const completedKeys = new Set(compRes.rows.map((r) => `${r.task_id}::${r.task_day_key}`));
        const simDate = typeof req.query.simDate === "string" && process.env.NODE_ENV !== "production" ? new Date(`${req.query.simDate}T12:00:00+03:30`) : new Date();
        const schedule = computeSessionSchedule({
            session,
            tasks,
            completedKeys,
            otherSessions: allSessRes.rows,
            now: simDate,
            longTermAfterHours: studioRes.rows[0]?.long_term_after_hours ?? 96,
        });
        res.json({ session, schedule });
    });
    // ==================== TASKS, POINTS & OFFLINE SYNC ====================
    api.post("/tasks/complete", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const schema = z.object({
            session_id: z.string().min(1),
            task_id: z.string().min(1),
            task_day_key: z.string().min(1),
            completed_offline: z.boolean().optional().default(false),
            completed_at: z.string().optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی نامعتبر" });
        const d = parsed.data;
        try {
            const result = await completeTaskTx(guest.studioId, guest.customerId, d.session_id, d.task_id, d.task_day_key, d.completed_offline, d.completed_at);
            res.json(result);
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : "ERROR";
            if (msg === "SESSION_NOT_FOUND" || msg === "TASK_NOT_FOUND")
                return res.status(404).json({ error: "مورد یافت نشد." });
            throw err;
        }
    });
    api.post("/sync", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const schema = z.object({
            completions: z.array(z.object({
                session_id: z.string().min(1),
                task_id: z.string().min(1),
                task_day_key: z.string().min(1),
                completed_at: z.string().optional(),
            })).max(200),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "دادهٔ همگام‌سازی نامعتبر است." });
        let newlyAwarded = 0;
        let duplicatesSkipped = 0;
        let totalPointsAdded = 0;
        for (const item of parsed.data.completions) {
            try {
                const r = await completeTaskTx(guest.studioId, guest.customerId, item.session_id, item.task_id, item.task_day_key, true, item.completed_at);
                if (r.awarded) {
                    newlyAwarded++;
                    totalPointsAdded += r.points_awarded;
                }
                else {
                    duplicatesSkipped++;
                }
            }
            catch {
                // skip invalid item without aborting rest of offline queue
            }
        }
        const cRes = await db.query("SELECT total_points FROM customers WHERE id = $1", [guest.customerId]);
        res.json({
            ok: true,
            newly_awarded: newlyAwarded,
            duplicates_skipped: duplicatesSkipped,
            points_added: totalPointsAdded,
            total_points: cRes.rows[0]?.total_points ?? 0,
        });
    });
    // ==================== EDUCATION & NOTIFICATIONS ====================
    api.get("/education", async (req, res) => {
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        const cat = typeof req.query.category === "string" ? req.query.category.trim() : "";
        const [cats, articles] = await Promise.all([
            db.query("SELECT * FROM content_categories WHERE studio_id = $1 ORDER BY sort_order ASC", [DEFAULT_STUDIO_ID]),
            db.query(`SELECT e.*, c.code AS category_code, c.title_fa AS category_fa, c.title_en AS category_en
         FROM educational_contents e
         JOIN content_categories c ON c.id = e.category_id
         WHERE e.studio_id = $1 AND e.status = 'published'
           AND ($2 = '' OR c.code = $2)
           AND ($3 = '' OR e.title_fa ILIKE '%' || $3 || '%' OR e.title_en ILIKE '%' || $3 || '%' OR e.body_fa ILIKE '%' || $3 || '%')
         ORDER BY e.sort_order ASC`, [DEFAULT_STUDIO_ID, cat, q]),
        ]);
        res.json({ categories: cats.rows, articles: articles.rows });
    });
    api.get("/notifications", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const [inbox, schedules] = await Promise.all([
            db.query("SELECT * FROM notifications WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 50", [guest.customerId]),
            db.query("SELECT * FROM notification_schedules WHERE customer_id = $1 AND status = 'scheduled' ORDER BY fire_at ASC LIMIT 60", [guest.customerId]),
        ]);
        res.json({ inbox: inbox.rows, schedules: schedules.rows });
    });
    api.patch("/notifications/:id/read", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        await db.query("UPDATE notifications SET is_read = TRUE WHERE id = $1 AND customer_id = $2", [String(req.params.id), guest.customerId]);
        res.json({ ok: true });
    });
    // ==================== ADMIN AUTH ====================
    const loginHits = new Map();
    function isoDay(value) {
        if (value instanceof Date)
            return value.toISOString().slice(0, 10);
        return String(value ?? "").slice(0, 10);
    }
    async function customerConsented(customerId) {
        const r = await db.query("SELECT share_consent_at FROM customers WHERE id = $1", [customerId]);
        return Boolean(r.rows[0]?.share_consent_at);
    }
    api.get("/guest/consent", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const r = await db.query("SELECT share_consent_at FROM customers WHERE id = $1", [guest.customerId]);
        res.json({ share_consent_at: r.rows[0]?.share_consent_at ?? null });
    });
    api.post("/guest/consent", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        if (req.body?.accepted !== true)
            return res.status(400).json({ error: "پذیرش لازم است." });
        await db.query("UPDATE customers SET share_consent_at = COALESCE(share_consent_at, NOW()), updated_at = NOW() WHERE id = $1", [guest.customerId]);
        const r = await db.query("SELECT share_consent_at FROM customers WHERE id = $1", [guest.customerId]);
        await audit(guest.studioId, "customer", guest.customerId, "share_consent", "customer", guest.customerId);
        res.json({ share_consent_at: r.rows[0]?.share_consent_at ?? null });
    });
    api.get("/guest/journal", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const notes = await db.query("SELECT id, session_id, client_id, note_date, body, created_at FROM care_journal_notes WHERE customer_id = $1 AND studio_id = $2 ORDER BY note_date DESC, created_at DESC", [guest.customerId, guest.studioId]);
        const photos = await db.query("SELECT id, session_id, client_id, photo_date, mime_type, byte_size, created_at FROM healing_photos WHERE customer_id = $1 AND studio_id = $2 ORDER BY photo_date ASC, created_at ASC", [guest.customerId, guest.studioId]);
        res.json({
            notes: notes.rows.map((n) => ({ ...n, note_date: isoDay(n.note_date) })),
            photos: photos.rows.map((n) => ({ ...n, photo_date: isoDay(n.photo_date) })),
        });
    });
    api.post("/guest/journal/notes", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        if (!(await customerConsented(guest.customerId)))
            return res.status(403).json({ error: "ابتدا اطلاع‌رسانی اشتراک‌گذاری را بپذیرید." });
        const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
        const noteDate = typeof req.body?.note_date === "string" ? req.body.note_date.slice(0, 10) : "";
        const sessionId = typeof req.body?.session_id === "string" ? req.body.session_id : null;
        const clientId = typeof req.body?.client_id === "string" ? req.body.client_id.slice(0, 80) : null;
        if (!body || body.length > 4000 || !/^\d{4}-\d{2}-\d{2}$/.test(noteDate))
            return res.status(400).json({ error: "یادداشت نامعتبر است." });
        if (sessionId) {
            const own = await db.query("SELECT id FROM sessions WHERE id = $1 AND customer_id = $2", [sessionId, guest.customerId]);
            if (!own.rows[0])
                return res.status(404).json({ error: "جلسه یافت نشد." });
        }
        if (clientId) {
            const existing = await db.query("SELECT id, session_id, client_id, note_date, body, created_at FROM care_journal_notes WHERE customer_id = $1 AND client_id = $2", [guest.customerId, clientId]);
            if (existing.rows[0])
                return res.json({ note: { ...existing.rows[0], note_date: isoDay(existing.rows[0].note_date) } });
        }
        const id = makeId("note");
        await db.query("INSERT INTO care_journal_notes (id, studio_id, customer_id, session_id, client_id, note_date, body) VALUES ($1,$2,$3,$4,$5,$6,$7)", [id, guest.studioId, guest.customerId, sessionId, clientId, noteDate, body]);
        const saved = await db.query("SELECT id, session_id, client_id, note_date, body, created_at FROM care_journal_notes WHERE id = $1", [id]);
        res.json({ note: { ...saved.rows[0], note_date: isoDay(saved.rows[0].note_date) } });
    });
    api.delete("/guest/journal/notes/:id", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        await db.query("DELETE FROM care_journal_notes WHERE id = $1 AND customer_id = $2", [String(req.params.id), guest.customerId]);
        res.json({ ok: true });
    });
    api.post("/guest/journal/photos", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        if (!(await customerConsented(guest.customerId)))
            return res.status(403).json({ error: "ابتدا اطلاع‌رسانی اشتراک‌گذاری را بپذیرید." });
        const photoDate = typeof req.body?.photo_date === "string" ? req.body.photo_date.slice(0, 10) : "";
        const sessionId = typeof req.body?.session_id === "string" ? req.body.session_id : null;
        const clientId = typeof req.body?.client_id === "string" ? req.body.client_id.slice(0, 80) : null;
        const mime = typeof req.body?.mime_type === "string" ? req.body.mime_type : "image/jpeg";
        const data = typeof req.body?.data_base64 === "string" ? req.body.data_base64 : "";
        if (!/^\d{4}-\d{2}-\d{2}$/.test(photoDate) || !data)
            return res.status(400).json({ error: "عکس نامعتبر است." });
        if (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp")
            return res.status(400).json({ error: "فقط عکس پذیرفته می‌شود." });
        if (sessionId) {
            const own = await db.query("SELECT id FROM sessions WHERE id = $1 AND customer_id = $2", [sessionId, guest.customerId]);
            if (!own.rows[0])
                return res.status(404).json({ error: "جلسه یافت نشد." });
        }
        if (clientId) {
            const existing = await db.query("SELECT id, session_id, client_id, photo_date, mime_type, byte_size, created_at FROM healing_photos WHERE customer_id = $1 AND client_id = $2", [guest.customerId, clientId]);
            if (existing.rows[0])
                return res.json({ photo: { ...existing.rows[0], photo_date: isoDay(existing.rows[0].photo_date) } });
        }
        try {
            const savedMedia = saveValidatedMedia({ mimeType: mime, originalName: "healing", base64Data: data });
            const id = makeId("photo");
            await db.query("INSERT INTO healing_photos (id, studio_id, customer_id, session_id, client_id, photo_date, mime_type, byte_size, storage_path) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, guest.studioId, guest.customerId, sessionId, clientId, photoDate, mime, savedMedia.byteSize, savedMedia.storagePath]);
            res.json({ photo: { id, session_id: sessionId, client_id: clientId, photo_date: photoDate, mime_type: mime, byte_size: savedMedia.byteSize } });
        }
        catch {
            res.status(400).json({ error: "ذخیرهٔ عکس انجام نشد." });
        }
    });
    api.get("/guest/journal/photos/:id/file", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const row = await db.query("SELECT storage_path, mime_type FROM healing_photos WHERE id = $1 AND customer_id = $2", [String(req.params.id), guest.customerId]);
        if (!row.rows[0])
            return res.status(404).json({ error: "عکس یافت نشد." });
        const buf = readStoredMedia(row.rows[0].storage_path);
        if (!buf)
            return res.status(404).json({ error: "عکس یافت نشد." });
        res.setHeader("Content-Type", row.rows[0].mime_type);
        res.setHeader("Cache-Control", "private, no-store");
        res.send(buf);
    });
    api.delete("/guest/journal/photos/:id", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const row = await db.query("SELECT storage_path FROM healing_photos WHERE id = $1 AND customer_id = $2", [String(req.params.id), guest.customerId]);
        if (row.rows[0]) {
            await db.query("DELETE FROM healing_photos WHERE id = $1 AND customer_id = $2", [String(req.params.id), guest.customerId]);
            try {
                unlinkSync(row.rows[0].storage_path);
            }
            catch { }
        }
        res.json({ ok: true });
    });
    api.get("/admin/customers/:id/detail", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const customerId = String(req.params.id);
        const cRes = await db.query("SELECT id, display_name, phone, total_points, preferred_lang, share_consent_at, created_at, updated_at FROM customers WHERE id = $1 AND studio_id = $2", [customerId, admin.studioId]);
        if (!cRes.rows[0])
            return res.status(404).json({ error: "مشتری یافت نشد." });
        const sessions = await db.query("SELECT * FROM sessions WHERE customer_id = $1 AND studio_id = $2 ORDER BY session_date DESC", [customerId, admin.studioId]);
        const tasks = await loadStudioTasks(admin.studioId);
        const studioRes = await db.query("SELECT long_term_after_hours FROM studios WHERE id = $1", [admin.studioId]);
        const sessionViews = [];
        let missedDays = 0;
        let streak = 0;
        let dueTotal = 0;
        let dueDone = 0;
        let lastActivity = null;
        for (const session of sessions.rows) {
            const comp = await db.query("SELECT task_id, task_day_key, completed_at FROM task_completions WHERE session_id = $1 AND customer_id = $2", [session.id, customerId]);
            for (const c of comp.rows) {
                const at = String(c.completed_at);
                if (!lastActivity || at > lastActivity)
                    lastActivity = at;
            }
            const schedule = computeSessionSchedule({
                session,
                tasks,
                completedKeys: new Set(comp.rows.map((r) => `${r.task_id}::${r.task_day_key}`)),
                otherSessions: sessions.rows,
                now: new Date(),
                longTermAfterHours: studioRes.rows[0]?.long_term_after_hours ?? 96,
            });
            const past = schedule.all_stage_days.filter((d) => d.is_due && !d.is_today && !d.is_future && d.total_count > 0);
            const missed = past.filter((d) => d.completed_count === 0);
            missedDays += missed.length;
            dueTotal += schedule.due_task_count;
            dueDone += schedule.completed_due_count;
            let run = 0;
            for (const d of [...past].sort((a, b) => b.date_iso.localeCompare(a.date_iso))) {
                if (d.completed_count > 0)
                    run++;
                else
                    break;
            }
            streak = Math.max(streak, run);
            sessionViews.push({
                id: session.id,
                title: session.title,
                session_date: isoDay(session.session_date),
                status: session.status,
                session_points: session.session_points,
                progress_percent: schedule.progress_percent,
                missed_days: missed.length,
                streak: run,
                days: schedule.all_stage_days.map((d) => ({
                    date_iso: d.date_iso,
                    completed_count: d.completed_count,
                    total_count: d.total_count,
                    is_future: d.is_future,
                })),
            });
        }
        const notes = await db.query("SELECT id, session_id, note_date, body, created_at FROM care_journal_notes WHERE customer_id = $1 AND studio_id = $2 ORDER BY note_date DESC", [customerId, admin.studioId]);
        const photos = await db.query("SELECT id, session_id, photo_date, mime_type, created_at FROM healing_photos WHERE customer_id = $1 AND studio_id = $2 ORDER BY photo_date ASC", [customerId, admin.studioId]);
        const completions = await db.query("SELECT session_id, task_day_key, points_awarded, completed_at FROM task_completions WHERE customer_id = $1 AND studio_id = $2 ORDER BY completed_at DESC LIMIT 80", [customerId, admin.studioId]);
        res.json({
            customer: { ...cRes.rows[0], care_code: (await db.query("SELECT code FROM care_codes WHERE customer_id = $1 AND is_active = TRUE ORDER BY created_at DESC LIMIT 1", [customerId])).rows[0]?.code ?? "" },
            sessions: sessionViews,
            notes: notes.rows.map((n) => ({ ...n, note_date: isoDay(n.note_date) })),
            photos: photos.rows.map((n) => ({ ...n, photo_date: isoDay(n.photo_date) })),
            completions: completions.rows,
            stats: {
                completion_percent: dueTotal ? Math.round((dueDone / dueTotal) * 100) : 0,
                missed_days: missedDays,
                streak,
                last_activity: lastActivity,
                falling_behind: missedDays >= 2,
            },
        });
    });
    api.get("/admin/customers/:id/photos/:photoId/file", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const row = await db.query("SELECT storage_path, mime_type FROM healing_photos WHERE id = $1 AND customer_id = $2 AND studio_id = $3", [String(req.params.photoId), String(req.params.id), admin.studioId]);
        if (!row.rows[0])
            return res.status(404).json({ error: "عکس یافت نشد." });
        const buf = readStoredMedia(row.rows[0].storage_path);
        if (!buf)
            return res.status(404).json({ error: "عکس یافت نشد." });
        res.setHeader("Content-Type", row.rows[0].mime_type);
        res.setHeader("Cache-Control", "private, no-store");
        res.send(buf);
    });
    const CARE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    function makeCareCode() {
        const buf = randomBytes(6);
        let out = "";
        for (let i = 0; i < 6; i++)
            out += CARE_ALPHABET[buf[i] % CARE_ALPHABET.length];
        return out;
    }
    async function uniqueCareCode() {
        for (let i = 0; i < 20; i++) {
            const code = makeCareCode();
            const exists = await db.query("SELECT id FROM care_codes WHERE code = $1", [code]);
            if (!exists.rows[0])
                return code;
        }
        throw new Error("care code collision");
    }
    async function issueCareCode(studioId, customerId) {
        await db.query("UPDATE care_codes SET is_active = FALSE, disabled_at = NOW() WHERE customer_id = $1 AND is_active = TRUE", [customerId]);
        const code = await uniqueCareCode();
        await db.query("INSERT INTO care_codes (id, studio_id, customer_id, code, is_active) VALUES ($1,$2,$3,$4,TRUE)", [makeId("code"), studioId, customerId, code]);
        return code;
    }
    api.post("/admin/customers", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const schema = z.object({
            display_name: z.string().min(1).max(80),
            phone: z.string().max(30).optional().default(""),
            notes: z.string().max(500).optional().default(""),
            sessions: z.array(z.object({
                session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
                placement: z.string().max(120).optional().default(""),
                title: z.string().max(120).optional().default(""),
            })).min(1).max(12),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی نامعتبر است." });
        const d = parsed.data;
        const studioRes = await db.query("SELECT default_aftercare_days FROM studios WHERE id = $1", [admin.studioId]);
        const aftercareDays = studioRes.rows[0]?.default_aftercare_days ?? 30;
        const customerId = makeId("cust");
        await db.query("INSERT INTO customers (id, studio_id, display_name, phone) VALUES ($1,$2,$3,$4)", [customerId, admin.studioId, d.display_name, d.phone]);
        let n = 0;
        for (const sess of d.sessions) {
            n++;
            const sessionId = makeId("ses");
            await db.query(`INSERT INTO sessions (id, studio_id, customer_id, session_number, title, session_type, placement, session_date, dressing_notes, aftercare_days)
         VALUES ($1,$2,$3,$4,$5,'new_tattoo',$6,$7,$8,$9)`, [sessionId, admin.studioId, customerId, n, sess.title || `جلسهٔ شماره ${n}`, sess.placement || d.notes, sess.session_date, d.notes, aftercareDays]);
            await db.query("INSERT INTO care_plans (id, studio_id, session_id, template_id, plan_version_id) VALUES ($1,$2,$3,$4,$5)", [makeId("pln"), admin.studioId, sessionId, DEFAULT_TEMPLATE_ID, DEFAULT_VERSION_ID]);
        }
        const code = await issueCareCode(admin.studioId, customerId);
        await audit(admin.studioId, "admin", admin.adminId, "create_customer", "customer", customerId);
        res.status(201).json({ customer_id: customerId, care_code: code });
    });
    api.post("/admin/customers/:id/code/regenerate", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const own = await db.query("SELECT id FROM customers WHERE id = $1 AND studio_id = $2", [String(req.params.id), admin.studioId]);
        if (!own.rows[0])
            return res.status(404).json({ error: "مشتری یافت نشد." });
        const code = await issueCareCode(admin.studioId, String(req.params.id));
        await audit(admin.studioId, "admin", admin.adminId, "regenerate_care_code", "customer", String(req.params.id));
        res.json({ care_code: code });
    });
    api.post("/admin/customers/:id/code/disable", requireAdmin, async (req, res) => {
        const admin = req.admin;
        await db.query("UPDATE care_codes SET is_active = FALSE, disabled_at = NOW() WHERE customer_id = $1 AND studio_id = $2 AND is_active = TRUE", [String(req.params.id), admin.studioId]);
        await audit(admin.studioId, "admin", admin.adminId, "disable_care_code", "customer", String(req.params.id));
        res.json({ ok: true });
    });
    const codeHits = new Map();
    api.post("/guest/activate", async (req, res) => {
        const ip = req.ip || "local";
        const nowMs = Date.now();
        const hit = codeHits.get(ip);
        if (!hit || hit.resetAt < nowMs)
            codeHits.set(ip, { count: 1, resetAt: nowMs + 15 * 60_000 });
        else {
            hit.count++;
            if (hit.count > 12)
                return res.status(429).json({ error: "تلاش‌های زیاد. کمی بعد دوباره امتحان کنید." });
        }
        const raw = typeof req.body?.code === "string" ? req.body.code : "";
        const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (code.length !== 6)
            return res.status(400).json({ error: "کد مراقبت باید ۶ حرف یا عدد باشد." });
        const found = await db.query("SELECT customer_id, studio_id, is_active FROM care_codes WHERE code = $1", [code]);
        const row = found.rows[0];
        if (!row || !row.is_active)
            return res.status(404).json({ error: "کد مراقبت معتبر نیست." });
        const token = randomToken(32);
        const existing = await db.query("SELECT id FROM guest_identities WHERE customer_id = $1 LIMIT 1", [row.customer_id]);
        if (existing.rows[0]) {
            await db.query("UPDATE guest_identities SET token_hash = $1, last_seen_at = NOW() WHERE id = $2", [sha256(token), existing.rows[0].id]);
        }
        else {
            await db.query("INSERT INTO guest_identities (id, studio_id, customer_id, token_hash, recovery_code_hash) VALUES ($1,$2,$3,$4,$5)", [makeId("gst"), row.studio_id, row.customer_id, sha256(token), sha256(randomToken(16))]);
        }
        const customer = await db.query("SELECT id, display_name, phone, preferred_lang, total_points FROM customers WHERE id = $1", [row.customer_id]);
        const sessions = await db.query("SELECT * FROM sessions WHERE customer_id = $1 ORDER BY session_date ASC", [row.customer_id]);
        res.json({ token, customer: customer.rows[0], sessions: sessions.rows, care_code: code });
    });
    api.post("/guest/migrate-local", async (req, res) => {
        const guest = await getGuest(req);
        if (!guest)
            return res.status(401).json({ error: "دسترسی غیرمجاز" });
        const sessionsIn = Array.isArray(req.body?.sessions) ? req.body.sessions : [];
        const serverSessions = await db.query("SELECT * FROM sessions WHERE customer_id = $1 AND studio_id = $2 ORDER BY session_date ASC", [guest.customerId, guest.studioId]);
        let migrated = 0;
        for (let i = 0; i < sessionsIn.length; i++) {
            const local = sessionsIn[i];
            const date = String(local.session_date || "").slice(0, 10);
            const target = serverSessions.rows.find((s) => String(s.session_date).slice(0, 10) === date) || serverSessions.rows[i] || serverSessions.rows[0];
            if (!target)
                continue;
            for (const key of local.completed_keys || []) {
                const [taskId, dayKey] = String(key).split("::");
                if (!taskId || !dayKey)
                    continue;
                try {
                    const r = await completeTaskTx(guest.studioId, guest.customerId, target.id, taskId, dayKey, true);
                    if (r.awarded)
                        migrated++;
                }
                catch {
                    /* skip unknown task */
                }
            }
        }
        res.json({ ok: true, migrated });
    });
    function tehranDateOf(iso) {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime()))
            return iso.slice(0, 10);
        const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" });
        return fmt.format(d);
    }
    async function syncBookingsIntoInkcare(studioId) {
        if (!bookingReadConfigured())
            return { configured: false, synced: 0 };
        let rows;
        try {
            rows = await readBookingAppointments();
        }
        catch (err) {
            return { configured: true, synced: 0, error: "خواندن نوبت‌ها انجام نشد." };
        }
        const studioRes = await db.query("SELECT default_aftercare_days FROM studios WHERE id = $1", [studioId]);
        const aftercareDays = studioRes.rows[0]?.default_aftercare_days ?? 30;
        let synced = 0;
        for (const b of rows) {
            if (["cancelled", "canceled", "rejected"].includes(b.status))
                continue;
            const existing = await db.query("SELECT booking_id, session_id FROM booking_links WHERE booking_id = $1", [b.id]);
            if (existing.rows[0]) {
                if (existing.rows[0].session_id) {
                    const newDay = tehranDateOf(b.slot_start);
                    await db.query("UPDATE sessions SET session_date = $1, updated_at = NOW() WHERE id = $2 AND session_date::text <> $1", [newDay, existing.rows[0].session_id]);
                }
                continue;
            }
            const customerId = makeId("cust");
            const sessionId = makeId("ses");
            const day = tehranDateOf(b.slot_start);
            await db.query("INSERT INTO customers (id, studio_id, display_name, phone) VALUES ($1,$2,$3,$4)", [customerId, studioId, b.customer_name || "مشتری", b.customer_phone || ""]);
            await db.query(`INSERT INTO sessions (id, studio_id, customer_id, session_number, title, session_type, placement, session_date, dressing_notes, aftercare_days)
         VALUES ($1,$2,$3,1,$4,'new_tattoo',$5,$6,$7,$8)`, [sessionId, studioId, customerId, b.service_title || "جلسهٔ تاتو", b.service_title || "", day, b.note || "", aftercareDays]);
            await db.query("INSERT INTO care_plans (id, studio_id, session_id, template_id, plan_version_id) VALUES ($1,$2,$3,$4,$5)", [makeId("pln"), studioId, sessionId, DEFAULT_TEMPLATE_ID, DEFAULT_VERSION_ID]);
            await db.query("INSERT INTO booking_links (booking_id, studio_id, customer_id, session_id) VALUES ($1,$2,$3,$4)", [b.id, studioId, customerId, sessionId]);
            await issueCareCode(studioId, customerId);
            synced++;
        }
        return { configured: true, synced };
    }
    api.get("/admin/booking-calendar", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const sync = await syncBookingsIntoInkcare(admin.studioId);
        const links = await db.query("SELECT booking_id, customer_id, session_id FROM booking_links WHERE studio_id = $1", [admin.studioId]);
        const items = [];
        for (const link of links.rows) {
            const customer = await db.query("SELECT display_name, phone, total_points FROM customers WHERE id = $1", [link.customer_id]);
            const session = await db.query("SELECT * FROM sessions WHERE id = $1", [link.session_id]);
            const code = await db.query("SELECT code FROM care_codes WHERE customer_id = $1 AND is_active = TRUE ORDER BY created_at DESC LIMIT 1", [link.customer_id]);
            const sess = session.rows[0];
            let completion = 0;
            let missed = 0;
            if (sess) {
                const comp = await db.query("SELECT task_id, task_day_key FROM task_completions WHERE session_id = $1", [sess.id]);
                const tasks = await loadStudioTasks(admin.studioId);
                const schedule = computeSessionSchedule({ session: sess, tasks, completedKeys: new Set(comp.rows.map((r) => `${r.task_id}::${r.task_day_key}`)), now: new Date() });
                completion = schedule.progress_percent;
                missed = schedule.all_stage_days.filter((d) => d.is_due && !d.is_today && !d.is_future && d.total_count > 0 && d.completed_count === 0).length;
            }
            items.push({
                booking_id: link.booking_id,
                customer_id: link.customer_id,
                name: customer.rows[0]?.display_name || "",
                phone: customer.rows[0]?.phone || "",
                care_code: code.rows[0]?.code || "",
                session_date: sess ? isoDay(sess.session_date) : "",
                points: customer.rows[0]?.total_points || 0,
                completion_percent: completion,
                missed_days: missed,
                falling_behind: missed >= 2,
            });
        }
        res.json({ ...sync, appointments: items });
    });
    const pendingStudioChecks = new Map();
    function studioCookie(req) {
        const raw = req.header("cookie") || "";
        if (!raw || raw.length > 16384)
            return "";
        const allowed = ["kasbokar.session_token", "__Secure-kasbokar.session_token", "__Host-grok-auth.session_token"];
        return raw.split(";").map((p) => p.trim()).filter((p) => {
            const eq = p.indexOf("=");
            return eq > 0 && allowed.includes(p.slice(0, eq)) && p.length > eq + 1;
        }).join("; ");
    }
    function studioBinding(cookie) {
        return createHmac("sha256", sessionSecret).update("inkcare-studio-sso:" + cookie).digest("hex");
    }
    function checkStudioOwner(cookie) {
        if (!cookie)
            return Promise.resolve("unauthenticated");
        const existing = pendingStudioChecks.get(cookie);
        if (existing)
            return existing;
        const base = opts.studioAuthUrl ?? process.env.INKCARE_STUDIO_AUTH_URL ?? (process.env.NODE_ENV === "production" ? "http://web:8080" : "");
        if (!base)
            return Promise.resolve("unavailable");
        const check = (async () => {
            try {
                const r = await fetch(base.replace(/\/+$/, "") + "/api/inkcare-owner", {
                    method: "GET",
                    headers: { cookie, accept: "application/json" },
                    redirect: "error",
                    signal: AbortSignal.timeout(5000),
                });
                if (r.status === 401)
                    return "unauthenticated";
                if (r.status === 403)
                    return "forbidden";
                if (!r.ok)
                    return "unavailable";
                const data = await r.json();
                return data.authenticated === true && data.owner === true ? "owner" : "forbidden";
            }
            catch {
                // Never log cookies or request details.
                return "unavailable";
            }
        })();
        pendingStudioChecks.set(cookie, check);
        void check.finally(() => pendingStudioChecks.delete(cookie));
        return check;
    }
    // An SSO token is valid only while the same studio session still belongs to the owner.
    api.use(async (req, res, next) => {
        try {
            const admin = getAdmin(req);
            if (!admin?.ssoBinding)
                return next();
            const cookie = studioCookie(req);
            if (!cookie || studioBinding(cookie) !== admin.ssoBinding) {
                return res.status(401).json({ error: "ورود مدیر الزامی است." });
            }
            const status = await checkStudioOwner(cookie);
            if (status !== "owner")
                return res.status(401).json({ error: "ورود مدیر الزامی است." });
            const active = await db.query("SELECT id FROM admin_users WHERE id = $1 AND is_active = TRUE", [admin.adminId]);
            if (!active.rows[0])
                return res.status(401).json({ error: "ورود مدیر الزامی است." });
            next();
        }
        catch (err) {
            next(err);
        }
    });
    api.post("/admin/sso", async (req, res) => {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Vary", "Cookie");
        const origin = req.header("origin");
        const fetchSite = req.header("sec-fetch-site");
        const sameHost = origin ? (() => {
            try {
                return new URL(origin).host === req.header("host");
            }
            catch {
                return false;
            }
        })() : true;
        const allowedOrigin = !origin || origin === "https://kasbokarapp.com" || origin === "https://www.kasbokarapp.com" || sameHost;
        if (req.header("x-inkcare-sso") !== "1" || !allowedOrigin || (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none")) {
            return res.status(403).json({ error: "درخواست ورود معتبر نیست.", reason: "forbidden" });
        }
        const cookie = studioCookie(req);
        const status = await checkStudioOwner(cookie);
        if (status !== "owner") {
            return res.status(status === "forbidden" ? 403 : status === "unavailable" ? 503 : 401)
                .json({ error: "برای ورود خودکار، با حساب مالک وارد پنل استودیو شوید.", reason: status });
        }
        const adminEmail = (process.env.ADMIN_DEFAULT_EMAIL || "peyman.zibaeifar2032@gmail.com").trim().toLowerCase();
        const aRes = await db.query("SELECT id, studio_id, email, full_name, role FROM admin_users WHERE email = $1 AND studio_id = $2 AND is_active = TRUE AND role IN ('studio_owner', 'super_admin')", [adminEmail, DEFAULT_STUDIO_ID]);
        const admin = aRes.rows[0];
        if (!admin)
            return res.status(403).json({ error: "حساب مالک در INKCARE فعال نیست.", reason: "forbidden" });
        const token = signAdminToken({
            adminId: admin.id, studioId: admin.studio_id, role: admin.role, email: admin.email,
            ssoBinding: studioBinding(cookie),
        }, sessionSecret, 60 * 60 * 12);
        await audit(admin.studio_id, "admin", admin.id, "admin_sso_login", "admin_user", admin.id);
        res.json({ token, admin });
    });
    api.post("/admin/login", async (req, res) => {
        const ip = req.ip || "local";
        const nowMs = Date.now();
        const hit = loginHits.get(ip);
        if (!hit || hit.resetAt < nowMs)
            loginHits.set(ip, { count: 1, resetAt: nowMs + 15 * 60_000 });
        else {
            hit.count++;
            if (hit.count > 8)
                return res.status(429).json({ error: "تلاش‌های ورود بیش از حد مجاز است. ۱۵ دقیقه بعد دوباره امتحان کنید." });
        }
        const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body?.password === "string" ? req.body.password : "";
        if (!email || !password)
            return res.status(400).json({ error: "ایمیل و رمز عبور الزامی است." });
        const aRes = await db.query("SELECT * FROM admin_users WHERE email = $1", [email]);
        const admin = aRes.rows[0];
        if (!admin || !admin.is_active || !verifyPassword(password, admin.password_hash)) {
            return res.status(401).json({ error: "ایمیل یا رمز عبور نادرست است." });
        }
        await db.query("UPDATE admin_users SET last_login_at = NOW() WHERE id = $1", [admin.id]);
        const token = signAdminToken({ adminId: admin.id, studioId: admin.studio_id, role: admin.role, email: admin.email }, sessionSecret, 60 * 60 * 12);
        await audit(admin.studio_id, "admin", admin.id, "admin_login", "admin_user", admin.id);
        res.json({
            token,
            admin: { id: admin.id, studio_id: admin.studio_id, email: admin.email, full_name: admin.full_name, role: admin.role },
        });
    });
    function requireAdmin(req, res, next) {
        const admin = getAdmin(req);
        if (!admin)
            return res.status(401).json({ error: "ورود مدیر الزامی است." });
        req.admin = admin;
        next();
    }
    // ==================== ADMIN ENDPOINTS (STUDIO-ISOLATED) ====================
    api.get("/admin/me", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const sRes = await db.query("SELECT * FROM studios WHERE id = $1", [admin.studioId]);
        res.json({ admin, studio: sRes.rows[0] });
    });
    api.get("/admin/analytics", requireAdmin, async (req, res) => {
        const { studioId } = req.admin;
        const [counts, statusBreakdown] = await Promise.all([
            db.query(`SELECT
          (SELECT COUNT(*)::int FROM customers WHERE studio_id = $1) AS total_customers,
          (SELECT COUNT(*)::int FROM sessions WHERE studio_id = $1) AS total_sessions,
          (SELECT COUNT(*)::int FROM sessions WHERE studio_id = $1 AND status IN ('scheduled','in_aftercare')) AS active_sessions,
          (SELECT COUNT(*)::int FROM task_completions WHERE studio_id = $1) AS total_completions,
          (SELECT COUNT(*)::int FROM care_tasks WHERE studio_id = $1) AS total_tasks,
          (SELECT COUNT(*)::int FROM research_suggestions WHERE studio_id = $1 AND status = 'pending') AS pending_research,
          (SELECT COUNT(*)::int FROM notifications WHERE studio_id = $1) AS total_notifications`, [studioId]),
            db.query("SELECT status, COUNT(*)::int AS count FROM care_tasks WHERE studio_id = $1 GROUP BY status", [studioId]),
        ]);
        res.json({ metrics: counts.rows[0], content_statuses: statusBreakdown.rows });
    });
    api.get("/admin/content", requireAdmin, async (req, res) => {
        const { studioId } = req.admin;
        const stage = typeof req.query.stage === "string" ? req.query.stage : "";
        const domain = typeof req.query.domain === "string" ? req.query.domain : "";
        const status = typeof req.query.status === "string" ? req.query.status : "";
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        const rows = await db.query(`SELECT * FROM care_tasks
       WHERE studio_id = $1
         AND ($2 = '' OR stage_type = $2)
         AND ($3 = '' OR domain = $3)
         AND ($4 = '' OR status = $4)
         AND ($5 = '' OR title_fa ILIKE '%' || $5 || '%' OR title_en ILIKE '%' || $5 || '%' OR body_fa ILIKE '%' || $5 || '%')
       ORDER BY day_offset ASC, sort_order ASC`, [studioId, stage, domain, status, q]);
        res.json({ tasks: rows.rows });
    });
    const contentCreateSchema = z.object({
        stage_type: z.enum(["pre_day", "night_before", "tattoo_day", "after_day_1", "after_day_2", "after_day_3", "after_day_4", "long_term", "warning"]),
        day_offset: z.number().int().min(-30).max(90),
        domain: z.enum(["skin_care", "nutrition", "tip", "warning"]),
        title_fa: z.string().min(2).max(200),
        title_en: z.string().max(200).optional().default(""),
        body_fa: z.string().min(2),
        body_en: z.string().optional().default(""),
        importance_fa: z.string().optional().default(""),
        importance_en: z.string().optional().default(""),
        warning_fa: z.string().optional().default(""),
        warning_en: z.string().optional().default(""),
        display_time: z.string().max(10).optional().default("10:00"),
        media_asset_id: z.string().max(80).optional(),
        sort_order: z.number().int().min(0).max(999).optional().default(0),
        points: z.number().int().min(0).max(500).default(10),
        weight: z.number().int().min(1).max(10).default(1),
        status: z.enum(["draft", "review", "approved", "published", "inactive"]).default("draft"),
    });
    api.post("/admin/content", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const parsed = contentCreateSchema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی نامعتبر", details: parsed.error.flatten() });
        const d = parsed.data;
        const id = makeId("task");
        await db.transaction(async (tx) => {
            await tx.query(`INSERT INTO care_tasks (
          id, studio_id, template_id, stage_type, day_offset, domain,
          title_fa, title_en, body_fa, body_en, importance_fa, importance_en,
          warning_fa, warning_en, display_time, media_asset_id, sort_order, points, weight, status, current_version, updated_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,1,$21)`, [
                id, admin.studioId, DEFAULT_TEMPLATE_ID, d.stage_type, d.day_offset, d.domain,
                d.title_fa, d.title_en, d.body_fa, d.body_en, d.importance_fa, d.importance_en,
                d.warning_fa, d.warning_en, d.display_time, d.media_asset_id ?? null, d.sort_order, d.points, d.weight, d.status, admin.adminId,
            ]);
            await tx.query(`INSERT INTO care_task_versions (id, studio_id, task_id, version_number, snapshot_json, status, change_summary, edited_by, edited_by_name)
         VALUES ($1,$2,$3,1,$4::jsonb,$5,'ایجاد محتوای جدید',$6,$7)`, [makeId("ver"), admin.studioId, id, JSON.stringify(d), d.status, admin.adminId, admin.email]);
        });
        await audit(admin.studioId, "admin", admin.adminId, "create_content", "care_task", id, { status: d.status });
        const created = await db.query("SELECT * FROM care_tasks WHERE id = $1", [id]);
        res.status(201).json({ task: created.rows[0] });
    });
    api.post("/admin/content/reorder", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const ids = Array.isArray(req.body?.ordered_ids) ? req.body.ordered_ids.filter((x) => typeof x === "string") : [];
        for (let i = 0; i < ids.length; i++) {
            await db.query("UPDATE care_tasks SET sort_order = $1, updated_at = NOW() WHERE id = $2 AND studio_id = $3", [i + 1, ids[i], admin.studioId]);
        }
        res.json({ ok: true });
    });
    api.patch("/admin/content/:id", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const taskId = String(String(req.params.id));
        const existingRes = await db.query("SELECT * FROM care_tasks WHERE id = $1 AND studio_id = $2", [taskId, admin.studioId]);
        const existing = existingRes.rows[0];
        if (!existing)
            return res.status(404).json({ error: "محتوا یافت نشد." });
        const schema = z.object({
            title_fa: z.string().min(2).max(200).optional(),
            title_en: z.string().max(200).optional(),
            body_fa: z.string().min(2).optional(),
            body_en: z.string().optional(),
            importance_fa: z.string().optional(),
            domain: z.enum(["skin_care", "nutrition", "tip", "warning"]).optional(),
            warning_fa: z.string().optional(),
            display_time: z.string().max(10).optional(),
            media_asset_id: z.string().max(80).optional(),
            sort_order: z.number().int().min(0).max(999).optional(),
            points: z.number().int().min(0).max(500).optional(),
            weight: z.number().int().min(1).max(10).optional(),
            status: z.enum(["draft", "review", "approved", "published", "inactive"]).optional(),
            change_summary: z.string().max(200).optional().default("ویرایش محتوا"),
            apply_to_active: z.boolean().optional().default(false),
            confirm_active_update: z.boolean().optional().default(false),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی نامعتبر" });
        const d = parsed.data;
        if (d.apply_to_active && !d.confirm_active_update) {
            return res.status(400).json({ error: "برای اعمال تغییر روی برنامه‌های فعال، تأیید صریح مدیر الزامی است." });
        }
        const nextVersion = existing.current_version + 1;
        const merged = {
            title_fa: d.title_fa ?? existing.title_fa,
            title_en: d.title_en ?? existing.title_en,
            body_fa: d.body_fa ?? existing.body_fa,
            body_en: d.body_en ?? existing.body_en,
            importance_fa: d.importance_fa ?? existing.importance_fa,
            domain: d.domain ?? existing.domain,
            warning_fa: d.warning_fa ?? existing.warning_fa,
            display_time: d.display_time ?? existing.display_time,
            media_asset_id: d.media_asset_id !== undefined ? (d.media_asset_id || null) : (existing.media_asset_id ?? null),
            sort_order: d.sort_order ?? existing.sort_order,
            points: d.points ?? existing.points,
            weight: d.weight ?? existing.weight,
            status: d.status ?? existing.status,
        };
        await db.transaction(async (tx) => {
            await tx.query(`UPDATE care_tasks SET
          domain = $1, title_fa = $2, title_en = $3, body_fa = $4, body_en = $5,
          importance_fa = $6, warning_fa = $7, display_time = $8, media_asset_id = $9,
          sort_order = $10, points = $11, weight = $12,
          status = $13, current_version = $14, updated_by = $15, updated_at = NOW()
         WHERE id = $16 AND studio_id = $17`, [
                merged.domain, merged.title_fa, merged.title_en, merged.body_fa, merged.body_en,
                merged.importance_fa, merged.warning_fa, merged.display_time, merged.media_asset_id,
                merged.sort_order, merged.points, merged.weight,
                merged.status, nextVersion, admin.adminId, taskId, admin.studioId,
            ]);
            await tx.query(`INSERT INTO care_task_versions (id, studio_id, task_id, version_number, snapshot_json, status, change_summary, edited_by, edited_by_name)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9)`, [makeId("ver"), admin.studioId, taskId, nextVersion, JSON.stringify(merged), merged.status, d.change_summary, admin.adminId, admin.email]);
        });
        await audit(admin.studioId, "admin", admin.adminId, "update_content", "care_task", taskId, {
            version: nextVersion,
            apply_to_active: d.apply_to_active,
        });
        const updated = await db.query("SELECT * FROM care_tasks WHERE id = $1", [taskId]);
        res.json({ task: updated.rows[0] });
    });
    api.post("/admin/content/:id/status", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const status = z.enum(["draft", "review", "approved", "published", "inactive"]).safeParse(req.body?.status);
        if (!status.success)
            return res.status(400).json({ error: "وضعیت نامعتبر است." });
        const existingRes = await db.query("SELECT * FROM care_tasks WHERE id = $1 AND studio_id = $2", [String(req.params.id), admin.studioId]);
        const existing = existingRes.rows[0];
        if (!existing)
            return res.status(404).json({ error: "محتوا یافت نشد." });
        const nextVer = existing.current_version + 1;
        await db.transaction(async (tx) => {
            await tx.query("UPDATE care_tasks SET status = $1, current_version = $2, updated_by = $3, updated_at = NOW() WHERE id = $4", [
                status.data, nextVer, admin.adminId, existing.id,
            ]);
            await tx.query(`INSERT INTO care_task_versions (id, studio_id, task_id, version_number, snapshot_json, status, change_summary, edited_by, edited_by_name)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9)`, [makeId("ver"), admin.studioId, existing.id, nextVer, JSON.stringify({ ...existing, status: status.data }), status.data, `تغییر وضعیت به ${status.data}`, admin.adminId, admin.email]);
        });
        await audit(admin.studioId, "admin", admin.adminId, "change_content_status", "care_task", existing.id, { from: existing.status, to: status.data });
        const updated = await db.query("SELECT * FROM care_tasks WHERE id = $1", [existing.id]);
        res.json({ task: updated.rows[0] });
    });
    api.get("/admin/content/:id/versions", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const rows = await db.query("SELECT * FROM care_task_versions WHERE task_id = $1 AND studio_id = $2 ORDER BY version_number DESC", [String(req.params.id), admin.studioId]);
        res.json({ versions: rows.rows });
    });
    api.post("/admin/content/:id/rollback", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const targetVersion = Number(req.body?.version_number);
        if (!Number.isInteger(targetVersion) || targetVersion < 1)
            return res.status(400).json({ error: "شماره نسخه نامعتبر است." });
        const [taskRes, verRes] = await Promise.all([
            db.query("SELECT * FROM care_tasks WHERE id = $1 AND studio_id = $2", [String(req.params.id), admin.studioId]),
            db.query("SELECT snapshot_json, status FROM care_task_versions WHERE task_id = $1 AND studio_id = $2 AND version_number = $3", [String(req.params.id), admin.studioId, targetVersion]),
        ]);
        const task = taskRes.rows[0];
        const ver = verRes.rows[0];
        if (!task || !ver)
            return res.status(404).json({ error: "نسخهٔ موردنظر یافت نشد." });
        const snap = ver.snapshot_json;
        const nextVer = task.current_version + 1;
        await db.transaction(async (tx) => {
            await tx.query(`UPDATE care_tasks SET
          title_fa = COALESCE($1, title_fa), title_en = COALESCE($2, title_en),
          body_fa = COALESCE($3, body_fa), body_en = COALESCE($4, body_en),
          points = COALESCE($5, points), status = $6, current_version = $7,
          updated_by = $8, updated_at = NOW()
         WHERE id = $9`, [
                snap.title_fa ?? null, snap.title_en ?? null,
                snap.body_fa ?? null, snap.body_en ?? null,
                typeof snap.points === "number" ? snap.points : null,
                ver.status, nextVer, admin.adminId, task.id,
            ]);
            await tx.query(`INSERT INTO care_task_versions (id, studio_id, task_id, version_number, snapshot_json, status, change_summary, edited_by, edited_by_name)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9)`, [makeId("ver"), admin.studioId, task.id, nextVer, JSON.stringify(snap), ver.status, `بازگردانی به نسخه ${targetVersion}`, admin.adminId, admin.email]);
        });
        await audit(admin.studioId, "admin", admin.adminId, "rollback_content", "care_task", task.id, { to_version: targetVersion, new_version: nextVer });
        const updated = await db.query("SELECT * FROM care_tasks WHERE id = $1", [task.id]);
        res.json({ task: updated.rows[0] });
    });
    // Admin Research Assistant (review/approve/reject/publish — NEVER auto-published!)
    api.get("/admin/research", requireAdmin, async (req, res) => {
        const { studioId } = req.admin;
        const [suggestions, sources] = await Promise.all([
            db.query("SELECT * FROM research_suggestions WHERE studio_id = $1 ORDER BY created_at DESC", [studioId]),
            db.query("SELECT * FROM research_sources WHERE studio_id = $1 ORDER BY credibility_score DESC", [studioId]),
        ]);
        res.json({ suggestions: suggestions.rows, sources: sources.rows });
    });
    api.post("/admin/research/:id/action", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const action = z.enum(["approve", "reject", "publish"]).safeParse(req.body?.action);
        if (!action.success)
            return res.status(400).json({ error: "عملیات نامعتبر است." });
        const sRes = await db.query("SELECT * FROM research_suggestions WHERE id = $1 AND studio_id = $2", [String(req.params.id), admin.studioId]);
        const sug = sRes.rows[0];
        if (!sug)
            return res.status(404).json({ error: "پیشنهاد یافت نشد." });
        if (action.data === "reject" || action.data === "approve") {
            const nextStatus = action.data === "approve" ? "approved" : "rejected";
            await db.query("UPDATE research_suggestions SET status = $1, reviewed_by = $2, updated_at = NOW() WHERE id = $3", [
                nextStatus, admin.adminId, String(req.params.id),
            ]);
            await audit(admin.studioId, "admin", admin.adminId, `research_${action.data}`, "research_suggestion", String(String(req.params.id)));
            return res.json({ ok: true, status: nextStatus });
        }
        // Publish approved suggestion into care_tasks (always under studio owner's explicit action)
        const newTaskId = makeId("task");
        await db.transaction(async (tx) => {
            await tx.query(`INSERT INTO care_tasks (
          id, studio_id, template_id, stage_type, day_offset, domain,
          title_fa, title_en, body_fa, body_en, warning_fa, points, weight, status, current_version, updated_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,10,1,'published',1,$12)`, [
                newTaskId, admin.studioId, DEFAULT_TEMPLATE_ID,
                String(sug.target_stage), Number(sug.target_day_offset), String(sug.target_domain),
                String(sug.title_fa), String(sug.title_en || ""),
                String(sug.suggested_text_fa), String(sug.suggested_text_en || ""),
                String(sug.cautions_fa || ""), admin.adminId,
            ]);
            await tx.query("UPDATE research_suggestions SET status = 'published', published_task_id = $1, reviewed_by = $2, updated_at = NOW() WHERE id = $3", [
                newTaskId, admin.adminId, String(req.params.id),
            ]);
        });
        await audit(admin.studioId, "admin", admin.adminId, "research_publish", "care_task", newTaskId, { suggestion_id: String(req.params.id) });
        res.json({ ok: true, status: "published", task_id: newTaskId });
    });
    // Admin Customers & Sessions (strictly studio-scoped)
    api.get("/admin/customers", requireAdmin, async (req, res) => {
        const { studioId } = req.admin;
        const rows = await db.query(`SELECT c.id, c.display_name, c.phone, c.total_points, c.preferred_lang, c.created_at, c.share_consent_at,
              (SELECT COUNT(*)::int FROM sessions s WHERE s.customer_id = c.id) AS session_count,
              (SELECT MAX(s.session_date) FROM sessions s WHERE s.customer_id = c.id) AS latest_session_date,
              (SELECT cc.code FROM care_codes cc WHERE cc.customer_id = c.id AND cc.is_active = TRUE ORDER BY cc.created_at DESC LIMIT 1) AS care_code,
              (SELECT MAX(tc.completed_at) FROM task_completions tc WHERE tc.customer_id = c.id) AS last_activity
       FROM customers c WHERE c.studio_id = $1 ORDER BY latest_session_date DESC NULLS LAST, c.created_at DESC LIMIT 200`, [studioId]);
        const tasks = await loadStudioTasks(studioId);
        const studioRes = await db.query("SELECT long_term_after_hours FROM studios WHERE id = $1", [studioId]);
        const enriched = [];
        for (const c of rows.rows) {
            const sessions = await db.query("SELECT * FROM sessions WHERE customer_id = $1 AND studio_id = $2", [String(c.id), studioId]);
            let dueTotal = 0;
            let dueDone = 0;
            let missedDays = 0;
            for (const session of sessions.rows) {
                const comp = await db.query("SELECT task_id, task_day_key FROM task_completions WHERE session_id = $1", [session.id]);
                const schedule = computeSessionSchedule({
                    session,
                    tasks,
                    completedKeys: new Set(comp.rows.map((r) => `${r.task_id}::${r.task_day_key}`)),
                    otherSessions: sessions.rows,
                    now: new Date(),
                    longTermAfterHours: studioRes.rows[0]?.long_term_after_hours ?? 96,
                });
                dueTotal += schedule.due_task_count;
                dueDone += schedule.completed_due_count;
                missedDays += schedule.all_stage_days.filter((d) => d.is_due && !d.is_today && !d.is_future && d.total_count > 0 && d.completed_count === 0).length;
            }
            enriched.push({
                ...c,
                completion_percent: dueTotal ? Math.round((dueDone / dueTotal) * 100) : 0,
                missed_days: missedDays,
                falling_behind: missedDays >= 2,
            });
        }
        res.json({ customers: enriched });
    });
    api.get("/admin/sessions", requireAdmin, async (req, res) => {
        const { studioId } = req.admin;
        const rows = await db.query(`SELECT s.*, c.display_name, c.phone
       FROM sessions s JOIN customers c ON c.id = s.customer_id
       WHERE s.studio_id = $1 ORDER BY s.session_date DESC LIMIT 100`, [studioId]);
        res.json({ sessions: rows.rows });
    });
    api.patch("/admin/sessions/:id", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const schema = z.object({
            session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
            status: z.enum(["scheduled", "in_aftercare", "completed", "cancelled"]).optional(),
            dressing_type: z.enum(["standard", "second_skin", "plastic_wrap", "custom"]).optional(),
            dressing_notes: z.string().max(500).optional(),
            custom_artist_notes: z.string().max(1000).optional(),
            aftercare_days: z.number().int().min(7).max(90).optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی نامعتبر" });
        const d = parsed.data;
        const up = await db.query(`UPDATE sessions SET
        session_date = COALESCE($1, session_date),
        status = COALESCE($2, status),
        dressing_type = COALESCE($3, dressing_type),
        dressing_notes = COALESCE($4, dressing_notes),
        custom_artist_notes = COALESCE($5, custom_artist_notes),
        aftercare_days = COALESCE($6, aftercare_days),
        updated_at = NOW()
       WHERE id = $7 AND studio_id = $8 RETURNING *`, [d.session_date ?? null, d.status ?? null, d.dressing_type ?? null, d.dressing_notes ?? null, d.custom_artist_notes ?? null, d.aftercare_days ?? null, String(req.params.id), admin.studioId]);
        if (!up.rows[0])
            return res.status(404).json({ error: "جلسه یافت نشد." });
        await audit(admin.studioId, "admin", admin.adminId, "update_session", "session", String(String(req.params.id)));
        res.json({ session: up.rows[0] });
    });
    api.get("/admin/settings", requireAdmin, async (req, res) => {
        const { studioId } = req.admin;
        const sRes = await db.query("SELECT * FROM studios WHERE id = $1", [studioId]);
        res.json({ studio: sRes.rows[0] });
    });
    api.patch("/admin/settings", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const schema = z.object({
            name_fa: z.string().min(2).max(120).optional(),
            name_en: z.string().min(2).max(120).optional(),
            default_aftercare_days: z.number().int().min(7).max(90).optional(),
            long_term_after_hours: z.number().int().min(24).max(168).optional(),
            primary_color: z.string().max(20).optional(),
            accent_color: z.string().max(20).optional(),
            contact_phone: z.string().max(32).optional(),
            contact_instagram: z.string().max(80).optional(),
            contact_telegram: z.string().max(80).optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی نامعتبر" });
        const d = parsed.data;
        const up = await db.query(`UPDATE studios SET
        name_fa = COALESCE($1, name_fa),
        name_en = COALESCE($2, name_en),
        default_aftercare_days = COALESCE($3, default_aftercare_days),
        long_term_after_hours = COALESCE($4, long_term_after_hours),
        primary_color = COALESCE($5, primary_color),
        accent_color = COALESCE($6, accent_color),
        contact_phone = COALESCE($8, contact_phone),
        contact_instagram = COALESCE($9, contact_instagram),
        contact_telegram = COALESCE($10, contact_telegram),
        updated_at = NOW()
       WHERE id = $7 RETURNING *`, [d.name_fa ?? null, d.name_en ?? null, d.default_aftercare_days ?? null, d.long_term_after_hours ?? null, d.primary_color ?? null, d.accent_color ?? null, admin.studioId, d.contact_phone ?? null, d.contact_instagram ?? null, d.contact_telegram ?? null]);
        await audit(admin.studioId, "admin", admin.adminId, "update_settings", "studio", admin.studioId);
        res.json({ studio: up.rows[0] });
    });
    api.get("/admin/audit-logs", requireAdmin, async (req, res) => {
        const { studioId } = req.admin;
        const rows = await db.query("SELECT * FROM audit_logs WHERE studio_id = $1 ORDER BY created_at DESC LIMIT 100", [studioId]);
        res.json({ logs: rows.rows });
    });
    api.post("/admin/backup", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const [studio, tasks, education, customers, sessions] = await Promise.all([
            db.query("SELECT * FROM studios WHERE id = $1", [admin.studioId]),
            db.query("SELECT * FROM care_tasks WHERE studio_id = $1", [admin.studioId]),
            db.query("SELECT * FROM educational_contents WHERE studio_id = $1", [admin.studioId]),
            db.query("SELECT id, display_name, total_points, created_at FROM customers WHERE studio_id = $1", [admin.studioId]),
            db.query("SELECT * FROM sessions WHERE studio_id = $1", [admin.studioId]),
        ]);
        await audit(admin.studioId, "admin", admin.adminId, "export_backup", "studio", admin.studioId);
        res.json({
            exported_at: new Date().toISOString(),
            studio: studio.rows[0],
            counts: {
                tasks: tasks.rows.length,
                education: education.rows.length,
                customers: customers.rows.length,
                sessions: sessions.rows.length,
            },
            data: { tasks: tasks.rows, education: education.rows, customers: customers.rows, sessions: sessions.rows },
        });
    });
    // ==================== MEDIA UPLOAD & PRIVATE STORAGE ====================
    api.post("/admin/media", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const schema = z.object({
            filename: z.string().min(1).max(160),
            mime_type: z.string().min(3).max(80),
            data_base64: z.string().min(16),
            is_private: z.boolean().optional().default(true),
            consent_given: z.boolean().optional().default(true),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "ورودی فایل نامعتبر است." });
        const d = parsed.data;
        try {
            const saved = saveValidatedMedia({
                mimeType: d.mime_type,
                originalName: d.filename,
                base64Data: d.data_base64,
            });
            await db.query(`INSERT INTO media_assets (
          id, studio_id, uploaded_by, kind, mime_type, byte_size, original_name, storage_path, is_private, consent_given
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, [saved.id, admin.studioId, admin.adminId, saved.kind, d.mime_type, saved.byteSize, saved.safeName, saved.storagePath, d.is_private, d.consent_given]);
            await audit(admin.studioId, "admin", admin.adminId, "upload_media", "media_asset", saved.id, { kind: saved.kind, bytes: saved.byteSize, is_private: d.is_private });
            res.status(201).json({
                media: {
                    id: saved.id,
                    kind: saved.kind,
                    mime_type: d.mime_type,
                    byte_size: saved.byteSize,
                    original_name: saved.safeName,
                    is_private: d.is_private,
                    url: `/inkcare/api/media/${saved.id}`,
                },
            });
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : "ERROR";
            if (msg === "UNSUPPORTED_MEDIA_TYPE")
                return res.status(415).json({ error: "فرمت فایل مجاز نیست (فقط JPG/PNG/WebP یا MP4/WebM)." });
            if (msg === "FILE_TOO_LARGE")
                return res.status(413).json({ error: "حجم فایل بیش از سقف مجاز است (۵ مگابایت عکس، ۲۵ مگابایت ویدئو)." });
            if (msg === "INVALID_FILE_SIGNATURE")
                return res.status(400).json({ error: "محتوای فایل با نوع اعلام‌شده مطابقت ندارد." });
            throw err;
        }
    });
    api.get("/admin/media", requireAdmin, async (req, res) => {
        const { studioId } = req.admin;
        const rows = await db.query("SELECT id, kind, mime_type, byte_size, original_name, is_private, consent_given, created_at FROM media_assets WHERE studio_id = $1 ORDER BY created_at DESC LIMIT 100", [studioId]);
        res.json({ media: rows.rows });
    });
    api.get("/media/:id", async (req, res) => {
        const mRes = await db.query("SELECT id, studio_id, mime_type, storage_path, is_private, original_name FROM media_assets WHERE id = $1", [String(req.params.id)]);
        const asset = mRes.rows[0];
        if (!asset)
            return res.status(404).json({ error: "فایل یافت نشد." });
        if (asset.is_private) {
            const admin = getAdmin(req);
            const guest = admin ? null : await getGuest(req);
            const callerStudio = admin?.studioId ?? guest?.studioId;
            if (!callerStudio || callerStudio !== asset.studio_id) {
                return res.status(403).json({ error: "دسترسی به فایل خصوصی مجاز نیست." });
            }
        }
        const bytes = readStoredMedia(asset.storage_path);
        if (!bytes)
            return res.status(404).json({ error: "فایل روی دیسک یافت نشد." });
        res.setHeader("Content-Type", asset.mime_type);
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", asset.is_private ? "private, max-age=3600" : "public, max-age=86400");
        res.send(bytes);
    });
    // ==================== LIVE RESEARCH ASSISTANT (DRAFTS ONLY, NEVER AUTO-PUBLISH) ====================
    api.post("/admin/research/generate", requireAdmin, async (req, res) => {
        const admin = req.admin;
        const schema = z.object({
            topic: z.string().min(3).max(160),
            target_stage: z.enum(["pre_day", "night_before", "tattoo_day", "after_day_1", "after_day_2", "after_day_3", "after_day_4", "long_term"]).default("long_term"),
            target_day_offset: z.number().int().min(-30).max(30).default(5),
            target_domain: z.enum(["skin_care", "nutrition", "tip", "warning"]).default("skin_care"),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ error: "موضوع تحقیق نامعتبر است." });
        const d = parsed.data;
        try {
            const draft = await generateResearchDraft(d.topic);
            const id = makeId("res_sug");
            await db.query(`INSERT INTO research_suggestions (
          id, studio_id, title_fa, title_en, suggested_text_fa, suggested_text_en,
          source_name, source_url, rationale_fa, credibility_level, cautions_fa,
          category_code, target_stage, target_day_offset, target_domain, status
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'general',$12,$13,$14,'pending')`, [
                id, admin.studioId, draft.title_fa, draft.title_en, draft.suggested_text_fa, draft.suggested_text_en,
                draft.source_name, draft.source_url, draft.rationale_fa, draft.credibility_level, draft.cautions_fa,
                d.target_stage, d.target_day_offset, d.target_domain,
            ]);
            await audit(admin.studioId, "admin", admin.adminId, "research_generate_draft", "research_suggestion", id, { provider: draft.provider_used, topic: d.topic });
            const created = await db.query("SELECT * FROM research_suggestions WHERE id = $1", [id]);
            res.status(201).json({
                suggestion: created.rows[0],
                provider_used: draft.provider_used,
                auto_published: false,
            });
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : "ERROR";
            if (msg === "RESEARCH_PROVIDERS_UNREACHABLE") {
                return res.status(503).json({
                    error: "سرویس‌های تحقیق آنلاین در حال حاضر در دسترس نیستند. می‌توانید محتوا را به‌صورت دستی ثبت کنید.",
                    provider_status: "unreachable",
                });
            }
            throw err;
        }
    });
    app.use("/inkcare/api", (req, res, next) => {
        const origin = req.headers.origin;
        if (origin === "https://appassets.androidplatform.net" || origin === "https://kasbokarapp.com") {
            res.setHeader("Access-Control-Allow-Origin", origin);
            res.setHeader("Vary", "Origin");
            res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
            res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
        }
        if (req.method === "OPTIONS")
            return res.status(204).end();
        next();
    });
    app.use("/inkcare/api", api);
    app.get("/inkcare/server-mode.json", (_req, res) => res.json({ api: true }));
    // Serve built static web app under /inkcare/
    const staticDir = opts.staticDir ?? join(__dirname, "../../dist/web");
    if (existsSync(staticDir)) {
        app.use("/inkcare", express.static(staticDir, {
            setHeaders(res, filePath) {
                if (filePath.endsWith(".html") || filePath.endsWith("/sw.js") || filePath.endsWith("manifest.webmanifest")) {
                    res.setHeader("Cache-Control", "no-store");
                }
            },
        }));
        app.get(/^\/inkcare(\/.*)?$/, (_req, res) => {
            res.setHeader("Cache-Control", "no-store");
            res.sendFile(join(staticDir, "index.html"));
        });
    }
    app.get("/", (_req, res) => res.redirect(302, "/inkcare/"));
    // Error handler
    app.use((err, _req, res, _next) => {
        console.error("[inkcare-error]", err);
        res.status(500).json({ error: "خطای داخلی سرور رخ داد." });
    });
    return app;
}
