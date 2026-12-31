import type { AnyRouter } from "@tanstack/react-router";
import { afterEach, expect, it, vi } from "vite-plus/test";

import { crewEvents } from "@/src/lib/analytics-constants";

const sdk = vi.hoisted(() => ({
  init: vi.fn(),
  capture: vi.fn(),
  startSessionRecording: vi.fn(),
  stopSessionRecording: vi.fn(),
  sessionRecordingStarted: vi.fn(() => false),
  set_config: vi.fn(),
}));
vi.mock("posthog-js/dist/module.slim.no-external", () => ({ default: sdk }));
vi.mock("posthog-js/dist/posthog-recorder", () => ({}));

const origin = "https://oneforthecity.com";
const snapshot = {
  event: "$snapshot",
  properties: { $snapshot_data: [{ type: 2 }], $session_id: "id" },
};

async function setup(path: string, host = origin, production = true, e2e = false) {
  vi.stubEnv("PROD", production);
  vi.stubEnv("OFTC_E2E", e2e ? "true" : "");
  vi.stubGlobal("location", new URL(path, host));
  sdk.init.mockReturnValue(sdk);
  const { trackPages, trackCrew } = await import("@/src/lib/analytics");
  const handlers = new Map<string, () => void>();
  const router = {
    state: { matches: [{ status: "success" }] },
    subscribe(event: string, callback: () => void) {
      handlers.set(event, callback);
      return () => handlers.delete(event);
    },
  };
  const cleanup = trackPages(router as unknown as AnyRouter);
  return {
    cleanup,
    trackCrew,
    before: () => handlers.get("onBeforeNavigate")!(),
    resolve: async (path: string, status = "success") => {
      location.href = new URL(path, host).href;
      router.state.matches[0].status = status;
      return handlers.get("onResolved")!();
    },
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.resetModules();
});

it("preserves replay batches only during successful public visits", async () => {
  const { before, resolve, cleanup, trackCrew } = await setup("/2027?email=secret#secret");
  await vi.dynamicImportSettled();
  expect(sdk.startSessionRecording).toHaveBeenCalledOnce();
  const config = sdk.init.mock.calls[0][1];
  expect(config.extensionClasses.sessionRecording).toBeTypeOf("function");
  expect(config.advanced_disable_flags).toBe(false);
  expect(config.session_recording).toMatchObject({
    maskAllInputs: true,
    recordBody: false,
    recordHeaders: false,
  });
  expect(config.session_recording.maskCapturedNetworkRequestFn({ name: location.href })).toEqual({
    name: origin + "/2027",
  });
  const filter = config.before_send;
  expect(filter(snapshot)).toBe(snapshot);
  expect(filter({ event: "$autocapture" })).toBeNull();
  const properties = { $current_url: location.href, email: "secret" };
  expect(JSON.stringify(filter({ event: "$pageview", properties }))).not.toContain("secret");

  before();
  expect(sdk.stopSessionRecording).toHaveBeenCalledOnce();
  expect(filter(snapshot)).toBeNull();
  await resolve("/manager/crews/secret");
  trackCrew(crewEvents.submissionAttempted);
  expect(sdk.capture).toHaveBeenCalledWith(
    crewEvents.submissionAttempted,
    {},
    { send_instantly: true },
  );
  expect(filter({ event: "$pageview", properties })).toBeNull();
  expect(
    JSON.stringify(filter({ event: crewEvents.submissionAttempted, properties })),
  ).not.toContain("secret");
  for (const path of ["/onboard", "/admin", "/store/cart", "/unknown", "/2026"]) {
    before();
    await resolve(path, path === "/2026" ? "error" : "success");
    expect(filter(snapshot)).toBeNull();
  }
  expect(sdk.startSessionRecording).toHaveBeenCalledOnce();
  before();
  await resolve("/archive");
  expect(sdk.startSessionRecording).toHaveBeenCalledTimes(2);
  cleanup?.();
  expect(sdk.stopSessionRecording).toHaveBeenCalledTimes(2);
  expect(filter(snapshot)).toBeNull();
});

it("does not start replay if navigation begins while the SDK loads", async () => {
  const { before, resolve } = await setup("/2027");
  before();
  await resolve("/admin");
  await vi.dynamicImportSettled();
  expect(sdk.init).not.toHaveBeenCalled();
  expect(sdk.startSessionRecording).not.toHaveBeenCalled();
});

it("keeps E2E tracking disabled", async () => {
  await setup("/2027", origin, true, true);
  await vi.dynamicImportSettled();
  expect(sdk.init).not.toHaveBeenCalled();
});

