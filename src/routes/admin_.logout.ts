import { createFileRoute } from "@tanstack/react-router";

import { createAdminSignedOutCookieHeader } from "@/src/lib/auth/admin-auth.server";

export const Route = createFileRoute("/admin_/logout")({
  server: {
    handlers: {
      POST: ({ request }) => {
        const url = new URL(request.url);
        if (request.headers.get("origin") !== url.origin) {
          return new Response(null, { status: 403 });
        }

        return new Response(null, {
          status: 303,
          headers: {
            Location: "/admin/sign-in",
            "Set-Cookie": createAdminSignedOutCookieHeader(url.protocol === "https:"),
            "Cache-Control": "private, no-store",
          },
        });
      },
    },
  },
});
