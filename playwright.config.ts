import { defineConfig } from "@playwright/test";

const appPort = 5178;
const smtpPort = 1027;
const maildevPort = 1082;
const host = "127.0.0.1";
const baseURL = `http://${host}:${appPort}`;
const databasePath = ".cloudflare/e2e";
const adminUsername = "staff_admin";
const adminPassword = "playwright-local-admin-password";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 60_000,
  metadata: { adminUsername, adminPassword },
  use: { baseURL, trace: "retain-on-failure" },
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
