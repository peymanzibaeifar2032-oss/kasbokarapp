/**
 * RADAR professional tattoo stencil (deterministic, no AI, no dependencies). Input: 8-bit grayscale pixels decoded on
 * the phone (nothing stored/logged). Output: black-on-white stencil with 3 clean layers:
 *  1) LINES   - continuous contour lines (edge-preserving smoothing + Canny-style edges + hysteresis + short-segment removal)
 *  2) SHADOWS - boundary of the mid-shadow band drawn as evenly spaced DOTS (outline only, no fill)
 *  3) DARKS   - deepest tones ("grade 8") filled solid black
 */
import { deflateSync } from "node:zlib";

export type StencilOpts = { line?: number; dots?: number; dark?: number; shadow?: number };
type Layers = { combined: Uint8Array; lines: Uint8Array; shadows: Uint8Array; darks: Uint8Array };

function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(2 * r + 1); let sum = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + r] = v; sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const row = y * w; for (let x = 0; x < w; x++) { let a = 0; for (let i = -r; i <= r; i++) { const xx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i; a += src[row + xx] * k[i + r]; } tmp[row + x] = a; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; for (let i = -r; i <= r; i++) { const yy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i; a += tmp[yy * w + x] * k[i + r]; } out[y * w + x] = a; }
  return out;
}
function median3(src: Float32Array, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h); const v = new Float32Array(9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) { const yy = Math.min(h - 1, Math.max(0, y + dy)); for (let dx = -1; dx <= 1; dx++) { const xx = Math.min(w - 1, Math.max(0, x + dx)); v[n++] = src[yy * w + xx]; } }
    for (let i = 1; i < 9; i++) { const t = v[i]; let j = i - 1; while (j >= 0 && v[j] > t) { v[j + 1] = v[j]; j--; } v[j + 1] = t; }
    out[y * w + x] = v[4];
  }
  return out;
}
/** Edge-preserving smoothing: a few passes of a cheap bilateral (5x5, range sigma rs). */
function bilateral(src: Float32Array, w: number, h: number, rs: number, passes: number): Float32Array {
  let a = src;
  const sw = new Float32Array(25); let q = 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) sw[q++] = Math.exp(-(dx * dx + dy * dy) / (2 * 1.6 * 1.6));
  const rw = new Float32Array(256); for (let d = 0; d < 256; d++) rw[d] = Math.exp(-(d * d) / (2 * rs * rs));
  for (let p = 0; p < passes; p++) {
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = a[y * w + x]; let s = 0, ws = 0, k = 0;
      for (let dy = -2; dy <= 2; dy++) { const yy = Math.min(h - 1, Math.max(0, y + dy)); for (let dx = -2; dx <= 2; dx++, k++) { const xx = Math.min(w - 1, Math.max(0, x + dx)); const v = a[yy * w + xx]; const wt = sw[k] * rw[Math.min(255, Math.abs(v - c) | 0)]; s += v * wt; ws += wt; } }
      out[y * w + x] = s / ws;
    }
    a = out;
  }
  return a;
}
function quantile(a: Float32Array, q: number): number {
  const hist = new Uint32Array(256);
  for (let i = 0; i < a.length; i++) hist[Math.max(0, Math.min(255, a[i] | 0))]++;
  const target = q * a.length; let acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= target) return v; }
  return 255;
}
function morph(m: Uint8Array, w: number, h: number, r: number, dilate: boolean): Uint8Array {
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = dilate ? 0 : 1; for (let i = -r; i <= r && (dilate ? !v : v); i++) { const xx = x + i; const p = xx < 0 || xx >= w ? (dilate ? 0 : 1) : m[y * w + xx]; v = dilate ? v | p : v & p; } tmp[y * w + x] = v; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = dilate ? 0 : 1; for (let i = -r; i <= r && (dilate ? !v : v); i++) { const yy = y + i; const p = yy < 0 || yy >= h ? (dilate ? 0 : 1) : tmp[yy * w + x]; v = dilate ? v | p : v & p; } out[y * w + x] = v; }
  return out;
}
/** Removes 8-connected components smaller than minSize (in place). Optionally also fills holes smaller than minSize. */
function dropSmall(m: Uint8Array, w: number, h: number, minSize: number, val = 1): void {
  const seen = new Uint8Array(w * h); const stack = new Int32Array(w * h); const comp: number[] = [];
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || m[s] !== val) continue;
    let sp = 0; stack[sp++] = s; seen[s] = 1; comp.length = 0;
    while (sp) {
      const p = stack[--sp]; comp.push(p); const x = p % w, y = (p / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const q = yy * w + xx; if (!seen[q] && m[q] === val) { seen[q] = 1; stack[sp++] = q; }
      }
    }
    if (comp.length < minSize) for (const p of comp) m[p] = val ? 0 : 1;
  }
}
function stamp(out: Uint8Array, w: number, h: number, cx: number, cy: number, rad: number) {
  const r2 = rad * rad, ir = Math.ceil(rad);
  for (let yy = -ir; yy <= ir; yy++) for (let xx = -ir; xx <= ir; xx++) {
    if (xx * xx + yy * yy > r2) continue; const px = cx + xx, py = cy + yy;
    if (px >= 0 && px < w && py >= 0 && py < h) out[py * w + px] = 1;
  }
}

