import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowRight, MapPin, Pause, Play, UsersRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Container } from "@/src/components/blocks/container";
import { Button, ButtonLink } from "@/src/components/ui/button";
import { countPublicCrewsFn } from "@/src/features/crew/count-public-crews.fn";
import highlights from "@/src/routes/2027/-components/recap-2026.mp4?url";
import { Venue } from "@/src/routes/2027/-components/venue";
import event from "@/src/routes/2027/-data/event.json";
import schedule from "@/src/routes/2027/-data/schedule.json";

const dates = schedule.map(({ date }) => new Date(date));
const dateRange = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  dateStyle: "long",
})
  .formatRange(dates[0], dates[dates.length - 1])
  .replace(/\s*\u2013\s*/, "-");
const dayLabel = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
  month: "long",
  day: "numeric",
});
const title = `${event.title} ${event.volume} | 2027`;
const description = `${event.description} at ${event.venue} in ${event.location}, ${dateRange}.`;

export const Route = createFileRoute("/2027/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "og:title", content: title },
      { name: "og:description", content: description },
    ],
  }),
  loader: () =>
    countPublicCrewsFn().catch((error) => {
      console.error("Could not load the registered crew count", error);
      return null;
    }),
  component: VolumeSeven,
});

function VolumeSeven() {
  const router = useRouter();
  const count = Route.useLoaderData();
  const [lastCount, setLastCount] = useState(count);
  const crewCount = count ?? lastCount;
  const isFetching = Route.useMatch({ select: (match) => match.isFetching });

  if (count !== null && count !== lastCount) setLastCount(count);

  return (
    <main className="flex-auto font-display text-slate-950">
      <Container className="space-y-20 py-10 sm:space-y-28 sm:py-16">
        <section className="flex flex-col items-center justify-between gap-10 md:flex-row">
          <div className="w-full">
            <p className="flex items-center gap-2 text-sm font-bold tracking-widest text-blue-600 uppercase">
              <span aria-hidden="true" className="text-lg leading-none tracking-normal">
                🇨🇦
              </span>
              {event.location}
            </p>
            <h1 className="mt-4 max-w-[8ch] text-[clamp(3.75rem,10vw,6rem)] leading-[0.88] font-black tracking-tighter uppercase">
              {event.title} <span className="block text-blue-600">{event.volume}</span>
            </h1>
            <p className="mt-5 text-lg font-medium tracking-tight text-slate-600">
              {event.heroSubtitle}
            </p>
            <p className="mt-7 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full border border-slate-300 px-5 py-2 text-slate-700 max-[400px]:gap-x-2 max-[400px]:px-3 max-[400px]:text-sm max-[350px]:flex-col">
              <span className="font-bold tracking-wide text-blue-600">{dateRange}</span>
              <span aria-hidden="true" className="text-slate-300 max-[350px]:hidden">
                |
              </span>
              <a
                href={event.mapUrl}
                className="flex items-center gap-1.5 rounded-sm underline-offset-4 hover:text-blue-700 hover:underline focus-visible:ring-[3px] focus-visible:ring-ui-ring focus-visible:outline-hidden"
              >
                <MapPin size={16} className="shrink-0 text-blue-600" aria-hidden="true" />
                {event.venue}
              </a>
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <ButtonLink to="/onboard" reloadDocument size="lg" variant="accent">
                Register your crew <ArrowRight aria-hidden="true" size={18} />
              </ButtonLink>
              {crewCount !== null && crewCount > 0 && (
                <div>
                  <ButtonLink
                    to="/2027/crews"
                    variant="link"
                    className="flex font-semibold text-inherit underline-offset-4 hover:text-blue-600"
                  >
                    <UsersRound aria-hidden="true" size={18} />
                    See who’s battling
                  </ButtonLink>
                  {crewCount > 3 && (
                    <p className="pl-6.5 text-sm text-slate-600">{crewCount} crews registered</p>
                  )}
                </div>
              )}
              {count === null && (
                <div className="text-sm text-slate-600" aria-live="polite">
                  Couldn’t refresh the crew count.{" "}
                  <Button
                    variant="link"
                    disabled={Boolean(isFetching)}
                    onClick={() =>
                      router.invalidate({ filter: (match) => match.routeId === Route.id })
                    }
                  >
                    Retry
                  </Button>
                </div>
              )}
            </div>
          </div>
          <Highlights />
        </section>

        <section id="schedule">
          <h2 className="text-4xl font-bold tracking-tighter sm:text-5xl">Schedule</h2>
          <div className="mt-7 grid gap-5 sm:grid-cols-3">
            {schedule.map(({ date, details }, index) => (
              <article key={date} className="border-t-2 border-blue-600 pt-4">
                <h3 className="text-xl font-bold tracking-tight text-blue-600">
                  <time dateTime={date}>{dayLabel.format(dates[index])}</time>
                </h3>
                <p className="mt-1 text-slate-600">{details}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="lineup">
          <h2 className="text-4xl font-bold tracking-tighter sm:text-5xl">Lineup</h2>
          <ul className="mt-7 grid grid-cols-3 gap-3 sm:gap-5">
            {event.lineup.map(({ role, names }) => (
              <li key={role} className="text-center">
                <h3 className="mb-3 text-xl font-bold">{role}</h3>
                <div className="grid aspect-square place-items-center rounded-2xl bg-blue-50 p-3 text-xl font-bold text-blue-600">
                  {names.length ? (
                    names.join(", ")
                  ) : (
                    <>
                      <span aria-hidden="true" className="text-[min(15vw,9rem)] leading-none">
                        ?
                      </span>
                      <span className="sr-only">To be announced</span>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <Venue />

        <footer className="border-t border-slate-200 pt-6">
          <nav
            aria-label="Event links"
            className="flex flex-wrap justify-center gap-x-5 gap-y-2 font-display text-sm font-semibold text-blue-600 underline underline-offset-4 sm:text-base"
          >
            <Link to="/archive">Past editions</Link>
            <a href={event.instagram}>Instagram</a>
            <a href={event.youtube}>YouTube</a>
          </nav>
        </footer>
      </Container>
    </main>
  );
}

function Highlights() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    // Autoplay can start before React attaches the playback handlers.
    if (video.current) setPlaying(!video.current.paused);
  }, []);

  return (
    <div className="relative aspect-square w-full shrink-0 overflow-hidden rounded-2xl bg-slate-950 md:aspect-2/3 md:w-2/5">
      <video
        ref={video}
        className="size-full object-cover"
        aria-label="One for the City 2026 recap"
        autoPlay
        loop
        muted
        playsInline
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        src={highlights}
      />
      <Button
        size="icon"
        variant="overlay"
        className="absolute right-4 bottom-4"
        aria-label={playing ? "Pause highlights" : "Play highlights"}
        onClick={() => (playing ? video.current?.pause() : video.current?.play())}
      >
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </Button>
    </div>
  );
}
