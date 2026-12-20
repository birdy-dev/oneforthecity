import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

type MailDevMessage = {
  subject: string;
  to: { address: string }[];
  text?: string;
};

test("a new crew manager registers a six-member crew for Open Style and Breaking", async ({
  browser,
  page,
  request,
}) => {
  const id = randomUUID();
  const email = `crew-manager-${id}@example.test`;
  const managerName = "Taylor Test";
  const crewName = `River City Crew ${id}`;
  const instagram = "rivercitycrew";
  const bio = "An Edmonton crew that trains in Breaking and Open Style.";
  const firstNames = ["Alex", "Casey", "Jordan", "Morgan", "Riley", "Sam"];

  await test.step("Register from the Vol. 7 homepage and verify the email code", async () => {
    await page.goto("/2027");
    await page.getByRole("link", { name: "Register crew" }).click();
    await page.getByLabel("Crew manager email").fill(email);
    await page.getByLabel("Crew manager name").fill(managerName);
    await page.getByLabel("Crew name").fill(crewName);
    await page.getByRole("button", { name: "Register", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();

    let code = "";
    await expect
      .poll(
        async () => {
          const response = await request.get("http://127.0.0.1:1082/api/email");
          await expect(response).toBeOK();
          const messages: MailDevMessage[] = await response.json();
          const verification = messages.find(
            ({ subject, to }) =>
              subject === "Your One for the City verification code" &&
              to.some(({ address }) => address === email),
          );
          code = verification?.text?.match(/\b\d{6}\b/)?.[0] ?? "";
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

  await test.step("Add six crew members", async () => {
    for (const firstName of firstNames) {
      await page.getByRole("button", { name: "Add member", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Add crew member" });
      await dialog.getByLabel("First name").fill(firstName);
      await dialog.getByLabel("Last name").fill("Dancer");
      await dialog.getByRole("button", { name: "Add member", exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByText(`${firstName} Dancer`, { exact: true })).toBeVisible();
    }
    await expect(page.getByText("6/10 members")).toBeVisible();
  });

  await test.step("Submit both categories and confirm they were saved", async () => {
    await page.getByRole("button", { name: "Register to battle", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Register", exact: true });
    await dialog.getByRole("checkbox", { name: "Open Style", exact: true }).check();
    await dialog.getByRole("checkbox", { name: "Breaking", exact: true }).check();
    await dialog.getByRole("button", { name: "Submit registration" }).click();

    const categories = page.getByRole("list", { name: "Registered categories" });
    await expect(categories).toBeVisible();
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
    expect(text).toContain(page.url());
    expect(text).toContain("Open Style");
    expect(text).toContain("Breaking");
    const publicUrl = text?.match(/https?:\/\/[^/\s]+\/2027\/crew\/[a-z0-9]+/)?.[0];
    if (!publicUrl) throw new Error("Missing public crew link");
    const publicPage = await browser.newPage();
    await publicPage.goto(publicUrl);
    await expect(publicPage.getByRole("heading", { name: crewName })).toBeVisible();
    await expect(publicPage.getByRole("listitem")).toHaveCount(2);
    await expect(publicPage.getByText(email)).toHaveCount(0);
    await expect(publicPage.getByText("Alex Dancer")).toHaveCount(0);
    await publicPage.close();

    await page.getByRole("link", { name: "Your crews" }).click();
    await expect(page.getByText(email, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(crewName) })).toHaveAccessibleName(
      /\b6 members$/,
    );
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

  await test.step("Sign out from the account actions menu", async () => {
    await page.getByRole("button", { name: "Manager account actions" }).press("Enter");
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/signin$/);
  });
});
