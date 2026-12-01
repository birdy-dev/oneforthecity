import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/manager")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
});
