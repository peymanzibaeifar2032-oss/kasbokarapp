/**
 * Pluggable providers for RADAR Research. Keys come ONLY from env vars; nothing is hard-coded.
 *  - Search: RADAR_SEARCH_PROVIDER = "tavily" (TAVILY_API_KEY) | "brave" (BRAVE_SEARCH_API_KEY)
 *    Tavily may go through a relay (for servers that cannot reach api.tavily.com): RADAR_SEARCH_BASE_URL (https)
 *    + RADAR_SEARCH_RELAY_SECRET (sent as X-Relay-Secret). The relay holds the Tavily key, so TAVILY_API_KEY is optional then.
 *  - LLM: any OpenAI-compatible Chat Completions API: RADAR_LLM_BASE_URL, RADAR_LLM_API_KEY, RADAR_LLM_MODEL
 *    (optional RADAR_LLM_TIMEOUT_MS, 10000..90000, default 45000)
 * No scraping: only official search APIs are called, and pages themselves are never fetched.
 */
export type Env = Record<string, string | undefined>;
export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export type SearchHit = { url: string; title: string; snippet: string; date?: string };
export interface SearchProvider {
  name: string;
  search(query: string, opts: { max: number; lang: "fa" | "en"; signal?: AbortSignal }): Promise<SearchHit[]>;
}
export interface LlmProvider {
  name: string;
  json(system: string, user: string, opts: { maxTokens: number; signal?: AbortSignal }): Promise<unknown>;
}

export class ProviderError extends Error {
  kind: "auth" | "rate" | "upstream" | "timeout" | "bad_output";
  constructor(kind: "auth" | "rate" | "upstream" | "timeout" | "bad_output", message: string) {
    super(message);
    this.kind = kind;
  }
}

const clip = (s: unknown, n: number) => (typeof s === "string" ? s : "").replace(/\s+/g, " ").trim().slice(0, n);

async function call(fetchImpl: Fetch, url: string, init: RequestInit, label: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetchImpl(url, init);
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError") throw new ProviderError("timeout", `${label} timeout`);
    throw new ProviderError("upstream", `${label} unreachable`);
  }
  if (res.status === 401 || res.status === 403) throw new ProviderError("auth", `${label} rejected the key (${res.status})`);
  if (res.status === 429) throw new ProviderError("rate", `${label} rate limited`);
  if (!res.ok) throw new ProviderError("upstream", `${label} HTTP ${res.status}`);
  try {
    return await res.json();
  } catch {
    throw new ProviderError("bad_output", `${label} returned non-JSON`);
  }
}

function signalWith(timeoutMs: number, outer?: AbortSignal) {
  const t = AbortSignal.timeout(timeoutMs);
  return outer ? AbortSignal.any([t, outer]) : t;
}

export type TavilyOpts = { baseUrl?: string; relaySecret?: string };

