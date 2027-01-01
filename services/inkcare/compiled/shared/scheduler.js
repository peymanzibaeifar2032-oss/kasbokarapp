import { addDaysIso, diffDaysIso, tehranTodayIso } from "./jalali.js";
export function makeTaskDayKey(stage, dayOffset) {
    return `${stage}:${dayOffset}`;
}
/**
 * Deterministic INKCARE scheduling & progress engine.
 * - Full 30 days BEFORE session (-30..-1) + Night Before (-1) + Tattoo Day (0)
 * - First 4 days AFTER session (1..4), anchored to real session_ended_at when recorded
 * - Long-term daily stages (5..aftercare_days, default 30 days)
 * - Skips pre-days that were already in the past when the customer created their plan
 * - Progress % = completed due weight / total due weight * 100 (future tasks never penalize)
 */
export function computeSessionSchedule(input) {
    const now = input.now ?? new Date();
    const todayIso = tehranTodayIso(now);
    const sessionDate = input.session.session_date.slice(0, 10);
    const aftercareDays = input.session.aftercare_days || 30;
    const longTermAfterHours = input.longTermAfterHours ?? 96;
    if (input.session.status === "cancelled") {
        return {
            session_id: input.session.id,
            today_iso: todayIso,
            session_date: sessionDate,
            days_until_session: 0,
            days_after_session: 0,
            current_stage: "cancelled",
            progress_percent: 0,
            due_task_count: 0,
            completed_due_count: 0,
            today_tasks: [],
            upcoming_tasks: [],
            all_stage_days: [],
            overlap_warnings: [],
            next_notification: null,
        };
    }
    const daysUntil = diffDaysIso(todayIso, sessionDate); // >0 before, 0 today, <0 after
    const planStartIso = tehranTodayIso(new Date(input.session.plan_started_at));
    // Earliest pre-day the customer is responsible for: max(-30, planStart - sessionDate)
    const earliestPreOffset = Math.max(-30, Math.min(-1, diffDaysIso(sessionDate, planStartIso)));
    // Determine exact hours since session ended if recorded
    let hoursSinceEnd = null;
    let afterAnchorIso = sessionDate;
    if (input.session.session_ended_at) {
        const endDt = new Date(input.session.session_ended_at);
        hoursSinceEnd = (now.getTime() - endDt.getTime()) / 3_600_000;
        afterAnchorIso = tehranTodayIso(endDt);
    }
    const daysAfter = hoursSinceEnd !== null
        ? Math.max(0, Math.floor(hoursSinceEnd / 24) + (hoursSinceEnd >= 0 ? 1 : 0))
        : daysUntil < 0
            ? Math.abs(daysUntil)
            : 0;
    // Determine current stage
    let currentStage;
    if (hoursSinceEnd !== null && hoursSinceEnd >= 0) {
        const dayNum = Math.floor(hoursSinceEnd / 24) + 1;
        if (hoursSinceEnd < longTermAfterHours) {
            if (dayNum <= 1)
                currentStage = "after_day_1";
            else if (dayNum === 2)
                currentStage = "after_day_2";
            else if (dayNum === 3)
                currentStage = "after_day_3";
            else
                currentStage = "after_day_4";
        }
        else if (dayNum <= aftercareDays) {
            currentStage = "long_term";
        }
        else {
            currentStage = "completed";
        }
    }
    else if (daysUntil > 1) {
        currentStage = "pre_tattoo";
    }
    else if (daysUntil === 1) {
        currentStage = "night_before";
    }
    else if (daysUntil === 0) {
        currentStage = "tattoo_day";
    }
    else {
        const dAfter = Math.abs(daysUntil);
        if (dAfter === 1)
            currentStage = "after_day_1";
        else if (dAfter === 2)
            currentStage = "after_day_2";
        else if (dAfter === 3)
            currentStage = "after_day_3";
        else if (dAfter === 4)
            currentStage = "after_day_4";
        else if (dAfter <= aftercareDays)
            currentStage = "long_term";
        else
            currentStage = "completed";
    }
    const publishedTasks = input.tasks.filter((t) => t.status === "published" && t.stage_type !== "warning");
    const views = [];
    const dayMap = new Map();
    for (const task of publishedTasks) {
        // Filter out pre-days earlier than when customer started the plan
        if (task.stage_type === "pre_day" && task.day_offset < earliestPreOffset) {
            continue;
        }
        // Filter out post-days beyond configured aftercare_days
        if ((task.stage_type === "long_term" || task.stage_type.startsWith("after_day_")) && task.day_offset > aftercareDays) {
            continue;
        }
        const scheduledDate = task.day_offset > 0 ? addDaysIso(afterAnchorIso, task.day_offset) : addDaysIso(sessionDate, task.day_offset);
        const taskDayKey = makeTaskDayKey(task.stage_type, task.day_offset);
        const isCompleted = input.completedKeys.has(`${task.id}::${taskDayKey}`);
        let isToday = false;
        let isDue = false;
        let isFuture = false;
        if (task.stage_type === "pre_day") {
            isToday = daysUntil > 0 && -daysUntil === task.day_offset;
            isDue = daysUntil <= 0 || -daysUntil >= task.day_offset;
            isFuture = !isDue;
        }
        else if (task.stage_type === "night_before") {
            isToday = daysUntil === 1;
            isDue = daysUntil <= 1;
            isFuture = daysUntil > 1;
        }
        else if (task.stage_type === "tattoo_day") {
            isToday = daysUntil === 0 && hoursSinceEnd === null;
            isDue = daysUntil <= 0 || hoursSinceEnd !== null;
            isFuture = !isDue;
        }
        else {
            // after_day_1..4 and long_term (day_offset 1..aftercareDays)
            const effectiveDayAfter = hoursSinceEnd !== null ? (hoursSinceEnd >= 0 ? Math.floor(hoursSinceEnd / 24) + 1 : 0) : daysUntil < 0 ? Math.abs(daysUntil) : 0;
            isToday = effectiveDayAfter === task.day_offset;
            isDue = effectiveDayAfter >= task.day_offset;
            isFuture = !isDue;
        }
        const view = {
            task,
            task_day_key: taskDayKey,
            scheduled_date: scheduledDate,
            is_due: isDue,
            is_today: isToday,
            is_future: isFuture,
            is_completed: isCompleted,
        };
        views.push(view);
        const groupKey = `${task.day_offset}:${task.stage_type}`;
        const list = dayMap.get(groupKey) ?? [];
        list.push(view);
        dayMap.set(groupKey, list);
    }
    // Progress %: ONLY due tasks count in denominator so future tasks never lower progress
    let totalDueWeight = 0;
    let completedDueWeight = 0;
    let dueCount = 0;
    let completedDueCount = 0;
    for (const v of views) {
        if (v.is_due) {
            dueCount++;
            totalDueWeight += v.task.weight;
            if (v.is_completed) {
                completedDueCount++;
                completedDueWeight += v.task.weight;
            }
        }
    }
    const progressPercent = totalDueWeight > 0 ? Math.round((completedDueWeight / totalDueWeight) * 100) : 0;
    const todayTasks = views.filter((v) => v.is_today).sort((a, b) => a.task.sort_order - b.task.sort_order);
    const upcomingTasks = views
        .filter((v) => v.is_future)
        .sort((a, b) => a.task.day_offset - b.task.day_offset || a.task.sort_order - b.task.sort_order)
        .slice(0, 9);
    const stageOrder = (s) => s === "pre_day" ? 1 : s === "night_before" ? 2 : s === "tattoo_day" ? 3 : s.startsWith("after_day_") ? 4 : 5;
    const allStageDays = [...dayMap.entries()]
        .map(([, list]) => {
        const first = list[0];
        return {
            day_offset: first.task.day_offset,
            stage_type: first.task.stage_type,
            date_iso: first.scheduled_date,
            is_today: list.some((x) => x.is_today),
            is_due: list.some((x) => x.is_due),
            is_future: list.every((x) => x.is_future),
            completed_count: list.filter((x) => x.is_completed).length,
            total_count: list.length,
            tasks: list.sort((a, b) => a.task.sort_order - b.task.sort_order),
        };
    })
        .sort((a, b) => a.day_offset - b.day_offset || stageOrder(a.stage_type) - stageOrder(b.stage_type));
    // Detect overlapping sessions within [session_date - 7, session_date + aftercare_days]
    const overlapWarnings = [];
    for (const other of input.otherSessions ?? []) {
        if (other.id === input.session.id || other.status === "cancelled")
            continue;
        const gap = Math.abs(diffDaysIso(sessionDate, other.session_date.slice(0, 10)));
        if (gap < Math.max(14, Math.min(aftercareDays, 30))) {
            overlapWarnings.push({
                other_session_id: other.id,
                other_session_date: other.session_date.slice(0, 10),
                message_fa: `تداخل احتمالی مراقبت با جلسهٔ شماره ${other.session_number} (فاصله ${gap} روز). هر جلسه برنامهٔ مستقل خودش را دارد.`,
                message_en: `Potential care overlap with Session #${other.session_number} (${gap} days apart). Each session keeps its own plan.`,
            });
        }
    }
    // Next scheduled notification
    const nextCandidate = [...todayTasks, ...upcomingTasks].find((v) => !v.is_completed && v.task.has_notification);
    const nextNotification = nextCandidate
        ? {
            title_fa: nextCandidate.task.notification_title_fa || nextCandidate.task.title_fa,
            title_en: nextCandidate.task.notification_title_en || nextCandidate.task.title_en,
            fire_at: `${nextCandidate.scheduled_date}T${String(input.session.notification_hour || 10).padStart(2, "0")}:00:00+03:30`,
        }
        : null;
    return {
        session_id: input.session.id,
        today_iso: todayIso,
        session_date: sessionDate,
        days_until_session: daysUntil,
        days_after_session: daysAfter,
        current_stage: currentStage,
        progress_percent: progressPercent,
        due_task_count: dueCount,
        completed_due_count: completedDueCount,
        today_tasks: todayTasks,
        upcoming_tasks: upcomingTasks,
        all_stage_days: allStageDays,
        overlap_warnings: overlapWarnings,
        next_notification: nextNotification,
    };
}
