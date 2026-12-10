import { createFileRoute } from "@tanstack/react-router";
import { latestNoghteKhat } from "@/lib/noghte-khat-release";

// Stable download address: always redirects to the newest noghte-khat-v* APK on GitHub releases.
export const Route = createFileRoute("/api/noghte-khat-apk")({
  server: {
    handlers: {
      GET: async () => {
        const rel = await latestNoghteKhat();
        return new Response(null, { status: 302, headers: { Location: rel.url, "Cache-Control": "no-store" } });
      },
    },
  },
});
