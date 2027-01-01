import { isIP } from "node:net";
import { connect as connectTls } from "node:tls";

import { createTransport } from "nodemailer";
import { createElement, type ComponentProps, type ComponentType } from "react";
import { render, toPlainText } from "react-email";

import CrewConfirmation from "@/src/lib/email/crew-registration-confirmation";
import CrewNotification from "@/src/lib/email/crew-registration-notification";
import CrewSignIn from "@/src/lib/email/crew-sign-in";

const emailFrom = "One for the City <registration@oneforthecity.com>";
const smtpTimeout = 10_000;

const templates = {
  "crew-registration-confirmation": CrewConfirmation,
  "crew-registration-notification": CrewNotification,
  "crew-sign-in": CrewSignIn,
};

type TemplateArgs = {
  [Name in keyof typeof templates]: ComponentProps<(typeof templates)[Name]>;
};

const templateComponents: {
  [Name in keyof TemplateArgs]: ComponentType<TemplateArgs[Name]> & {
    getSubject: (args: TemplateArgs[Name]) => string;
  };
} = templates;

type Email<Name extends keyof TemplateArgs> = {
  [Key in Name]: { template: Key; args: TemplateArgs[Key] };
}[Name];

type SendEmailRequest<Name extends keyof TemplateArgs> = {
  to: string;
  email: Email<Name>;
};

export async function sendEmail<Name extends keyof TemplateArgs>({
  to,
  email,
}: SendEmailRequest<Name>): Promise<void> {
  const smtpUrl = URL.parse(process.env.SMTP_URL ?? "");
  if (!smtpUrl?.hostname || !["smtp:", "smtps:"].includes(smtpUrl.protocol)) {
    throw new Error("SMTP_URL must be a valid smtp:// or smtps:// URL.");
  }

  const host = smtpUrl.hostname.replace(/^\[|\]$/g, "");
  const secure = smtpUrl.protocol === "smtps:";
  const port = Number(smtpUrl.port || (secure ? 465 : 25));
  if (port === 0) {
    throw new Error("SMTP_URL must specify a valid SMTP port.");
  }
  const user = decodeURIComponent(smtpUrl.username);
  const pass = decodeURIComponent(smtpUrl.password);
  if (Boolean(user) !== Boolean(pass)) {
    throw new Error("SMTP_URL authentication requires both a username and a password.");
  }

  const isLoopback = ["127.0.0.1", "localhost", "::1"].includes(host.toLowerCase());
  const smtp = createTransport({
    host,
    port,
    secure,
    requireTLS: !secure && (!isLoopback || Boolean(user)),
    auth: user && pass ? { user, pass } : undefined,
    connectionTimeout: smtpTimeout,
    greetingTimeout: smtpTimeout,
    socketTimeout: smtpTimeout,
    // Use the runtime's hostname lookup for implicit TLS in Cloudflare Workers.
    getSocket: secure
      ? (_options, callback) => {
          const socket = connectTls(
            { host, port, servername: isIP(host) ? undefined : host },
            () => {
              clearTimeout(timeout);
              socket.off("error", onError);
              callback(null, { connection: socket, secured: true });
            },
          );
          const timeout = setTimeout(
            () => socket.destroy(new Error("SMTP TLS connection timed out.")),
            smtpTimeout,
          );
          const onError = (error: Error) => {
            clearTimeout(timeout);
            callback(error);
          };
          socket.once("error", onError);
        }
      : undefined,
  });
  const component = templateComponents[email.template];
  const subject = component.getSubject(email.args);
  const html = await render(
    createElement<TemplateArgs[Name]>(component, { ...email.args, key: email.template }),
  );
  await smtp.sendMail({ from: emailFrom, to, subject, html, text: toPlainText(html) });
}
