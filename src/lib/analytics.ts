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

function initialize(posthog: PostHog) {
  return posthog.init(posthogProjectToken, {
    persistence: "memory",
    person_profiles: "never",
    autocapture: false,
    capture_pageview: false,
    save_referrer: false,
    save_campaign_params: false,
    advanced_disable_flags: true,
    disable_session_recording: true,
    before_send(event) {
      const page = currentPage();
      if (!event || !page) return null;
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
  let loading = false;
  captureCrew = (name) => {
    if (current !== "crew" || currentPage() !== "crew") return;
    if (client) client.capture(name, {}, { send_instantly: true });
    else pending.push(name);
  };

  const visit = async () => {
    const page = router.state.matches.at(-1)?.status === "success" ? currentPage() : undefined;
    if (page === current) return;
    current = page;
    if (!page || loading) return;

    try {
      if (!client) {
        loading = true;
        const { default: posthog } = await import("posthog-js/dist/module.slim.no-external");
        if (!current || currentPage() !== current) return;
        client ??= initialize(posthog);
      }
      if (current !== "crew") client.capture("$pageview");
      for (const name of pending.splice(0)) client.capture(name, {}, { send_instantly: true });
    } catch {
      // A blocked SDK must not affect the app.
    } finally {
      loading = false;
    }
  };

  const unsubscribe = router.subscribe("onResolved", visit);
  void visit();
  return () => {
    unsubscribe();
    current = undefined;
    captureCrew = undefined;
  };
}
