import { createFileRoute } from "@tanstack/react-router";
import { handleResearchRun, handleResearchStatus } from "@/lib/server/radar-research/handler";

/** RADAR Research proxy for the RADAR Android app. Isolated: no DB, no session cookies; auth = pairing token. */
export const Route = createFileRoute("/api/radar-research")({
  server: {
    handlers: {
      GET: ({ request }) => handleResearchStatus(request),
      POST: ({ request }) => handleResearchRun(request),
    },
  },
});
