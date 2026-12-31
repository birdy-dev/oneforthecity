import posthog from "posthog-js";

import { crewEvents, posthogProjectToken } from "@/src/lib/analytics-constants";

export function initializeAnalytics() {
  posthog.init(posthogProjectToken);
}

type CrewEvent = (typeof crewEvents)[keyof typeof crewEvents];

export function trackCrew(name: CrewEvent) {
  posthog.capture(name);
}
