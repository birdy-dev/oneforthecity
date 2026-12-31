import type { AnyRouter } from "@tanstack/react-router";
import type { PostHog } from "posthog-js/dist/module.slim.no-external";

import { products } from "@/src/features/store/catalog/products";
import { analyticsRate, crewEvents, posthogProjectToken } from "@/src/lib/analytics-constants";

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

function currentPage() {
  const path = location.pathname.replace(/\/$/, "");
  if (publicPages.has(path)) return path;
  if (path === "/onboard" || path === "/manager" || /^\/manager\/crews\/[^/]+$/.test(path))
    return "crew";
}

// A recorder that failed to stop may hold private DOM even after a router remount.
let replayDisabled = false;

function canReplay() {
  return !replayDisabled && import.meta.env.PROD && location.origin === "https://oneforthecity.com";
}

async function loadReplayExtension() {
  if (!canReplay()) return;
  try {
    return (await import("posthog-js/dist/extension-bundles")).SessionReplayExtensions;
  } catch {
    // Keep the slim client available for pageviews and crew milestones.
    replayDisabled = true;
  }
}

async function loadSdk() {
  const { default: posthog } = await import("posthog-js/dist/module.slim.no-external");
  // The slim SDK needs the replay extension for remote config and a separate rrweb bundle.
  const extensionClasses = await loadReplayExtension();
  return { posthog, extensionClasses };
}

function initialize({ posthog, extensionClasses }: Awaited<ReturnType<typeof loadSdk>>) {
  return posthog.init(posthogProjectToken, {
    persistence: "memory",
    person_profiles: "never",
    autocapture: false,
    capture_pageview: false,
    save_referrer: false,
    save_campaign_params: false,
    extensionClasses,
    advanced_disable_flags: !extensionClasses,
    advanced_disable_feature_flags: true,
    capture_performance: false,
    enable_recording_console_log: false,
    session_recording: {
      maskAllInputs: true,
      // Leave blockSelector to the dashboard. Private UI uses the SDK's ph-no-capture class.
      slimDOMOptions: { script: true },
      recordHeaders: false,
      recordBody: false,
      maskCapturedNetworkRequestFn(request) {
        const page = currentPage();
        return page && page !== "crew" ? { ...request, name: location.origin + page } : null;
      },
    },
    // Start only after a public route has rendered and the recorder is ready.
    disable_session_recording: true,
    before_send(event) {
      const page = currentPage();
      if (!event || !page) return null;
      // Replay batches carry their own session IDs and encoded rrweb payload.
      if (event.event === "$snapshot")
        return canReplay() && recordingPage === page && page !== "crew" ? event : null;
      const pageview = event.event === "$pageview";
      if (
        pageview ? page === "crew" : !Object.values(crewEvents).some((name) => name === event.event)
      )
        return null;

      // Only public pageviews get a URL. Drop SDK attribution, titles and all custom properties.
      const { token, distinct_id, $session_id, $window_id, $lib, $lib_version } = event.properties;
      return {
        event: event.event,
        uuid: event.uuid,
        timestamp: event.timestamp,
        properties: {
          token,
          distinct_id,
          $session_id,
          $window_id,
          $lib,
          $lib_version,
          $process_person_profile: false,
          $host: location.hostname,
          ...(pageview ? { $pathname: page, $current_url: location.origin + page } : {}),
        },
      };
    },
  });
}

let client: PostHog | undefined;
let recordingPage: string | undefined;
let captureCrew: ((name: CrewEvent) => void) | undefined;

export function trackCrew(name: CrewEvent) {
  try {
    captureCrew?.(name);
  } catch {
    // Analytics must never interrupt registration.
  }
}

export function trackPages(router: AnyRouter) {
  if (import.meta.env.OFTC_E2E || Math.random() >= analyticsRate) return;

  // Keep only milestone names across SPA navigation while the SDK loads.
  const pending: CrewEvent[] = [];
  let current: string | undefined;

  captureCrew = (name) => {
    if (current !== "crew" || currentPage() !== "crew") return;
    if (client) client.capture(name, {}, { send_instantly: true });
    else pending.push(name);
  };

  const stopReplay = (flushPublic = false) => {
    if (!recordingPage) return;
    // PostHog can emit the last batch synchronously during stop. Only allow
    // that flush before navigation, while before_send still sees the same public URL.
    if (!flushPublic) recordingPage = undefined;
    try {
      client?.stopSessionRecording();
      if (!client?.sessionRecordingStarted()) return;
    } catch {
      // Treat an exception like a recorder that is still running.
    } finally {
      recordingPage = undefined;
    }

    replayDisabled = true;
    try {
      // Best effort only. The snapshot filter stays closed even if this also fails.
      client?.set_config({ disable_session_recording: true });
    } catch {
      // Analytics must not interrupt navigation.
    }
  };

  const beforeNavigate = () => {
    stopReplay(current === recordingPage);
    current = undefined;
  };

  let lastPage: string | undefined;
  const visit = async () => {
    current = router.state.matches.at(-1)?.status === "success" ? currentPage() : undefined;
    if (recordingPage && recordingPage !== current) stopReplay();
    if (!current) {
      lastPage = undefined;
      return;
    }

    try {
      if (!client) {
        const sdk = await loadSdk();
        if (!current || currentPage() !== current) return;
        client ??= initialize(sdk);
      }
      if (current !== "crew" && current !== lastPage) client.capture("$pageview");
      lastPage = current;
      for (const name of pending.splice(0)) client.capture(name, {}, { send_instantly: true });

      if (canReplay() && current !== "crew" && !recordingPage) {
        await import("posthog-js/dist/posthog-recorder");
        if (
          !canReplay() ||
          recordingPage ||
          !current ||
          currentPage() !== current ||
          !publicPages.has(current)
        )
          return;
        recordingPage = current;
        client.startSessionRecording();
      }
    } catch {
      // A blocked SDK must not affect the app.
    }
  };

  const unsubscribeBefore = router.subscribe("onBeforeNavigate", beforeNavigate);
  const unsubscribe = router.subscribe("onResolved", visit);
  void visit();
  return () => {
    unsubscribeBefore();
    unsubscribe();
    current = undefined;
    stopReplay();
    captureCrew = undefined;
  };
}
