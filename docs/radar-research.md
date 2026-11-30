# RADAR Research proxy (`/api/radar-research`)

Isolated, additive endpoint used by the RADAR Android app (v1.3.0+). No database table, no session cookies,
no migration. Disabled (HTTP 503 `not_configured`) until the env vars below exist.

## Env vars (set on the server only — never in git or in the APK)
| Name | Required | Meaning |
|---|---|---|
| `RADAR_RESEARCH_TOKEN_SECRET` | yes | ≥ 32 random chars. Signs pairing codes (HMAC-SHA256). Rotating it un-pairs every phone. |
| `RADAR_SEARCH_PROVIDER` | no | `tavily` (default) or `brave` |
| `TAVILY_API_KEY` | if tavily | Tavily API key |
| `BRAVE_SEARCH_API_KEY` | if brave | Brave Search API subscription token |
| `RADAR_LLM_BASE_URL` | recommended | OpenAI-compatible base URL, https only (e.g. `https://api.deepseek.com`) |
| `RADAR_LLM_API_KEY` | recommended | key for that LLM API |
| `RADAR_LLM_MODEL` | recommended | model id (e.g. `deepseek-flash`) |
| `RADAR_RESEARCH_DAILY_LIMIT` | no | researches per day (default 30) |
| `RADAR_RESEARCH_DAILY_SEARCHES` | no | search API calls per day (default 150) |
| `RADAR_RESEARCH_PER_MINUTE` | no | researches per minute per phone (default 3) |
| `RADAR_RESEARCH_REVOKED` | no | comma-separated pairing ids to block |
| `RADAR_RESEARCH_NOT_BEFORE` | no | unix seconds; codes issued earlier are rejected |

Without the three `RADAR_LLM_*` vars the endpoint still returns real search sources (status `partial`) but no analysis.

## Pairing
Owner only: studio admin → «اهداف» tab → «کد اتصال تحقیق رادار». The code is shown once and never stored.

## Safety
- Only official search APIs are called; pages are not fetched or scraped.
- Search snippets are untrusted data; the model cannot output URLs (only `S#` ids mapped server-side to retrieved https URLs).
- Caps are in memory (reset on restart / Tehran midnight).

## Reachability
The production VPS is in Iran. Some providers refuse Iranian IPs or exclude sanctioned countries in their terms;
test with one request after configuring. `handler.ts` is framework-agnostic and can be mounted on a separate host.
