import { createMiddleware } from "@tanstack/react-start";

import {
  createAdminAuthCookieHeader,
  createBasicAuthChallengeResponse,
  isBasicAuthAuthorized,
} from "@/src/lib/auth/admin-auth.server";

export const adminAuthMiddleware = createMiddleware().server(async ({ request, next }) => {
  const { ADMIN_USERNAME: username, ADMIN_PASSWORD: password } = process.env;
  if (!username || !password) {
    return new Response("Admin credentials are not configured.", { status: 500 });
  }

  if (!isBasicAuthAuthorized(request.headers.get("authorization"), username, password)) {
    return createBasicAuthChallengeResponse();
  }

  const result = await next();
  const secure = new URL(request.url).protocol === "https:";
  result.response.headers.append(
    "Set-Cookie",
    createAdminAuthCookieHeader(username, password, secure),
  );
  result.response.headers.set("Cache-Control", "private, no-store");
  return result;
});
