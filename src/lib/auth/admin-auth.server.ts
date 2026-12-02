import { createHmac, timingSafeEqual } from "node:crypto";

import { getCookie, getRequest } from "@tanstack/react-start/server";

const adminAuthCookieName = "oftc_store_admin_auth";
const adminAuthCookieMaxAgeSeconds = 60 * 60 * 12;

export function requireAdminAuth() {
  if (!hasAdminAccess()) {
    throw new Error("Admin authentication required.");
  }
}

export function hasAdminAccess() {
  const { ADMIN_USERNAME: username, ADMIN_PASSWORD: password } = process.env;
  if (!username || !password) return false;

  return (
    isBasicAuthAuthorized(getRequest().headers.get("authorization"), username, password) ||
    isAdminAuthCookieAuthorized(getCookie(adminAuthCookieName), username, password)
  );
}

export function isBasicAuthAuthorized(
  authorization: string | null,
  username: string,
  password: string,
) {
  const match = authorization?.match(/^Basic (\S+)$/i);
  if (!match) return false;

  try {
    const bytes = Buffer.from(atob(match[1]), "latin1");
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const separatorIndex = decoded.indexOf(":");
    return (
      separatorIndex !== -1 &&
      decoded.slice(0, separatorIndex) === username &&
      secretsMatch(decoded.slice(separatorIndex + 1), password)
    );
  } catch {
    return false;
  }
}

export function createBasicAuthChallengeResponse() {
  return new Response("Authentication required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="One for the City Admin", charset="UTF-8"',
      "Cache-Control": "private, no-store",
    },
  });
}

export function createAdminAuthCookieHeader(username: string, password: string, secure: boolean) {
  const expiresAt = Math.floor(Date.now() / 1_000) + adminAuthCookieMaxAgeSeconds;
  const signature = signAdminCookie(username, password, expiresAt);

  return [
    `${adminAuthCookieName}=${expiresAt}.${signature}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${adminAuthCookieMaxAgeSeconds}`,
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}

function isAdminAuthCookieAuthorized(
  cookie: string | undefined,
  username: string,
  password: string,
) {
  const match = cookie?.match(/^(\d+)\.([a-f0-9]{64})$/);
  if (!match) return false;

  const expiresAt = Number(match[1]);
  return (
    Number.isSafeInteger(expiresAt) &&
    expiresAt > Math.floor(Date.now() / 1_000) &&
    secretsMatch(match[2], signAdminCookie(username, password, expiresAt))
  );
}

function signAdminCookie(username: string, password: string, expiresAt: number) {
  return createHmac("sha256", password)
    .update(JSON.stringify([adminAuthCookieName, username, expiresAt]))
    .digest("hex");
}

function secretsMatch(left: string, right: string) {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}
