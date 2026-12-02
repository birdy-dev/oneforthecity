import { expect, test } from "@playwright/test";

test("staff sign-in uses Better Auth and logout revokes the session", async ({
  page,
  request,
}, info) => {
  const { adminUsername, adminPassword } = info.config.metadata;
  const basic = Buffer.from(`${adminUsername}:${adminPassword}`).toString("base64");
  const unauthenticated = await request.get("/admin/store", {
    headers: { Authorization: `Basic ${basic}` },
    maxRedirects: 0,
  });
  expect(unauthenticated.status()).toBe(303);
  expect(unauthenticated.headers().location).toBe("/admin/sign-in");

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/sign-in$/);
  await page.getByLabel("Username").fill(adminUsername);
  await page.getByLabel("Password").fill("incorrect-test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText("The username or password is incorrect.");

  await page.getByLabel("Username").fill(adminUsername);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/crews$/);
  await expect(page.getByRole("main")).toHaveText("todo");

  const session = (await page.context().cookies()).find(
    ({ name }) => name === "oftc_admin.session_token",
  );
  expect(session?.httpOnly).toBe(true);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Admin", exact: true }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/admin\/sign-in$/);

  const revoked = await request.get("/admin/store", {
    headers: { Cookie: `${session?.name}=${session?.value}` },
    maxRedirects: 0,
  });
  expect(revoked.status()).toBe(303);
  expect(revoked.headers().location).toBe("/admin/sign-in");
});
