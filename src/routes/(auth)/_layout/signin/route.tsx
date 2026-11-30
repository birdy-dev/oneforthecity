import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/(auth)/_layout/signin")({
  head: () => ({ meta: [{ title: "Sign in | One for the City" }] }),
});
