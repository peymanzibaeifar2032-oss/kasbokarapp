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


## Owner studio page

The signed-in studio owner can open `/studio/stencil-ai` (linked from the studio admin panel) to enter the Cloudflare API token, Cloudflare account ID, and the app password (min 12 characters). The page POSTs to `/api/stencil-ai?op=configure` and only shows whether each value is stored, never the values themselves. Empty fields leave the previous stored value in place. `GET/POST ?op=owner-status` returns booleans only. `POST ?op=test` makes one small server-side call to Cloudflare (`tokens/verify` plus a models search) and reports whether the server can reach Cloudflare and whether the token works. All of these owner endpoints require a studio-owner session and return 401 otherwise.

The Android app user never types a prompt. The built-in English brief is `STENCIL_PROMPT` (`STENCIL_PROMPT_FAITHFUL`) in `src/lib/server/stencil-ai.ts`, with `STENCIL_NEGATIVE_PROMPT` appended as an "Avoid:" clause (FLUX.2 klein does not accept a native negative_prompt). Default guidance is 4.