export function makeStencilLayers(gray: Uint8Array, w: number, h: number, opts: StencilOpts = {}): Layers {
  const n = w * h;
  let f: Float32Array = new Float32Array(n);
  for (let i = 0; i < n; i++) f[i] = gray[i];
  const lo = quantile(f, 0.01), hi = Math.max(lo + 8, quantile(f, 0.995));
  for (let i = 0; i < n; i++) f[i] = Math.max(0, Math.min(255, ((f[i] - lo) / (hi - lo)) * 255));
  const s = Math.max(1, Math.max(w, h) / 800);

  // edge-preserving smoothing (kills skin/cloud texture, keeps form edges)
  f = median3(median3(f, w, h), w, h);
  const sm = bilateral(f, w, h, 22, 3);

  // ---- 3) DARKS: deepest band, solid, cleaned
  const bd = blur(sm, w, h, 1.2 * s);
  const tDark = quantile(bd, Math.min(0.3, Math.max(0.04, 0.07 * (opts.dark ?? 1))));
  let dark: Uint8Array = new Uint8Array(n);
  for (let i = 0; i < n; i++) dark[i] = bd[i] <= tDark ? 1 : 0;
  const rr = Math.max(1, Math.round(1.5 * s));
  dark = morph(morph(dark, w, h, rr, false), w, h, rr, true); // open: remove specks
  dark = morph(morph(dark, w, h, rr, true), w, h, rr, false); // close: fill pinholes
  dropSmall(dark, w, h, Math.round(70 * s * s), 1);
  dropSmall(dark, w, h, Math.round(40 * s * s), 0);

  // ---- 2) SHADOWS: every tone except the darkest band becomes stipple (blue-noise error diffusion on a dot grid)
  const bs = blur(sm, w, h, 1.4 * s);
  const tW = Math.min(225, Math.max(150, quantile(bs, 0.97) - 45)); // lighter than this stays pure white
  const span = Math.max(30, tW - tDark);
  const c = Math.max(2, (2.6 * s) / Math.sqrt(Math.max(0.5, opts.dots ?? 1)));
  const gw = Math.ceil(w / c), gh = Math.ceil(h / c);
  const tone = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    let acc = 0, cnt = 0;
    for (let y = Math.floor(gy * c); y < Math.min(h, Math.floor((gy + 1) * c)); y++) for (let x = Math.floor(gx * c); x < Math.min(w, Math.floor((gx + 1) * c)); x++) { acc += bs[y * w + x]; cnt++; }
    const v = cnt ? acc / cnt : 255;
    const t = Math.max(0, Math.min(1, (tW - v) / span));
    tone[gy * gw + gx] = t < 0.1 ? 0 : Math.pow(t, 1.7) * 0.8 * (opts.shadow ?? 1);
  }
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const err = new Float32Array(gw * gh);
  const shadows = new Uint8Array(n);
  const darkNear = morph(dark, w, h, 1, true);
  for (let gy = 0; gy < gh; gy++) {
    const ltr = gy % 2 === 0;
    for (let k = 0; k < gw; k++) {
      const gx = ltr ? k : gw - 1 - k, i = gy * gw + gx;
      if (tone[i] <= 0) { err[i] = 0; continue; }
      const v = tone[i] + err[i];
      const on = v >= 0.5 + (rnd() - 0.5) * 0.15;
      const e = v - (on ? 1 : 0);
      const dx = ltr ? 1 : -1;
      if (gx + dx >= 0 && gx + dx < gw) err[i + dx] += (e * 7) / 16;
      if (gy + 1 < gh) { if (gx - dx >= 0 && gx - dx < gw) err[i + gw - dx] += (e * 3) / 16; err[i + gw] += (e * 5) / 16; if (gx + dx >= 0 && gx + dx < gw) err[i + gw + dx] += e / 16; }
      if (!on) continue;
      const cx = Math.round((gx + 0.5 + (rnd() - 0.5) * 0.6) * c), cy = Math.round((gy + 0.5 + (rnd() - 0.5) * 0.6) * c);
      if (cx < 0 || cy < 0 || cx >= w || cy >= h || darkNear[cy * w + cx]) continue;
      stamp(shadows, w, h, cx, cy, Math.max(0.75, (0.6 + 0.55 * tone[i]) * s));
    }
  }

  // ---- 1) LINES: Canny-style on the smoothed image
  const g = blur(sm, w, h, 1.1 * s);
  const mag = new Float32Array(n), dir = new Uint8Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const gx = -g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1] + g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1];
    const gy = -g[i - w - 1] - 2 * g[i - w] - g[i - w + 1] + g[i + w - 1] + 2 * g[i + w] + g[i + w + 1];
    mag[i] = Math.hypot(gx, gy);
    const a = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
    dir[i] = a < 22.5 || a >= 157.5 ? 0 : a < 67.5 ? 1 : a < 112.5 ? 2 : 3;
  }
  const nms = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, m = mag[i]; let a = 0, b = 0;
    if (dir[i] === 0) { a = mag[i - 1]; b = mag[i + 1]; } else if (dir[i] === 1) { a = mag[i - w - 1]; b = mag[i + w + 1]; } else if (dir[i] === 2) { a = mag[i - w]; b = mag[i + w]; } else { a = mag[i - w + 1]; b = mag[i + w - 1]; }
    if (m >= a && m >= b) nms[i] = m;
  }
  const hiT = quantile(new Float32Array(nms.filter((v) => v > 0).map((v) => Math.min(255, v / 4))), Math.min(0.97, 0.74 / Math.max(0.6, opts.line ?? 1))) * 4;
  const loT = hiT * 0.45;
  const edge = new Uint8Array(n); const stack = new Int32Array(n); let sp = 0;
  for (let i = 0; i < n; i++) if (nms[i] >= hiT) { edge[i] = 1; stack[sp++] = i; }
  while (sp) { const p = stack[--sp]; const x = p % w, y = (p / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 1 || yy < 1 || xx >= w - 1 || yy >= h - 1) continue; const q = yy * w + xx; if (!edge[q] && nms[q] >= loT) { edge[q] = 1; stack[sp++] = q; } } }
  dropSmall(edge, w, h, Math.round(22 * s), 1); // short fragments = texture noise
  const lines = s >= 1.2 ? morph(edge, w, h, 1, true) : edge; // thin pen line

  // ---- combine (darks over lines over shadow dots)
  const combined = new Uint8Array(n).fill(255);
  const L = new Uint8Array(n).fill(255), Sd = new Uint8Array(n).fill(255), D = new Uint8Array(n).fill(255);
  for (let i = 0; i < n; i++) {
    if (shadows[i] && !lines[i]) { combined[i] = 0; Sd[i] = 0; }
    if (lines[i]) { combined[i] = 0; L[i] = 0; }
    if (dark[i]) { combined[i] = 0; D[i] = 0; }
  }
  return { combined, lines: L, shadows: Sd, darks: D };
}
export function makeStencil(gray: Uint8Array, w: number, h: number, opts: StencilOpts = {}): Uint8Array { return makeStencilLayers(gray, w, h, opts).combined; }

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf: Uint8Array) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type: string, data: Uint8Array) {
  const out = new Uint8Array(12 + data.length); const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8); dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
