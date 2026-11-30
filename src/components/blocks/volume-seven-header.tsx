import { useMatch, useMatches } from "@tanstack/react-router";

import { Container } from "@/src/components/blocks/container";
import { ButtonLink } from "@/src/components/ui/button";
import { authClient } from "@/src/lib/auth/auth-client";

export function VolumeSevenHeader({ showCrewActions }: { showCrewActions: boolean }) {
  const isEventPage = useMatch({ from: "/2027/", shouldThrow: false });

  return (
    <header className="border-b border-slate-200">
      <Container>
        <nav
          aria-label="Crew navigation"
          className="flex min-h-14 items-center justify-end gap-3 py-3"
        >
          {!isEventPage && (
            <ButtonLink className="me-auto" variant="primary" size="sm" to="/2027">
              Vol. 7
            </ButtonLink>
          )}
          {showCrewActions && <CrewNavigationActions />}
        </nav>
      </Container>
    </header>
  );
}

function CrewNavigationActions() {
  const isCrewManagementPage = useMatches({
    select: (matches) => matches.some(({ routeId }) => routeId.startsWith("/crews/")),
  });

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
      <ButtonLink variant="outline" size="sm" to="/onboard" reloadDocument>
        Register crew
      </ButtonLink>
    </>
  );
}

function ManageCrewLink() {
  return (
    <ButtonLink variant="outline" size="sm" to="/crews">
      Manage crew
    </ButtonLink>
  );
}
