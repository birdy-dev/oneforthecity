import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/crews")({
  component: AdminCrewsPage,
});

function AdminCrewsPage() {
  return <main className="px-4 py-6 sm:px-6 lg:px-8">todo</main>;
}