/** Grayscale 8-bit PNG. */
export function encodePng(gray: Uint8Array, w: number, h: number): Uint8Array {
  const raw = new Uint8Array((w + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w + 1)] = 0; raw.set(gray.subarray(y * w, y * w + w), y * (w + 1) + 1); }
  const ihdr = new Uint8Array(13); const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 0;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", new Uint8Array(deflateSync(raw, { level: 6 }))), chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((a, p) => a + p.length, 0); const res = new Uint8Array(total); let o = 0;
  for (const p of parts) { res.set(p, o); o += p.length; }
  return res;
}

export const STENCIL_MAX_SIDE = 1400;
export const STENCIL_MAX_PIXELS = 1_600_000;
const WORK_SIDE = 1000;

/** Area-average downscale so the CPU cost on the server stays small (~0.5 s). */
function downscale(g: Uint8Array, w: number, h: number): { g: Uint8Array; w: number; h: number } {
  const k = WORK_SIDE / Math.max(w, h);
  if (k >= 1) return { g, w, h };
  const W = Math.max(32, Math.round(w * k)), H = Math.max(32, Math.round(h * k));
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y / k), y1 = Math.min(h, Math.max(y0 + 1, Math.floor((y + 1) / k)));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x / k), x1 = Math.min(w, Math.max(x0 + 1, Math.floor((x + 1) / k)));
      let s = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { s += g[yy * w + xx]; n++; }
      out[y * W + x] = n ? Math.round(s / n) : 255;
    }
  }
  return { g: out, w: W, h: H };
}
const png = (a: Uint8Array, w: number, h: number) => "data:image/png;base64," + Buffer.from(encodePng(a, w, h)).toString("base64");

