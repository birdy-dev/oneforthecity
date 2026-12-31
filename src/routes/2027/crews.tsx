import "@fontsource-variable/manrope";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { MapPin, UsersRound } from "lucide-react";
import { useEffect, useRef } from "react";
import { z } from "zod";

import { Container } from "@/src/components/blocks/container";
import { Badge } from "@/src/components/ui/badge";
import { ButtonLink } from "@/src/components/ui/button";
import { normalizeInstagramHandle } from "@/src/components/ui/instagram/instagram-handle";
import type { CrewCategory } from "@/src/features/crew/crew-categories";
import {
  crewCategories,
  crewCategoryColors,
  crewCategoryLabels,
} from "@/src/features/crew/crew-categories";
import { listPublicCrewsFn } from "@/src/features/crew/list-public-crews.fn";

const crewsPageMeta = {
  title: "Crews | One for the City Vol. 7",
  description:
    "See the crews registered for One for the City Vol. 7, June 25-27, 2027 in Edmonton, Canada.",
};

const venueMapUrl = "https://maps.app.goo.gl/QBQXbtx7p1x4xKxE7";

const crewsSearch = z.object({
  category: z.enum(crewCategories).optional().catch(undefined),
});

export const Route = createFileRoute("/2027/crews")({
  head: () => ({
    meta: [
      { title: crewsPageMeta.title },
      { name: "title", content: crewsPageMeta.title },
      { name: "description", content: crewsPageMeta.description },
      { name: "og:title", content: crewsPageMeta.title },
      { name: "og:description", content: crewsPageMeta.description },
      { name: "og:url", content: "https://oneforthecity.com/2027/crews" },
      { name: "twitter:title", content: crewsPageMeta.title },
      { name: "twitter:description", content: crewsPageMeta.description },
    ],
  }),
  validateSearch: crewsSearch,
  loader: async () => listPublicCrewsFn(),
  component: CrewsPage,
});