export function tavily(apiKey: string, fetchImpl: Fetch = fetch, opts: TavilyOpts = {}): SearchProvider {
  const base = (opts.baseUrl || "https://api.tavily.com").replace(/\/+$/, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  if (opts.relaySecret) headers["X-Relay-Secret"] = opts.relaySecret;
  return {
    name: opts.baseUrl ? "tavily-relay" : "tavily",
    async search(query, { max, signal }) {
      const data = (await call(fetchImpl, `${base}/search`, {
        method: "POST",
        headers,
        body: JSON.stringify({ query, search_depth: "basic", max_results: max, include_answer: false, include_raw_content: false }),
        signal: signalWith(15000, signal),
      }, "search")) as { results?: Array<{ url?: string; title?: string; content?: string; published_date?: string }> };
      return (data.results ?? []).map((r) => ({ url: String(r.url ?? ""), title: clip(r.title, 200), snippet: clip(r.content, 700), date: clip(r.published_date, 40) || undefined }));
    },
  };
}

export function brave(apiKey: string, fetchImpl: Fetch = fetch): SearchProvider {
  return {
    name: "brave",
    async search(query, { max, lang, signal }) {
      const u = new URL("https://api.search.brave.com/res/v1/web/search");
      u.searchParams.set("q", query);
      u.searchParams.set("count", String(Math.min(max, 20)));
      if (lang === "fa") u.searchParams.set("search_lang", "fa");
      const data = (await call(fetchImpl, u.toString(), {
        headers: { Accept: "application/json", "X-Subscription-Token": apiKey },
        signal: signalWith(15000, signal),
      }, "search")) as { web?: { results?: Array<{ url?: string; title?: string; description?: string; page_age?: string; age?: string }> } };
      return (data.web?.results ?? []).map((r) => ({ url: String(r.url ?? ""), title: clip(r.title, 200), snippet: clip(r.description, 700), date: clip(r.page_age || r.age, 40) || undefined }));
    },
  };
}

export function openAiCompatible(baseUrl: string, apiKey: string, model: string, fetchImpl: Fetch = fetch, timeoutMs = 45000): LlmProvider {
  const base = baseUrl.replace(/\/+$/, "");
  return {
    name: `llm:${model}`,
    async json(system, user, { maxTokens, signal }) {
      const data = (await call(fetchImpl, `${base}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: maxTokens,
          response_format: { type: "json_object" },
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
        }),
        signal: signalWith(timeoutMs, signal),
      }, "llm")) as { choices?: Array<{ message?: { content?: string } }> };
      const text = data.choices?.[0]?.message?.content ?? "";
      const start = text.indexOf("{");
      const end = text.lastIndexOf("}");
      if (start < 0 || end <= start) throw new ProviderError("bad_output", "llm returned no JSON object");
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        throw new ProviderError("bad_output", "llm returned invalid JSON");
      }
    },
  };
}

export type ResearchConfig = { search: SearchProvider; llm: LlmProvider | null; secret: string };

/** Returns null (feature disabled, "not_configured") unless the token secret and a search key are present. */
export function configFromEnv(env: Env = process.env, fetchImpl: Fetch = fetch): { config: ResearchConfig | null; missing: string[] } {
  const missing: string[] = [];
  const secret = env.RADAR_RESEARCH_TOKEN_SECRET?.trim() ?? "";
  if (secret.length < 32) missing.push("RADAR_RESEARCH_TOKEN_SECRET");
  const which = (env.RADAR_SEARCH_PROVIDER ?? "tavily").trim().toLowerCase();
  let search: SearchProvider | null = null;
  if (which === "brave") {
    if (env.BRAVE_SEARCH_API_KEY?.trim()) search = brave(env.BRAVE_SEARCH_API_KEY.trim(), fetchImpl);
    else missing.push("BRAVE_SEARCH_API_KEY");
  } else {
    const key = env.TAVILY_API_KEY?.trim() ?? "";
    const relayBase = env.RADAR_SEARCH_BASE_URL?.trim() ?? "";
    const relaySecret = env.RADAR_SEARCH_RELAY_SECRET?.trim() ?? "";
    if (relayBase) {
      if (!/^https:\/\//.test(relayBase)) missing.push("RADAR_SEARCH_BASE_URL (must be https)");
      else if (!key && relaySecret.length < 16) missing.push("RADAR_SEARCH_RELAY_SECRET");
      else search = tavily(key, fetchImpl, { baseUrl: relayBase, relaySecret: relaySecret || undefined });
    } else if (key) search = tavily(key, fetchImpl);
    else missing.push("TAVILY_API_KEY");
  }
  const base = env.RADAR_LLM_BASE_URL?.trim();
  const key = env.RADAR_LLM_API_KEY?.trim();
  const model = env.RADAR_LLM_MODEL?.trim();
  let llm: LlmProvider | null = null;
  if (base && key && model) {
    if (!/^https:\/\//.test(base)) missing.push("RADAR_LLM_BASE_URL (must be https)");
    else {
      const t = Number(env.RADAR_LLM_TIMEOUT_MS);
      const timeoutMs = Number.isFinite(t) && t > 0 ? Math.min(Math.max(t, 10000), 90000) : 45000;
      llm = openAiCompatible(base, key, model, fetchImpl, timeoutMs);
    }
  }
  if (missing.length || !search) return { config: null, missing };
  return { config: { search, llm, secret }, missing: [] };
}
