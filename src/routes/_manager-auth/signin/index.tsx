import { useForm } from "@tanstack/react-form";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { Button, ButtonLink } from "@/src/components/ui/button";
import { FormError } from "@/src/components/ui/form-error";
import { Field } from "@/src/features/crew/crew-fields";
import { managerEmailInput } from "@/src/features/crew/crew-validation";
import { requestCrewCodeFn } from "@/src/features/crew/verify-manager-email/request-crew-code.fn";
import { useAuthRequest } from "@/src/features/crew/verify-manager-email/use-auth-request";
import { AuthTitle } from "@/src/routes/_manager-auth/-components/auth-title";

export const Route = createFileRoute("/_manager-auth/signin/")({ component: SignInEmail });

function SignInEmail() {
  const navigate = Route.useNavigate();
  const { signIn } = Route.useRouteContext();
  const { busy, run } = useAuthRequest();
  const [rejectedEmail, setRejectedEmail] = useState<string>();
  const [error, setError] = useState("");

  function isRejectedEmail(value: string) {
    return rejectedEmail !== undefined && managerEmailInput.safeParse(value).data === rejectedEmail;
  }

  const form = useForm({
    defaultValues: { email: "" },
    onSubmit: ({ value }) =>
      run(async (isActive) => {
        const email = managerEmailInput.parse(value.email);
        if (email === rejectedEmail) return;

        setError("");
        try {
          const result = await requestCrewCodeFn({ data: { email, purpose: "sign-in" } });
          if (!isActive()) return;
          if (!result.ok) {
            if (result.code === "CREW_ACCOUNT_REQUIRED") {
              setRejectedEmail(email);
            } else {
              setError(result.message || "Could not request a code. Try again shortly.");
            }
            return;
          }
          signIn.setEmail(email);
          await navigate({ to: "/signin/verify", search: true });
        } catch {
          if (isActive()) setError("Could not request a code. Try again shortly.");
        }
      }),
  });

  return (
    <>
      <AuthTitle>Crew manager Sign in</AuthTitle>
      <form
        aria-busy={busy}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <fieldset className="min-w-0 space-y-4" disabled={busy}>
          <FormError message={error} />
          <form.Field name="email" validators={{ onSubmit: managerEmailInput }}>
            {(field) => (
              <Field
                field={field}
                label="Crew manager email"
                errorMessage={
                  isRejectedEmail(field.state.value)
                    ? "No crew manager account exists for this email."
                    : undefined
                }
                type="email"
                maxLength={254}
                autoComplete="email"
              />
            )}
          </form.Field>
          <div className="space-y-2">
            <form.Subscribe selector={(state) => isRejectedEmail(state.values.email)}>
              {(disabled) => (
                <Button className="w-full" type="submit" disabled={disabled}>
                  Continue
                </Button>
              )}
            </form.Subscribe>
            <p className="text-center text-sm">
              No account?{" "}
              <ButtonLink
                className="min-h-11 underline-offset-2"
                variant="link"
                to="/onboard"
                disabled={busy}
              >
                Register as a crew manager
              </ButtonLink>
            </p>
          </div>
        </fieldset>
      </form>
    </>
  );
}
