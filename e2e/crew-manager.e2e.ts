import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { crewCodeResendCooldownSeconds } from "../src/features/crew/crew-validation";

type MailDevMessage = {
  subject: string;
  to: { address: string }[];
  text?: string;
};

test("a new crew manager registers a ten-member crew for Open Style and Breaking", async ({
  page,
  request,
}) => {
  const id = randomUUID();
  const email = `crew-manager-${id}@example.test`;
  const managerName = "Taylor Test";
  const crewName = `River City Crew ${id}`;
  const instagram = "rivercitycrew";
  const bio = "An Edmonton crew that trains in Breaking and Open Style.";
  const firstNames = [
    "Alex",
    "Casey",
    "Jordan",
    "Morgan",
    "Riley",
    "Sam",
    "Jamie",
    "Kai",
    "Drew",
    "Robin",
  ];

  let manageUrl = "";
  let signInAvailableAt = 0;
  const renamedCrew = `Edmonton Crew ${id}`;

  async function enterVerificationCode(count: number) {
    let code = "";
    await expect
      .poll(
        async () => {
          const response = await request.get("http://127.0.0.1:1082/api/email");
          await expect(response).toBeOK();
          const messages: MailDevMessage[] = await response.json();
          const verifications = messages.filter(
            ({ subject, to }) =>
              subject === "Your One for the City verification code" &&
              to.some(({ address }) => address === email),
          );
          expect(verifications.length).toBeLessThanOrEqual(count);
          code = verifications[count - 1]?.text?.match(/\b\d{6}\b/)?.[0] ?? "";
          return code;
        },
        {
          message: "MailDev should receive the verification code for this manager",
          timeout: 15_000,
        },
      )
      .toMatch(/^\d{6}$/);

    await page.getByRole("textbox", { name: "We sent a 6-digit code to your email" }).click();
    await page.keyboard.type(code);
  }

  await test.step("Register from the Vol. 7 homepage and verify the email code", async () => {
    await page.goto("/2027");
    await page.getByRole("link", { name: "Register crew" }).click();
    await page.getByLabel("Crew manager email").fill(email);
    await page.getByLabel("Crew manager name").fill(managerName);
    await page.getByLabel("Crew name").fill(crewName);
    await page.getByRole("button", { name: "Register", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();

    await enterVerificationCode(1);
    signInAvailableAt = Date.now() + crewCodeResendCooldownSeconds * 1000;
    await expect(page).toHaveURL(/\/manager\/crews\/[^/]+$/);
    await expect(page.getByRole("heading", { name: crewName })).toBeVisible();
  });

  await test.step("Save the crew profile", async () => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Edit crew details" });
    await dialog.getByLabel("City").fill("Edmonton");
    await dialog.getByLabel("Country").fill("Canada");
    await dialog.getByLabel("Instagram").fill(instagram);
    await dialog.getByLabel("Crew bio").fill(bio);
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Edmonton, Canada")).toBeVisible();
    await expect(page.getByRole("link", { name: `@${instagram} on Instagram` })).toHaveAttribute(
      "href",
      `https://www.instagram.com/${instagram}/`,
    );
    await expect(page.getByText(bio)).toBeVisible();
  });

  await test.step("Add ten crew members", async () => {
    // Saving the profile reloads the page, so wait until its buttons respond.
    await page.waitForLoadState("networkidle");
    for (const firstName of firstNames) {
      await page.getByRole("button", { name: "Add member", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Add crew member" });
      await dialog.getByLabel("First name").fill(firstName);
      await dialog.getByLabel("Last name").fill("Dancer");
      await dialog.getByRole("button", { name: "Add member", exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByText(`${firstName} Dancer`, { exact: true })).toBeVisible();
    }
    await expect(page.getByText("10/10 members")).toBeVisible();
    await expect(page.getByRole("button", { name: "Add member", exact: true })).toBeDisabled();
  });

  await test.step("Reject an eleventh member even if a stale client submits one", async () => {
    const url = new URL(page.url());
    const response = await page.request.post("/api/auth/add-crew-member", {
      headers: { origin: url.origin },
      data: { slug: url.pathname.split("/").at(-1), firstName: "Extra", lastName: "Dancer" },
    });
    expect(response.status()).toBe(409);
    expect(await response.json()).toMatchObject({ code: "CREW_FULL" });
    await page.reload();
    await expect(page.getByText("10/10 members")).toBeVisible();
  });

  const publicCrews = page.getByRole("link", {
    name: "View all other registered crews",
    exact: true,
  });
  const publicCrewsUrl = new URL("/2027/crews", page.url()).href;
  const confirmation = page.getByRole("dialog", { name: "Registration confirmed" });

  await test.step("Submit both categories and view the crew from the confirmation", async () => {
    await expect(publicCrews).toHaveCount(0);
    await page.getByRole("button", { name: "Register to battle", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Register", exact: true });
    await dialog.getByRole("checkbox", { name: "Open Style", exact: true }).check();
    await dialog.getByRole("checkbox", { name: "Breaking", exact: true }).check();
    await dialog.getByRole("button", { name: "Submit registration" }).click();

    await expect(
      confirmation.getByText("Your crew has been registered. You should receive an email."),
    ).toBeVisible();
    await confirmation.getByRole("link", { name: "View all other registered crews" }).click();
    await expect(page).toHaveURL(publicCrewsUrl);
    await expect(page.getByRole("heading", { name: crewName, level: 2 })).toBeVisible();
    await page.goBack();
  });

  await test.step("Verify the saved registration and persistent public crews button", async () => {
    const categories = page.getByRole("list", { name: "Registered categories" });
    await expect(categories).toBeVisible();
    await expect(confirmation).toBeHidden();
    await expect(publicCrews).toBeVisible();
    await page.reload();
    await expect(categories.getByRole("listitem")).toHaveCount(2);
    await expect(categories.getByText("Open Style", { exact: true })).toBeVisible();
    await expect(categories.getByText("Breaking", { exact: true })).toBeVisible();

    const response = await request.get("http://127.0.0.1:1082/api/email");
    const messages: MailDevMessage[] = await response.json();
    const confirmations = messages.filter(
      ({ subject, to }) =>
        subject === `Crew registration confirmed for ${crewName}` &&
        to.some(({ address }) => address === email),
    );
    expect(confirmations).toHaveLength(1);
    const text = confirmations[0].text;
    manageUrl = text?.match(/https?:\/\/[^/\s]+\/manager\/crew\/[a-z0-9]{16}/)?.[0] ?? "";
    expect(new URL(manageUrl).origin).toBe(new URL(page.url()).origin);
    expect(text).toContain(publicCrewsUrl);
    expect(text).toContain("Open Style");
    expect(text).toContain("Breaking");

    await publicCrews.click();
    await expect(page).toHaveURL(publicCrewsUrl);
    await expect(page.getByRole("heading", { name: crewName, level: 2 })).toBeVisible();
    await page.goBack();

    await page.getByRole("link", { name: "Your crews" }).click();
    await expect(page.getByText(email, { exact: true })).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link", { name: new RegExp(crewName) }),
    ).toHaveAccessibleName(/\b10 members$/);
  });

  await test.step("Edit the manager name and verify it persists", async () => {
    const updatedName = "Taylor Updated";
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Edit manager name" });
    const name = dialog.getByLabel("Manager name");
    const save = dialog.getByRole("button", { name: "Save", exact: true });
    await expect(name).toHaveValue(managerName);
    await name.fill("   ");
    await save.click();
    await expect(dialog.getByText("Enter the manager name.")).toBeVisible();
    await name.fill(`  ${updatedName}  `);
    await save.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(updatedName, { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText(updatedName, { exact: true })).toBeVisible();
    await expect(page.getByText(email, { exact: true })).toBeVisible();
  });

  await test.step("The emailed link follows a crew rename", async () => {
    await page
      .getByRole("main")
      .getByRole("link", { name: new RegExp(crewName) })
      .click();
    // The manager page has its own Edit button.
    await expect(page.getByRole("heading", { name: crewName })).toBeVisible();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Edit crew details" });
    await dialog.getByLabel("Crew name").fill(renamedCrew);
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { name: renamedCrew })).toBeVisible();
    await page.goto(manageUrl, { waitUntil: "networkidle" });
    await expect(page).toHaveURL(new URL(`/manager/crews/edmonton-crew-${id}`, manageUrl).href);
    await expect(page.getByRole("heading", { name: renamedCrew })).toBeVisible();
    await page.getByRole("link", { name: "Your crews" }).click();
  });

  await test.step("Sign out from the account actions menu", async () => {
    await page.getByRole("button", { name: "Manager account actions" }).press("Enter");
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/signin$/);
  });

  await test.step("Sign in from the same email link and return to the renamed crew", async () => {
    await page.goto(manageUrl, { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/signin\?crewId=[a-z0-9]{16}$/);
    // The server suppresses new verification emails during the resend cooldown.
    await expect
      .poll(() => Date.now(), { timeout: 20_000 })
      .toBeGreaterThanOrEqual(signInAvailableAt);
    await page.getByLabel("Crew manager email").fill(email);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/signin\/verify\?crewId=[a-z0-9]{16}$/);
    await enterVerificationCode(2);
    await expect(page.getByRole("heading", { name: renamedCrew })).toBeVisible();
  });

  await test.step("Hide the public crews button after withdrawal", async () => {
    await expect(publicCrews).toBeVisible();
    await page.getByRole("button", { name: "Withdraw registration" }).click();
    const dialog = page.getByRole("dialog", { name: "Withdraw registration?" });
    await dialog.getByRole("button", { name: "Withdraw registration" }).click();
    await expect(page.getByRole("button", { name: "Register to battle" })).toBeVisible();
    await expect(publicCrews).toHaveCount(0);
  });

  await test.step("The header replaces the single crew link with a menu when a second crew is added", async () => {
    const header = page.getByRole("navigation", { name: "Crew navigation" });
    const switcher = header.getByRole("button", { name: "Switch crew" });
    const secondCrew = `Another crew ${id}`;
    await header.getByRole("link", { name: /Manager account for/ }).click();
    await expect(header.getByRole("link", { name: renamedCrew, exact: true })).toBeVisible();
    await expect(switcher).toHaveCount(0);
    await page.getByRole("button", { name: "Add a crew" }).click();
    const dialog = page.getByRole("dialog", { name: "Add a crew" });
    await dialog.getByLabel("Crew name").fill(secondCrew);
    await dialog.getByRole("button", { name: "Add crew" }).click();
    await expect(dialog).toBeHidden();
    await expect(switcher).toBeVisible();
    const crewLinks = header.locator('a[href^="/manager/crews/"]');
    await expect(crewLinks).toHaveCount(0);
    await page.goto("/2027/crews");
    await switcher.click();
    await expect(page.getByRole("menuitem", { name: renamedCrew })).toHaveAccessibleName(
      /10 members$/,
    );
    await expect(page.getByRole("menuitem", { name: secondCrew })).toHaveAccessibleName(
      /0 members$/,
    );
    await page.getByRole("menuitem", { name: secondCrew }).click();
    await expect(page.getByRole("menu")).toBeHidden();
    await expect(page.getByRole("heading", { name: secondCrew })).toBeVisible();
    await expect(crewLinks).toHaveCount(0);
    await switcher.press("Enter");
    await page.getByRole("menuitem", { name: renamedCrew }).press("Enter");
    await expect(page.getByRole("heading", { name: renamedCrew })).toBeVisible();
  });
});
