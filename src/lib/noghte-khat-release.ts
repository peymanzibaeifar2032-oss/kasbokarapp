// Latest Noghte-Khat Android release, read from GitHub releases (tag noghte-khat-vX.Y.Z). Cached 10 minutes.
// Falls back to the last known release if GitHub cannot be reached.
export type NkRelease = { version: string; url: string; size: number; publishedAt: string };
const FALLBACK: NkRelease = {
  version: "0.5.7",
  url: "https://github.com/peymanzibaeifar2032-oss/kasbokarapp/releases/download/noghte-khat-v0.5.7/noghte-khat-0.5.7.apk",
  size: 667409,
  publishedAt: "",
};
let cache: { at: number; rel: NkRelease } | null = null;
const cmp = (a: number[], b: number[]) => { for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); return 0; };

export async function latestNoghteKhat(): Promise<NkRelease> {
  if (cache && Date.now() - cache.at < 600_000) return cache.rel;
  try {
    const r = await fetch("https://api.github.com/repos/peymanzibaeifar2032-oss/kasbokarapp/releases?per_page=50", {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "kasbokarapp-site" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(String(r.status));
    const list = (await r.json()) as Array<{ tag_name: string; draft: boolean; prerelease: boolean; published_at: string; assets: Array<{ name: string; browser_download_url: string; size: number }> }>;
    let best: { v: number[]; rel: NkRelease } | null = null;
    for (const x of list) {
      const m = /^noghte-khat-v(\d+)\.(\d+)\.(\d+)$/.exec(x.tag_name);
      if (!m || x.draft || x.prerelease) continue;
      const apk = x.assets.find((a) => /\.apk$/i.test(a.name));
      if (!apk) continue;
      const v = [Number(m[1]), Number(m[2]), Number(m[3])];
      if (!best || cmp(v, best.v) > 0) best = { v, rel: { version: v.join("."), url: apk.browser_download_url, size: apk.size, publishedAt: x.published_at } };
    }
    const rel = best ? best.rel : FALLBACK;
    cache = { at: Date.now(), rel };
    return rel;
  } catch {
    return cache ? cache.rel : FALLBACK;
  }
}
export const faNum = (s: string | number) => String(s).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
