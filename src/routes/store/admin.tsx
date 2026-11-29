import { createFileRoute } from "@tanstack/react-router";

import { getAdminDashboard } from "@/src/features/store/admin/admin.functions";
import { StoreAdminPage } from "@/src/features/store/admin/store-admin-page";

export const Route = createFileRoute("/store/admin")({
  loader: async () => getAdminDashboard({ data: { searchEmail: "" } }),
  component: StoreAdminRoute,
});

function StoreAdminRoute() {
  return <StoreAdminPage initialData={Route.useLoaderData()} />;
}
