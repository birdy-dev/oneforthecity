import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";
import { build } from "vite";

import { crewEvents } from "@/src/lib/analytics-constants";

declare global {
  interface Window {
    replayTest: typeof import("./fixtures/replay").replayTest;
  }
}

const assets = new Map<string, string>();
test.beforeAll(async () => {
  // Compile the production gate without starting the app or using live PostHog settings.
  const result = await build({
    configFile: false,
    logLevel: "error",
    resolve: { alias: { "@": process.cwd() } },
    build: {
      write: false,
      rolldownOptions: {
        input: fileURLToPath(new URL("./fixtures/replay.ts", import.meta.url)),
        output: { entryFileNames: "replay.js" },
      },
    },
  });
  for (const bundle of [result].flat()) {
    if (!("output" in bundle)) throw new Error("Expected an in-memory production build");
    for (const chunk of bundle.output) {
      if (chunk.type === "chunk") assets.set("/" + chunk.fileName, chunk.code);
    }
  }
});

type AnalyticsEvent = { event: string; properties: { $session_id: string; $pathname?: string } };

async function visit(page: Page, blockExtension = false) {
  const events: AnalyticsEvent[] = [];
  const requests: string[] = [];
  const origin = "https://oneforthecity.com";
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    requests.push(url.pathname);
    if (url.origin === origin) {
      if (request.isNavigationRequest()) {
        return route.fulfill({
          contentType: "text/html",
          body: `<main></main><header data-private>account-name</header><input value="initial-secret">
                 <script type="module" src="/replay.js"></script>`,
        });
      }
      if (blockExtension && url.pathname.includes("extension-bundles")) return route.abort();
      const body = assets.get(url.pathname);
      return body ? route.fulfill({ contentType: "application/javascript", body }) : route.abort();
    }
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (url.pathname.endsWith("/config")) {
      return route.fulfill({
        headers,
        json: {
          sessionRecording: { endpoint: "/s/", minimumDurationMilliseconds: 0 },
          hasFeatureFlags: false,
        },
      });
    }
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      const data = body.data ? JSON.parse(Buffer.from(body.data, "base64").toString()) : body;
      events.push(...(data.batch ?? [data]));
    }
    return route.fulfill({ headers, json: { status: 1 } });
  });
  await page.goto(origin + "/2027?code=query-secret#fragment-secret");
  await expect.poll(() => events.map((e) => e.event)).toContain("$pageview");
  return { events, requests, snapshots: () => events.filter((e) => e.event === "$snapshot") };
}

test("a short public visit flushes before private navigation and replay resumes safely", async ({
  page,
}) => {
  const { events, snapshots } = await visit(page);
  await page.waitForFunction(() => window.replayTest.recording());
  await page.fill("input", "typed-secret");
  expect(snapshots()).toHaveLength(0);
  await page.evaluate(() => window.replayTest.enterManager(false));
  expect(await page.evaluate(() => window.replayTest.recording())).toBe(false);
  await expect.poll(() => JSON.stringify(snapshots())).toContain("/2027");
  expect(snapshots()[0].properties.$session_id).toBe(events[0].properties.$session_id);
  await page.evaluate(() => window.replayTest.returnToPublic());
  await page.waitForFunction(() => window.replayTest.recording());
  await page.click("main");
  await page.evaluate(() => window.replayTest.flush());
  await expect.poll(() => JSON.stringify(snapshots())).toContain("/archive");
  expect(JSON.stringify(events)).not.toMatch(/private-name|private-slug|account-name|secret/);
});

test("failed shutdown cannot release buffered private DOM on a later public route", async ({
  page,
}) => {
  const { events, snapshots } = await visit(page);
  await page.waitForFunction(() => window.replayTest.recording());
  await page.evaluate(() => window.replayTest.enterManager(true));
  await expect(page.locator("main")).toHaveText("private-name");
  expect(await page.evaluate(() => window.replayTest.recording())).toBe(true);
  await page.click("main");
  await page.evaluate(() => window.replayTest.returnToPublic());
  // Confirm a real snapshot containing the private mutation reached the filter and was rejected.
  expect(await page.evaluate(() => window.replayTest.flush())).toBe(true);
  await expect.poll(() => events.map((e) => e.properties.$pathname)).toContain("/archive");
  await expect.poll(() => events.map((e) => e.event)).toContain(crewEvents.draftCreated);
  expect(snapshots()).toHaveLength(0);
  expect(JSON.stringify(events)).not.toContain("private-name");
});

test("a blocked replay extension preserves sanitized analytics without loading the recorder", async ({
  page,
}) => {
  const { events, requests } = await visit(page, true);
  await page.evaluate(() => window.replayTest.enterManager(false));
  await page.evaluate(() => window.replayTest.returnToPublic());
  await expect.poll(() => events.map((e) => e.properties.$pathname)).toContain("/archive");
  await expect
    .poll(() => events.map((e) => e.event).sort())
    .toEqual(["$pageview", "$pageview", crewEvents.draftCreated]);
  expect(requests.some((path) => path.includes("extension-bundles"))).toBe(true);
  expect(
    requests.some((path) => path.includes("posthog-recorder") || path.endsWith("/config")),
  ).toBe(false);
  expect(JSON.stringify(events)).not.toMatch(/private-slug|secret/);
});
