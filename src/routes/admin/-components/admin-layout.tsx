import { Popover } from "@base-ui/react/popover";
import { Link, Outlet } from "@tanstack/react-router";
import { ChevronsUpDown, LogOut, ShoppingBag, UserRound, UsersRound } from "lucide-react";

import { Button } from "@/src/components/ui/button";

const navItems = [
  { to: "/admin/crews", label: "Crews", icon: UsersRound },
  { to: "/admin/store", label: "Store", icon: ShoppingBag },
] as const;

export function AdminLayout() {
  return (
    <div className="min-h-dvh bg-stone-50 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="flex items-center justify-between gap-2 border-b border-stone-200 bg-white px-3 py-2 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:gap-0 lg:border-r lg:border-b-0 lg:p-0">
        <p className="hidden px-6 pt-8 pb-7 text-sm font-semibold tracking-tight text-stone-950 lg:block">
          One for the City
        </p>

        <nav aria-label="Admin navigation" className="flex gap-1 lg:flex-col lg:px-3">
          {navItems.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex min-h-10 items-center gap-2 rounded-md px-2.5 text-sm font-medium text-stone-600 outline-hidden hover:bg-stone-50 hover:text-stone-950 focus-visible:ring-2 focus-visible:ring-stone-500 aria-[current=page]:bg-stone-100 aria-[current=page]:text-stone-950 lg:gap-3 lg:px-3"
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="lg:mt-auto lg:border-t lg:border-stone-200 lg:p-3">
          <Popover.Root>
            <Popover.Trigger
              render={
                <Button
                  variant="ghost"
                  className="min-h-10 w-full justify-start gap-2 px-2 lg:min-h-12 lg:gap-3"
                />
              }
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-stone-200 text-stone-700 lg:size-8">
                <UserRound aria-hidden="true" className="size-4" />
              </span>
              Admin
              <ChevronsUpDown aria-hidden="true" className="ml-auto size-3.5 text-stone-500" />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner side="top" align="end" sideOffset={8} className="z-30">
                <Popover.Popup
                  aria-label="Admin account"
                  className="min-w-36 rounded-lg border border-stone-200 bg-white p-1 shadow-md lg:w-(--anchor-width)"
                >
                  <form action="/admin/logout" method="post">
                    <Button variant="ghost" type="submit" className="w-full justify-start px-3">
                      <LogOut aria-hidden="true" className="size-4" />
                      Log out
                    </Button>
                  </form>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      </aside>

      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
