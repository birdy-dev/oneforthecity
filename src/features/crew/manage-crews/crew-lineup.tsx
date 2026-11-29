import { Popover } from "@base-ui/react/popover";
import { cn } from "cn";
import { Check, ChevronRight, Info, Plus } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { CrewMemberDialog } from "@/src/features/crew/manage-crews/crew-member-dialog";
import type { CrewMember } from "@/src/features/crew/manage-crews/crew-member-dialog";

export function CrewLineup({ slug, members }: { slug: string; members: CrewMember[] }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2 className="text-sm font-normal text-gray-700">Crew lineup</h2>
          {members.length > 0 && <MemberCountBadge count={members.length} />}
        </div>
        <CrewMemberDialog
          slug={slug}
          trigger={
            <Button variant="ghost" size="sm" className="-my-1">
              <Plus size="1em" aria-hidden="true" />
              Add member
            </Button>
          }
        />
      </header>
      {members.length === 0 ? (
        <p className="px-4 py-3 text-sm text-slate-600 sm:px-6">No crew members yet.</p>
      ) : (
        <ul className="px-4 py-2 sm:px-6">
          {members.map((member) => {
            const { id, firstName, lastName, stageName, instagram, under16 } = member;
            const name = stageName
              ? `${firstName} (${stageName}) ${lastName}`
              : `${firstName} ${lastName}`;

            return (
              <li key={id}>
                <div className="relative -mx-2 flex min-h-11 items-center rounded-md py-2.5 pr-10 pl-2 hover:bg-ui-muted/60">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm wrap-break-word">
                    <p className="min-w-0 font-normal">
                      {firstName}{" "}
                      {stageName && (
                        <>
                          (<strong className="font-bold">{stageName}</strong>){" "}
                        </>
                      )}
                      {lastName}
                    </p>
                    {instagram && (
                      <a
                        className="relative z-10 min-w-0 text-blue-700 hover:underline"
                        href={`https://www.instagram.com/${encodeURIComponent(instagram)}/`}
                        aria-label={`@${instagram} on Instagram`}
                      >
                        @{instagram}
                      </a>
                    )}
                    {under16 && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        Under 16
                      </span>
                    )}
                  </div>
                  <CrewMemberDialog
                    slug={slug}
                    member={member}
                    trigger={
                      <Button
                        variant="ghost"
                        className="absolute inset-0 size-full justify-end px-4 text-slate-600 hover:bg-transparent"
                        aria-label={`Edit ${name}`}
                      >
                        <ChevronRight size={16} aria-hidden="true" />
                      </Button>
                    }
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function MemberCountBadge({ count }: { count: number }) {
  const label = `${count}/10 members`;
  const badgeClassName =
    "rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 tabular-nums";

  if (count >= 5) {
    return (
      <span className={cn(badgeClassName, "inline-flex items-center gap-1")}>
        {label}
        {count <= 10 && (
          <>
            <Check size="1em" className="text-emerald-700" aria-hidden="true" />
            <span className="sr-only">Crew size requirement met</span>
          </>
        )}
      </span>
    );
  }

  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        render={
          <Button
            variant="ghost"
            size="sm"
            className={cn(badgeClassName, "min-h-6 gap-1 hover:bg-slate-200")}
          />
        }
      >
        {label}
        <Info size="1em" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" sideOffset={6} className="z-50">
          <Popover.Popup
            aria-label="Crew size requirements"
            initialFocus={false}
            className="max-w-64 rounded-md bg-ui-primary px-3 py-1.5 text-xs text-ui-primary-foreground shadow-sm"
          >
            <Popover.Description>Crews must be 5 to 10 members.</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