function CrewsPage() {
  const allCrews = Route.useLoaderData();
  const { category } = Route.useSearch();
  const crews = category ? allCrews.filter((crew) => crew.categories.includes(category)) : allCrews;

  return (
    <main className="flex-auto py-12 font-[Manrope_Variable,sans-serif] sm:py-20 [html:has(&)]:[scrollbar-gutter:stable]">
      <Container className="space-y-10">
        <header className="space-y-3 text-center">
          <h1 className="text-[min(var(--text-7xl),calc((100vw-4rem)/5.6))] leading-none font-semibold tracking-tighter whitespace-nowrap text-[#111111]">
            <span className="block">CREWS</span>
            <span className="block">REGISTERED</span>
          </h1>
          <p className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full border border-slate-300 px-5 py-2 text-slate-700">
            <span className="font-bold tracking-wide text-blue-600">ONE FOR THE CITY VOL. 7</span>
            <span aria-hidden="true" className="text-slate-300">
              |
            </span>
            <a
              href={venueMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-sm underline-offset-4 hover:text-blue-700 hover:underline focus-visible:ring-[3px] focus-visible:ring-ui-ring focus-visible:outline-hidden"
            >
              <MapPin size={16} className="shrink-0 text-blue-600" aria-hidden="true" />
              Pawn Shop Live
              <span className="sr-only"> (opens map in a new tab)</span>
            </a>
          </p>
        </header>
        <div className="flex justify-center">
          <ButtonLink
            to="/onboard"
            reloadDocument
            size="lg"
            className="min-h-14 rounded-xl border-0 bg-[#111111] px-14 text-lg font-semibold tracking-wide text-white uppercase hover:bg-[#111111]/85"
          >
            Register crew
          </ButtonLink>
        </div>
        {allCrews.length === 0 && (
          <p className="text-center text-lg text-slate-600">No crews registered yet.</p>
        )}
        {allCrews.length > 0 && <CategoryFilter crews={allCrews} active={category} />}
        {allCrews.length > 0 && (
          // Keep the page height steady so switching filters doesn't make it jump.
          <div className="min-h-[70vh]">
            {crews.length === 0 && (
              <p className="text-center text-slate-600">No crews in this category yet.</p>
            )}
            {crews.length > 0 && (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {crews.map((crew) => (
                  <li key={crew.slug}>
                    <CrewCard crew={crew} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Container>
    </main>
  );
}

function CategoryFilter({
  crews,
  active,
}: {
  crews: { categories: CrewCategory[] }[];
  active: CrewCategory | undefined;
}) {
  const options = [
    { value: undefined, label: "All", count: crews.length },
    ...crewCategories.map((value) => ({
      value,
      label: crewCategoryLabels[value],
      count: crews.filter((crew) => crew.categories.includes(value)).length,
    })),
  ];

  return (
    <nav aria-label="Filter crews by category">
      <ul className="flex flex-wrap justify-center gap-2">
        {options.map(({ value, label, count }) => {
          const isActive = value === active;
          return (
            <li key={label}>
              <ButtonLink
                variant="filter"
                size="compact"
                to="/2027/crews"
                search={value ? { category: value } : {}}
                activeOptions={{ exact: true }}
                resetScroll={false}
                className={cn(
                  !isActive && "hover:bg-slate-50",
                  isActive &&
                    (value
                      ? crewCategoryColors[value].active
                      : "border-[#111111] bg-[#111111] text-white"),
                )}
              >
                {value && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2 rounded-full",
                      isActive
                        ? crewCategoryColors[value].activeDot
                        : crewCategoryColors[value].dot,
                    )}
                  />
                )}
                {label}
                <span
                  className={cn(
                    "text-xs tabular-nums",
                    isActive
                      ? value
                        ? crewCategoryColors[value].activeCount
                        : "text-white/70"
                      : "text-slate-500",
                  )}
                >
                  {count}
                </span>
              </ButtonLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const graphemes = new Intl.Segmenter();

function CrewAvatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => graphemes.segment(word)[Symbol.iterator]().next().value?.segment.toUpperCase())
    .join("");

  return (
    <div
      aria-hidden="true"
      className="flex size-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-500 ring-1 ring-slate-200"
    >
      {initials}
    </div>
  );
}

type PublicCrew = Awaited<ReturnType<typeof listPublicCrewsFn>>[number];

const crewCardStyles =
  "flex h-full flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs";

// Crews with Instagram are one big link; crews without it are a plain card.
function CrewCard({ crew }: { crew: PublicCrew }) {
  const username = normalizeInstagramHandle(crew.instagram);
  const location = [crew.city, crew.country].filter(Boolean).join(", ");
  const content = (
    <>
      {crew.photoUpdatedAt !== null && (
        <img
          className="aspect-square w-full rounded-lg object-cover"
          src={`/api/crews/${crew.id}/photo?v=${crew.photoUpdatedAt}`}
          width={800}
          height={800}
          loading="lazy"
          alt={crew.name}
        />
      )}
      <div className="flex items-start gap-3">
        {crew.photoUpdatedAt === null && <CrewAvatar name={crew.name} />}
        <div className="min-w-0 flex-1 space-y-1">
          <CrewName name={crew.name} showIcon={Boolean(username)} />
          {location && (
            <p className="flex items-center gap-1 text-sm wrap-anywhere text-slate-600">
              <MapPin size={14} className="shrink-0" aria-hidden="true" />
              {location}
            </p>
          )}
        </div>
      </div>
      {crew.categories.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Categories">
          {crew.categories.map((category) => (
            <li key={category}>
              <Badge className={crewCategoryColors[category].badge}>
                {crewCategoryLabels[category]}
              </Badge>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-auto flex items-center gap-1 text-sm text-slate-600 tabular-nums">
        <UsersRound size={14} aria-hidden="true" />
        {crew.memberCount} {crew.memberCount === 1 ? "member" : "members"}
      </p>
    </>
  );

  if (!username) return <div className={crewCardStyles}>{content}</div>;

  return (
    <a
      href={`https://www.instagram.com/${encodeURIComponent(username)}/`}
      target="_blank"
      rel="noopener noreferrer"
      title={`@${username} on Instagram`}
      className={cn(
        crewCardStyles,
        "transition-shadow duration-200 hover:shadow-lg focus-visible:ring-[3px] focus-visible:ring-ui-ring focus-visible:outline-hidden active:shadow-lg",
      )}
    >
      {content}
      <span className="sr-only">Open @{username} on Instagram (new tab)</span>
    </a>
  );
}

function CrewName({ name, showIcon }: { name: string; showIcon: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const element = heading.current;
    if (!element) return;

    // Measure at the default size, then wrap anything still too long at the smaller size.
    const fit = () => {
      element.removeAttribute("data-compact");
      element.style.whiteSpace = "nowrap";
      element.toggleAttribute("data-compact", element.scrollWidth > element.clientWidth);
      element.style.whiteSpace = "";
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    void document.fonts.ready.then(fit);
    return () => observer.disconnect();
  }, [name, showIcon]);

  const lastSpace = name.lastIndexOf(" ");
  return (
    <h2
      ref={heading}
      className="text-lg font-semibold wrap-anywhere text-[#111111] data-compact:text-sm"
    >
      {name.slice(0, lastSpace + 1)}
      <span className="inline-block max-w-full align-top">
        {name.slice(lastSpace + 1)}
        {showIcon && (
          <InstagramIcon className="ml-1.5 inline-block size-4 align-[-2px] text-slate-400" />
        )}
      </span>
    </h2>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" />
    </svg>
  );
}
