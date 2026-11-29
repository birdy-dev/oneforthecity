import { createFileRoute, Link } from "@tanstack/react-router";

import { Container } from "@/src/components/blocks/container";
import { Footer } from "@/src/components/blocks/footer";
import { HomeButton } from "@/src/components/home-button";
import { EventLinks } from "@/src/routes/2025/-components/event-links/event-links";
import { Gallery } from "@/src/routes/2025/-components/gallery";

export const Route = createFileRoute("/2025/")({
  head: () => ({
    meta: [
      { title: "One for the City Vol. 5 | 2025" },
      {
        name: "description",
        content: "Event details and photos from One for the City Vol. 5 in Edmonton, AB.",
      },
    ],
  }),
  component: VolumeFive,
});

function VolumeFive() {
  return (
    <>
      <Container>
        <nav
          className="flex items-center justify-between gap-4 py-4"
          aria-label="Edition navigation"
        >
          <HomeButton />
          <Link className="text-sm font-medium text-blue-700 hover:underline" to="/archive">
            Past editions
          </Link>
        </nav>
      </Container>

      <main className="flex-auto py-12 sm:py-20">
        <Container>
          <div className="space-y-4 text-center">
            <h1 className="inline-block bg-linear-to-r from-blue-600 to-blue-400 bg-clip-text font-display text-5xl font-semibold tracking-tighter text-transparent sm:text-7xl">
              One for the City Vol. 5
            </h1>
            <p className="text-lg text-slate-600">
              <time dateTime="2025-06-28">June 28</time> and{" "}
              <time dateTime="2025-06-29">29, 2025</time>
              <br />
              St Basil’s Cultural Centre, Edmonton, AB
            </p>
            <p className="text-slate-600">
              Two days of breaking and open style crew battles, showcases, and workshops.
            </p>
            <a
              className="inline-block text-sm font-medium text-blue-700 hover:underline"
              href="https://luma.com/nv9k3zi8"
            >
              Original event listing
            </a>
          </div>

          <EventLinks />

          <iframe
            className="my-16 aspect-video w-full rounded-xl drop-shadow-lg"
            src="https://www.youtube.com/embed/kcZP775yDjU?rel=0"
            title="One for the City battle footage from 2024"
            loading="lazy"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />

          <section className="space-y-6 font-display text-2xl tracking-tight text-blue-950">
            <h2 className="font-display text-4xl font-medium tracking-tighter text-blue-600 sm:text-5xl">
              About
            </h2>
            <p>
              One for the City was founded in 2021, with the aim of supporting the street dance
              community. <abbr title="One for the City">OFTC</abbr> exceeded expectations by
              providing opportunities to battle, learn and connect with local, national and
              international street dance educators. Battles are deeply rooted in Hip-Hop culture,
              and are central to <abbr title="One for the City">OFTC</abbr>, celebrating Hip-Hop
              values like Love, Peace, Unity, and Having Fun. Through collaborations and grassroots
              efforts, <abbr title="One for the City">OFTC</abbr> has facilitated city-cyphers,
              freestyle sessions and workshops to more than four cities in Canada over the past
              three years.
            </p>
          </section>

          <section className="mt-16" aria-labelledby="gallery-heading">
            <h2 id="gallery-heading" className="font-display text-3xl tracking-tight text-blue-950">
              Event photos
            </h2>
            <Gallery />
          </section>

          <section className="rounded-lg border p-8">
            <h2 className="text-center text-xl">Tools</h2>
            <Link className="inline-block rounded bg-gray-200 p-4 hover:bg-gray-300" to="/timer">
              Battle Timer
            </Link>
          </section>
        </Container>
      </main>

      <Footer />
    </>
  );
}
