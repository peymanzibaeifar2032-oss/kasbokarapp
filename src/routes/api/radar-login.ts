import { createFileRoute } from "@tanstack/react-router";
import { auth, authConfigured } from "@/lib/auth/server";
import { getSql } from "@/lib/db";
import { ACCESS_DEV_PREFIX, recordLogin } from "@/lib/server/radar-research/access";
import { issueResearchToken, tokenSecret } from "@/lib/server/radar-research/token";

/**
 * "ورود با گوگل" for RADAR Research. Uses the site's existing sign-in (/login, Google). Only the signed-in
 * person's email/name is used (stored in radar_research_access); nothing else from the site is read.
 * GET /api/radar-login?app=android|web
 *   - not signed in  -> straight to Google (POST /api/auth/sign-in/social), fallback /login?next=<this url>
 *   - signed in      -> records the login; approved -> short-lived research token handed back to the app
 *                       (android: radar://research-login?token=..., web: /radar-web/#token=...); else "pending".
 */
const TOKEN_DAYS = 30;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function page(title: string, body: string, script = "") {
  return new Response(
    `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{font-family:Vazirmatn,Tahoma,sans-serif;background:#0f1020;color:#eee;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px;text-align:center}main{max-width:420px}a.b{display:inline-block;margin-top:18px;padding:14px 22px;border-radius:14px;background:#7c5cff;color:#fff;text-decoration:none;font-weight:700}p{line-height:1.9;color:#cfd0e6}</style></head>
<body><main><h2>${esc(title)}</h2>${body}</main>${script ? `<script>${script}</script>` : ""}</body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } },
  );
}

async function handle(request: Request) {
  const url = new URL(request.url);
  const app = url.searchParams.get("app") === "web" ? "web" : "android";
  const self = `/api/radar-login?app=${app}`;
  const secret = tokenSecret();
  if (!secret || !authConfigured) return page("تحقیق رادار آماده نیست", "<p>ورود روی سرور هنوز فعال نشده است.</p>");
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  const email = session?.user?.email;
  if (!email) {
    // Go straight to Google (same call the site's /login "ادامه با حساب گوگل" button makes); /login is only the fallback.
    const fallback = `/login?next=${encodeURIComponent(self)}`;
    return page(
      "ورود با گوگل…",
      `<p>در حال باز کردن ورود گوگل…</p><a class="b" href="${esc(fallback)}">اگر باز نشد، اینجا را بزن</a>`,
      `fetch("/api/auth/sign-in/social",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider:"google",callbackURL:${JSON.stringify(self)},errorCallbackURL:${JSON.stringify(fallback)}})}).then(function(r){return r.json()}).then(function(d){location.replace(d&&d.url?d.url:${JSON.stringify(fallback)})}).catch(function(){location.replace(${JSON.stringify(fallback)})})`,
    );
  }

  const row = await recordLogin(await getSql(), email, session.user.name ?? null);
  if (row.status !== "approved") {
    const msg = row.status === "blocked" ? "دسترسی تحقیق برای این حساب بسته شده است." : "درخواستت ثبت شد ✅ وقتی مدیر دسترسی‌ات را تأیید کرد، دوباره «ورود با گوگل» را بزن.";
    if (app === "web") return new Response(null, { status: 302, headers: { Location: `/radar-web/#status=${row.status}`, "Cache-Control": "no-store" } });
    return page("منتظر تأیید", `<p>${esc(msg)}</p><p dir="ltr" style="font-size:13px">${esc(row.email)}</p>`);
  }
  const { token } = issueResearchToken(secret, `${ACCESS_DEV_PREFIX}${row.id}`, Date.now(), TOKEN_DAYS);
  if (app === "web") return new Response(null, { status: 302, headers: { Location: `/radar-web/#token=${encodeURIComponent(token)}`, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  const q = `research-login?token=${encodeURIComponent(token)}`;
  const intent = `intent://${q}#Intent;scheme=radar;package=com.kasbokar.radar;end`;
  return page(
    "ورود انجام شد ✅",
    `<p>${esc(row.name || row.email)}، حالا به رادار برگرد.</p><a class="b" href="${esc(intent)}">بازگشت به رادار</a><p style="font-size:13px">اگر خودکار باز نشد، دکمه بالا را بزن.</p>`,
    `setTimeout(function(){location.href=${JSON.stringify(intent)}},300)`,
  );
}

export const Route = createFileRoute("/api/radar-login")({
  server: { handlers: { GET: ({ request }) => handle(request) } },
});
