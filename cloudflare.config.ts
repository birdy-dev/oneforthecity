import { bindings, defineConfig } from "cf/config";

export default defineConfig(({ isPreview, mode }) => {
  const isLocalDevelopment = !isPreview && mode === "development";
  const e2eUrl = isLocalDevelopment ? process.env.OFTC_E2E_URL : undefined;
  const previewDatabaseId = process.env.PREVIEW_D1_DATABASE_ID;
  const previewUrl = process.env.PREVIEW_URL;

  if (isPreview && (!previewDatabaseId || !previewUrl)) {
    throw new Error("Preview builds require PREVIEW_D1_DATABASE_ID and PREVIEW_URL.");
  }

  const previewStripeKey = process.env.VITE_STRIPE_PUBLISHABLE_KEY ?? "";
  if (isPreview && previewStripeKey && !previewStripeKey.startsWith("pk_test_")) {
    throw new Error("Previews require a Stripe test publishable key.");
  }

  return {
    worker: {
      name: "oneforthecity",
      entrypoint: "./src/server.ts",
      compatibilityDate: "2026-02-19",
      compatibilityFlags: ["nodejs_compat"],
      workersDev: false,
      previewUrls: true,
      observability: { logs: { enabled: true } },
      ...(isPreview || e2eUrl ? {} : { domains: ["oneforthecity.com"] }),
      env: {
        CREW_PHOTOS: bindings.r2({
          name: isLocalDevelopment
            ? "oneforthecity-photos-dev"
            : isPreview
              ? "oneforthecity-photos-preview"
              : "oneforthecity-photos",
        }),
        IMAGES: bindings.images(),
        DB: bindings.d1(
          isPreview
            ? { name: "oneforthecity-preview", id: previewDatabaseId }
            : { name: "oneforthecity", id: "65973bf8-3591-4972-94c9-4d071ed5c43b" },
        ),
        VITE_STRIPE_PUBLISHABLE_KEY: bindings.text(
          e2eUrl
            ? ""
            : isPreview
              ? previewStripeKey
              : "pk_live_51QpDSDJQN4XeeFbTV8d4bmZtIcoRBLx4rVMBh9opgje47bGdIQhmGFtPxtBZPW1epLKIDUGpo27544HhEE9siEdJ002fEMrDVL",
        ),
        ...(isPreview && previewUrl ? { BETTER_AUTH_URL: bindings.text(previewUrl) } : {}),
        ...(isLocalDevelopment && !e2eUrl
          ? {
              ADMIN_USERNAME: bindings.secret(),
              ADMIN_PASSWORD: bindings.secret(),
              BETTER_AUTH_URL: bindings.secret(),
              BETTER_AUTH_SECRET: bindings.secret(),
              SMTP_URL: bindings.secret(),
            }
          : {}),
        ...(e2eUrl
          ? {
              ADMIN_USERNAME: bindings.text(process.env.OFTC_E2E_ADMIN_USERNAME ?? ""),
              ADMIN_PASSWORD: bindings.text(process.env.OFTC_E2E_ADMIN_PASSWORD ?? ""),
              BETTER_AUTH_URL: bindings.text(e2eUrl),
              BETTER_AUTH_SECRET: bindings.text("playwright-local-test-secret-2027"),
              SMTP_URL: bindings.text(process.env.OFTC_E2E_SMTP_URL ?? ""),
            }
          : {}),
      },
    },
  };
});
