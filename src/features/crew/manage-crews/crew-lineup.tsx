import { cn } from "cn";
import { Check, ChevronRight, Info, Lock, Plus } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { isCrewSizeEligible, maxCrewMembers } from "@/src/features/crew/crew-limits";
import { CrewMemberDialog } from "@/src/features/crew/manage-crews/crew-member-dialog";
import type { CrewMember } from "@/src/features/crew/manage-crews/crew-member-dialog";
import { CrewSizePopover } from "@/src/features/crew/manage-crews/crew-size-popover";

export function CrewLineup({
  slug,
  members,
  locked,
}: {
  slug: string;
  members: CrewMember[];
  locked: boolean;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2 className="text-sm font-medium text-slate-900">Crew lineup</h2>
          {members.length > 0 && <MemberCountBadge count={members.length} />}
        </div>
        {locked ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <Lock size="1em" aria-hidden="true" />
            Lineup locked
          </span>
        ) : (
          <CrewMemberDialog
            slug={slug}
            trigger={
              <Button variant="ghost" size="sm" className="-my-1">
                <Plus size="1em" aria-hidden="true" />
                Add member
              </Button>
            }
          />
        )}
      </header>
      {members.length === 0 ? (
        <p className="px-4 py-3 text-sm text-slate-600 sm:px-6">No crew members yet.</p>
      ) : (
        <ul className="px-4 py-2 sm:px-6">
          {members.map((member) => {
            const { id, firstName, lastName, alias, instagram, under16 } = member;
            const name = alias ? `${firstName} (${alias}) ${lastName}` : `${firstName} ${lastName}`;

            return (
              <li key={id}>
                <div
                  className={cn(
                    "relative -mx-2 flex min-h-11 items-center rounded-md px-2 py-2.5",
                    !locked && "pr-10 hover:bg-ui-muted/60",
                  )}
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm wrap-break-word">
                    <p className="min-w-0 font-normal">
                      {firstName}{" "}
                      {alias && (
                        <>
                          (<strong className="font-bold">{alias}</strong>){" "}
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
                  {!locked && (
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
                  )}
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
  const label = `${count}/${maxCrewMembers} members`;
  const badgeClassName =
    "rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 tabular-nums";

  if (isCrewSizeEligible(count)) {
    return (
      <span className={cn(badgeClassName, "inline-flex items-center gap-1")}>
        {label}
        <Check size="1em" className="text-emerald-700" aria-hidden="true" />
        <span className="sr-only">Crew size requirement met</span>
      </span>
    );
  }

  return (
    <CrewSizePopover
      trigger={
        <Button
          variant="ghost"
          size="sm"
          className={cn(badgeClassName, "min-h-6 gap-1 hover:bg-slate-200")}
        >
          {label}
          <Info size="1em" aria-hidden="true" />
        </Button>
      }
    />
  );
}
