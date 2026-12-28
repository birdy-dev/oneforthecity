import { UserRound } from "lucide-react";

export function CrewMemberCount({ count }: { count: number }) {
  return (
    <span className="flex shrink-0 items-center gap-1 text-xs text-slate-600 tabular-nums">
      <UserRound size={14} aria-hidden="true" />
      {count}
      <span className="sr-only">{count === 1 ? " member" : " members"}</span>
    </span>
  );
}
