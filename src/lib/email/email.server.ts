import { createElement, type ComponentProps, type ComponentType } from "react";
import { render, toPlainText } from "react-email";

import CrewConfirmation from "./crew-registration-confirmation";

const templates = {
  "crew-registration-confirmation": CrewConfirmation,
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
  const isDevelopment = import.meta.env?.DEV ?? process.env.NODE_ENV === "development";
  const component = templateComponents[email.template];
  const subject = component.getSubject(email.args);
  const html = await render(
    createElement<TemplateArgs[Name]>(component, { ...email.args, key: email.template }),
  );
  const text = toPlainText(html);

  if (isDevelopment) {
    const { createTransport } = await import("nodemailer");
    const smtp = createTransport({
      host: "127.0.0.1",
      port: Number(process.env.MAILDEV_SMTP_PORT || 1026),
      secure: false,
      ignoreTLS: true,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 5000,
    });
    await smtp.sendMail({
      from: "One for the City <registration@example.test>",
      to,
      subject,
      html,
      text,
    });
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error("Email delivery requires RESEND_API_KEY and EMAIL_FROM.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });

  await response.body?.cancel();
  if (!response.ok) {
    throw new Error(`Resend rejected the email (HTTP ${response.status}).`);
  }
}
