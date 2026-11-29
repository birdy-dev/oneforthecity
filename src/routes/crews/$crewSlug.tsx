import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, MapPin, Pencil } from "lucide-react";
import { useState } from "react";

import { Container } from "@/src/components/blocks/container";
import { Button, ButtonAnchor } from "@/src/components/ui/button";
import { DialogContent } from "@/src/components/ui/dialog";
import { crewCategoryLabels } from "@/src/features/crew/crew-categories";
import { CrewBioField, Field } from "@/src/features/crew/crew-fields";
import { crewDetailsFormInput, crewNameInput } from "@/src/features/crew/crew-validation";
import { CrewLineup } from "@/src/features/crew/manage-crews/crew-lineup";
import { FinalizeCrewDialog } from "@/src/features/crew/manage-crews/finalize-crew-dialog";
import { getCrewFn } from "@/src/features/crew/manage-crews/get-crew.fn";
import { ReopenCrewDialog } from "@/src/features/crew/manage-crews/reopen-crew-dialog";
import { saveCrewFn } from "@/src/features/crew/manage-crews/save-crew.fn";

export const Route = createFileRoute("/crews/$crewSlug")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  loader: async ({ params }) => {
    const result = await getCrewFn({ data: params.crewSlug });
    if (result.status === "sign-in") {
      throw redirect({ to: "/onboard", search: { crew: params.crewSlug } });
    }
    if (result.status === "missing") throw notFound();
    return { crew: result.crew, members: result.members };
  },
  head: () => ({
    meta: [{ title: "Crew details | One for the City" }, { name: "robots", content: "noindex" }],
  }),
  component: CrewPage,
});

function CrewPage() {
  const { crew, members } = Route.useLoaderData();
  const location = [crew.city?.trim(), crew.country?.trim()].filter(Boolean).join(", ");
  const instagram = crew.instagram?.trim().replace(/^@/, "");
  const bio = crew.bio?.trim();
  const submitted = crew.status === "submitted";
  const registered = submitted && crew.categories.length > 0;

  return (
    <main className="flex-auto py-8 sm:py-12">
      <Container className="max-w-xl space-y-4 text-slate-900">
        <div>
          <Link
            className="inline-flex items-center gap-2 text-sm font-medium text-blue-700 hover:underline"
            to="/crews"
            search={{ showAll: true }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Your crews
          </Link>
        </div>
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h1 className="min-w-0 font-display text-[1.75rem] leading-tight font-semibold tracking-tight wrap-break-word sm:text-[1.875rem]">
              {crew.name}
            </h1>
            <EditCrewDialog key={crew.slug} crew={crew} />
          </div>
          {(location || instagram) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              {location && (
                <p className="flex min-w-0 items-center gap-2 text-slate-600">
                  <MapPin size={16} aria-hidden="true" className="shrink-0" />
                  <span className="min-w-0 wrap-break-word">{location}</span>
                </p>
              )}
              {instagram && (
                <ButtonAnchor
                  variant="link"
                  className="max-w-full"
                  href={`https://www.instagram.com/${encodeURIComponent(instagram)}/`}
                  aria-label={`@${instagram} on Instagram`}
                >
                  <span className="min-w-0 wrap-break-word">@{instagram}</span>
                </ButtonAnchor>
              )}
            </div>
          )}
          {bio && <p className="mt-3 text-base wrap-break-word whitespace-pre-wrap">{bio}</p>}
          {!location && !bio && !instagram && (
            <p className="mt-2 text-sm text-slate-600">Add a bio, location, or Instagram handle.</p>
          )}
        </article>
        <CrewLineup key={crew.slug} slug={crew.slug} members={members} locked={submitted} />
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
          <header className="space-y-1 border-b border-slate-200 p-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="text-sm font-medium text-slate-900">Competition Registration</h2>
              {registered && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700">
                  <BadgeCheck size={18} className="fill-blue-600 text-white" aria-hidden="true" />
                  Registered
                </span>
              )}
            </div>
            {submitted ? (
              <p className="text-sm text-slate-600">
                To edit your lineup, withdraw your registration first.
              </p>
            ) : (
              <p className="text-sm text-slate-600">
                To register for Vol. 7, finalize your crew lineup and choose your competition
                categories.
              </p>
            )}
          </header>
          {submitted ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
              {registered && (
                <ul aria-label="Registered categories" className="flex flex-wrap gap-2">
                  {crew.categories.map((category) => (
                    <li
                      key={category}
                      className="rounded-full bg-ui-muted px-3 py-1 text-sm font-medium"
                    >
                      {crewCategoryLabels[category]}
                    </li>
                  ))}
                </ul>
              )}
              <ReopenCrewDialog key={crew.slug} slug={crew.slug} />
            </div>
          ) : (
            <div className="p-4 sm:px-6">
              <FinalizeCrewDialog
                key={crew.slug}
                slug={crew.slug}
                memberCount={members.length}
                u16Eligible={members.length > 0 && members.every((member) => member.under16)}
              />
            </div>
          )}
        </section>
      </Container>
    </main>
  );
}

