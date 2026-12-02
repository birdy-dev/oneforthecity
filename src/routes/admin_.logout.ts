import { createFileRoute } from "@tanstack/react-router";

import { handleAdminSignOut } from "@/src/lib/auth/admin-auth.server";

export const Route = createFileRoute("/admin_/logout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        if (request.headers.get("origin") !== url.origin) {
          return new Response(null, { status: 403 });
        }

        const signOut = await handleAdminSignOut(request);
        if (!signOut.ok) return signOut;

        const headers = new Headers({
          Location: "/admin/sign-in",
          "Cache-Control": "private, no-store",
        });
        for (const cookie of signOut.headers.getSetCookie()) {
          headers.append("Set-Cookie", cookie);
        }
        return new Response(null, { status: 303, headers });
      },
    },
  },
});