/** {w,h,gray:base64,layers?:true} -> {image, w, h, layers?:{lines,shadows,darks}}; or {error}. */
export function stencilFromBody(body: unknown): { image: string; w: number; h: number; layers?: { lines: string; shadows: string; darks: string } } | { error: string } {
  const b = body as { w?: unknown; h?: unknown; gray?: unknown; line?: unknown; dots?: unknown; dark?: unknown; shadow?: unknown; layers?: unknown } | null;
  const w = Number(b?.w), h = Number(b?.h);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 32 || h < 32 || w > STENCIL_MAX_SIDE || h > STENCIL_MAX_SIDE || w * h > STENCIL_MAX_PIXELS) return { error: "اندازه تصویر نامعتبر است." };
  if (typeof b?.gray !== "string" || !/^[A-Za-z0-9+/=]+$/.test(b.gray)) return { error: "تصویر نامعتبر است." };
  const bytes = Uint8Array.from(Buffer.from(b.gray, "base64"));
  if (bytes.length !== w * h) return { error: "تصویر ناقص است." };
  const num = (v: unknown) => (typeof v === "number" && v >= 0.5 && v <= 2 ? v : 1);
  const d = downscale(bytes, w, h);
  const L = makeStencilLayers(d.g, d.w, d.h, { line: num(b.line), dots: num(b.dots), dark: num(b.dark), shadow: num(b.shadow) });
  const res: { image: string; w: number; h: number; layers?: { lines: string; shadows: string; darks: string } } = { image: png(L.combined, d.w, d.h), w: d.w, h: d.h };
  if (b.layers === true) res.layers = { lines: png(L.lines, d.w, d.h), shadows: png(L.shadows, d.w, d.h), darks: png(L.darks, d.w, d.h) };
  return res;
}

/** Grayscale PNG (max side 1024) of a valid stencil request, as input for the AI stencil; null if the body is invalid. */
export function stencilAiInput(body: unknown): { image: string; w: number; h: number } | null {
  const b = body as { w?: unknown; h?: unknown; gray?: unknown } | null;
  const w = Number(b?.w), h = Number(b?.h);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 32 || h < 32 || w > STENCIL_MAX_SIDE || h > STENCIL_MAX_SIDE || w * h > STENCIL_MAX_PIXELS) return null;
  if (typeof b?.gray !== "string" || !/^[A-Za-z0-9+/=]+$/.test(b.gray)) return null;
  const bytes = Uint8Array.from(Buffer.from(b.gray, "base64"));
  if (bytes.length !== w * h) return null;
  const k = Math.min(1, 1024 / Math.max(w, h));
  const W = Math.max(32, Math.round(w * k)), H = Math.max(32, Math.round(h * k));
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = bytes[Math.min(h - 1, Math.floor(y / k)) * w + Math.min(w - 1, Math.floor(x / k))];
  return { image: png(out, W, H), w, h };
}
