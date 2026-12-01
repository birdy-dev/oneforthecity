import { createMiddleware } from "@tanstack/react-start";

import {
  createAdminAuthCookieHeader,
  createBasicAuthChallengeResponse,
  getAdminAuthMethod,
} from "@/src/lib/auth/admin-auth.server";

export const adminAuthMiddleware = createMiddleware().server(async ({ request, next }) => {
  const { ADMIN_USERNAME: username, ADMIN_PASSWORD: password } = process.env;
  if (!username || !password) {
    return new Response("Admin credentials are not configured.", { status: 500 });
  }

  const auth = getAdminAuthMethod(request, username, password);
  if (auth === "signed-out") {
    return new Response(null, {
      status: 303,
      headers: { Location: "/admin/sign-in", "Cache-Control": "private, no-store" },
    });
  }

  if (!auth) {
    return createBasicAuthChallengeResponse();
  }

  const result = await next();
  if (auth === "basic") {
    const secure = new URL(request.url).protocol === "https:";
    result.response.headers.append(
      "Set-Cookie",
      createAdminAuthCookieHeader(username, password, secure),
    );
  }
  result.response.headers.set("Cache-Control", "private, no-store");
  return result;
});
