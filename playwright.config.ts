import { defineConfig } from "@playwright/test";

const appPort = 5178;
const smtpPort = 1027;
const maildevPort = 1082;
const host = "127.0.0.1";
const baseURL = `http://${host}:${appPort}`;
const databasePath = ".wrangler/e2e";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 60_000,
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
        "pnpm build",
        `pnpm db:migrate:local --persist-to ${databasePath}`,
        `pnpm wrangler dev --local --infer-origin-from-routes=false --config dist/server/wrangler.json --ip ${host} --port ${appPort} --inspector-port 0 --persist-to ${databasePath} --var BETTER_AUTH_URL:${baseURL} --var BETTER_AUTH_SECRET:playwright-local-test-secret-2027 --var SMTP_URL:smtp://${host}:${smtpPort}`,
      ].join(" && "),
      url: `${baseURL}/2027`,
      timeout: 120_000,
    },
  ],
});
