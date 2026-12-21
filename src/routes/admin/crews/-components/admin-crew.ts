import type { listAdminCrewsFn } from "@/src/features/crew/admin-crews/list-admin-crews.fn";
import { crewSlugForName } from "@/src/features/crew/crew-validation";

export type AdminCrewMember = {
  id: string;
  firstName: string;
  lastName: string;
  alias: string | null;
  instagram: string | null;
  under16: boolean;
};

// `preview` marks crews that exist only in the browser until the admin backend lands.
// `members` is loaded on demand: the list query returns only `memberCount`.
export type AdminCrew = Awaited<ReturnType<typeof listAdminCrewsFn>>[number] & {
  preview?: boolean;
  members?: AdminCrewMember[];
};

export function memberDisplayName({ firstName, lastName, alias }: AdminCrewMember) {
  return alias ? `${firstName} (${alias}) ${lastName}` : `${firstName} ${lastName}`;
}

export function isRegistered({ status, categories }: AdminCrew) {
  return status === "submitted" && categories.length > 0;
}

export function uniqueCrewSlug(name: string, crews: AdminCrew[]) {
  const taken = new Set(crews.map(({ slug }) => slug));
  const base = crewSlugForName(name) || "crew";
  let slug = base;
  for (let suffix = 2; taken.has(slug); suffix++) slug = `${base}-${suffix}`;
  return slug;
}

export function copyCrewName(name: string, crews: AdminCrew[]) {
  const names = new Set(crews.map((crew) => crew.name));
  let copyName = `${name} (copy)`;
  for (let suffix = 2; names.has(copyName); suffix++) copyName = `${name} (copy ${suffix})`;
  return copyName;
}

export function sortCrews(crews: AdminCrew[]) {
  return crews.toSorted((a, b) => a.name.localeCompare(b.name));
}
