import { sendEmail } from "../src/lib/email/email.server";

process.env.NODE_ENV = "development";

await sendEmail({
  to: "captain@example.test",
  email: {
    template: "crew-registration-confirmation",
    args: { crewName: "River City Crew", division: "Breaking" },
  },
});

console.log("Test email sent to the local MailDev inbox at http://127.0.0.1:1081.");
