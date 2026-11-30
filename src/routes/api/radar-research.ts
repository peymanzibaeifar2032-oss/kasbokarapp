import { createFileRoute } from "@tanstack/react-router";
import { handleResearchRun, handleResearchStatus, type HandlerDeps } from "@/lib/server/radar-research/handler";

/**
 * RADAR Research proxy for the RADAR Android app and the /radar-web/ web app. No session cookies; auth = research
 * token. Pairing-code tokens never touch the DB. Google-login tokens (dev "g.<id>") are checked against the new
 * radar_research_access table only (approval + optional per-person daily limit).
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

export const Route = createFileRoute("/api/radar-research")({
  server: {
    handlers: {
      GET: async ({ request }) => handleResearchStatus(request, await deps()),
      POST: async ({ request }) => handleResearchRun(request, await deps()),
    },
  },
});
