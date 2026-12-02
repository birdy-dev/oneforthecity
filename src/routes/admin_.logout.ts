import { createFileRoute } from "@tanstack/react-router";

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
            Location: "/",
            "Clear-Site-Data": '"cookies"',
            "Cache-Control": "private, no-store",
          },
        });
      },
    },
  },
});
