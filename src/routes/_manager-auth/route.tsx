import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { Container } from "@/src/components/blocks/container";
import { maxCrewCategories } from "@/src/features/crew/crew-categories";
import { listCrewFn } from "@/src/features/crew/manage-crews/list-crew.fn";

export const Route = createFileRoute("/_manager-auth")({
  headers: () => ({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" }),
  beforeLoad: async ({ abortController }) => {
    const result = await listCrewFn({ signal: abortController.signal });
    if (result.status === "ready") throw redirect({ to: "/manager" });
  },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: AuthLayout,
});

function AuthLayout() {
  return (
    <main className="flex-auto py-12 sm:py-20">
      <Container className="max-w-md space-y-6 text-slate-900">
        <Outlet />
        <footer
          aria-label="Crew registration FAQ"
          className="mx-auto max-w-sm divide-y divide-slate-200 border-y border-slate-200 text-sm"
        >
          <CrewQuestion question="How do I register for Vol. 7?">
            Create a crew manager account and build your crew lineup. Then choose your battle
            categories and submit your registration.
          </CrewQuestion>
          <CrewQuestion question="What battle categories are there?">
            Crews can enter Breaking, Open Style, U16 Breaking, and U16 Open Style. For either U16
            category, every crew member must be under 16 on June 25, 2027. Each crew can enter up to{" "}
            <strong>{maxCrewCategories} battle categories</strong>.
          </CrewQuestion>
          <CrewQuestion question="Who should register the crew?">
            Choose one person to be your crew contact and register the crew. If your crew is already
            registered, its manager can sign in with the email they used to register.
          </CrewQuestion>
          <CrewQuestion question="What's a crew manager?">
            A crew manager updates the crew's information and is the primary contact for One for the
            City staff. The manager must be over 18 and can be a crew member, parent, teacher, or
            guardian.
          </CrewQuestion>
          <CrewQuestion question="How much does it cost to register?">
            Registering to compete in One for the City Vol. 7 is <strong>free</strong>.
          </CrewQuestion>
        </footer>
      </Container>
    </main>
  );
}

function CrewQuestion({ question, children }: { question: string; children: ReactNode }) {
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
