import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";

import { Button } from "@/src/components/button";
import { Container } from "@/src/components/container";
import { authClient } from "@/src/features/crew/auth-client";
import { createCrewFn } from "@/src/features/crew/create-crew.fn";
import { Field } from "@/src/features/crew/crew-fields";
import {
  crewCodeInput,
  crewNameInput,
  managerEmailInput,
  managerNameInput,
} from "@/src/features/crew/crew-validation";
import { listCrewFn } from "@/src/features/crew/list-crew.fn";
import { requestCrewCodeFn } from "@/src/features/crew/request-crew-code.fn";
import { verifyCrewCodeFn } from "@/src/features/crew/verify-crew-code.fn";

export const Route = createFileRoute("/onboard")({
  validateSearch: (search): { crew?: string; signIn?: boolean } => ({
    crew: typeof search.crew === "string" ? search.crew : undefined,
    signIn: search.signIn === true ? true : undefined,
  }),
  head: () => ({ meta: [{ title: "Crew onboarding | One for the City" }] }),
  component: Onboard,
});

function Onboard() {
  const { crew: requestedCrew, signIn: requestedList } = Route.useSearch();
  const navigate = useNavigate();
  const { data: session, isPending, error: sessionError, refetch } = authClient.useSession();
  const manager = session?.user.emailVerified ? session.user : undefined;
  const [mode, setMode] = useState<"register" | "sign-in" | "verify">(
    requestedCrew || requestedList ? "sign-in" : "register",
  );
  const [verificationEmail, setVerificationEmail] = useState("");
  const [registration, setRegistration] = useState<{ name: string; managerName: string }>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  function changeMode(next: typeof mode) {
    setMode(next);
    setError("");
    setNotice("");
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function openCrew(slug: string) {
    await navigate({ to: "/crews/$crewSlug", params: { crewSlug: slug } });
  }

  async function sendCode(address: string) {
    const result = await requestCrewCodeFn({ data: { email: address } });
    if (!result.ok) {
      setError("Could not request a code. Try again shortly.");
      return false;
    }
    setMode("verify");
    setNotice(
      "Check your inbox for your six-digit code. If you already requested one, use your current code.",
    );
    return true;
  }

  const signInForm = useForm({
    defaultValues: { email: "" },
    validators: { onSubmit: z.object({ email: managerEmailInput }) },
    onSubmit: ({ value }) =>
      run(async () => {
        const address = managerEmailInput.parse(value.email);
        setRegistration(undefined);
        setVerificationEmail(address);
        await sendCode(address);
      }),
  });

  const registerForm = useForm({
    defaultValues: { name: "", managerName: "", email: "" },
    onSubmit: ({ value, formApi }) =>
      run(async () => {
        if (manager) {
          const result = await createCrewFn({ data: { name: value.name } });
          if (!result.ok) {
            setError(result.message || "Could not create your crew. Please try again.");
            return;
          }
          formApi.reset();
          await openCrew(result.data.slug);
          return;
        }

        const address = managerEmailInput.parse(value.email);
        if (await sendCode(address)) {
          setVerificationEmail(address);
          setRegistration({ name: value.name, managerName: value.managerName });
        }
      }),
  });

  const verifyForm = useForm({
    defaultValues: { otp: "" },
    validators: {
      onSubmit: z.object({ otp: crewCodeInput }),
    },
    onSubmit: ({ value, formApi }) =>
      run(async () => {
        const result = await verifyCrewCodeFn({
          data: { email: verificationEmail, otp: value.otp, registration },
        });
        if (!result.ok) {
          if (result.code === "CREW_NAME_TAKEN" || result.code === "CREW_ACCOUNT_REQUIRED") {
            if (result.code === "CREW_ACCOUNT_REQUIRED") {
              registerForm.setFieldValue("email", verificationEmail);
            }
            formApi.reset();
            setMode("register");
          }
          setError(result.message || "That code could not be verified. Try again.");
          return;
        }
        formApi.reset();
        registerForm.reset();
        void refetch();
        const destination = result.data.slug ?? requestedCrew;
        if (destination) {
          await openCrew(destination);
          return;
        }
        if (!requestedList) {
          const result = await listCrewFn();
          if (result.status === "ready" && result.crews.length === 1) {
            await openCrew(result.crews[0].slug);
            return;
          }
        }
        await navigate({ to: "/crews" });
      }),
  });

  async function signOut() {
    await run(async () => {
      const { error } = await authClient.signOut();
      if (error) {
        setError("Could not sign out. Please try again.");
        return;
      }
      setVerificationEmail("");
      signInForm.reset();
      setRegistration(undefined);
      changeMode("sign-in");
    });
  }

  return (
    <main className="flex-auto py-12 sm:py-20">
      <Container className="max-w-lg space-y-6 text-slate-900">
        <Link className="text-sm font-medium text-blue-700 hover:underline" to="/2027">
          Back to event
        </Link>
        <h1 className="font-display text-5xl font-semibold tracking-tighter text-blue-600">
          {manager || mode === "register"
            ? "Create a crew"
            : mode === "verify"
              ? "Verify your email"
              : "Crew sign-in"}
        </h1>

        {isPending ? (
          <output>Checking your sign-in status…</output>
        ) : sessionError ? (
          <div className="space-y-2">
            <p role="alert">Could not check your sign-in status.</p>
            <Button type="button" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <>
            {error && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {error}
              </p>
            )}
            {notice && (
              <output className="block text-sm font-medium text-blue-800">{notice}</output>
            )}

            {manager && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-slate-600">Signed in as {manager.email}</p>
                  <button
                    type="button"
                    className="font-medium text-blue-700 underline"
                    disabled={busy}
                    onClick={() => void signOut()}
                  >
                    Sign out
                  </button>
                </div>
                <Link className="inline-block font-medium text-blue-700 underline" to="/crews">
                  Your crews
                </Link>
              </>
            )}

            {manager || mode === "register" ? (
              <form
                className="space-y-4"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  void registerForm.handleSubmit();
                }}
              >
                <registerForm.Field
                  name="name"
                  validators={{ onBlur: crewNameInput, onSubmit: crewNameInput }}
                >
                  {(field) => <Field field={field} label="Crew name" maxLength={100} />}
                </registerForm.Field>
                {!manager && (
                  <>
                    <registerForm.Field
                      name="managerName"
                      validators={{ onSubmit: managerNameInput }}
                    >
                      {(field) => (
                        <Field
                          field={field}
                          label="Manager name"
                          maxLength={100}
                          autoComplete="name"
                        />
                      )}
                    </registerForm.Field>
                    <registerForm.Field name="email" validators={{ onSubmit: managerEmailInput }}>
                      {(field) => (
                        <Field
                          field={field}
                          label="Manager email"
                          type="email"
                          maxLength={254}
                          autoComplete="email"
                        />
                      )}
                    </registerForm.Field>
                  </>
                )}
                <Button type="submit" disabled={busy}>
                  {manager ? "Create crew" : "Continue"}
                </Button>
              </form>
            ) : mode === "sign-in" ? (
              <form
                className="space-y-4"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  void signInForm.handleSubmit();
                }}
              >
                <signInForm.Field name="email">
                  {(field) => (
                    <Field
                      field={field}
                      label="Manager email"
                      type="email"
                      maxLength={254}
                      autoComplete="email"
                    />
                  )}
                </signInForm.Field>
                <Button type="submit" disabled={busy}>
                  Email me a code
                </Button>
              </form>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-slate-600">Manager email: {verificationEmail}</p>
                <form
                  className="space-y-4"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    void verifyForm.handleSubmit();
                  }}
                >
                  <verifyForm.Field name="otp">
                    {(field) => (
                      <Field
                        field={field}
                        label="Six-digit code"
                        autoComplete="one-time-code"
                        inputMode="numeric"
                        maxLength={6}
                      />
                    )}
                  </verifyForm.Field>
                  <Button type="submit" disabled={busy}>
                    Verify code and sign in
                  </Button>
                </form>
                <button
                  type="button"
                  className="font-medium text-blue-700 underline"
                  disabled={busy}
                  onClick={() => void run(() => sendCode(verificationEmail))}
                >
                  Send a new code
                </button>
              </div>
            )}

            {!manager && mode !== "verify" && (
              <button
                type="button"
                className="font-medium text-blue-700 underline"
                disabled={busy}
                onClick={() => changeMode(mode === "register" ? "sign-in" : "register")}
              >
                {mode === "register" ? "Already manage a crew? Sign in" : "Create your first crew"}
              </button>
            )}
          </>
        )}
      </Container>
    </main>
  );
}
