import { createFileRoute } from "@tanstack/react-router";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", Pragma: "no-cache", Vary: "Cookie" },
  });
}

/** Read-only verification for the INKCARE server. Grants access only to the studio owner. */
export const Route = createFileRoute("/api/inkcare-owner")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const cookie = request.headers.get("cookie");
        if (!cookie) return json({ authenticated: false, owner: false }, 401);
        try {
          const { auth, authConfigured } = await import("@/lib/auth/server");
          if (!authConfigured) return json({ authenticated: false, owner: false }, 503);
          const session = await auth.api.getSession({
            headers: new Headers({ cookie }),
            query: { disableCookieCache: true, disableRefresh: true },
          });
          if (!session?.user || !session.session) return json({ authenticated: false, owner: false }, 401);

          const { getSql } = await import("@/lib/db");
          const { isStudioOwnerEmail } = await import("@/lib/studio-owner");
          const sql = await getSql();
          const rows = await sql.query<{ email: string }>(
            'select u.email from "session" s join "user" u on u.id = s."userId" where s.id = $1 and s."userId" = $2 and s."expiresAt" > now()',
            [session.session.id, session.user.id],
          );
          if (!rows[0]) return json({ authenticated: false, owner: false }, 401);
          const owner = isStudioOwnerEmail(session.user.email) && isStudioOwnerEmail(rows[0].email);
          return json({ authenticated: true, owner }, owner ? 200 : 403);
        } catch {
          return json({ authenticated: false, owner: false }, 503);
        }
      },
    },
  },
});
