import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import posthog from "posthog-js/dist/module.slim.no-external";

import { trackCrew, trackPages } from "@/src/lib/analytics";
import { crewEvents } from "@/src/lib/analytics-constants";

const root = createRootRoute();
const routes = ["/2027", "/manager/crews/$slug", "/archive"].map((path) =>
  createRoute({ getParentRoute: () => root, path }),
);
const router = createRouter({ routeTree: root.addChildren(routes) });
router.history.subscribe(router.load);
const main = document.querySelector("main")!;
router.subscribe("onResolved", () => {
  main.textContent = location.pathname.startsWith("/manager") ? "private-name" : location.pathname;
});

// Keep the real recorder and filter. Make network assertions independent of batching and bot detection.
let rejectedPrivateBatch = false;
const init = posthog.init.bind(posthog);
posthog.init = (token, config) => {
  const filter = config?.before_send;
  if (typeof filter !== "function") throw new Error("Expected the analytics filter");
  return init(token, {
    ...config,
    before_send(event) {
      const result = filter(event);
      if (
        event.event === "$snapshot" &&
        location.pathname === "/archive" &&
        JSON.stringify(event.properties.$snapshot_data).includes("private-name")
      ) {
        rejectedPrivateBatch = result === null;
      }
      return result;
    },
    opt_out_useragent_filter: true,
    request_batching: false,
    disable_compression: true,
    session_recording: { ...config?.session_recording, compress_events: false },
  });
};

await router.load();
trackPages(router);

const setConfig = posthog.set_config.bind(posthog);
const stop = posthog.stopSessionRecording.bind(posthog);
export const replayTest = {
  recording: () => posthog.sessionRecordingStarted(),
  async enterManager(failStop: boolean) {
    if (failStop) {
      // Leave the real recorder running through both shutdown attempts.
      posthog.set_config = (config) => {
        if (config.disable_session_recording) throw new Error("simulated stop failure");
        setConfig(config);
      };
    }
    await router.navigate({ to: "/manager/crews/$slug", params: { slug: "private-slug" } });
    trackCrew(crewEvents.draftCreated);
  },
  async returnToPublic() {
    posthog.set_config = setConfig;
    await router.navigate({ to: "/archive" });
  },
  flush() {
    stop();
    return rejectedPrivateBatch;
  },
};
window.replayTest = replayTest;
