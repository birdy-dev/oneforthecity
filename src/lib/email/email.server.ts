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
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error("Email delivery requires RESEND_API_KEY and EMAIL_FROM.");
  }

  const isDevelopment = import.meta.env?.DEV ?? process.env.NODE_ENV === "development";
  const recipient = isDevelopment ? "delivered@resend.dev" : to;
  const component = templateComponents[email.template];
  const subject = component.getSubject(email.args);
  const html = await render(
    createElement<TemplateArgs[Name]>(component, { ...email.args, key: email.template }),
  );
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [recipient], subject, html, text: toPlainText(html) }),
  });

  await response.body?.cancel();
  if (!response.ok) {
    throw new Error(`Resend rejected the email (HTTP ${response.status}).`);
  }
}
