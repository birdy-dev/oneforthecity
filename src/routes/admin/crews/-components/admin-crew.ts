import type { getAdminCrewFn } from "@/src/features/crew/admin-crews/get-admin-crew.fn";
import type { listAdminCrewsFn } from "@/src/features/crew/admin-crews/list-admin-crews.fn";
import type { listCrewManagersFn } from "@/src/features/crew/admin-crews/list-crew-managers.fn";

export type AdminCrew = Awaited<ReturnType<typeof listAdminCrewsFn>>[number];
export type AdminCrewDetails = NonNullable<Awaited<ReturnType<typeof getAdminCrewFn>>>;
export type CrewManager = Awaited<ReturnType<typeof listCrewManagersFn>>[number];

export function isRegistered({ status, categories }: Pick<AdminCrew, "status" | "categories">) {
  return status === "submitted" && categories.length > 0;
}
