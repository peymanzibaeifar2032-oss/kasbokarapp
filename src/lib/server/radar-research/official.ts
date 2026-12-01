/** Keyless official search fallbacks used only when paid/free search providers are exhausted. No scraping of arbitrary pages. */
import type { Fetch, SearchHit } from "./providers.ts";

const UA = "RADAR-Research/1.5 (kasbokarapp.com; research-fallback)";
const clip = (s: unknown, n: number) => (typeof s === "string" ? s : "").replace(/\s+/g, " ").trim().slice(0, n);
const isFa = (s: string) => /[\u0600-\u06FF]/.test(s);

async function get(fetchImpl: Fetch, url: string, signal?: AbortSignal): Promise<unknown> {
  const res = await fetchImpl(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: signal ?? AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export async function officialSearch(query: string, opts: { max: number; lang?: "fa" | "en"; signal?: AbortSignal; fetchImpl?: Fetch }): Promise<SearchHit[]> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const max = Math.max(1, Math.min(opts.max, 8));
  const lang = opts.lang ?? (isFa(query) ? "fa" : "en");
  const hits: SearchHit[] = [];
  const push = (url: string, title: string, snippet: string, date?: string) => {
    if (url.startsWith("https://") && title) hits.push({ url, title: clip(title, 200), snippet: clip(snippet, 700), date: date ? clip(date, 40) : undefined });
  };
  const jobs: Promise<void>[] = [
    (async () => {
      const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
      u.searchParams.set("action", "query"); u.searchParams.set("list", "search"); u.searchParams.set("srsearch", query);
      u.searchParams.set("srlimit", String(max)); u.searchParams.set("format", "json"); u.searchParams.set("origin", "*");
      const data = await get(fetchImpl, u.toString(), opts.signal) as { query?: { search?: Array<{ title: string; snippet: string; timestamp?: string }> } };
      for (const x of data.query?.search ?? []) push(`https://${lang}.wikipedia.org/wiki/${encodeURIComponent(x.title.replace(/ /g, "_"))}`, x.title, (x.snippet || "").replace(/<[^>]+>/g, ""), x.timestamp);
    })(),
    (async () => {
      const u = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=0&max_results=${max}`;
      const res = await fetchImpl(u, { headers: { "user-agent": UA }, signal: opts.signal ?? AbortSignal.timeout(12000) });
      const xml = await res.text();
      const recs = xml.split("<entry>").slice(1);
      for (const e of recs) {
        const id = (e.match(/<id>([^<]+)<\/id>/) || [])[1] || "";
        const title = (e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "";
        const summary = (e.match(/<summary>([\s\S]*?)<\/summary>/) || [])[1] || "";
        const href = id.includes("arxiv.org") ? id.replace("http://", "https://") : "";
        if (href) push(href, title, summary);
      }
    })(),
    (async () => {
      const u = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=${max}`;
      const data = await get(fetchImpl, u, opts.signal) as { results?: Array<{ display_name?: string; doi?: string; id?: string; abstract_inverted_index?: Record<string, number[]>; publication_date?: string }> };
      for (const w of data.results ?? []) {
        const url = w.doi ? `https://doi.org/${w.doi.replace(/^https?:\/\/doi.org\//, "")}` : (w.id || "");
        const abs = w.abstract_inverted_index ? Object.keys(w.abstract_inverted_index).join(" ") : "";
        if (url.startsWith("https://")) push(url, w.display_name || "work", abs, w.publication_date);
      }
    })(),
    (async () => {
      const u = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(query)}&format=json&pageSize=${max}`;
      const data = await get(fetchImpl, u, opts.signal) as { resultList?: { result?: Array<{ title?: string; abstractText?: string; doi?: string; pmid?: string; firstPublicationDate?: string }> } };
      for (const r of data.resultList?.result ?? []) {
        const url = r.doi ? `https://doi.org/${r.doi}` : r.pmid ? `https://europepmc.org/article/MED/${r.pmid}` : "";
        if (url) push(url, r.title || "paper", r.abstractText || "", r.firstPublicationDate);
      }
    })(),
  ];
  await Promise.allSettled(jobs);
  const seen = new Set<string>();
  return hits.filter((h) => { if (seen.has(h.url)) return false; seen.add(h.url); return true; }).slice(0, max);
}
