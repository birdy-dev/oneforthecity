import { createFileRoute, Link } from "@tanstack/react-router";

import { Container } from "@/src/components/container";

export const Route = createFileRoute("/2027/registration")({
  head: () => ({
    meta: [{ title: "Registration | One for the City Vol. 7" }],
  }),
  component: Registration,
});

function Registration() {
  return (
    <main className="flex-auto py-12 sm:py-20">
      <Container className="space-y-6 text-center">
        <Link className="text-sm font-medium text-blue-700 hover:underline" to="/2027">
          Back to event
        </Link>
        <h1 className="font-display text-5xl font-semibold tracking-tighter text-blue-600">
          Registration
        </h1>
        <form />
      </Container>
    </main>
  );
}
