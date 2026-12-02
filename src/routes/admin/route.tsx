import { createFileRoute, redirect } from "@tanstack/react-router";

import { adminAuthMiddleware } from "@/src/lib/auth/admin-auth-middleware";
import { getAdminAccessFn } from "@/src/lib/auth/get-admin-access.fn";
import { AdminLayout } from "@/src/routes/admin/-components/admin-layout";

export const Route = createFileRoute("/admin")({
  server: { middleware: [adminAuthMiddleware] },
  beforeLoad: async () => {
    if (typeof window !== "undefined" && !(await getAdminAccessFn())) {
      throw redirect({ to: "/admin/sign-in", reloadDocument: true });
    }
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: AdminLayout,
});
