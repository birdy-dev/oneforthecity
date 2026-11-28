import { afterEach, expect, it, vi } from "vite-plus/test";

import { sendEmail } from "./email.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  { dev: true, recipient: "delivered@resend.dev" },
  { dev: false, recipient: "captain@example.com" },
])("sends to $recipient when DEV is $dev", async ({ dev, recipient }) => {
  vi.stubEnv("DEV", dev);
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.stubEnv("EMAIL_FROM", "registration@example.com");
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ id: "test-email" }));
  vi.stubGlobal("fetch", fetchMock);

  await sendEmail({
    to: "captain@example.com",
    email: {
      template: "crew-registration-confirmation",
      args: { crewName: "River City Crew", division: "Breaking" },
    },
  });

  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(await new Request(url, request).json()).toMatchObject({ to: [recipient] });
});
