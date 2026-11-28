import { MailDev } from "maildev";

const smtpUrl = URL.parse(process.env.SMTP_URL || "smtp://127.0.0.1:1026");
if (
  smtpUrl?.protocol !== "smtp:" ||
  !["127.0.0.1", "localhost"].includes(smtpUrl.hostname) ||
  !smtpUrl.port ||
  Number(smtpUrl.port) === 0
) {
  throw new Error("MailDev requires a local SMTP_URL with an explicit port.");
}

const webPort = Number(process.env.MAILDEV_WEB_PORT || 1081);
if (!Number.isInteger(webPort) || webPort < 1 || webPort > 65535) {
  throw new Error("MAILDEV_WEB_PORT must be a valid port.");
}

const maildev = new MailDev({
  ip: "127.0.0.1",
  smtp: Number(smtpUrl.port),
  webIp: "127.0.0.1",
  web: webPort,
  hideExtensions: ["STARTTLS"],
});
await maildev.start();
console.log(`MailDev SMTP: 127.0.0.1:${smtpUrl.port}`);
console.log(`MailDev inbox: http://127.0.0.1:${webPort}`);
