import { Menu } from "@base-ui/react/menu";
import { Link, useLocation, useMatch } from "@tanstack/react-router";
import { ChevronDown, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { Container } from "@/src/components/blocks/container";
import { Button, ButtonGroup, ButtonLink } from "@/src/components/ui/button";
import { CrewMemberCount } from "@/src/features/crew/crew-member-count";
import { listCrewFn } from "@/src/features/crew/manage-crews/list-crew.fn";
import { authClient } from "@/src/lib/auth/auth-client";

export function VolumeSevenHeader({ showCrewActions }: { showCrewActions: boolean }) {
  const isEventPage = useMatch({ from: "/2027/", shouldThrow: false });

  return (
    <header className="ph-no-capture border-b border-slate-200 bg-slate-50 font-display">
      <Container>
        <nav
          aria-label="Crew navigation"
          className="flex min-h-14 items-center justify-end gap-3 py-3 sm:gap-5"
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
  const isCrewManagementPage = useMatch({ from: "/manager", shouldThrow: false });

  const { data, isPending } = authClient.useSession();

  if (data?.session) {
    return <ManagerActions key={data.user.id} name={data.user.name.trim()} />;
  }
  if (isCrewManagementPage || isPending) return null;

  return (
    <ButtonLink variant="primary" size="sm" to="/onboard" reloadDocument>
      Register crew
    </ButtonLink>
  );
}

type ManagedCrew = { name: string; slug: string; memberCount: number };

function ManagerActions({ name }: { name: string }) {
  const account = useMatch({ from: "/manager/", shouldThrow: false });
  const pathname = useLocation({ select: (location) => location.pathname });
  const [managedCrews, setManagedCrews] = useState<ManagedCrew[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const accountCrews = account?.loaderData?.crews;
  if (accountCrews && accountCrews !== managedCrews) {
    setManagedCrews(accountCrews);
    setFailed(false);
  }

  useEffect(() => {
    if (account) return;
    const controller = new AbortController();
    listCrewFn({ signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setFailed(false);
          setManagedCrews(result.status === "ready" ? result.crews : []);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Could not load managed crews", error);
        setFailed(true);
      });
    return () => controller.abort();
  }, [account, pathname, attempt]);

  const crews = accountCrews ?? managedCrews;
  const singleCrew = crews.length === 1 ? crews[0] : undefined;

  return (
    <ButtonGroup>
      <ButtonLink to="/manager" variant="ghost" size="sm" className="py-1 pl-1">
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-800 uppercase"
        >
          {Array.from(name)[0]}
        </span>
        <span className="truncate" title={name}>
          <span className="sr-only">Manager account for </span>
          {name}
        </span>
      </ButtonLink>
      {singleCrew && (
        <ButtonLink
          to="/manager/crews/$slug"
          params={{ slug: singleCrew.slug }}
          variant="accentGhost"
          size="sm"
          title={singleCrew.name}
        >
          <span className="truncate">{singleCrew.name}</span>
        </ButtonLink>
      )}
      {crews.length > 1 && <CrewSwitcher crews={crews} />}
      {failed && (
        <Button
          variant="ghost"
          size="sm"
          className="text-red-700"
          title="Could not refresh your crews"
          onClick={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
        >
          <RefreshCw size={14} aria-hidden="true" />
          Retry<span className="sr-only"> loading crews</span>
        </Button>
      )}
    </ButtonGroup>
  );
}

function CrewSwitcher({ crews }: { crews: ManagedCrew[] }) {
  const details = useMatch({ from: "/manager/crews/$slug", shouldThrow: false })?.loaderData;

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Switch crew"
        render={<Button variant="accentGhost" size="sm" className="min-w-9! px-2" />}
      >
        <ChevronDown size={16} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="ph-no-capture z-40">
          <Menu.Popup className="max-h-(--available-height) w-64 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-ui-background p-1 font-display text-sm font-medium shadow-md outline-none">
            {crews.map(({ name, slug, memberCount }) => (
              <Menu.LinkItem
                key={slug}
                closeOnClick
                render={<Link to="/manager/crews/$slug" params={{ slug }} />}
                className="flex min-h-10 items-center justify-between gap-3 rounded-md px-3 py-2 text-slate-900 outline-none data-highlighted:bg-blue-50 data-highlighted:text-blue-700"
              >
                <span className="min-w-0 wrap-anywhere">{name}</span>
                <CrewMemberCount
                  count={details?.crew.slug === slug ? details.members.length : memberCount}
                />
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
