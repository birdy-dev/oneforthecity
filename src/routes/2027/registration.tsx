import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/2027/registration")({
  beforeLoad: () => {
    throw redirect({ to: "/onboard" });
  },
});
