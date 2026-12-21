import { createFileRoute, redirect } from "@tanstack/react-router";

import { CrewCodeForm } from "@/src/features/crew/verify-manager-email/crew-code-form";
import { AuthTitle } from "@/src/routes/_manager-auth/-components/auth-title";

export const Route = createFileRoute("/_manager-auth/signin/verify")({
  beforeLoad: ({ context }) => {
    const email = context.signIn.getEmail();
    if (!email) throw redirect({ to: "/signin", search: true, replace: true });
    return { email };
  },
  onLeave: ({ context }) => context.signIn.setEmail(undefined),
  component: SignInCodePage,
});

function SignInCodePage() {
  const { email } = Route.useRouteContext();
  const { crewId } = Route.useSearch();

  return (
    <>
      <AuthTitle>Sign in</AuthTitle>
      <CrewCodeForm email={email} crewId={crewId} />
    </>
  );
}
