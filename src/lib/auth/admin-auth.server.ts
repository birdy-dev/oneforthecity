import { getRequest } from "@tanstack/react-start/server";

const adminAuthRealm = "One for the City Admin";
const adminAuthCookieName = "oftc_store_admin_auth";
const adminAuthCookieMaxAgeSeconds = 60 * 60 * 12;
const signedOut = "signed-out";

export function requireAdminAuth() {
  if (!hasAdminAccess()) {
    throw new Error("Admin authentication required.");
  }
}

export function hasAdminAccess() {
  const { ADMIN_USERNAME: username, ADMIN_PASSWORD: password } = process.env;
  if (!username || !password) return false;

  const auth = getAdminAuthMethod(getRequest(), username, password);
  return auth === "cookie" || auth === "basic";
}

export function getAdminAuthMethod(request: Request, username: string, password: string) {
  const cookie = parseCookie(request.headers.get("cookie"), adminAuthCookieName);
  if (cookie === signedOut) return "signed-out";
  if (cookie && cookie === createAdminAuthCookieValue(username, password)) return "cookie";
  if (isBasicAuthAuthorized(request.headers.get("authorization"), username, password))
    return "basic";
  return null;
}

function isBasicAuthAuthorized(authorization: string | null, username: string, password: string) {
  if (!authorization?.startsWith("Basic ")) {
    return false;
  }

  const decoded = decodeBasicAuth(authorization.slice("Basic ".length));

  if (!decoded) {
    return false;
  }

  const separatorIndex = decoded.indexOf(":");

  if (separatorIndex === -1) {
    return false;
  }

  return (
    decoded.slice(0, separatorIndex) === username && decoded.slice(separatorIndex + 1) === password
  );
}

export function createBasicAuthChallengeResponse(message = "Authentication required.") {
  return new Response(message, {
    status: 401,
    headers: {
      "WWW-Authenticate": `Basic realm="${adminAuthRealm}", charset="UTF-8"`,
    },
  });
}

export function createAdminAuthCookieHeader(username: string, password: string, secure: boolean) {
  return createAdminCookieHeader(
    createAdminAuthCookieValue(username, password),
    secure,
    adminAuthCookieMaxAgeSeconds,
  );
}

export function createAdminSignedOutCookieHeader(secure: boolean) {
  return createAdminCookieHeader(signedOut, secure);
}

function createAdminCookieHeader(value: string, secure: boolean, maxAge?: number) {
  return [
    `${adminAuthCookieName}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    maxAge === undefined ? "" : `Max-Age=${maxAge}`,
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

function createAdminAuthCookieValue(username: string, password: string) {
  return btoa(`${username}:${password}`);
}

function parseCookie(cookieHeader: string | null, name: string) {
  if (!cookieHeader) {
    return null;
  }

  for (const cookie of cookieHeader.split(";")) {
    const separatorIndex = cookie.indexOf("=");

    if (separatorIndex === -1) {
      continue;
    }

    const cookieName = cookie.slice(0, separatorIndex).trim();

    if (cookieName !== name) {
      continue;
    }

    try {
      return decodeURIComponent(cookie.slice(separatorIndex + 1).trim());
    } catch {
      return null;
    }
  }

  return null;
}

function decodeBasicAuth(value: string) {
  try {
    return atob(value);
  } catch {
    return null;
  }
}
