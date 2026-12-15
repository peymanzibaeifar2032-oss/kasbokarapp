/**
 * RADAR tattoo stencil (deterministic, no AI, no dependencies). Input: 8-bit grayscale pixels sent by the app/web
 * (the photo is decoded on the phone; nothing is stored). Output: black-on-white stencil PNG:
 *  - clear dark contour lines (difference of Gaussians)
 *  - outlines around tonal (shadow) regions
 *  - stippling whose density/size grows with darkness (deeper = denser)
 */
import { deflateSync } from "node:zlib";

export type StencilOpts = { line?: number; dots?: number; regions?: boolean };

function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(2 * r + 1);
  let sum = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + r] = v; sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let a = 0;
      for (let i = -r; i <= r; i++) { const xx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i; a += src[row + xx] * k[i + r]; }
      tmp[row + x] = a;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let a = 0;
      for (let i = -r; i <= r; i++) { const yy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i; a += tmp[yy * w + x] * k[i + r]; }
      out[y * w + x] = a;
    }
  }
  return out;
}

function quantile(a: Float32Array, q: number): number {
  const hist = new Uint32Array(256);
  for (let i = 0; i < a.length; i++) hist[Math.max(0, Math.min(255, a[i] | 0))]++;
  const target = q * a.length; let acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= target) return v; }
  return 255;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function makeStencil(gray: Uint8Array, w: number, h: number, opts: StencilOpts = {}): Uint8Array {
  const n = w * h;
  const f = new Float32Array(n);
  for (let i = 0; i < n; i++) f[i] = gray[i];
  const lo = quantile(f, 0.01), hi = Math.max(lo + 8, quantile(f, 0.99));
  for (let i = 0; i < n; i++) f[i] = Math.max(0, Math.min(255, ((f[i] - lo) / (hi - lo)) * 255));
  const s = Math.max(1, Math.max(w, h) / 900);
  const out = new Uint8Array(n).fill(255);

  // 1) contour lines: dark ridges / edges (difference of Gaussians)
  const g1 = blur(f, w, h, 1.0 * s), g2 = blur(f, w, h, 1.7 * s);
  const T = 3.0 / Math.max(0.4, opts.line ?? 1);
  const line = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (g1[i] - g2[i] < -T) line[i] = 1;

  // 2) tonal regions (smooth, quantile based so every photo behaves the same) -> outlines
  const b = blur(f, w, h, 2.7 * s);
  const th0 = quantile(b, 0.02), th1 = quantile(b, 0.15), th2 = quantile(b, 0.32), th3 = quantile(b, 0.55);
  const lvl = new Uint8Array(n);
  for (let i = 0; i < n; i++) lvl[i] = b[i] < th1 ? 0 : b[i] < th2 ? 1 : b[i] < th3 ? 2 : 3;
  if (opts.regions !== false) {
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      if ((lvl[i] !== lvl[i + 1] && Math.min(lvl[i], lvl[i + 1]) <= 1) || (lvl[i] !== lvl[i + w] && Math.min(lvl[i], lvl[i + w]) <= 1)) line[i] = 1;
    }
  }
  // thicken the main contours slightly on bigger images
  const thick = s >= 1.25 ? 1 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!line[y * w + x]) continue;
    out[y * w + x] = 0;
    if (thick) { if (x + 1 < w) out[y * w + x + 1] = 0; if (y + 1 < h) out[(y + 1) * w + x] = 0; }
  }

  // 3) stippling: staggered dot grid, density + dot size grow with darkness
  const cell = Math.max(4, Math.round(4.6 * s * (1 / Math.max(0.5, opts.dots ?? 1))));
  const sm = blur(f, w, h, 1.6 * s);
  const span = Math.max(8, th2 - th0);
  for (let gy = 0, y0 = 0; y0 < h; gy++, y0 += cell) {
    for (let gx = 0; ; gx++) {
      const cx = Math.round(gx * cell + (gy % 2) * (cell / 2)), cy = y0 + (cell >> 1);
      if (cx >= w) break;
      if (cy >= h) continue;
      const v = sm[cy * w + cx];
      if (v >= th2) continue;
      const d = Math.max(0, Math.min(1, (th2 - v) / span)) * 0.8 + (v < th1 ? 0.2 : 0);
      const thr = (BAYER[(gx & 3) + ((gy & 3) << 2)] + 0.5) / 16;
      if (d <= thr * 0.92) continue;
      const rad = (0.65 + 1.0 * d) * s;
      const r2 = rad * rad, ir = Math.ceil(rad);
      for (let yy = -ir; yy <= ir; yy++) for (let xx = -ir; xx <= ir; xx++) {
        if (xx * xx + yy * yy > r2) continue;
        const px = cx + xx, py = cy + yy;
        if (px >= 0 && px < w && py >= 0 && py < h) out[py * w + px] = 0;
      }
    }
  }
  return out;
}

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

/** Handles the JSON body {w,h,gray:base64} -> {image:"data:image/png;base64,..."}; returns an error message instead on bad input. */
export function stencilFromBody(body: unknown): { image: string; w: number; h: number } | { error: string } {
  const b = body as { w?: unknown; h?: unknown; gray?: unknown; line?: unknown; dots?: unknown } | null;
  const w = Number(b?.w), h = Number(b?.h);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 32 || h < 32 || w > STENCIL_MAX_SIDE || h > STENCIL_MAX_SIDE || w * h > STENCIL_MAX_PIXELS) return { error: "اندازه تصویر نامعتبر است." };
  if (typeof b?.gray !== "string" || !/^[A-Za-z0-9+/=]+$/.test(b.gray)) return { error: "تصویر نامعتبر است." };
  const bytes = Uint8Array.from(Buffer.from(b.gray, "base64"));
  if (bytes.length !== w * h) return { error: "تصویر ناقص است." };
  const num = (v: unknown) => (typeof v === "number" && v >= 0.5 && v <= 2 ? v : 1);
  const png = encodePng(makeStencil(bytes, w, h, { line: num(b.line), dots: num(b.dots) }), w, h);
  return { image: "data:image/png;base64," + Buffer.from(png).toString("base64"), w, h };
}
