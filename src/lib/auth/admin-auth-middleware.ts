import { createMiddleware } from "@tanstack/react-start";

import { hasAdminAccess } from "@/src/lib/auth/admin-auth.server";

export const adminAuthMiddleware = createMiddleware().server(async ({ request, next }) => {
  if (!(await hasAdminAccess(request))) {
    return new Response(null, {
      status: 303,
      headers: { Location: "/admin/sign-in", "Cache-Control": "private, no-store" },
    });
  }

  const result = await next();
  result.response.headers.set("Cache-Control", "private, no-store");
  return result;
});
