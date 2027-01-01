import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import CrewConfirmation from "@/src/lib/email/crew-registration-confirmation";
import { sendEmail } from "@/src/lib/email/email.server";

const smtp = vi.hoisted(() => {
  const sendMail = vi.fn();
  return { sendMail, createTransport: vi.fn(() => ({ sendMail })) };
});
vi.mock("nodemailer", () => ({ createTransport: smtp.createTransport }));

const email = {
  template: "crew-registration-confirmation",
  args: CrewConfirmation.PreviewProps,
} as const;
const to = "captain@example.com";
const from = "One for the City <registration@oneforthecity.com>";

beforeEach(() => {
  vi.stubEnv("SMTP_URL", "smtp://127.0.0.1:1026");
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

it("sends the rendered email through an unauthenticated SMTP server", async () => {
  await sendEmail({ to, email });

  const { html, text } = smtp.sendMail.mock.calls[0][0];
  for (const value of ["Breaking and Open Style", email.args.manageUrl, email.args.crewsUrl]) {
    expect(html).toContain(value);
    expect(text).toContain(value);
  }
  expect(smtp.createTransport).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      host: "127.0.0.1",
      port: 1026,
      secure: false,
      requireTLS: false,
      auth: undefined,
    }),
  );
  expect(smtp.sendMail).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      from,
      to,
      subject: "Crew registration confirmed for River City Crew",
      html: expect.stringContaining("River City Crew"),
      text: expect.stringContaining("River City Crew"),
    }),
  );
});

it("uses the configured authentication and TLS for Resend SMTP", async () => {
  vi.stubEnv("SMTP_URL", "smtps://resend:test%40key@smtp.resend.com");

  await sendEmail({ to, email });

  expect(smtp.createTransport).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      host: "smtp.resend.com",
      port: 465,
      secure: true,
      auth: { user: "resend", pass: "test@key" },
      getSocket: expect.any(Function),
    }),
  );
  expect(smtp.sendMail).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ from, to }));
});

it("requires TLS upgrades for remote smtp:// URLs", async () => {
  vi.stubEnv("SMTP_URL", "smtp://smtp.example.test:587");

  await sendEmail({ to, email });

  expect(smtp.createTransport).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ secure: false, requireTLS: true }),
  );
});

it("requires both SMTP credentials before attempting to send", async () => {
  vi.stubEnv("SMTP_URL", "smtps://resend@smtp.resend.com");

  await expect(sendEmail({ to, email })).rejects.toThrow("both a username and a password");
  expect(smtp.createTransport).not.toHaveBeenCalled();
});

it("links organizers directly to the admin crew page in HTML and plain text", async () => {
  await sendEmail({
    to: "contact@oneforthecity.com",
    email: {
      template: "crew-registration-notification",
      args: {
        adminUrl: "https://example.test/admin/crews/river-city",
        crewName: "River City",
        categories: ["breaking", "openstyle"],
      },
    },
  });
  const { subject, html, text } = smtp.sendMail.mock.calls[0][0];
  expect(subject).toBe("New crew registration - River City");
  for (const body of [html, text]) {
    expect(body).toMatch(/River City/i);
    expect(body).toContain("Breaking and Open Style");
    expect(body).toContain("https://example.test/admin/crews/river-city");
    expect(body).not.toContain("/manager/");
  }
});
