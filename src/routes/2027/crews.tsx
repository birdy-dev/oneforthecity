import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/2027/crews")({
  head: () => ({
    meta: [{ title: "Crews | One for the City Vol. 7" }],
  }),
  component: CrewsPage,
});

function CrewsPage() {
  return <main className="flex-auto" />;
}