function EditCrewDialog({ crew }: { crew: ReturnType<typeof Route.useLoaderData>["crew"] }) {
  const navigate = Route.useNavigate();
  const [open, setOpen] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const form = useForm({
    defaultValues: {
      name: crew.name,
      city: crew.city ?? "",
      country: crew.country ?? "",
      instagram: crew.instagram ?? "",
      bio: crew.bio ?? "",
    },
    validators: { onSubmit: crewDetailsFormInput },
    onSubmit: async ({ value }) => {
      try {
        const result = await saveCrewFn({ data: { ...value, slug: crew.slug } });
        if (!result.ok) {
          setSaveError(
            result.status === 401
              ? "Your session expired. Log in again to save crew details."
              : result.message || "Could not save your crew. Please try again.",
          );
          return;
        }
        await navigate({
          to: "/crews/$crewSlug",
          params: { crewSlug: result.data.crew.slug },
          reloadDocument: true,
          replace: true,
        });
      } catch {
        setSaveError("Could not save your crew. Please try again.");
      }
    },
  });

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (form.state.isSubmitting) {
          event.cancel();
          return;
        }
        if (nextOpen) {
          form.reset();
          setSaveError(undefined);
        }
        setOpen(nextOpen);
      }}
    >
      <Dialog.Trigger render={<Button variant="ghost" size="sm" />}>
        <Pencil size="1em" aria-hidden="true" />
        Edit
      </Dialog.Trigger>
      <DialogContent className="max-w-lg">
        <Dialog.Title className="text-lg font-semibold">Edit crew details</Dialog.Title>
        <form
          className="space-y-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setSaveError(undefined);
            void form.handleSubmit();
          }}
        >
          <form.Field name="name" validators={{ onBlur: crewNameInput }}>
            {(field) => <Field field={field} label="Crew name" maxLength={100} />}
          </form.Field>
          <div className="grid grid-cols-2 gap-3">
            <form.Field name="city">
              {(field) => <Field field={field} label="City" maxLength={100} required={false} />}
            </form.Field>
            <form.Field name="country">
              {(field) => (
                <Field
                  field={field}
                  label="Country"
                  autoComplete="country-name"
                  maxLength={100}
                  required={false}
                />
              )}
            </form.Field>
          </div>
          <form.Field name="instagram">
            {(field) => (
              <Field
                field={field}
                kind="instagram"
                label="Instagram"
                placeholder="crewname"
                required={false}
              />
            )}
          </form.Field>
          <form.Field name="bio">{(field) => <CrewBioField field={field} />}</form.Field>
          {saveError && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {saveError}
            </p>
          )}
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <div className="flex justify-end gap-2">
                <Dialog.Close render={<Button variant="outline" />} disabled={isSubmitting}>
                  Cancel
                </Dialog.Close>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving…" : "Save"}
                </Button>
              </div>
            )}
          </form.Subscribe>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
