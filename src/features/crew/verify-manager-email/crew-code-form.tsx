import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";

import { Button } from "@/src/components/ui/button";
import { FormError } from "@/src/components/ui/form-error";
import { CrewCodeField, CrewManagerEmailField } from "@/src/features/crew/crew-fields";
import { crewCodeInput, crewCodeResendCooldownSeconds } from "@/src/features/crew/crew-validation";
import { requestCrewCodeFn } from "@/src/features/crew/verify-manager-email/request-crew-code.fn";
import { useAuthRequest } from "@/src/features/crew/verify-manager-email/use-auth-request";
import { verifyCrewCodeFn } from "@/src/features/crew/verify-manager-email/verify-crew-code.fn";
import { trackCrew } from "@/src/lib/analytics";
import { crewEvents } from "@/src/lib/analytics-constants";
import { authClient } from "@/src/lib/auth/auth-client";

export function CrewCodeForm({
  email,
  crewId,
  registration,
  onChangeEmail,
  onRegistrationConflict,
}: {
  email: string;
  crewId?: string;
  registration?: { name: string; managerName: string };
  onChangeEmail?: () => void;
  onRegistrationConflict?: (
    code: "CREW_ACCOUNT_EXISTS" | "CREW_NAME_TAKEN",
    message: string,
  ) => void;
}) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const { busy, run } = useAuthRequest();
  const [resendSeconds, setResendSeconds] = useState(crewCodeResendCooldownSeconds);
  const [resendAvailableAt, setResendAvailableAt] = useState(
    () => Date.now() + crewCodeResendCooldownSeconds * 1000,
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendAvailableAt - Date.now()) / 1000));
      setResendSeconds(remaining);
      if (remaining === 0) window.clearInterval(timer);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [resendAvailableAt]);

  function runRequest(action: (isActive: () => boolean) => Promise<void>) {
    return run(async (isActive) => {
      setError("");
      try {
        await action(isActive);
      } catch {
        if (isActive()) setError("Something went wrong. Please try again.");
      }
    });
  }

  async function resendCode(isActive: () => boolean) {
    const result = await requestCrewCodeFn({
      data: { email, purpose: registration ? "register" : "sign-in" },
    });
    if (!isActive()) return;
    if (!result.ok) {
      if (result.code === "CREW_ACCOUNT_EXISTS" && onRegistrationConflict) {
        onRegistrationConflict(
          result.code,
          result.message || "This email already has a crew manager account.",
        );
        return;
      }
      setError(result.message || "Could not request a code. Try again shortly.");
      return;
    }
    setResendSeconds(crewCodeResendCooldownSeconds);
    setResendAvailableAt(Date.now() + crewCodeResendCooldownSeconds * 1000);
  }

  const form = useForm({
    defaultValues: { otp: "" },
    validators: { onSubmit: z.object({ otp: crewCodeInput }) },
    onSubmit: ({ value }) =>
      runRequest(async (isActive) => {
        const result = await verifyCrewCodeFn({ data: { email, otp: value.otp, registration } });
        // The server function sets the session cookie outside the Better Auth client.
        if (result.ok) authClient.$store.notify("$sessionSignal");
        if (!isActive()) return;
        if (!result.ok) {
          if (
            onRegistrationConflict &&
            (result.code === "CREW_NAME_TAKEN" || result.code === "CREW_ACCOUNT_EXISTS")
          ) {
            onRegistrationConflict(
              result.code,
              result.message || "Could not complete registration.",
            );
            return;
          }
          setError(result.message || "That code could not be verified. Try again.");
          return;
        }
        if (result.data.slug) {
          if (registration) trackCrew(crewEvents.draftCreated);
          await navigate({ to: "/manager/crews/$slug", params: { slug: result.data.slug } });
          return;
        }
        if (crewId) {
          await navigate({ to: "/manager/crew/$id", params: { id: crewId }, replace: true });
          return;
        }
        await navigate({ to: "/manager" });
      }),
  });

  return (
    <form
      aria-busy={busy}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <fieldset className="min-w-0 space-y-4" disabled={busy}>
        <FormError message={error} className="font-medium" />
        <CrewManagerEmailField email={email} disabled={busy} onChangeEmail={onChangeEmail} />
        <form.Field name="otp">
          {(field) => <CrewCodeField field={field} disabled={busy} />}
        </form.Field>
        <Button className="w-full" type="submit">
          {registration ? "Verify code and register" : "Sign in"}
        </Button>
        <Button
          variant="ghost"
          className="w-full"
          disabled={resendSeconds > 0}
          onClick={() => void runRequest(resendCode)}
        >
          Send a new code{resendSeconds > 0 && ` (${resendSeconds}s)`}
        </Button>
      </fieldset>
    </form>
  );
}
