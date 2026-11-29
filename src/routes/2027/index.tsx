import { createFileRoute } from "@tanstack/react-router";

import { Container } from "@/src/components/blocks/container";
import { ButtonLink } from "@/src/components/ui/button";

export const Route = createFileRoute("/2027/")({
  head: () => ({
    meta: [
      { title: "One for the City Vol. 7 | 2027" },
      {
        name: "description",
        content: "Workshops, parties, and battles in Edmonton, Canada, June 25-27, 2027.",
      },
    ],
  }),
  component: VolumeSeven,
});

function VolumeSeven() {
  return (
    <main className="flex-auto py-12 sm:py-20">
      <Container className="space-y-6 text-center">
        <h1 className="font-display text-5xl font-semibold tracking-tighter text-blue-600 sm:text-7xl">
          ONE FOR THE CITY VOL. 7
        </h1>
        <p className="text-lg text-slate-600">
          <time dateTime="2027-06-25">June 25</time>-<time dateTime="2027-06-27">27, 2027</time>
          <br />
          Edmonton, Canada
        </p>
        <p className="text-lg text-slate-600">Workshops, parties, battles</p>
        <div className="flex flex-col items-center gap-3">
          <ButtonLink to="/onboard">Register Crew</ButtonLink>
          <ButtonLink variant="text" className="rounded-lg px-3 py-2 text-sm" to="/crews">
            Manage Crew
          </ButtonLink>
        </div>
      </Container>
    </main>
  );
}
