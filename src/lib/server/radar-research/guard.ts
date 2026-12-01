/**
 * In-memory usage guard for RADAR Research (no DB). Per-token rate limit, per-day caps and a small search cache.
 * Caps reset at Tehran midnight and on server restart; they are a cost brake, not billing.
 */
export type Caps = { perMinute: number; researchesPerDay: number; searchesPerDay: number; researchesPerDevicePerDay?: number; followupsPerDevicePerDay?: number };

export function capsFromEnv(env: Record<string, string | undefined> = process.env): Caps {
  const n = (v: string | undefined, d: number, max: number) => {
    const x = Math.floor(Number(v));
    return Number.isFinite(x) && x > 0 ? Math.min(x, max) : d;
  };
  return {
    perMinute: n(env.RADAR_RESEARCH_PER_MINUTE, 3, 30),
    researchesPerDay: n(env.RADAR_RESEARCH_DAILY_LIMIT, 30, 500),
    searchesPerDay: n(env.RADAR_RESEARCH_DAILY_SEARCHES, 150, 5000),
    // One paired phone cannot use the whole day's free capacity (shared by family devices).
    researchesPerDevicePerDay: n(env.RADAR_RESEARCH_DEVICE_DAILY_LIMIT, 10, 500),
    followupsPerDevicePerDay: n(env.RADAR_RESEARCH_FOLLOWUP_DAILY_LIMIT, 30, 200),
  };
}

const tehranDay = (now: number) => new Date(now + 3.5 * 3600 * 1000).toISOString().slice(0, 10);

export class UsageGuard {
  private minute = new Map<string, number[]>();
  private day = { key: "", researches: 0, searches: 0 };
  private perDevice = new Map<string, number>();
  private perFollowup = new Map<string, number>();
  private running = new Set<string>();
  private cache = new Map<string, { at: number; hits: unknown }>();

  private caps: Caps;
  private cacheMs: number;
  private cacheMax: number;

  constructor(caps: Caps, cacheMs = 24 * 3600 * 1000, cacheMax = 500) {
    this.caps = caps;
    this.cacheMs = cacheMs;
    this.cacheMax = cacheMax;
  }

  private roll(now: number) {
    const k = tehranDay(now);
    if (this.day.key !== k) {
      this.day = { key: k, researches: 0, searches: 0 };
      this.perDevice.clear();
      this.perFollowup.clear();
    }
  }

  /** Returns null when allowed (and records the start), otherwise the refusal reason. */
  begin(tokenId: string, plannedSearches: number, now = Date.now(), capOverride?: number | null): null | { code: "rate_limited" | "daily_cap" | "device_cap" | "busy"; retryAfterSec: number } {
    this.roll(now);
    if (this.running.has(tokenId)) return { code: "busy", retryAfterSec: 30 };
    const recent = (this.minute.get(tokenId) ?? []).filter((t) => now - t < 60000);
    if (recent.length >= this.caps.perMinute) return { code: "rate_limited", retryAfterSec: Math.ceil((60000 - (now - recent[0])) / 1000) };
    if (this.day.researches >= this.caps.researchesPerDay || this.day.searches + plannedSearches > this.caps.searchesPerDay) {
      const tomorrow = Date.parse(`${this.day.key}T00:00:00Z`) + 86400000 - 3.5 * 3600 * 1000;
      return { code: "daily_cap", retryAfterSec: Math.max(60, Math.ceil((tomorrow - now) / 1000)) };
    }
    const deviceCap = capOverride ?? this.caps.researchesPerDevicePerDay ?? Infinity;
    if ((this.perDevice.get(tokenId) ?? 0) >= deviceCap) {
      const tomorrow = Date.parse(`${this.day.key}T00:00:00Z`) + 86400000 - 3.5 * 3600 * 1000;
      return { code: "device_cap", retryAfterSec: Math.max(60, Math.ceil((tomorrow - now) / 1000)) };
    }
    recent.push(now);
    this.minute.set(tokenId, recent);
    this.day.researches++;
    this.perDevice.set(tokenId, (this.perDevice.get(tokenId) ?? 0) + 1);
    this.running.add(tokenId);
    return null;
  }

  beginFollowup(tokenId: string, now = Date.now()): { code: string; retryAfterSec: number } | null {
    this.roll(now);
    const cap = this.caps.followupsPerDevicePerDay ?? 30;
    if ((this.perFollowup.get(tokenId) ?? 0) >= cap) {
      const tomorrow = Date.parse(`${this.day.key}T00:00:00Z`) + 86400000 - 3.5 * 3600 * 1000;
      return { code: "followup_cap", retryAfterSec: Math.max(60, Math.ceil((tomorrow - now) / 1000)) };
    }
    this.perFollowup.set(tokenId, (this.perFollowup.get(tokenId) ?? 0) + 1);
    return null;
  }

  end(tokenId: string, searchesUsed: number) {
    this.running.delete(tokenId);
    this.day.searches += Math.max(0, searchesUsed);
  }

  /** With a tokenId, "researches" is what THIS device can still run today (min of its own cap and the global cap). */
  remainingToday(now = Date.now(), tokenId?: string, capOverride?: number | null) {
    this.roll(now);
    const global = Math.max(0, this.caps.researchesPerDay - this.day.researches);
    const deviceCap = capOverride ?? this.caps.researchesPerDevicePerDay;
    const device = tokenId && deviceCap != null ? Math.max(0, deviceCap - (this.perDevice.get(tokenId) ?? 0)) : global;
    const fCap = this.caps.followupsPerDevicePerDay ?? 30;
    const followups = tokenId ? Math.max(0, fCap - (this.perFollowup.get(tokenId) ?? 0)) : fCap;
    return { researches: Math.min(global, device), searches: Math.max(0, this.caps.searchesPerDay - this.day.searches), followups };
  }

  cacheGet<T>(q: string, now = Date.now()): T | undefined {
    const hit = this.cache.get(q.toLowerCase());
    if (!hit || now - hit.at > this.cacheMs) return undefined;
    return hit.hits as T;
  }

  cacheSet(q: string, hits: unknown, now = Date.now()) {
    if (this.cache.size >= this.cacheMax) this.cache.delete(this.cache.keys().next().value as string);
    this.cache.set(q.toLowerCase(), { at: now, hits });
  }
}
