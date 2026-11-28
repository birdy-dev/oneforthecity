import { createFileRoute } from "@tanstack/react-router";

import { SuccessPage } from "@/src/features/store/success-page";

export const Route = createFileRoute("/store/success")({
  component: SuccessPage,
});
