import { createFileRoute } from "@tanstack/react-router";

import { TimerPage } from "@/src/features/battle-timer/timer-page";

export const Route = createFileRoute("/timer/")({
  component: TimerPage,
});
