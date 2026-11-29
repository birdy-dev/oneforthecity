import { useForm } from "@tanstack/react-form";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";

import { Container } from "@/src/components/blocks/container";
import { Button, ButtonLink } from "@/src/components/ui/button";
import { FormError } from "@/src/components/ui/form-error";
import { Field } from "@/src/features/crew/crew-fields";
import {
  crewCodeInput,
  crewCodeResendCooldownSeconds,
  crewNameInput,
  managerEmailInput,
  managerNameInput,
} from "@/src/features/crew/crew-validation";
import { listCrewFn } from "@/src/features/crew/manage-crews/list-crew.fn";
import { requestCrewCodeFn } from "@/src/features/crew/verify-manager-email/request-crew-code.fn";
import { verifyCrewCodeFn } from "@/src/features/crew/verify-manager-email/verify-crew-code.fn";

export const Route = createFileRoute("/onboard")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  validateSearch: (search): { crew?: string; signIn?: boolean } => ({
    crew: typeof search.crew === "string" ? search.crew : undefined,
    signIn: search.signIn === true ? true : undefined,
  }),
  beforeLoad: async ({ search, abortController }) => {
    const result = await listCrewFn({ signal: abortController.signal });
    if (result.status === "ready") {
      if (search.crew) {
        throw redirect({ to: "/crews/$crewSlug", params: { crewSlug: search.crew } });
      }
      throw redirect({ to: "/crews" });
    }
  },
  head: () => ({ meta: [{ title: "Crew onboarding | One for the City" }] }),
  component: Onboard,
});

function CrewQuestion({ question, children }: { question: string; children: string }) {
  return (
    <details name="crew-registration-faq" className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-3 font-medium text-slate-900 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
        {question}
        <span aria-hidden="true" className="shrink-0 text-blue-700">
          <Plus size={16} className="group-open:hidden" />
          <Minus size={16} className="hidden group-open:block" />
        </span>
      </summary>
      <p className="pb-3 text-slate-600">{children}</p>
    </details>
  );
}

