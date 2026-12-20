import { createFileRoute, notFound } from "@tanstack/react-router";

import { Card, CardBody, CardHeader } from "@/src/components/blocks/card";
import { Container } from "@/src/components/blocks/container";
import { CrewCategoryList } from "@/src/features/crew/crew-category-list";
import { getPublicCrewFn } from "@/src/features/crew/get-public-crew.fn";
import { idInput } from "@/src/lib/db/id";

export const Route = createFileRoute("/2027/crew/$id")({
  loader: async ({ params }) => {
    if (!idInput.safeParse(params.id).success) throw notFound();
    const crew = await getPublicCrewFn({ data: params.id });
    if (!crew) throw notFound();
    return crew;
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.name ?? "Crew"} | One for the City Vol. 7` }],
  }),
  component: PublicCrewPage,
});

function PublicCrewPage() {
  const crew = Route.useLoaderData();
  return (
    <main className="flex-auto py-12">
      <Container className="max-w-xl text-slate-900">
        <Card as="article">
          <CardHeader className="space-y-2">
            <p className="text-sm font-semibold text-blue-700">One for the City Vol. 7</p>
            <h1 className="font-display text-3xl font-semibold tracking-tight wrap-break-word">
              {crew.name}
            </h1>
            <p className="text-slate-600">June 25-27, 2027 in Edmonton, Canada</p>
          </CardHeader>
          <CardBody className="space-y-3">
            <h2 className="font-medium">Registered to battle</h2>
            <CrewCategoryList registeredCategories={crew.categories} />
          </CardBody>
        </Card>
      </Container>
    </main>
  );
}
