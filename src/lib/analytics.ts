import type { AnyRouter } from "@tanstack/react-router";
import type { PostHog } from "posthog-js";

import { products } from "@/src/features/store/catalog/products";
import {
  analyticsRate,
  crewEvents,
  posthogHost,
  posthogProjectToken,
  replayRate,
} from "@/src/lib/analytics-constants";

type CrewEvent = (typeof crewEvents)[keyof typeof crewEvents];

const publicPages = new Set([
  "/2024",
  "/2025",
  "/2026",
  "/2026/rulebook",
  "/2027",
  "/2027/crews",
  "/archive",
  "/timer",
  "/store/products",
  ...products.map(({ id }) => `/store/product/${id}`),
]);

const replayPages = new Set([
  "/2027",
  "/2027/crews",
  "/onboard",
  "/manager",
  "/manager/crews/:slug",
]);

function safePath(pathname: string) {
  const path = pathname.replace(/\/$/, "");
  if (/^\/manager\/crews\/[^/]+$/.test(path)) return "/manager/crews/:slug";
  return publicPages.has(path) || replayPages.has(path) ? path : undefined;
}

// Use the same draw across navigations and reloads. Replay is a subset of analytics.
function sample() {
  try {
    const key = "oftc-analytics-sample";
    const stored = sessionStorage.getItem(key);
    if (stored !== null) return Number(stored);
    const draw = Math.random();
    sessionStorage.setItem(key, String(draw));
    return draw;
  } catch {
    return Math.random();
  }
}

async function loadSdk(replay: boolean) {
  const { default: posthog } = await import("posthog-js/no-external");
  if (replay) await import("posthog-js/dist/posthog-recorder");

  return posthog;
}

function initialize(posthog: PostHog, token: string, replay: boolean) {
  return posthog.init(token, {
    api_host: posthogHost,
    // The SDK stores entry URLs before before_send runs. Keep attribution out of browser storage.
    persistence: "memory",
    person_profiles: "never",
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    rageclick: false,
    capture_exceptions: false,
    capture_performance: false,
    save_referrer: false,
    save_campaign_params: false,
    disable_capture_url_hashes: true,
    disable_surveys: true,
    disable_web_experiments: true,
    disable_product_tours: true,
    disable_conversations: true,
    advanced_disable_flags: !replay,
    advanced_disable_feature_flags: true,
    disable_external_dependency_loading: true,
    disable_session_recording: true,
    enable_recording_console_log: false,
    session_recording: {
      captureJsonLd: false,
      maskAllInputs: true,
      maskTextSelector: "*",
      maskAllElementAttributes: true,
      maskTextFn: () => "***",
      maskInputFn: () => "***",
      blockSelector:
        "head, input, textarea, select, [contenteditable], img, video, audio, canvas, iframe, script, style, svg, .ph-no-capture",
      inlineStylesheet: false,
      recordHeaders: false,
      recordBody: false,
      maskCapturedNetworkRequestFn: (request) => {
        // The recorder also uses this hook for its page and navigation metadata.
        const path = safePath(location.pathname);
        if (!path || !replayPages.has(path) || !request.name || Object.keys(request).length !== 1)
          return null;
        return { ...request, name: location.origin + path };
      },
    },
    before_send(event) {
      const path = safePath(location.pathname);
      if (!event || !path) return null;
      const { token, distinct_id, $session_id, $window_id, $lib, $lib_version } = event.properties;
      const envelope = { event: event.event, uuid: event.uuid, timestamp: event.timestamp };
      const metadata = { token, distinct_id, $session_id, $window_id, $lib, $lib_version };
      if (event.event === "$snapshot") {
        if (!replay || !replayPages.has(path)) return null;
        // Keep rrweb DOM, interaction and masked navigation records. Drop plugins
        // and arbitrary custom payloads (including SDK and project configuration).
        const records: unknown = event.properties.$snapshot_data;
        if (!Array.isArray(records)) return null;
        const snapshots = records.filter(
          (record) =>
            record.type <= 4 ||
            (record.type === 5 && ["$pageview", "$url_changed"].includes(record.data?.tag)),
        );
        if (!snapshots.length) return null;
        return {
          ...envelope,
          properties: {
            ...metadata,
            $snapshot_host: location.hostname,
            $snapshot_bytes: event.properties.$snapshot_bytes,
            $snapshot_data: snapshots,
          },
        };
      }
      const pageview = event.event === "$pageview";
      if (
        pageview
          ? !publicPages.has(path)
          : !Object.values(crewEvents).some((name) => name === event.event)
      )
        return null;

      // Discard SDK defaults including title, referrer, campaign and initial URL properties.
      return {
        ...envelope,
        properties: {
          ...metadata,
          $process_person_profile: false,
          $host: location.hostname,
          ...(pageview ? { $pathname: path, $current_url: location.origin + path } : {}),
        },
      };
    },
  });
}

let client: PostHog | undefined;
let captureCrew: ((name: CrewEvent) => void) | undefined;

export function trackCrew(name: CrewEvent) {
  try {
    captureCrew?.(name);
  } catch {
    // A telemetry failure must never turn a successful mutation into a failed signup.
  }
}

export function trackPages(router: AnyRouter) {
  if (import.meta.env.OFTC_E2E) return;
  const token = posthogProjectToken.trim();
  if (!token || !/^phc_[a-zA-Z0-9_-]+$/.test(token)) return;

  const draw = sample();
  if (!Number.isFinite(draw) || draw < 0 || draw >= analyticsRate || analyticsRate > 1) return;
  const replay = draw < replayRate && replayRate <= 1;
  let current: string | undefined;
  let generation = 0;
  // Verification can navigate before the SDK loads. Only retain milestone names
  // until the next eligible route resolves, never a location or form payload.
  const pending: CrewEvent[] = [];

  function stop() {
    generation++;
    current = undefined;
    captureCrew = undefined;
    client?.stopSessionRecording();
  }

  const visit = () => {
    const path = safePath(location.pathname);
    if (!path || router.state.matches.at(-1)?.status !== "success") return stop();
    if (current === path) return;
    current = path;
    const version = ++generation;
    captureCrew = (name) => pending.push(name);

    void loadSdk(replay)
      .then((sdk) => {
        // A route can be gone by the time either browser chunk has loaded.
        if (generation !== version || safePath(location.pathname) !== path) return;
        client ??= initialize(sdk, token, replay);
        const instance = client;
        // Send before a possible document reload.
        captureCrew = (name) => instance.capture(name, {}, { send_instantly: true });
        if (publicPages.has(path)) instance.capture("$pageview");
        if (replay && replayPages.has(path)) instance.startSessionRecording();
        pending.splice(0).forEach(captureCrew);
      })
      .catch(() => {
        // A blocked SDK must never interrupt registration or navigation.
        if (generation === version) captureCrew = undefined;
      });
  };

  const before = router.subscribe("onBeforeLoad", ({ toLocation }) => {
    const next = safePath(toLocation.pathname);
    if (!next || next !== current) stop();
  });
  const after = router.subscribe("onResolved", visit);
  visit();
  return () => {
    before();
    after();
    stop();
  };
}
