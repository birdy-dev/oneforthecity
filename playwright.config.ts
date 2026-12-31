import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { resolve } from "node:path";

import { defineConfig } from "@playwright/test";

const appPort = 5178;
const smtpPort = 1027;
const maildevPort = 1082;
const host = "127.0.0.1";
const baseURL = `http://${host}:${appPort}`;
// Keep manager accounts and rate-limit counters isolated between runs.
const databasePath = `.cloudflare/e2e/${randomUUID()}`;
const runDirectory = resolve(databasePath);
process.once("exit", () => rmSync(runDirectory, { recursive: true, force: true }));

const adminUsername = "staff_admin";
const adminPassword = "playwright-local-admin-password";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 60_000,
  metadata: { adminUsername, adminPassword },
  use: {
    baseURL,
    trace: "retain-on-failure",
    // Keep synthetic registrations out of the shared PostHog project.
    launchOptions: { args: ["--host-resolver-rules=MAP *.posthog.com ~NOTFOUND"] },
  },
  webServer: [
    {
      name: "MailDev",
      command: `maildev --ip ${host} --smtp ${smtpPort} --web-ip ${host} --web ${maildevPort} --hide-extensions STARTTLS`,
      url: `http://${host}:${maildevPort}/api/email`,
    },
    {
      name: "App",
      command: [
        `pnpm db:migrate:local --persist-to ${databasePath}`,
        `pnpm dev:web --host ${host} --port ${appPort} --strictPort`,
      ].join(" && "),
      env: {
        OFTC_E2E_URL: baseURL,
        OFTC_E2E_DATABASE_PATH: databasePath,
        OFTC_E2E_SMTP_URL: `smtp://${host}:${smtpPort}`,
        OFTC_E2E_ADMIN_USERNAME: adminUsername,
        OFTC_E2E_ADMIN_PASSWORD: adminPassword,
      },
      url: `${baseURL}/2027`,
      timeout: 120_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
    },
  ],
});
