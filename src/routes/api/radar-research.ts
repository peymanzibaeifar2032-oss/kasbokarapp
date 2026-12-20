import { createFileRoute } from "@tanstack/react-router";
import { handleResearchRun, handleResearchStatus, type HandlerDeps } from "@/lib/server/radar-research/handler";

/**
 * RADAR Research proxy for the RADAR Android app and the /radar-web/ web app. No session cookies; auth = research
 * token. Pairing-code tokens never touch the DB. Google-login tokens (dev "g.<id>") are checked against the new
 * radar_research_access table only (approval + optional per-person daily limit).
 * POST ?op=chat|image|stt|tts -> RADAR AI chat (same token/approval; proxied to the RADAR relay, see chat-proxy.ts).
 */
async function deps(): Promise<HandlerDeps> {
  const access = async (id: string) => {
    const [{ getSql }, { accessById }] = await Promise.all([import("@/lib/db"), import("@/lib/server/radar-research/access")]);
    const row = await accessById(await getSql(), id);
    return row ? { status: row.status, dailyLimit: row.daily_limit } : null;
  };
  const onUsed = (id: string) => {
    void (async () => {
      const [{ getSql }, { touchUsed }] = await Promise.all([import("@/lib/db"), import("@/lib/server/radar-research/access")]);
      await touchUsed(await getSql(), id);
    })().catch(() => {});
  };
  return { access, onUsed };
}

async function post(request: Request) {
  const op = new URL(request.url).searchParams.get("op");
  if (op === "opportunities") return (await import("@/lib/server/radar-research/opportunities")).handleOpportunities(request, { access: (await deps()).access });
  if (op === "ping") return (await import("@/lib/server/radar-research/chat-proxy")).handleStreamPing();
  if (op) {
    const { handleChatProxy, isChatOp } = await import("@/lib/server/radar-research/chat-proxy");
    if (!isChatOp(op)) return new Response(JSON.stringify({ v: 1, error: "bad_request" }), { status: 400, headers: { "Content-Type": "application/json" } });
    const d = await deps();
    return handleChatProxy(request, op, { access: d.access });
  }
  return handleResearchRun(request, await deps());
}

export const Route = createFileRoute("/api/radar-research")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const op = new URL(request.url).searchParams.get("op");
        if (op === "opportunities-health") return (await import("@/lib/server/radar-research/opportunities")).handleOpportunitiesHealth(request);
        if (op === "opportunities") return (await import("@/lib/server/radar-research/opportunities")).handleOpportunities(request, { access: (await deps()).access });
        return handleResearchStatus(request, await deps());
      },
      POST: async ({ request }) => post(request),
    },
  },
});
