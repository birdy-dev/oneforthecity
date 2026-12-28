import { ArrowUpRight } from "lucide-react";

import aerial from "@/src/routes/2027/-components/argyll-plaza.webp";
import battle from "@/src/routes/2027/-components/vol-6-30.webp";
import freeze from "@/src/routes/2027/-components/vol-6-78.webp";
import floor from "@/src/routes/2027/-components/vol-6-168.webp";
import stage from "@/src/routes/2027/-components/vol-6-196.webp";
import event from "@/src/routes/2027/-data/event.json";

const details = event.venueDetails;
const recapPhotos = [
  { src: battle, alt: "Dancers facing off in the One for the City circle" },
  { src: freeze, alt: "A breaker balancing on one hand in front of the crowd" },
  { src: floor, alt: "The battle floor and stage seen from the balcony" },
  { src: stage, alt: "The audience facing the stage under blue lights" },
];

export function Venue() {
  return (
    <section id="venue" className="space-y-7">
      <h2 className="text-4xl font-bold tracking-tighter sm:text-5xl">Venue</h2>
      <div className="grid items-center gap-5 md:grid-cols-[1.2fr_1fr] md:gap-9">
        <figure>
          <div className="relative overflow-hidden rounded-2xl text-xs font-bold text-white sm:text-sm">
            <img
              src={aerial}
              loading="lazy"
              width={1440}
              height={960}
              className="w-full"
              alt="Pawn Shop Live is west of 99 Street, just north of 62 Avenue. The lot is between the building and 63 Avenue."
            />
            <span
              aria-hidden="true"
              className="absolute top-[9%] left-1/2 -translate-1/2 rounded bg-slate-950/75 px-2"
            >
              63 Ave
            </span>
            <span
              aria-hidden="true"
              className="absolute top-[87%] left-1/2 -translate-1/2 rounded bg-slate-950/75 px-2"
            >
              62 Ave
            </span>
            <span
              aria-hidden="true"
              className="absolute top-1/2 left-[75%] -translate-1/2 -rotate-90 rounded bg-slate-950/75 px-2"
            >
              99 St
            </span>
            <span
              aria-hidden="true"
              className="absolute top-[31%] left-[55%] -translate-1/2 rounded bg-white px-2 text-slate-900"
            >
              Lot
            </span>
            <span
              aria-hidden="true"
              className="absolute top-[73%] left-1/2 -translate-x-1/2 -translate-y-full rounded-md bg-blue-600 px-2 py-1 shadow-sm after:absolute after:top-full after:left-1/2 after:size-2 after:-translate-1/2 after:rotate-45 after:bg-blue-600"
            >
              {event.venue}
            </span>
          </div>
        </figure>
        <div>
          <h3 className="text-2xl font-bold tracking-tight">{event.venue}</h3>
          <p className="text-slate-700">{details.address}</p>
          <a
            className="mt-2 inline-flex items-center gap-1 font-semibold text-blue-600 underline underline-offset-4 hover:text-blue-800"
            href={event.mapUrl}
          >
            Open in Google Maps <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </div>
      <figure>
        <figcaption className="mb-3 text-sm font-semibold text-slate-700">Vol. 6</figcaption>
        <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
          {recapPhotos.map(({ src, alt }) => (
            <img
              key={src}
              src={src}
              alt={alt}
              width={640}
              height={360}
              loading="lazy"
              className="aspect-square w-full rounded-lg object-cover sm:aspect-video"
            />
          ))}
        </div>
      </figure>
    </section>
  );
}
