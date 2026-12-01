/**
 * Single layer for provider calls: capability pick, instant fallback on 429/quota,
 * cooldown until reset, circuit breaker, per-minute/day counters.
 */
import { ProviderError } from "./providers.ts";

export type CallKind = "ok" | "rate" | "quota" | "auth" | "timeout" | "upstream";

export type Routed<T> = { ok: true; value: T; used: string; fallbacks: number } | { ok: false; kind: CallKind; tried: string[]; fallbacks: number };

const utcDay = (n = Date.now()) => new Date(n).toISOString().slice(0, 10);
const nextUtcMidnight = (n = Date.now()) => { const d = new Date(n); d.setUTCHours(24, 0, 0, 0); return d.getTime(); };

export function classify(err: unknown): { kind: CallKind; retryUntil?: number } {
  if (err instanceof ProviderError) {
    if (err.kind === "rate") {
      const daily = /day|daily|quota|month|exhaust|credit|RESOURCE_EXHAUSTED/i.test(err.message);
      const wait = Number((err as { retryAfterSec?: number }).retryAfterSec);
      const retryUntil = Number.isFinite(wait) && wait > 0 ? Date.now() + wait * 1000 : daily ? nextUtcMidnight() : Date.now() + 10 * 60_000;
      return { kind: daily ? "quota" : "rate", retryUntil };
    }
    if (err.kind === "auth") return { kind: "auth", retryUntil: Date.now() + 6 * 3600_000 };
    if (err.kind === "timeout") return { kind: "timeout", retryUntil: Date.now() + 2 * 60_000 };
    return { kind: "upstream", retryUntil: Date.now() + 2 * 60_000 };
  }
  return { kind: "upstream", retryUntil: Date.now() + 2 * 60_000 };
}

export class Router {
  private cool = new Map<string, number>();
  private fails = new Map<string, number>();
  private openUntil = new Map<string, number>();
  private minute = new Map<string, number[]>();
  private day = new Map<string, { key: string; n: number }>();
  stats = { calls: 0, fallbacks: 0, errors: 0, cacheHits: 0, by: {} as Record<string, { ok: number; err: number; rate: number }> };
  circuitAfter: number;
  rpmCap: number;
  constructor(circuitAfter = 3, rpmCap = 20) { this.circuitAfter = circuitAfter; this.rpmCap = rpmCap; }

  snapshot() { return { ...this.stats, cool: Object.fromEntries(this.cool), openUntil: Object.fromEntries(this.openUntil) }; }

  available(name: string, now = Date.now()) {
    if ((this.cool.get(name) ?? 0) > now) return false;
    if ((this.openUntil.get(name) ?? 0) > now) return false;
    const rec = this.minute.get(name) ?? [];
    const fresh = rec.filter((t) => now - t < 60_000);
    this.minute.set(name, fresh);
    return fresh.length < this.rpmCap;
  }

  private bump(name: string, field: "ok" | "err" | "rate", now = Date.now()) {
    const row = this.stats.by[name] ?? (this.stats.by[name] = { ok: 0, err: 0, rate: 0 });
    row[field]++;
    const d = this.day.get(name);
    const key = utcDay(now);
    this.day.set(name, { key, n: d && d.key === key ? d.n + 1 : 1 });
    const rec = (this.minute.get(name) ?? []).filter((t) => now - t < 60_000);
    rec.push(now);
    this.minute.set(name, rec);
  }

  markOk(name: string) { this.fails.set(name, 0); this.bump(name, "ok"); }
  markErr(name: string, kind: CallKind, retryUntil?: number) {
    this.stats.errors++;
    this.bump(name, kind === "rate" || kind === "quota" ? "rate" : "err");
    if (retryUntil) this.cool.set(name, retryUntil);
    const n = (this.fails.get(name) ?? 0) + 1;
    this.fails.set(name, n);
    if (n >= this.circuitAfter) this.openUntil.set(name, Date.now() + 5 * 60_000);
  }

  /** Try providers in order; on 429/quota/error go to the next without surfacing the error. */
  async firstOk<T>(names: string[], fn: (name: string) => Promise<T>, now = Date.now()): Promise<Routed<T>> {
    const tried: string[] = [];
    let fallbacks = 0;
    for (const name of names) {
      if (!this.available(name, now)) continue;
      tried.push(name);
      this.stats.calls++;
      try {
        const value = await fn(name);
        this.markOk(name);
        if (tried.length > 1) { this.stats.fallbacks++; fallbacks = tried.length - 1; }
        return { ok: true, value, used: name, fallbacks };
      } catch (err) {
        const c = classify(err);
        this.markErr(name, c.kind, c.retryUntil);
      }
    }
    const last = tried.length ? "rate" : "upstream";
    return { ok: false, kind: last, tried, fallbacks: Math.max(0, tried.length - 1) };
  }
}
