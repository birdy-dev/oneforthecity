import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

import { hasAdminAccess } from "@/src/lib/auth/admin-auth.server";

export const getAdminAccessFn = createServerFn({ method: "GET" }).handler(() => {
  setResponseHeader("Cache-Control", "private, no-store");
  return hasAdminAccess();
});
