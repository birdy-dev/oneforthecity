import { createFileRoute } from "@tanstack/react-router";

import { handleStripeWebhook } from "@/src/features/store/orders/stripe-webhook.server";

export const Route = createFileRoute("/store/webhook/stripe")({
  server: {
    handlers: {
      POST: ({ request }) => handleStripeWebhook(request),
    },
  },
});
