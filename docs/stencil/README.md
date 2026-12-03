# نقطه‌خط — stencil app AI proxy

`/api/stencil-ai` (src/routes/api/stencil-ai.ts, logic in src/lib/server/stencil-ai.ts)

- Used only by the Android app `com.peymanzibaeifar.stencil` (CORS: `https://appassets.androidplatform.net` only).
- Closed (503) until `STENCIL_APP_KEY` is set; every call must send it in `X-Stencil-Key`.
- Providers tried in order, each OFF until its own env var is set: Cloudflare Workers AI → Pollinations → Gemini → OpenAI → xAI.
  It never reuses the site's `XAI_API_KEY`.
- Limits: 20 conversions / hour / IP, 150 / day total (in memory).
- No database access, nothing stored. Photos are forwarded to the chosen provider only.
- The app converts fully offline without this endpoint; AI is an optional second version.

If SSH access to the VPS is unavailable, the studio owner can POST /api/stencil-ai?op=configure (signed-in owner only). Values are encrypted with the server secret and stored in the `stencil_ai_secrets` table. Environment variables still take precedence when set.
