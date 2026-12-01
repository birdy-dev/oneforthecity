import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_manager-auth/signin")({
  head: () => ({ meta: [{ title: "Sign in | One for the City" }] }),
});
