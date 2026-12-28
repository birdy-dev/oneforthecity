import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import config from "../playwright.config";

type MailDevMessage = { subject: string; to: { address: string }[]; text?: string };

test.use({
  httpCredentials: {
    username: config.metadata?.adminUsername,
    password: config.metadata?.adminPassword,
  },
});

async function chooseAction(page: Page, crewName: string, action: string) {
  await page.getByRole("button", { name: `Actions for ${crewName}`, exact: true }).click();
  await page.getByRole("menuitem", { name: action, exact: true }).click();
}

async function closeRegistrationComplete(page: Page) {
  const complete = page.getByRole("dialog", { name: "Register Complete!" });
  await expect(
    complete.getByText("Please inform Crew Manager to finish verification in their provided email"),
  ).toBeVisible();
  await complete.getByRole("button", { name: "Done" }).click();
  await expect(complete).toBeHidden();
}

test("an admin adds a crew with its manager, lineup and categories in one form", async ({
  page,
}) => {
  const id = randomUUID().slice(0, 8);
  const crewName = `One Step Crew ${id}`;
  await page.goto("/admin/crews", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Add crew" }).click();
  const dialog = page.getByRole("dialog", { name: "Add crew", exact: true });
  await dialog.getByLabel("Crew name").fill(crewName);
  await dialog.getByLabel("Crew manager").selectOption("new");
  await dialog.getByLabel("Manager name").fill("Casey Manager");
  await dialog.getByLabel("Manager email").fill(`one-step-${id}@example.test`);
  async function addMember(firstName: string) {
    await dialog.getByRole("button", { name: "Add member", exact: true }).click();
    const member = page.getByRole("dialog", { name: "Add crew member" });
    await member.getByLabel("First name").fill(firstName);
    await member.getByLabel("Last name").fill("Dancer");
    await member.getByRole("button", { name: "Add member", exact: true }).click();
    await expect(member).toBeHidden();
  }
  for (const firstName of ["Alex", "Casey", "Jordan", "Morgan"]) await addMember(firstName);
  await dialog.getByRole("checkbox", { name: "Breaking", exact: true }).check();
  await dialog.getByRole("checkbox", { name: "Open Style", exact: true }).check();
  // The size warning waits for the click, shows once, and clears when the lineup changes.
  const sizeWarning = dialog.getByText("Crews must have 5 to 10 members to compete.");
  await expect(sizeWarning).toHaveCount(0);
  await dialog.getByRole("button", { name: "Save and register" }).click();
  await expect(sizeWarning).toHaveCount(1);
  await addMember("Riley");
  await expect(sizeWarning).toHaveCount(0);
  await dialog.getByRole("button", { name: "Save and register" }).click();
  await closeRegistrationComplete(page);
  await expect(dialog).toBeHidden();

  await page.reload({ waitUntil: "networkidle" });
  const row = page.getByRole("link", { name: new RegExp(crewName) });
  await expect(row).toContainText("Breaking");
  await expect(row).toContainText("Open Style");
  await expect(row).toContainText("Casey Manager");
  await expect(row).toHaveAccessibleName(/\b5 members$/);
});

test("an admin creates, edits, registers, copies, transfers and deletes crews", async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(120_000);
  const id = randomUUID().slice(0, 8);
  const email = `admin-onboarded-${id}@example.test`;
  const crewName = `Admin Crew ${id}`;
  const renamedCrew = `Prairie Crew ${id}`;
  const copyName = `${renamedCrew} (copy)`;
  const registeredCategories = page.getByRole("list", { name: "Registered categories" });

  async function findEmail(subject: string, to: string) {
    const response = await request.get("http://127.0.0.1:1082/api/email");
    const messages: MailDevMessage[] = await response.json();
    return messages.find(
      (message) => message.subject === subject && message.to.some(({ address }) => address === to),
    );
  }

  await test.step("Create a draft and onboard its manager", async () => {
    await page.goto("/admin/crews", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Add crew" }).click();
    const dialog = page.getByRole("dialog", { name: "Add crew", exact: true });
    await dialog.getByLabel("Crew name").fill(crewName);
    await dialog.getByRole("button", { name: "Save draft" }).click();
    await expect(dialog.getByText("Choose a crew manager.")).toBeVisible();
    // A draft can be saved with a category picked, but it stays unregistered.
    await dialog.getByRole("checkbox", { name: "Breaking", exact: true }).check();
    await expect(dialog.getByRole("button", { name: "Save and register" })).toBeEnabled();
    await dialog.getByLabel("Crew manager").selectOption("new");
    await dialog.getByLabel("Manager name").fill("Riley Manager");
    await dialog.getByLabel("Manager email").fill(email);
    await dialog.getByRole("button", { name: "Save draft" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(`${crewName} added as a draft.`)).toBeVisible();
    await page.getByRole("link", { name: new RegExp(crewName) }).click();
    await expect(page.getByRole("heading", { name: crewName, level: 1 })).toBeVisible();
    await expect(page.getByText("Draft", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: email })).toBeVisible();
  });

  await test.step("A failed save keeps the editor open with the entered values", async () => {
    await chooseAction(page, crewName, "Edit");
    const dialog = page.getByRole("dialog", { name: "Edit crew" });
    await dialog.getByLabel("Crew name").fill(renamedCrew);
    await dialog.getByLabel("City").fill("Edmonton");
    await dialog.getByLabel("Country").fill("Canada");
    await dialog.getByLabel("Instagram").fill("prairiecrew");
    await dialog.getByLabel("Crew bio").fill("Trains on 118 Avenue.");
    for (const firstName of ["Alex", "Casey", "Jordan", "Morgan", "Riley", "Sam"]) {
      await dialog.getByRole("button", { name: "Add member", exact: true }).click();
      const member = page.getByRole("dialog", { name: "Add crew member" });
      await member.getByLabel("First name").fill(firstName);
      await member.getByLabel("Last name").fill("Dancer");
      await member.getByRole("button", { name: "Add member", exact: true }).click();
      await expect(member).toBeHidden();
    }
    await dialog.getByRole("button", { name: "Edit Sam Dancer" }).click();
    await page.getByRole("button", { name: "Delete member" }).click();
    await expect(dialog.getByText("Sam Dancer")).toBeHidden();
    await expect(dialog.getByText("5/10 members")).toBeVisible();
    await dialog.getByRole("checkbox", { name: "Open Style", exact: true }).check();
    await dialog.getByRole("checkbox", { name: "Breaking", exact: true }).check();

    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(
      (url) => url.pathname.startsWith("/_serverFn"),
      async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        await held;
        return route.abort();
      },
    );
    await dialog.getByRole("button", { name: "Save and register" }).click();
    await expect(dialog.getByRole("button", { name: "Saving…" })).toBeDisabled();
    await expect(dialog.getByLabel("Crew name")).toBeDisabled();
    release();
    await expect(dialog.getByText("Your changes are still here.")).toBeVisible();
    await expect(dialog.getByLabel("Crew name")).toHaveValue(renamedCrew);
    await expect(dialog.getByText("Riley Dancer")).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Register Complete!" })).toBeHidden();
    await page.unrouteAll();

    await dialog.getByRole("button", { name: "Save and register" }).click();
    await closeRegistrationComplete(page);
    await expect(dialog).toBeHidden();
  });

  await test.step("Every change survives a refresh", async () => {
    await expect(page.getByRole("heading", { name: renamedCrew, level: 1 })).toBeVisible();
    await page.reload({ waitUntil: "networkidle" });
    await expect(page).toHaveURL(new RegExp(`/admin/crews/prairie-crew-${id}$`));
    await expect(page.getByText("Edmonton, Canada")).toBeVisible();
    await expect(page.getByText("Trains on 118 Avenue.")).toBeVisible();
    await expect(page.getByRole("link", { name: "@prairiecrew on Instagram" })).toBeVisible();
    await expect(page.getByText("5/10 members")).toBeVisible();
    await expect(registeredCategories.getByRole("listitem")).toHaveText(["Open Style", "Breaking"]);
    expect(await findEmail(`Crew registration confirmed for ${renamedCrew}`, email)).toBeDefined();
  });

  await test.step("The manager sees the same crew after signing in", async () => {
    const managerContext = await browser.newContext({ httpCredentials: undefined });
    const managerPage = await managerContext.newPage();
    await managerPage.goto(new URL("/signin", page.url()).href, { waitUntil: "networkidle" });
    await managerPage.getByLabel("Crew manager email").fill(email);
    await managerPage.getByRole("button", { name: "Continue" }).click();
    let code = "";
    await expect
      .poll(async () => {
        const message = await findEmail("Your One for the City verification code", email);
        code = message?.text?.match(/\b\d{6}\b/)?.[0] ?? "";
        return code;
      })
      .toMatch(/^\d{6}$/);
    await managerPage
      .getByRole("textbox", { name: "We sent a 6-digit code to your email" })
      .click();
    await managerPage.keyboard.type(code);
    const row = managerPage.getByRole("main").getByRole("link", { name: new RegExp(renamedCrew) });
    await expect(row).toContainText("Open Style");
    await expect(row).toContainText("Breaking");
    await expect(row).toHaveAccessibleName(/\b5 members$/);
    await managerPage.goto(new URL("/2027/crews", page.url()).href);
    await expect(managerPage.getByRole("heading", { name: renamedCrew, level: 2 })).toBeVisible();
    await managerContext.close();
  });

  await test.step("Edit one category while keeping the lineup", async () => {
    await chooseAction(page, renamedCrew, "Edit");
    const dialog = page.getByRole("dialog", { name: "Edit crew" });
    await expect(dialog.getByRole("checkbox", { name: "Open Style", exact: true })).toBeChecked();
    await expect(dialog.getByRole("checkbox", { name: "Breaking", exact: true })).toBeChecked();
    await dialog.getByRole("checkbox", { name: "Open Style", exact: true }).uncheck();
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(registeredCategories.getByRole("listitem")).toHaveText(["Breaking"]);
    await expect(page.getByText("5/10 members")).toBeVisible();
  });

  await test.step("Copy the crew as a draft", async () => {
    await chooseAction(page, renamedCrew, "Copy");
    const dialog = page.getByRole("dialog", { name: "Copy crew" });
    await expect(dialog.getByLabel("Crew name")).toHaveValue(copyName);
    await dialog.getByRole("button", { name: "Copy crew" }).click();
    await expect(page.getByRole("heading", { name: copyName, level: 1 })).toBeVisible();
    await expect(page.getByText("Draft", { exact: true })).toBeVisible();
    await expect(page.getByText("5/10 members")).toBeVisible();
  });

  await test.step("Transfer only the copy to a new manager", async () => {
    const newEmail = `admin-transfer-${id}@example.test`;
    await chooseAction(page, copyName, "Edit");
    const dialog = page.getByRole("dialog", { name: "Edit crew" });
    await expect(dialog.getByLabel("Crew manager email")).toHaveValue(email);
    await dialog.getByRole("button", { name: "Change crew manager" }).click();
    await dialog.getByLabel("Crew manager").selectOption("new");
    await dialog.getByLabel("Manager name").fill("Morgan Manager");
    await dialog.getByLabel("Manager email").fill(newEmail);
    await dialog.getByRole("button", { name: "Save draft" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("link", { name: newEmail })).toBeVisible();

    await page.getByRole("link", { name: "All crews" }).click();
    const original = page.getByRole("link", { name: new RegExp(`${renamedCrew}(?! \\(copy)`) });
    await expect(original).toContainText("Riley Manager");
  });

  await test.step("Withdraw from the list, then register again", async () => {
    await page.getByRole("button", { name: `Unregister ${renamedCrew}`, exact: true }).click();
    const withdraw = page.getByRole("dialog", { name: "Withdraw registration?" });
    await withdraw.getByRole("button", { name: "Withdraw registration" }).click();
    await expect(withdraw).toBeHidden();
    await expect(
      page.getByRole("button", { name: `Unregister ${renamedCrew}`, exact: true }),
    ).toBeHidden();

    const publicPage = await page.context().newPage();
    await publicPage.goto("/2027/crews");
    await expect(publicPage.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(publicPage.getByRole("heading", { name: renamedCrew })).toHaveCount(0);
    await publicPage.close();

    await chooseAction(page, renamedCrew, "Register");
    const register = page.getByRole("dialog", { name: "Register", exact: true });
    await expect(
      register.getByRole("checkbox", { name: "Breaking", exact: true }),
    ).not.toBeChecked();
    await expect(register.getByRole("checkbox", { name: "U16 Breaking" })).toBeDisabled();
    await register.getByRole("checkbox", { name: "Breaking", exact: true }).check();
    await register.getByRole("button", { name: "Submit registration" }).click();
    await closeRegistrationComplete(page);
    await expect(register).toBeHidden();
    await page.reload({ waitUntil: "networkidle" });
    await expect(
      page.getByRole("button", { name: `Unregister ${renamedCrew}`, exact: true }),
    ).toBeVisible();
  });

  await test.step("Delete the copy and keep the original", async () => {
    await page.getByRole("link", { name: copyName }).click();
    await expect(page.getByRole("heading", { name: copyName, level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Delete crew", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: `Delete ${copyName}?` });
    await dialog.getByRole("button", { name: "Permanently delete crew" }).click();
    await expect(page).toHaveURL(/\/admin\/crews$/);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByRole("button", { name: `Actions for ${copyName}` })).toBeHidden();
    await expect(
      page.getByRole("button", { name: `Actions for ${renamedCrew}`, exact: true }),
    ).toBeVisible();
  });
});
