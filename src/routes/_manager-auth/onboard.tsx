import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useState } from "react";

import { Button, ButtonLink } from "@/src/components/ui/button";
import { FormError } from "@/src/components/ui/form-error";
import { CrewCategoryList } from "@/src/features/crew/crew-category-list";
import { Field } from "@/src/features/crew/crew-fields";
import {
  crewNameInput,
  managerEmailInput,
  managerNameInput,
} from "@/src/features/crew/crew-validation";
import { CrewCodeForm } from "@/src/features/crew/verify-manager-email/crew-code-form";
import { requestCrewCodeFn } from "@/src/features/crew/verify-manager-email/request-crew-code.fn";
import { useAuthRequest } from "@/src/features/crew/verify-manager-email/use-auth-request";
import { AuthTitle } from "@/src/routes/_manager-auth/-components/auth-title";

export const Route = createFileRoute("/_manager-auth/onboard")({
  head: () => ({ meta: [{ title: "Crew onboarding | One for the City" }] }),
  component: Onboard,
});

function Onboard() {
  const hydrated = useHydrated();
  const [verification, setVerification] = useState<{
    email: string;
    registration: { name: string; managerName: string };
  }>();
  const [error, setError] = useState("");
  const [registeredEmail, setRegisteredEmail] = useState<string>();
  const { busy, run } = useAuthRequest();

  function isRegisteredEmail(value: string) {
    return (
      registeredEmail !== undefined && managerEmailInput.safeParse(value).data === registeredEmail
    );
  }

  const form = useForm({
    defaultValues: { email: "", name: "", managerName: "" },
    onSubmit: ({ value }) =>
      run(async (isActive) => {
        const { email, ...registration } = value;
        const address = managerEmailInput.parse(email);
        if (address === registeredEmail) return;

        setError("");
        try {
          const result = await requestCrewCodeFn({ data: { email: address, purpose: "register" } });
          if (!isActive()) return;
          if (result.ok) {
            setVerification({ email: address, registration });
          } else if (result.code === "CREW_ACCOUNT_EXISTS") {
            setRegisteredEmail(address);
          } else {
            setError(result.message || "Could not request a code. Try again shortly.");
          }
        } catch {
          if (isActive()) setError("Could not request a code. Try again shortly.");
        }
      }),
  });

  return (
    <>
      <AuthTitle>{verification ? "Verify your email" : "Register for Vol. 7"}</AuthTitle>

      {verification ? (
        <CrewCodeForm
          {...verification}
          onChangeEmail={() => setVerification(undefined)}
          onRegistrationConflict={(code, message) => {
            setVerification(undefined);
            if (code === "CREW_ACCOUNT_EXISTS") {
              setRegisteredEmail(verification.email);
            } else {
              setError(message);
            }
          }}
        />
      ) : (
        <form
          aria-busy={busy}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <fieldset className="min-w-0 space-y-5" disabled={!hydrated || busy}>
            <div className="space-y-2">
              <h2 className="text-base font-medium">Battle categories</h2>
              <CrewCategoryList />
              <p className="text-sm text-slate-600">
                Choose your categories after building your crew lineup.
              </p>
            </div>
            <FormError message={error} />
            <div className="space-y-4">
              <form.Field name="email" validators={{ onSubmit: managerEmailInput }}>
                {(field) => (
                  <Field
                    field={field}
                    label="Crew manager email"
                    errorMessage={
                      isRegisteredEmail(field.state.value) ? (
                        <>
                          This email already has a crew manager account.{" "}
                          <Link className="underline" to="/signin" disabled={busy}>
                            Sign in to continue.
                          </Link>
                        </>
                      ) : undefined
                    }
                    type="email"
                    maxLength={254}
                    autoComplete="email"
                  />
                )}
              </form.Field>
              <form.Field name="managerName" validators={{ onSubmit: managerNameInput }}>
                {(field) => (
                  <Field
                    field={field}
                    label="Crew manager name"
                    maxLength={100}
                    autoComplete="name"
                  />
                )}
              </form.Field>
              <form.Field
                name="name"
                validators={{ onBlur: crewNameInput, onSubmit: crewNameInput }}
              >
                {(field) => <Field field={field} label="Crew name" maxLength={100} />}
              </form.Field>
            </div>
            <div className="space-y-2">
              <form.Subscribe selector={(state) => isRegisteredEmail(state.values.email)}>
                {(emailInUse) => (
                  <Button className="w-full" type="submit" disabled={emailInUse}>
                    Register
                  </Button>
                )}
              </form.Subscribe>
              <ButtonLink className="w-full" variant="ghost" to="/signin" disabled={busy}>
                Already managing a crew? Sign in
              </ButtonLink>
            </div>
          </fieldset>
        </form>
      )}
    </>
  );
}
