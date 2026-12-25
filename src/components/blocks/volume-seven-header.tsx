import { Link, useMatch } from "@tanstack/react-router";

import { Container } from "@/src/components/blocks/container";
import { ButtonLink } from "@/src/components/ui/button";
import { authClient } from "@/src/lib/auth/auth-client";

export function VolumeSevenHeader({ showCrewActions }: { showCrewActions: boolean }) {
  return (
    <header className="border-b border-slate-200">
      <Container>
        <nav
          aria-label="Crew navigation"
          className="flex min-h-14 items-center justify-end gap-3 py-2"
        >
          <Link
            className="me-auto shrink-0 rounded-lg focus-visible:ring-[3px] focus-visible:ring-ui-ring focus-visible:outline-hidden"
            to="/2027"
          >
            <img
              className="size-10 rounded-lg"
              src="/images/brand/logo-mark.webp"
              alt="One for the City Vol. 7"
              width={40}
              height={40}
            />
          </Link>
          {showCrewActions && <CrewNavigationActions />}
        </nav>
      </Container>
    </header>
  );
}

function CrewNavigationActions() {
  const isCrewManagementPage = useMatch({ from: "/manager", shouldThrow: false });

  return isCrewManagementPage ? <ManageCrewLink /> : <EventCrewActions />;
}

function EventCrewActions() {
  const { data, isPending } = authClient.useSession();

  if (data?.session) return <ManageCrewLink />;
  if (isPending) return null;

  return (
    <>
      <ButtonLink variant="ghost" size="sm" to="/signin" reloadDocument>
        Sign in
      </ButtonLink>
      <ButtonLink
        variant="primary"
        size="sm"
        className="font-semibold"
        to="/onboard"
        reloadDocument
      >
        Register crew
      </ButtonLink>
    </>
  );
}

function ManageCrewLink() {
  return (
    <ButtonLink variant="outline" size="sm" to="/manager">
      Manage crew
    </ButtonLink>
  );
}
