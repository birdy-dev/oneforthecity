import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { crewCodeResendCooldownSeconds } from "../src/features/crew/crew-validation";

type MailDevMessage = {
  id: string;
  subject: string;
  to: { address: string }[];
  text: string;
  html: string;
};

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

const managerName = "Taylor Test";
type TestContext = { page: Page; request: APIRequestContext };

async function inbox(request: APIRequestContext, email: string) {
  const response = await request.get("http://127.0.0.1:1082/api/email");
  await expect(response).toBeOK();
  const messages: MailDevMessage[] = await response.json();
  return messages.filter(({ to }) => to.some(({ address }) => address === email));
}

async function enterVerificationCode({ page, request }: TestContext, email: string, count: number) {
  let code = "";
  await expect
    .poll(
      async () => {
        const messages = await inbox(request, email);
        const verifications = messages.filter(
          ({ subject }) => subject === "Your One for the City verification code",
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

async function startCrew({ page, request }: TestContext, email: string, crewName: string) {
  await test.step("Register from the Vol. 7 homepage and verify the email code", async () => {
    await page.goto("/2027");
    await page.getByRole("link", { name: "Register crew" }).click();
    await page.getByLabel("Crew manager email").fill(email);
    await page.getByLabel("Crew manager name").fill(managerName);
    await page.getByLabel("Crew name").fill(crewName);
    await page.getByRole("button", { name: "Register", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();

    await enterVerificationCode({ page, request }, email, 1);

    await expect(page).toHaveURL(/\/manager\/crews\/[^/]+$/);
    await expect(page.getByRole("heading", { name: crewName })).toBeVisible();
  });
}

async function addMembers(page: Page, count: number) {
  await page.waitForLoadState("networkidle");
  for (const [index, firstName] of firstNames.slice(0, count).entries()) {
    if (index === 4) {
      await expect(
        page.getByRole("button", { name: "Register crew - registration requirements" }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: "Register crew", exact: true })).toHaveCount(0);
    }
    await page.getByRole("button", { name: "Add member", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Add crew member" });
    await dialog.getByLabel("First name").fill(firstName);
    await dialog.getByLabel("Last name").fill("Dancer");
    await dialog.getByRole("button", { name: "Add member", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(`${firstName} Dancer`, { exact: true })).toBeVisible();
  }
  await expect(page.getByText(`${count}/10 members`)).toBeVisible();
}

async function submitCrew(page: Page, categories: string[]) {
  await page.getByRole("button", { name: "Register crew", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Register crew", exact: true });
  const submit = dialog.getByRole("button", { name: "Register crew" });
  await expect(submit).toBeDisabled();
  for (const name of categories) await dialog.getByRole("checkbox", { name, exact: true }).check();
  await submit.click();
  await expect(page.getByRole("dialog", { name: "Registration confirmed" })).toBeVisible();
}

async function confirmationLink(
  { page, request }: TestContext,
  email: string,
  crewName: string,
  categories: string[],
  previousIds: string[] = [],
) {
  const confirmations = (await inbox(request, email)).filter(
    ({ subject, id }) =>
      !previousIds.includes(id) && subject === `Crew registration confirmed for ${crewName}`,
  );
  expect(confirmations).toHaveLength(1);
  const { text, html } = confirmations[0];
  const manageUrl = text.match(/https?:\/\/[^/\s]+\/manager\/crew\/[a-z0-9]{16}/)?.[0] ?? "";
  expect(manageUrl).toBeTruthy();
  expect(new URL(manageUrl).origin).toBe(new URL(page.url()).origin);
  const publicUrl = new URL("/2027/crews", page.url()).href;
  expect(text).toContain(publicUrl);
  expect(html).toContain(`href="${publicUrl}"`);
  expect(html).toContain(`href="${manageUrl}"`);
  expect(html).toContain(crewName);
  expect(text.replace(/\s+/g, " ")).toContain(crewName);
  for (const label of ["Open Style", "Breaking"]) {
    expect(text.includes(label)).toBe(categories.includes(label));
    expect(html.includes(label)).toBe(categories.includes(label));
  }
  return manageUrl;
}

async function addCrew(page: Page, secondCrew: string) {
  await page.getByRole("button", { name: "Add crew" }).click();
  const dialog = page.getByRole("dialog", { name: "Add crew" });
  await dialog.getByLabel("Crew name").fill(secondCrew);
  await dialog.getByRole("button", { name: "Add crew" }).click();
  await expect(dialog).toBeHidden();
}

async function withdraw(page: Page) {
  await page.getByRole("button", { name: "Withdraw registration" }).click();
  const dialog = page.getByRole("dialog", { name: "Withdraw registration?" });
  await dialog.getByRole("button", { name: "Withdraw registration" }).click();
  await expect(page.getByRole("button", { name: "Register crew" })).toBeVisible();
}

async function choosePhoto(page: Page, button: string, color: string) {
  const jpeg = await page.evaluate((fill) => {
    const canvas = document.createElement("canvas");
    canvas.width = 2800;
    canvas.height = 2200;
    const context = canvas.getContext("2d")!;
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "darkblue");
    gradient.addColorStop(0.5, fill);
    gradient.addColorStop(1, "orange");
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg").split(",")[1];
  }, color);
  const picker = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: button, exact: true }).click();
  const chooser = await picker;
  await chooser.setFiles({
    name: "photo.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(jpeg, "base64"),
  });
  return page.getByRole("dialog", { name: "Crop photo" });
}

test("crew photos follow registration and member photos stay private", async ({
  page,
  request,
  browser,
}, info) => {
  const id = randomUUID();
  const name = `Photos ${id}`;
  await startCrew({ page, request }, `photos-${id}@example.test`, name);
  await addMembers(page, 5);
  await page.setViewportSize({ width: 390, height: 844 });

  // A PNG header is enough to reject the dimensions before decoding any pixels.
  const header = Buffer.from("89504e470d0a1a0a0000000d494844520000000000000000", "hex");
  header.writeUInt32BE(10000, 16);
  header.writeUInt32BE(5001, 20);
  const picker = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Select crew photo" }).click();
  await (await picker).setFiles({ name: "large.png", mimeType: "image/png", buffer: header });
  await expect(page.getByText("Choose a photo of 50 megapixels or less.")).toBeVisible();
  const crop = await choosePhoto(page, "Choose another photo", "teal");
  const save = crop.getByRole("button", { name: "Save photo" });
  await expect(crop).toBeVisible();
  await expect(save).toBeDisabled();
  await crop.getByRole("checkbox").check();
  const zoom = crop.getByRole("slider", { name: /Zoom/ });
  await zoom.press("End");
  await expect(crop.getByText(/Zoom out or choose a larger photo/)).toBeVisible();
  await expect(save).toBeDisabled();
  await zoom.press("Home");
  await expect(crop.getByText("Excellent resolution")).toBeVisible();
  await save.click();
  await expect(crop).toBeHidden();
  const crewPhoto = page.locator('article img[src^="/api/crews/"]');
  await expect(crewPhoto).toHaveJSProperty("naturalWidth", 800);
  const source = (await crewPhoto.getAttribute("src"))!;
  expect((await request.get(source)).status()).toBe(404);

  await submitCrew(page, ["Breaking"]);
  await page
    .getByRole("dialog", { name: "Registration confirmed" })
    .getByRole("button", { name: "Close" })
    .click();
  await expect(await request.get(source)).toBeOK();
  const crewMaster = new URL(source, page.url());
  crewMaster.searchParams.set("size", "full");
  expect((await request.get(crewMaster.href)).status()).toBe(404);
  const master = await page.request.get(crewMaster.href);
  await expect(master).toBeOK();
  expect(master.headers()["content-type"]).toBe("image/webp");
  expect((await master.body()).length).toBeLessThanOrEqual(2_000_000);

  await choosePhoto(page, "Add photo for Alex Dancer", "purple");
  await expect(crop.getByRole("checkbox")).toHaveCount(0);
  await save.click();
  await expect(crop).toBeHidden();
  const portrait = page.locator('main img[src*="/members/"]');
  await expect(portrait).toHaveJSProperty("naturalWidth", 128);
  const memberSource = (await portrait.getAttribute("src"))!;
  expect((await request.get(memberSource)).status()).toBe(404);
  const full = new URL(memberSource, page.url());
  full.searchParams.set("size", "full");
  expect((await request.get(full.href)).status()).toBe(404);

  const { adminUsername: username, adminPassword: password } = info.config.metadata;
  const admin = await browser.newPage({ httpCredentials: { username, password } });
  try {
    const slug = new URL(page.url()).pathname.split("/").at(-1);
    await admin.goto(`/admin/crews/${slug}`, { waitUntil: "networkidle" });
    for (const [subject, response] of [
      [name, master],
      ["Alex Dancer", await page.request.get(full.href)],
    ] as const) {
      await admin.getByRole("button", { name: `View photo of ${subject}` }).click();
      const preview = admin.getByRole("dialog", { name: subject });
      await expect(preview.getByRole("img")).toHaveJSProperty("naturalWidth", 2160);
      const downloading = admin.waitForEvent("download");
      await preview.getByRole("link", { name: "Download full resolution" }).click();
      const download = await downloading;
      expect(download.suggestedFilename()).toBe(`${subject}.webp`);
      expect((await readFile(await download.path())).equals(await response.body())).toBe(true);
      await preview.getByRole("button", { name: "Close" }).click();
    }
  } finally {
    await admin.close();
  }

  await page.getByRole("button", { name: "Manage crew photo" }).click();
  const preview = page.getByRole("dialog", { name: "Crew photo" });
  await expect(preview.getByRole("img")).toHaveJSProperty("naturalWidth", 2160);
  await expect(preview.getByRole("link")).toHaveCount(0);
  await choosePhoto(page, "Replace photo", "red");
  await crop.getByRole("checkbox").check();
  await save.click();
  await expect(crop).toBeHidden();
  await expect(crewPhoto).not.toHaveAttribute("src", source);
  const replacement = (await crewPhoto.getAttribute("src"))!;
  expect(replacement.split("?")[0]).toBe(source.split("?")[0]);

  await page.goto("/2027/crews");
  await expect(page.getByAltText(name)).toHaveAttribute("src", replacement);
  await expect(portrait).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole("button", { name: "Manage crew photo" })).toBeEnabled();
  await withdraw(page);
  expect((await request.get(replacement)).status()).toBe(404);
  await page.getByRole("button", { name: "Manage photo for Alex Dancer" }).click();
  const memberPreview = page.getByRole("dialog", { name: "Member photo" });
  await expect(memberPreview.getByRole("img")).toHaveJSProperty("naturalWidth", 2160);
  await expect(memberPreview.getByRole("link")).toHaveCount(0);
  await page.getByRole("button", { name: "Remove photo" }).click();
  await page.getByRole("button", { name: "Confirm removal" }).click();
  await expect(page.getByRole("button", { name: "Add photo for Alex Dancer" })).toBeVisible();
  expect((await page.request.get(memberSource)).status()).toBe(404);
});

test("a new crew manager registers a ten-member crew for Open Style and Breaking", async ({
  page,
  request,
}) => {
  const id = randomUUID();
  const email = `crew-manager-${id}@example.test`;

  const crewName = `River City Crew ${id}`;
  const instagram = "rivercitycrew";
  const bio = "An Edmonton crew that trains in Breaking and Open Style.";
  let manageUrl = "";

  const renamedCrew = `Edmonton Crew ${id}`;

  await startCrew({ page, request }, email, crewName);
  const signInAvailableAt = Date.now() + crewCodeResendCooldownSeconds * 1000;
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
    await addMembers(page, 10);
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
    await submitCrew(page, ["Open Style", "Breaking"]);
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

    await test.step("Retry the submission and verify MailDev received one confirmation", async () => {
      const url = new URL(page.url());
      const retry = await page.request.post("/api/auth/finalize-crew", {
        headers: { origin: url.origin },
        data: { slug: url.pathname.split("/").at(-1), categories: ["openstyle", "breaking"] },
      });
      await expect(retry).toBeOK();
      expect(await retry.json()).toMatchObject({ status: "submitted" });
      manageUrl = await confirmationLink({ page, request }, email, crewName, [
        "Open Style",
        "Breaking",
      ]);
    });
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

  await test.step("Sign out from the manager account", async () => {
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/signin$/);
    const register = page.getByRole("link", { name: "Register as a crew manager", exact: true });
    await expect(register).toBeVisible();
    await expect(register).toHaveAttribute("href", "/onboard");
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
    await enterVerificationCode({ page, request }, email, 2);
    await expect(page.getByRole("heading", { name: renamedCrew })).toBeVisible();
  });

  await test.step("Hide the public crews button after withdrawal", async () => {
    await expect(publicCrews).toBeVisible();
    await withdraw(page);
    await expect(publicCrews).toHaveCount(0);
  });

  await test.step("The header replaces the single crew link with a menu when a second crew is added", async () => {
    const header = page.getByRole("navigation", { name: "Crew navigation" });
    const switcher = header.getByRole("button", { name: "Switch crew" });
    const secondCrew = `Another crew ${id}`;
    await header.getByRole("link", { name: /Manager account for/ }).click();
    await expect(header.getByRole("link", { name: renamedCrew, exact: true })).toBeVisible();
    await expect(switcher).toHaveCount(0);
    await addCrew(page, secondCrew);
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

async function registerAndFollowEmail(
  { page, request }: TestContext,
  email: string,
  name: string,
  count: number,
  category: string,
) {
  await addMembers(page, count);
  const crewUrl = page.url();
  await submitCrew(page, [category]);
  const link = await confirmationLink({ page, request }, email, name, [category]);
  await page.goto(link, { waitUntil: "networkidle" });
  await expect(page).toHaveURL(crewUrl);
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(page.getByText(`${count}/10 members`)).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Registered categories" }).getByRole("listitem"),
  ).toHaveText([category]);
  return link;
}

test("a manager registers a single five-member crew and sees admin edits and withdrawal", async ({
  page,
  request,
  browser,
}, info) => {
  const id = randomUUID();
  const email = `manager-${id}@example.test`;
  const name = `Five ${id}`;
  await startCrew({ page, request }, email, name);
  const link = await registerAndFollowEmail({ page, request }, email, name, 5, "Breaking");
  const slug = new URL(page.url()).pathname.split("/").at(-1);
  await page.goto("/2027/crews");
  const listing = page.getByRole("heading", { name, level: 2 });
  await expect(listing).toBeVisible();

  const { adminUsername: username, adminPassword: password } = info.config.metadata;
  const admin = await browser.newPage({ httpCredentials: { username, password } });
  try {
    await admin.goto(`/admin/crews/${slug}`, { waitUntil: "networkidle" });
    await expect(admin.getByRole("heading", { name, level: 1 })).toBeVisible();
    await admin.getByRole("button", { name: "Edit crew" }).click();
    const edit = admin.getByRole("dialog", { name: "Edit crew" });
    await edit.getByLabel("City").fill("Calgary");
    await edit.getByLabel("Country").fill("Canada");
    await edit.getByRole("button", { name: "Save", exact: true }).click();
    await expect(edit).toBeHidden();
    await page.goto(link, { waitUntil: "networkidle" });
    await expect(page.getByText("Calgary, Canada")).toBeVisible();
    await expect(page.getByRole("list", { name: "Registered categories" })).toHaveText("Breaking");
    await withdraw(admin);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByRole("button", { name: "Register crew", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add member" })).toBeEnabled();
    await expect(page.getByRole("list", { name: "Registered categories" })).toHaveCount(0);
    await page.goto("/2027/crews", { waitUntil: "networkidle" });
    await expect(listing).toHaveCount(0);
  } finally {
    await admin.close();
  }
});

test("a manager registers six-member and ten-member crews and withdraws only the first crew", async ({
  page,
  request,
}) => {
  const id = randomUUID();
  const email = `manager-${id}@example.test`;
  const first = `Six ${id}`;
  const second = `Ten ${id}`;
  await startCrew({ page, request }, email, first);
  const draft = page.getByRole("button", { name: "Draft", exact: true });
  await draft.click();
  await expect(
    page.getByText("You can edit your lineup until you register your crew.", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  const firstLink = await registerAndFollowEmail({ page, request }, email, first, 6, "Open Style");
  await page.getByRole("link", { name: "Your crews" }).click();
  await addCrew(page, second);
  await page
    .getByRole("main")
    .getByRole("link", { name: new RegExp(second) })
    .click();
  await expect(page.getByRole("heading", { name: second })).toBeVisible();
  const secondLink = await registerAndFollowEmail({ page, request }, email, second, 10, "Breaking");

  const firstListing = page.getByRole("heading", { name: first, level: 2 });
  const secondListing = page.getByRole("heading", { name: second, level: 2 });
  await page.goto("/2027/crews", { waitUntil: "networkidle" });
  await expect(firstListing).toBeVisible();
  await expect(secondListing).toBeVisible();

  await page.goto(firstLink, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: first })).toBeVisible();
  await expect(page.getByRole("button", { name: "Lineup locked" })).toBeVisible();
  await expect(draft).toHaveCount(0);
  await withdraw(page);
  await expect(draft).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("6/10 members")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add member" })).toBeEnabled();
  await expect(page.getByRole("list", { name: "Registered categories" })).toHaveCount(0);
  await page.goto("/2027/crews", { waitUntil: "networkidle" });
  await expect(secondListing).toBeVisible();
  await expect(firstListing).toHaveCount(0);
  await page.goto(secondLink, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: second })).toBeVisible();
  await expect(page.getByText("10/10 members")).toBeVisible();
  await expect(page.getByRole("list", { name: "Registered categories" })).toHaveText("Breaking");
  const before = await inbox(request, email);
  expect(before.map((message) => message.subject).sort()).toEqual(
    [
      "Your One for the City verification code",
      `Crew registration confirmed for ${first}`,
      `Crew registration confirmed for ${second}`,
    ].sort(),
  );

  await test.step("Edit the withdrawn lineup and get a new confirmation for a different category", async () => {
    await page.goto(firstLink, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Edit Alex Dancer" }).click();
    const edit = page.getByRole("dialog", { name: "Edit crew member" });
    await edit.getByLabel("First name").fill("Cameron");
    await edit.getByRole("button", { name: "Save", exact: true }).click();
    await expect(edit).toBeHidden();
    await expect(page.getByText("Cameron Dancer", { exact: true })).toBeVisible();
    await submitCrew(page, ["Breaking"]);
    const newLink = await confirmationLink(
      { page, request },
      email,
      first,
      ["Breaking"],
      before.map((message) => message.id),
    );
    expect(newLink).toBe(firstLink);
    await page.goto(newLink, { waitUntil: "networkidle" });
    await expect(page.getByText("Cameron Dancer", { exact: true })).toBeVisible();
    await expect(page.getByRole("list", { name: "Registered categories" })).toHaveText("Breaking");
    await page.goto("/2027/crews");
    await expect(firstListing).toBeVisible();
    await expect(secondListing).toBeVisible();
  });
});

test("a second manager cannot read or change another manager's draft", async ({
  page,
  request,
  browser,
}) => {
  const id = randomUUID();
  await startCrew({ page, request }, `owner-${id}@example.test`, `Owner ${id}`);
  const url = new URL(page.url());
  const slug = url.pathname.split("/").at(-1)!;
  const other = await browser.newPage();
  try {
    await startCrew({ page: other, request }, `other-${id}@example.test`, `Other ${id}`);
    const endpoint = "/api/auth/get-managed-crew";
    const read = await other.request.get(endpoint, { params: { slug } });
    expect(read.status()).toBe(404);
    const headers = { origin: url.origin };
    const update = await other.request.post("/api/auth/update-managed-crew", {
      headers,
      data: { slug, name: `Changed ${id}` },
    });
    expect(update.status()).toBe(404);
    const add = await other.request.post("/api/auth/add-crew-member", {
      headers,
      data: { slug, firstName: "Extra", lastName: "Dancer" },
    });
    expect(add.status()).toBe(404);
    const owner = await page.request.get(endpoint, { params: { slug } });
    await expect(owner).toBeOK();
    expect(await owner.json()).toMatchObject({ crew: { name: `Owner ${id}` }, members: [] });
  } finally {
    await other.close();
  }
});
