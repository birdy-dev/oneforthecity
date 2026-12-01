import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/crews")({
  component: AdminCrewsPage,
});

function AdminCrewsPage() {
  return <main />;
}