it("starts disabled on a crew route and records only after reaching a public page", async () => {
  const { before, resolve } = await setup("/manager");
  await vi.dynamicImportSettled();
  expect(sdk.init.mock.calls[0][1].disable_session_recording).toBe(true);
  expect(sdk.startSessionRecording).not.toHaveBeenCalled();
  expect(sdk.capture).not.toHaveBeenCalled();
  before();
  await resolve("/2027");
  expect(sdk.startSessionRecording).toHaveBeenCalledOnce();
});

it.each([
  ["http://localhost:5173", false],
  ["https://preview.workers.dev", true],
  [origin, false],
] as const)(
  "keeps existing analytics without replay on %s (production build %s)",
  async (host, production) => {
    await setup("/2027", host, production);
    await vi.dynamicImportSettled();
    expect(sdk.capture).toHaveBeenCalledWith("$pageview");
    expect(sdk.startSessionRecording).not.toHaveBeenCalled();
    const config = sdk.init.mock.calls[0][1];
    expect(config.advanced_disable_flags).toBe(true);
    expect(config.before_send(snapshot)).toBeNull();
  },
);

it("accepts the final synchronous public batch and closes the filter before private content renders", async () => {
  const { before, resolve } = await setup("/2027");
  await vi.dynamicImportSettled();
  const filter = sdk.init.mock.calls[0][1].before_send;
  sdk.stopSessionRecording.mockImplementationOnce(() => filter(snapshot));

  before();
  expect(sdk.stopSessionRecording).toHaveReturnedWith(snapshot);
  // Even a delayed flush while the old URL is still visible must be dropped.
  await Promise.resolve();
  expect(filter(snapshot)).toBeNull();
  await resolve("/manager/crews/private");
  expect(filter(snapshot)).toBeNull();
});

it.each(["/admin", "/manager/crews/private", "/archive"])(
  "rejects the stop batch if the browser URL has already changed to %s",
  async (path) => {
    const { before } = await setup("/2027");
    await vi.dynamicImportSettled();
    const filter = sdk.init.mock.calls[0][1].before_send;
    sdk.stopSessionRecording.mockImplementationOnce(() => filter(snapshot));

    location.href = origin + path;
    before();
    expect(sdk.stopSessionRecording).toHaveReturnedWith(null);
  },
);

it.each(["throws", "stays active"])(
  "disables replay for the document when stop %s",
  async (failure) => {
    const { before, resolve, cleanup, trackCrew } = await setup("/archive");
    await vi.dynamicImportSettled();
    const filter = sdk.init.mock.calls[0][1].before_send;
    if (failure === "throws") {
      sdk.stopSessionRecording.mockImplementationOnce(() => {
        throw new Error("stop failed");
      });
    } else {
      sdk.sessionRecordingStarted.mockReturnValueOnce(true);
    }
    sdk.set_config.mockImplementationOnce(() => {
      throw new Error("fallback failed");
    });
    before();
    expect(sdk.set_config).toHaveBeenCalledWith({ disable_session_recording: true });
    expect(filter(snapshot)).toBeNull();
    await resolve("/manager");
    trackCrew(crewEvents.draftCreated);
    before();
    await resolve("/archive");
    expect(filter(snapshot)).toBeNull();
    cleanup?.();
    await setup("/2027");
    await vi.dynamicImportSettled();
    expect(filter(snapshot)).toBeNull();
    expect(sdk.startSessionRecording).toHaveBeenCalledOnce();
    expect(sdk.capture.mock.calls.map(([name]) => name)).toEqual([
      "$pageview",
      crewEvents.draftCreated,
      "$pageview",
      "$pageview",
    ]);
  },
);

it("keeps queued crew milestones and pageviews when the replay extension cannot load", async () => {
  vi.doMock("posthog-js/dist/extension-bundles", () => {
    throw new Error("extension unavailable");
  });
  try {
    const { before, resolve, trackCrew } = await setup("/manager");
    trackCrew(crewEvents.draftCreated);
    await vi.dynamicImportSettled();
    before();
    await resolve("/archive");
    expect(sdk.capture.mock.calls.map(([name]) => name)).toEqual([
      crewEvents.draftCreated,
      "$pageview",
    ]);
    const config = sdk.init.mock.calls[0][1];
    expect(config.extensionClasses).toBeUndefined();
    expect(config.advanced_disable_flags).toBe(true);
    expect(config.disable_session_recording).toBe(true);
    expect(config.before_send(snapshot)).toBeNull();
    expect(sdk.startSessionRecording).not.toHaveBeenCalled();
  } finally {
    vi.doUnmock("posthog-js/dist/extension-bundles");
  }
});

it("rejects stop batches during cleanup even on a public URL", async () => {
  const { cleanup } = await setup("/archive");
  await vi.dynamicImportSettled();
  const filter = sdk.init.mock.calls[0][1].before_send;
  sdk.stopSessionRecording.mockImplementationOnce(() => filter(snapshot));
  cleanup?.();
  expect(sdk.stopSessionRecording).toHaveReturnedWith(null);
});
