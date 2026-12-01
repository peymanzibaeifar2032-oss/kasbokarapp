import { createFileRoute } from "@tanstack/react-router";
import { handleResearchSync, sqlSyncStore } from "@/lib/server/radar-research/sync";

async function dispatch(request: Request) {
  const { getSql } = await import("@/lib/db");
  const { accessById } = await import("@/lib/server/radar-research/access");
  const sql = await getSql();
  return handleResearchSync(request, {
    store: sqlSyncStore(sql),
    access: async (id) => {
      const row = await accessById(sql, id);
      return row ? { status: row.status, email: row.email } : null;
    },
  });
}

export const Route = createFileRoute("/api/radar-research/sync")({
  server: {
    handlers: {
      GET: ({ request }) => dispatch(request),
      POST: ({ request }) => dispatch(request),
    },
  },
});
