import { afterEach, expect, it, vi } from "vite-plus/test";

import { sendEmail } from "./email.server";

const smtp = vi.hoisted(() => {
  const sendMail = vi.fn();
  return { sendMail, createTransport: vi.fn(() => ({ sendMail })) };
});
vi.mock("nodemailer", () => ({ createTransport: smtp.createTransport }));

const email = {
  template: "crew-registration-confirmation",
  args: { crewName: "River City Crew", division: "Breaking" },
} as const;
const to = "captain@example.com";

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("sends through local SMTP without Resend credentials in development", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MAILDEV_SMTP_PORT", "2026");
  vi.stubEnv("RESEND_API_KEY", undefined);
  vi.stubEnv("EMAIL_FROM", undefined);
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);

  await sendEmail({ to, email });

  expect(smtp.createTransport).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ host: "127.0.0.1", port: 2026 }),
  );
  expect(smtp.sendMail).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      to,
      subject: "Crew registration confirmed for River City Crew",
      html: expect.stringContaining("River City Crew"),
      text: expect.stringContaining("River City Crew"),
    }),
  );
  expect(fetchMock).not.toHaveBeenCalled();
});

it("sends to the requested recipient through Resend in production", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.stubEnv("EMAIL_FROM", "registration@example.com");
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ id: "test-email" }));
  vi.stubGlobal("fetch", fetchMock);

  await sendEmail({ to, email });

  expect(smtp.sendMail).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(await new Request(url, request).json()).toMatchObject({ to: [to] });
});
