import { createFileRoute, redirect } from "@tanstack/react-router";

import { CrewCodeForm } from "@/src/features/crew/verify-manager-email/crew-code-form";
import { AuthTitle } from "@/src/routes/(auth)/_layout/-components/auth-title";

export const Route = createFileRoute("/(auth)/_layout/signin/verify")({
  beforeLoad: ({ context }) => {
    const email = context.signIn.getEmail();
    if (!email) throw redirect({ to: "/signin", replace: true });
    return { email };
  },
  onLeave: ({ context }) => context.signIn.setEmail(undefined),
  component: SignInCodePage,
});

function SignInCodePage() {
  const { email } = Route.useRouteContext();

  return (
    <>
      <AuthTitle>Sign in</AuthTitle>
      <CrewCodeForm email={email} />
    </>
  );
}
