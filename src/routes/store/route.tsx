import { createFileRoute } from "@tanstack/react-router";

import { getStoreEnabled } from "@/src/features/store/store-enabled.functions";
import { StoreLayout } from "@/src/features/store/store-layout";

export const Route = createFileRoute("/store")({
  loader: async () => getStoreEnabled(),
  component: StoreRoute,
});

function StoreRoute() {
  const { isStoreEnabled } = Route.useLoaderData();
  return <StoreLayout isStoreEnabled={isStoreEnabled} />;
}