function Onboard() {
  const { crew: requestedCrew, signIn: requestedList } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"register" | "sign-in" | "verify">(
    requestedCrew || requestedList ? "sign-in" : "register",
  );
  const [verificationEmail, setVerificationEmail] = useState("");
  const [registration, setRegistration] = useState<{ name: string; managerName: string }>();
  const [error, setError] = useState("");
  const [missingAccount, setMissingAccount] = useState<{ email: string; message: string }>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [codeRequestCount, setCodeRequestCount] = useState(0);
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (mode !== "verify" || codeRequestCount === 0) return;

    const resendAvailableAt = Date.now() + crewCodeResendCooldownSeconds * 1000;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendAvailableAt - Date.now()) / 1000));
      setResendSeconds(remaining);
      if (remaining === 0) window.clearInterval(timer);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [mode, codeRequestCount]);

  function changeMode(next: typeof mode) {
    setMode(next);
    setError("");
    setMissingAccount(undefined);
    setNotice("");
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    setMissingAccount(undefined);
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

  async function sendCode(address: string, purpose: "sign-in" | "register") {
    const result = await requestCrewCodeFn({ data: { email: address, purpose } });
    if (!result.ok) {
      if (result.code === "CREW_ACCOUNT_REQUIRED") {
        showMissingAccount(address, result.message);
      } else {
        setError("Could not request a code. Try again shortly.");
      }
      return false;
    }
    setCodeRequestCount((count) => count + 1);
    setResendSeconds(crewCodeResendCooldownSeconds);
    setMode("verify");
    setNotice(
      "Check your inbox for your six-digit code. If you already requested one, use your current code.",
    );
    return true;
  }

  const signInForm = useForm({
    defaultValues: { email: "" },
    onSubmit: ({ value }) =>
      run(async () => {
        const address = managerEmailInput.parse(value.email);
        setRegistration(undefined);
        setVerificationEmail(address);
        await sendCode(address, "sign-in");
      }),
  });

  function showMissingAccount(email: string, message?: string) {
    setMode("sign-in");
    setMissingAccount({ email, message: message || "No crew account exists for this email." });
  }

  const registerForm = useForm({
    defaultValues: { name: "", managerName: "", email: "" },
    onSubmit: ({ value }) =>
      run(async () => {
        const address = managerEmailInput.parse(value.email);
        if (await sendCode(address, "register")) {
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
          if (result.code === "CREW_NAME_TAKEN") {
            formApi.reset();
            setMode("register");
          }
          if (result.code === "CREW_ACCOUNT_REQUIRED") {
            formApi.reset();
            showMissingAccount(verificationEmail, result.message);
            return;
          }
          setError(result.message || "That code could not be verified. Try again.");
          return;
        }
        formApi.reset();
        registerForm.reset();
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

  return (
    <main className="flex-auto py-12 sm:py-20">
      <Container className="max-w-md space-y-6 text-slate-900">
        <ButtonLink className="gap-1 rounded-full shadow-xs" size="sm" to="/2027">
          <ArrowLeft size={14} aria-hidden="true" />
          Back to event
        </ButtonLink>
        <h1 className="font-display text-5xl font-semibold tracking-tighter text-blue-600">
          {mode === "register"
            ? "Register for Vol. 7"
            : mode === "verify"
              ? "Verify your email"
              : "Crew manager login"}
        </h1>

        <FormError message={error} className="font-medium" />
        {notice && <output className="block text-sm font-medium text-blue-800">{notice}</output>}

        {mode === "register" ? (
          <form
            className="space-y-5"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void registerForm.handleSubmit();
            }}
          >
            <div className="space-y-4">
              <registerForm.Field name="managerName" validators={{ onSubmit: managerNameInput }}>
                {(field) => (
                  <Field field={field} label="Manager name" maxLength={100} autoComplete="name" />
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
              <registerForm.Field
                name="name"
                validators={{ onBlur: crewNameInput, onSubmit: crewNameInput }}
              >
                {(field) => <Field field={field} label="Crew name" maxLength={100} />}
              </registerForm.Field>
            </div>
            <div className="space-y-2">
              <Button className="w-full" type="submit" disabled={busy}>
                Register
              </Button>
              <Button
                className="w-full"
                variant="ghost"
                disabled={busy}
                onClick={() => changeMode("sign-in")}
              >
                Already managing a crew? Log in
              </Button>
            </div>
            <div className="mx-auto max-w-sm divide-y divide-slate-200 border-y border-slate-200 text-sm">
              <CrewQuestion question="Who should register the crew?">
                Choose one person to be your crew contact and register the crew. If your crew is
                already registered, its manager can log in with the email they used to register.
              </CrewQuestion>
              <CrewQuestion question="What's a crew manager?">
                A crew manager updates the crew's information and is the primary contact for One for
                the City staff. The manager must be over 18 and can be a crew member, parent,
                teacher, or guardian.
              </CrewQuestion>
            </div>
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
            <p className="text-sm text-slate-700">
              Use the manager email you registered your crew with.
            </p>
            <signInForm.Field
              name="email"
              validators={{ onSubmit: managerEmailInput }}
              listeners={{ onChange: () => setMissingAccount(undefined) }}
            >
              {(field) => (
                <Field
                  field={field}
                  errorMessage={
                    missingAccount &&
                    managerEmailInput.safeParse(field.state.value).data === missingAccount.email
                      ? missingAccount.message
                      : undefined
                  }
                  label="Manager email"
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                />
              )}
            </signInForm.Field>
            <div className="space-y-2">
              <Button className="w-full" type="submit" disabled={busy}>
                Email me a code to log in
              </Button>
              <Button
                className="w-full"
                variant="ghost"
                disabled={busy}
                onClick={() => changeMode("register")}
              >
                Register as manager
              </Button>
            </div>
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
              <Button className="w-full" type="submit" disabled={busy}>
                {registration ? "Verify code and register" : "Verify code and log in"}
              </Button>
            </form>
            <Button
              variant="ghost"
              disabled={busy || resendSeconds > 0}
              onClick={() =>
                void run(() => sendCode(verificationEmail, registration ? "register" : "sign-in"))
              }
            >
              {resendSeconds > 0 ? `Send a new code in ${resendSeconds}s` : "Send a new code"}
            </Button>
          </div>
        )}
      </Container>
    </main>
  );
}
