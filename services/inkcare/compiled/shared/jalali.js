// Accurate Gregorian <-> Jalali (Solar Hijri) converter + Persian formatting
export const JALALI_MONTHS_FA = [
    "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
    "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"
];
export const JALALI_MONTHS_EN = [
    "Farvardin", "Ordibehesht", "Khordad", "Tir", "Mordad", "Shahrivar",
    "Mehr", "Aban", "Azar", "Dey", "Bahman", "Esfand"
];
export function toFaDigits(input) {
    return String(input).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
export function gregorianToJalali(gy, gm, gd) {
    const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    let gy2 = gm > 2 ? gy + 1 : gy;
    let days = 355666 + 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + g_d_m[gm - 1];
    let jy = -1595 + 33 * Math.floor(days / 12053);
    days %= 12053;
    jy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
        jy += Math.floor((days - 1) / 365);
        days = (days - 1) % 365;
    }
    const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
    const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
    return { jy, jm, jd };
}
export function jalaliToGregorian(jy, jm, jd) {
    let jy2 = jy + 1595;
    let days = -355668 + 365 * jy2 + Math.floor(jy2 / 33) * 8 + Math.floor(((jy2 % 33) + 3) / 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
    let gy = 400 * Math.floor(days / 146097);
    days %= 146097;
    if (days > 36524) {
        gy += 100 * Math.floor(--days / 36524);
        days %= 36524;
        if (days >= 365)
            days++;
    }
    gy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
        gy += Math.floor((days - 1) / 365);
        days = (days - 1) % 365;
    }
    let gd = days + 1;
    const sal_a = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let gm = 0;
    for (gm = 1; gm <= 12 && gd > sal_a[gm]; gm++)
        gd -= sal_a[gm];
    return { gy, gm, gd };
}
export function formatIsoDate(isoDate, lang = "fa") {
    const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
    if (!y || !m || !d)
        return isoDate;
    if (lang === "en") {
        const dt = new Date(Date.UTC(y, m - 1, d));
        return dt.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
    }
    const j = gregorianToJalali(y, m, d);
    return toFaDigits(`${j.jd} ${JALALI_MONTHS_FA[j.jm - 1]} ${j.jy}`);
}
export function tehranTodayIso(now = new Date()) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Tehran",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(now);
    const get = (t) => parts.find((p) => p.type === t)?.value ?? "01";
    return `${get("year")}-${get("month")}-${get("day")}`;
}
export function addDaysIso(isoDate, days) {
    const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
}
export function diffDaysIso(fromIso, toIso) {
    const [y1, m1, d1] = fromIso.slice(0, 10).split("-").map(Number);
    const [y2, m2, d2] = toIso.slice(0, 10).split("-").map(Number);
    const t1 = Date.UTC(y1, m1 - 1, d1);
    const t2 = Date.UTC(y2, m2 - 1, d2);
    return Math.round((t2 - t1) / 86_400_000);
}
export const JALALI_WEEKDAYS_SHORT_FA = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
export const JALALI_WEEKDAYS_FA = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
export const JALALI_WEEKDAYS_SHORT_EN = ["Sa", "Su", "Mo", "Tu", "We", "Th", "Fr"];
function pad2(n) {
    return String(n).padStart(2, "0");
}
export function isoFromParts(y, m, d) {
    return `${y}-${pad2(m)}-${pad2(d)}`;
}
export function parseIsoDate(iso) {
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    if (!y || !m || !d)
        return null;
    return { y, m, d };
}
/** 0 = Saturday ... 6 = Friday */
export function jalaliWeekdayIndex(iso) {
    const p = parseIsoDate(iso);
    if (!p)
        return 0;
    const dow = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(); // 0 Sun .. 6 Sat
    return (dow + 1) % 7;
}
export function jalaliMonthLength(jy, jm) {
    if (jm < 1 || jm > 12)
        return 0;
    if (jm <= 6)
        return 31;
    if (jm <= 11)
        return 30;
    // Esfand: 30 only in a leap year. A Jalali leap year is the year whose Esfand 30 exists,
    // i.e. the day after 29 Esfand is still in the same Jalali year.
    const g = jalaliToGregorian(jy, 12, 29);
    const next = addDaysIso(isoFromParts(g.gy, g.gm, g.gd), 1);
    const nj = gregorianToJalali(...next.split("-").map(Number));
    return nj.jy === jy && nj.jm === 12 && nj.jd === 30 ? 30 : 29;
}
export function isJalaliLeapYear(jy) {
    return jalaliMonthLength(jy, 12) === 30;
}
export function jalaliToIso(jy, jm, jd) {
    const g = jalaliToGregorian(jy, jm, jd);
    return isoFromParts(g.gy, g.gm, g.gd);
}
export function isoToJalali(iso) {
    const p = parseIsoDate(iso) ?? { y: 2027, m: 1, d: 1 };
    return gregorianToJalali(p.y, p.m, p.d);
}
/** Month grid, weeks start on Saturday. Leading/trailing cells belong to adjacent months. */
export function jalaliMonthGrid(jy, jm) {
    const len = jalaliMonthLength(jy, jm);
    const firstIso = jalaliToIso(jy, jm, 1);
    const lead = jalaliWeekdayIndex(firstIso);
    const cells = [];
    for (let i = lead; i > 0; i--) {
        const iso = addDaysIso(firstIso, -i);
        cells.push({ iso, jd: isoToJalali(iso).jd, inMonth: false });
    }
    for (let d = 1; d <= len; d++) {
        cells.push({ iso: jalaliToIso(jy, jm, d), jd: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
        const iso = addDaysIso(cells[cells.length - 1].iso, 1);
        cells.push({ iso, jd: isoToJalali(iso).jd, inMonth: false });
    }
    return cells;
}
export function shiftJalaliMonth(jy, jm, delta) {
    const idx = jy * 12 + (jm - 1) + delta;
    return { jy: Math.floor(idx / 12), jm: (idx % 12) + 1 };
}
export function formatGregorianShort(iso) {
    const p = parseIsoDate(iso);
    if (!p)
        return iso;
    return new Date(Date.UTC(p.y, p.m - 1, p.d)).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
    });
}
/** Primary display: Jalali with Persian digits in fa; Gregorian in en. */
export function formatPrimaryDate(iso, lang) {
    if (lang === "en")
        return formatGregorianShort(iso);
    const j = isoToJalali(iso);
    return toFaDigits(`${j.jd} ${JALALI_MONTHS_FA[j.jm - 1]} ${j.jy}`);
}
/** Small secondary label: Gregorian in fa, Jalali in en. */
export function formatSecondaryDate(iso, lang) {
    if (lang === "fa")
        return formatGregorianShort(iso);
    const j = isoToJalali(iso);
    return `${j.jd} ${JALALI_MONTHS_EN[j.jm - 1]} ${j.jy}`;
}
export function formatJalaliDayMonth(iso, lang) {
    const j = isoToJalali(iso);
    if (lang === "en")
        return `${j.jd} ${JALALI_MONTHS_EN[j.jm - 1]}`;
    return toFaDigits(`${j.jd} ${JALALI_MONTHS_FA[j.jm - 1]}`);
}
/** Timestamp (ISO datetime) shown in Tehran time, Jalali in Persian UI. */
export function formatTimestamp(iso, lang) {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime()))
        return iso;
    const day = tehranTodayIso(dt);
    const time = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Tehran",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).format(dt);
    if (lang === "en")
        return `${formatGregorianShort(day)} ${time}`;
    return `${formatPrimaryDate(day, "fa")}، ${toFaDigits(time)}`;
}
/** Persian UI shows Persian digits inside any text; English keeps Latin digits. */
export function localizeDigits(text, lang) {
    if (!text)
        return text;
    return lang === "fa" ? toFaDigits(text) : text;
}
