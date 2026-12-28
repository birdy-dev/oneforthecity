import { useRouter } from "@tanstack/react-router";

import type { CrewActionResult } from "@/src/features/crew/crew-action";

/** Runs a manager's save, then refreshes the page or explains an expired session. */
export function useManagerAction() {
  const router = useRouter();

  return async (
    request: Promise<CrewActionResult>,
    task: string,
    refreshOn: readonly number[] = [],
  ): Promise<CrewActionResult> => {
    const result = await request;
    if (result.ok || refreshOn.includes(result.status)) await router.invalidate({ sync: true });
    if (!result.ok && result.status === 401) {
      return { ...result, message: `Your session expired. Sign in again to ${task}.` };
    }
    return result;
  };
}
