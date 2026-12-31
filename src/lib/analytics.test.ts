import { expect, it, vi } from "vite-plus/test";

import { initializeAnalytics, trackCrew } from "@/src/lib/analytics";
import { crewEvents, posthogProjectToken } from "@/src/lib/analytics-constants";

const sdk = vi.hoisted(() => ({ init: vi.fn(), capture: vi.fn() }));
vi.mock("posthog-js", () => ({ default: sdk }));

it("initializes PostHog with the project token and SDK defaults", () => {
  initializeAnalytics();
  expect(sdk.init).toHaveBeenCalledExactlyOnceWith(posthogProjectToken);
});

it("sends the five crew milestones by name", () => {
  for (const name of Object.values(crewEvents)) trackCrew(name);
  expect(sdk.capture.mock.calls).toEqual([
    ["crew_signup_attempted"],
    ["crew_code_requested"],
    ["crew_draft_created"],
    ["crew_submission_attempted"],
    ["crew_registration_confirmed"],
  ]);
});
