import { cn } from "cn";
import { Check, ChevronRight, Info, Lock, Plus } from "lucide-react";

import { Card, CardBody, CardHeader } from "@/src/components/blocks/card";
import { Badge, badgeStyles } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { HelpPopover } from "@/src/components/ui/help-popover";
import { InstagramLink } from "@/src/components/ui/instagram/instagram-link";
import { isCrewSizeEligible, maxCrewMembers } from "@/src/features/crew/crew-limits";
import { CrewMemberDialog } from "@/src/features/crew/manage-crews/crew-member-dialog";
import type {
  CrewMember,
  CrewMemberActions,
} from "@/src/features/crew/manage-crews/crew-member-dialog";
import { CrewPhoto } from "@/src/features/crew/manage-crews/crew-photo";
import { CrewSizePopover } from "@/src/features/crew/manage-crews/crew-size-popover";

export function CrewLineup({
  members,
  photos,
  actions,
  status,
}: {
  members: CrewMember[];
  photos?: { crewId: string; readOnly?: boolean };
  actions?: CrewMemberActions;
  status?: "draft" | "submitted";
}) {
  return (
    <Card>
      <CardHeader className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <div className="flex min-h-6 items-center gap-2">
            <h2 className="text-sm font-medium text-slate-900">Crew lineup</h2>
            {status === "draft" && (
              <HelpPopover
                label="Locking a draft lineup"
                trigger={
                  <Button
                    variant="ghost"
                    size="sm"
                    className={badgeStyles(
                      "muted",
                      "min-h-6 gap-1.5 bg-amber-50 text-amber-900 hover:bg-amber-100",
                    )}
                  >
                    <span className="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                    Draft
                  </Button>
                }
              >
                You can edit your lineup until you register your crew.
              </HelpPopover>
            )}
          </div>
          {members.length > 0 && <MemberCountBadge count={members.length} />}
        </div>
        {status === "submitted" && (
          <HelpPopover
            label="Editing a locked lineup"
            trigger={
              <Button variant="ghost" size="sm" className={badgeStyles("ghost", "min-h-6")}>
                <Lock size="1em" aria-hidden="true" />
                Lineup locked
              </Button>
            }
          >
            You can still change photos. To edit member details, withdraw your registration first.
          </HelpPopover>
        )}
        {actions && (
          <CrewMemberDialog
            actions={actions}
            trigger={
              <Button
                variant="ghost"
                size="sm"
                className="-my-1 -mr-2 px-2 max-[360px]:gap-1"
                disabled={members.length >= maxCrewMembers}
              >
                <Plus size="1em" aria-hidden="true" />
                Add member
              </Button>
            }
          />
        )}
      </CardHeader>
      <CardBody className={members.length ? "py-2" : "py-3"}>
        {photos && members.length > 0 && (
          <p className="pt-1 pb-2 text-sm text-slate-600">
            Only the crew manager and event staff can view member photos.
          </p>
        )}
        {members.length === 0 ? (
          <p className="text-sm text-slate-600">No crew members yet.</p>
        ) : (
          <ul>
            {members.map((member) => {
              const { id, firstName, lastName, alias, instagram, under16 } = member;
              const name = alias
                ? `${firstName} (${alias}) ${lastName}`
                : `${firstName} ${lastName}`;

              return (
                <li key={id} className="flex items-center gap-3 py-1">
                  {photos && (
                    <CrewPhoto
                      crewId={photos.crewId}
                      memberId={id}
                      name={name}
                      photoUpdatedAt={member.photoUpdatedAt}
                      readOnly={photos.readOnly}
                    />
                  )}
                  <div
                    className={cn(
                      "relative -mx-2 flex min-h-11 min-w-0 flex-1 items-center rounded-md px-2 py-2.5",
                      actions && "pr-10 hover:bg-ui-muted/60",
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
                      <InstagramLink handle={instagram} className="relative z-10 min-w-0" />
                      {under16 && <Badge>Under 16</Badge>}
                    </div>
                    {actions && (
                      <CrewMemberDialog
                        actions={actions}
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
      </CardBody>
    </Card>
  );
}

function MemberCountBadge({ count }: { count: number }) {
  const label = `${count}/${maxCrewMembers} members`;
  if (isCrewSizeEligible(count)) {
    return (
      <Badge className="tabular-nums">
        {label}
        <Check size="1em" className="text-emerald-700" aria-hidden="true" />
        <span className="sr-only">Crew size requirement met</span>
      </Badge>
    );
  }

  return (
    <CrewSizePopover
      trigger={
        <Button
          variant="ghost"
          size="sm"
          className={badgeStyles("muted", "min-h-6 tabular-nums hover:bg-slate-200")}
        >
          {label}
          <Info size="1em" aria-hidden="true" />
        </Button>
      }
    />
  );
}
