/**
 * RADAR Research provider catalog. Limits were read from official docs on 2026-12-01.
 * Per-model figures not printed on a public page are left blank — 429 + Retry-After is the source of truth.
 * Adding a provider: one entry here (and its key as an env/secret). No keys in this file.
 */
export type Reset = "utc-midnight" | "pacific-midnight" | "month-start" | "header";
export type Capability = "search" | "json" | "chat" | "translate" | "verify";

export type CatalogEntry = {
  name: string;
  kind: "search" | "llm";
  capabilities: Capability[];
  rpm?: number; rpd?: number; tpm?: number; tpd?: number; qps?: number;
  dailyOrMonthly?: string;
  reset?: Reset;
  context?: string;
  json?: boolean; stream?: boolean; tools?: boolean; web?: boolean;
  bestFor: string;
  official: string;
  optional?: boolean; // skip unless key + explicit enable (Claude)
};

export const CATALOG: CatalogEntry[] = [
  { name: "tavily", kind: "search", capabilities: ["search"], rpm: 100, dailyOrMonthly: "1,000 credits/month (basic search = 1 credit)", reset: "month-start",
    json: true, web: true, bestFor: "General web search, first pick for Persian queries.",
    official: "https://docs.tavily.com/documentation/api-credits and https://docs.tavily.com/documentation/rate-limits" },
  { name: "exa", kind: "search", capabilities: ["search"], qps: 10, dailyOrMonthly: "Starter: $10 credits/month (~2,500 lite searches), resets on the 1st", reset: "month-start",
    json: true, web: true, bestFor: "Semantic / high-quality web search.",
    official: "https://exa.ai/docs/admin/billing" },
  { name: "langsearch", kind: "search", capabilities: ["search"],
    dailyOrMonthly: "Free plan: token allowance (TPD) shown in the dashboard, not a published number; 429 on TPD/TPM/RPS. New accounts start at 5 RPS.",
    reset: "utc-midnight", json: true, web: true, bestFor: "Backup web search. Weak on Persian — demote for fa queries.",
    official: "https://docs.langsearch.com/limits/api-limits" },
  { name: "wikipedia", kind: "search", capabilities: ["search"], web: true, bestFor: "Keyless official fallback (fa/en).", official: "https://www.mediawiki.org/wiki/API:Search" },
  { name: "arxiv", kind: "search", capabilities: ["search"], web: true, bestFor: "Keyless academic papers.", official: "https://info.arxiv.org/help/api/index.html" },
  { name: "openalex", kind: "search", capabilities: ["search"], web: true, bestFor: "Keyless scholarly works.", official: "https://docs.openalex.org/" },
  { name: "europepmc", kind: "search", capabilities: ["search"], web: true, bestFor: "Keyless life-science papers.", official: "https://europepmc.org/RestfulWebService" },
  { name: "github", kind: "search", capabilities: ["search"], web: true, bestFor: "Public repositories (unauthenticated, low rate).", official: "https://docs.github.com/en/rest/search" },
  { name: "workers-ai", kind: "llm", capabilities: ["chat", "translate"], rpm: 300,
    dailyOrMonthly: "10,000 Neurons/day free (Workers AI pricing page); text-generation default 300 RPM",
    reset: "utc-midnight", json: false, stream: true, bestFor: "Fast cheap drafts and translation when Gemini is busy.",
    official: "https://developers.cloudflare.com/workers-ai/platform/limits/ and https://developers.cloudflare.com/workers-ai/platform/pricing/" },
  { name: "gemini", kind: "llm", capabilities: ["json", "chat", "translate", "verify"],
    dailyOrMonthly: "Free RPM/TPM/RPD for gemini-3.5-flash-lite / 3.1-flash-lite are only in AI Studio (not printed on the public rate-limits page). RPD resets midnight Pacific. Grounding with Google Search on Gemini 3+ : default 1,500 RPD on the Developer API.",
    reset: "pacific-midnight", json: true, stream: true, tools: true, web: true, context: "varies by model (check model card)",
    bestFor: "Main analysis and Persian summaries — strongest free model we have.",
    official: "https://ai.google.dev/gemini-api/docs/rate-limits" },
  { name: "gemini-b", kind: "llm", capabilities: ["json", "chat", "translate", "verify"],
    dailyOrMonthly: "Same as gemini (second model, same project limits may be shared).",
    reset: "pacific-midnight", json: true, stream: true, bestFor: "Fallback when the primary Gemini model returns 503/429.",
    official: "https://ai.google.dev/gemini-api/docs/rate-limits" },
  { name: "openrouter", kind: "llm", capabilities: ["json", "chat", "translate"], rpm: 20, rpd: 50,
    dailyOrMonthly: ":free models: 20 RPM and 50 RPD (1,000 RPD after ≥$10 credits purchased). Failed attempts count. Resets UTC midnight.",
    reset: "utc-midnight", json: true, stream: true, bestFor: "Free-model backup (Gemma etc.) when Gemini/Workers are exhausted.",
    official: "https://openrouter.ai/docs/api_reference/limits" },
  { name: "groq", kind: "llm", capabilities: ["json", "chat", "translate", "verify"], rpm: 30, rpd: 1000, tpm: 8000, tpd: 200000,
    dailyOrMonthly: "Published row for openai/gpt-oss-120b (and 20b, qwen3.8-27b): 30 RPM, 1,000 RPD, 8K TPM, 200K TPD. Exact org limits are in the Groq console. Headers: retry-after, x-ratelimit-*.",
    reset: "header", json: true, stream: true, context: "varies",
    bestFor: "Fast JSON and short verification. Watch the 8K TPM cap.",
    official: "https://console.groq.com/docs/rate-limits" },
  { name: "anthropic", kind: "llm", capabilities: ["json", "chat", "verify"],
    dailyOrMonthly: "Paid only. Used only if ANTHROPIC_API_KEY is set AND RADAR_ANTHROPIC_ENABLED=1, with RADAR_ANTHROPIC_MONTHLY_USD cap (default 0 = off).",
    reset: "header", json: true, stream: true, optional: true,
    bestFor: "Optional paid synthesis/verification. Disabled by default.",
    official: "https://docs.anthropic.com/en/api/rate-limits" },
];

export const CLAUDE_ENABLED = (env: Record<string, string | undefined> = process.env) =>
  Boolean(env.ANTHROPIC_API_KEY?.trim()) && env.RADAR_ANTHROPIC_ENABLED === "1" && Number(env.RADAR_ANTHROPIC_MONTHLY_USD ?? "0") > 0;
