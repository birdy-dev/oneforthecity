import { expect, test } from "@playwright/test";

test("admin uses browser Basic Auth and logout clears cookies and cached credentials", async ({
  page,
  context,
  request,
}, info) => {
  const { adminUsername: username, adminPassword: password } = info.config.metadata;
  const unauthorized = await request.get("/admin");
  expect(unauthorized.status()).toBe(401);
  expect(unauthorized.headers()["www-authenticate"]).toMatch(/^Basic /);
  const crossOrigin = await request.post("/admin/logout", {
    headers: { Origin: "https://example.test" },
  });
  expect(crossOrigin.status()).toBe(403);
  expect(crossOrigin.headers()["clear-site-data"]).toBeUndefined();

  const cdp = await context.newCDPSession(page);
  let authChallenges = 0;
  cdp.on("Fetch.requestPaused", ({ requestId }) => {
    void cdp.send("Fetch.continueRequest", { requestId });
  });
  cdp.on("Fetch.authRequired", ({ requestId }) => {
    authChallenges += 1;
    void cdp.send("Fetch.continueWithAuth", {
      requestId,
      authChallengeResponse:
        authChallenges === 1
          ? { response: "ProvideCredentials", username, password }
          : { response: "CancelAuth" },
    });
  });
  await cdp.send("Fetch.enable", {
    handleAuthRequests: true,
    patterns: [{ urlPattern: "*/admin", resourceType: "Document" }],
  });

  await page.goto("/admin", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/admin\/crews$/);
  await expect(page.getByRole("heading", { level: 1, name: "Crews", exact: true })).toBeVisible();
  expect(authChallenges).toBe(1);
  await page.goto("/admin", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/admin\/crews$/);
  expect(authChallenges).toBe(1);
  await page.getByRole("link", { name: "Store" }).click();
  await expect(page.getByRole("heading", { name: "Volunteer orders and inventory" })).toBeVisible();
  await page.getByRole("button", { name: "Search orders" }).click();
  await expect(page.getByText("Showing recent orders.")).toBeVisible();

  await context.addCookies([
    { name: "manager-cookie-fixture", value: "active", url: new URL("/", page.url()).href },
  ]);
  expect((await context.cookies()).map(({ name }) => name)).toContain("oftc_store_admin_auth");
  await page.getByRole("button", { name: "Admin", exact: true }).click();
  const logoutResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/admin/logout",
  );
  await page.getByRole("button", { name: "Log out" }).click();
  const logout = await logoutResponse;
  expect(logout.status()).toBe(303);
  expect(await logout.headerValue("clear-site-data")).toBe('"cookies"');
  await expect(page).toHaveURL(/\/2026\/?$/);

  const cookieNames = (await context.cookies()).map(({ name }) => name);
  expect(cookieNames).not.toContain("oftc_store_admin_auth");
  expect(cookieNames).not.toContain("manager-cookie-fixture");
  const afterLogout = await page.goto("/admin");
  expect(afterLogout?.status()).toBe(401);
  expect(authChallenges).toBe(2);
});
