import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, notFound, redirect, useHydrated } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, MapPin, Pencil } from "lucide-react";
import { useState } from "react";

import { Card, CardBody, CardFooter, CardHeader } from "@/src/components/blocks/card";
import { Container } from "@/src/components/blocks/container";
import { Button, ButtonLink } from "@/src/components/ui/button";
import {
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import { normalizeInstagramHandle } from "@/src/components/ui/instagram/instagram-handle";
import { InstagramLink } from "@/src/components/ui/instagram/instagram-link";
import type { CrewActionResult } from "@/src/features/crew/crew-action";
import { crewCategories, crewCategoryLabels } from "@/src/features/crew/crew-categories";
import { CrewCategoryList } from "@/src/features/crew/crew-category-list";
import { CrewBioField, Field } from "@/src/features/crew/crew-fields";
import { crewDetailsFormInput, crewNameInput } from "@/src/features/crew/crew-validation";
import { addCrewMemberFn } from "@/src/features/crew/manage-crews/add-crew-member.fn";
import { ConfirmCrewDialog } from "@/src/features/crew/manage-crews/confirm-crew-dialog";
import { CrewLineup } from "@/src/features/crew/manage-crews/crew-lineup";
import { CrewPhoto } from "@/src/features/crew/manage-crews/crew-photo";
import { deleteCrewMemberFn } from "@/src/features/crew/manage-crews/delete-crew-member.fn";
import { deleteCrewFn } from "@/src/features/crew/manage-crews/delete-crew.fn";
import { FinalizeCrewDialog } from "@/src/features/crew/manage-crews/finalize-crew-dialog";
import { finalizeCrewFn } from "@/src/features/crew/manage-crews/finalize-crew.fn";
import { getCrewFn } from "@/src/features/crew/manage-crews/get-crew.fn";
import { reopenCrewFn } from "@/src/features/crew/manage-crews/reopen-crew.fn";
import { saveCrewFn } from "@/src/features/crew/manage-crews/save-crew.fn";
import { updateCrewMemberFn } from "@/src/features/crew/manage-crews/update-crew-member.fn";
import { useManagerAction } from "@/src/features/crew/manage-crews/use-manager-action";
import { trackCrew } from "@/src/lib/analytics";
import { crewEvents } from "@/src/lib/analytics-constants";

// Plain text so the choices don't look clickable before the crew registers.
const battleCategoryChoices = new Intl.ListFormat("en", { type: "conjunction" }).format(
  crewCategories.map((category) => crewCategoryLabels[category]),
);

export const Route = createFileRoute("/manager/crews/$slug")({
  loader: async ({ params }) => {
    const result = await getCrewFn({ data: params.slug });
    if (result.status === "sign-in") {
      throw redirect({ to: "/signin", reloadDocument: true });
    }
    if (result.status === "missing") throw notFound();
    return { crew: result.crew, members: result.members };
  },
  head: () => ({
    meta: [{ title: "Crew details | One for the City" }],
  }),
  component: CrewPage,
});

function CrewPage() {
  const { crew, members } = Route.useLoaderData();
  const { slug } = crew;
  const runAction = useManagerAction();
  const [showConfirmation, setShowConfirmation] = useState(false);
  const location = [crew.city?.trim(), crew.country?.trim()].filter(Boolean).join(", ");
  const instagram = normalizeInstagramHandle(crew.instagram);
  const bio = crew.bio?.trim();
  const submitted = crew.status === "submitted";
  const registered = submitted && crew.categories.length > 0;

  return (
    <main className="flex-auto py-8 sm:py-12">
      <Container className="max-w-xl space-y-4 text-slate-900">
        <div>
          <Link
            className="inline-flex items-center gap-2 text-sm font-medium text-blue-700 hover:underline"
            to="/manager"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Your crews
          </Link>
        </div>
        <Card as="article">
          <CardHeader className="flex items-start justify-between gap-3">
            <h1 className="min-w-0 font-display text-[1.75rem] leading-tight font-semibold tracking-tight wrap-break-word sm:text-[1.875rem]">
              {crew.name}
            </h1>
            <EditCrewDialog key={crew.slug} crew={crew} />
          </CardHeader>
          <CardBody className="space-y-3">
            <CrewPhoto crewId={crew.id} name={crew.name} photoUpdatedAt={crew.photoUpdatedAt} />
            {(location || instagram) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {location && (
                  <p className="flex min-w-0 items-center gap-2 text-slate-600">
                    <MapPin size={16} aria-hidden="true" className="shrink-0" />
                    <span className="min-w-0 wrap-break-word">{location}</span>
                  </p>
                )}
                <InstagramLink handle={instagram} variant="button" className="max-w-full" />
              </div>
            )}
            {bio && <p className="text-base wrap-break-word whitespace-pre-wrap">{bio}</p>}
            {!location && !bio && !instagram && (
              <p className="text-sm text-slate-600">Add a bio, location, or Instagram handle.</p>
            )}
          </CardBody>
        </Card>
        <CrewLineup
          key={slug}
          photos={{ crewId: crew.id }}
          members={members}
          status={crew.status}
          actions={
            submitted
              ? undefined
              : {
                  save: (values, id) =>
                    id
                      ? runAction(
                          updateCrewMemberFn({ data: { ...values, slug, id } }),
                          "save the crew member",
                        )
                      : runAction(
                          addCrewMemberFn({ data: { ...values, slug } }),
                          "add the crew member",
                        ),
                  remove: (id) =>
                    runAction(deleteCrewMemberFn({ data: { slug, id } }), "delete a crew member"),
                }
          }
        />
        <Card>
          <CardHeader className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="text-sm font-medium text-slate-900">Battle registration</h2>
              {registered && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700">
                  <BadgeCheck size={18} className="fill-blue-600 text-white" aria-hidden="true" />
                  Registered
                </span>
              )}
            </div>
            {!submitted && (
              <p className="text-sm text-slate-600">
                To register for Vol. 7, finalize your crew lineup and choose from the battle
                categories: {battleCategoryChoices}.
              </p>
            )}
          </CardHeader>
          {registered && (
            <CardBody>
              <CrewCategoryList registeredCategories={crew.categories} />
            </CardBody>
          )}
          <CardFooter>
            {submitted ? (
              <ConfirmCrewDialog
                key={slug}
                intent="unregister"
                name={crew.name}
                action={() =>
                  runAction(reopenCrewFn({ data: { slug } }), "withdraw your registration")
                }
              />
            ) : (
              <FinalizeCrewDialog
                key={slug}
                memberCount={members.length}
                u16Eligible={members.length > 0 && members.every((member) => member.under16)}
                action={async (categories) => {
                  trackCrew(crewEvents.submissionAttempted);
                  const result = await runAction(
                    finalizeCrewFn({ data: { slug, categories } }),
                    "finalize your crew",
                    [409],
                  );
                  if (result.ok) {
                    trackCrew(crewEvents.registrationConfirmed);
                    setShowConfirmation(true);
                  }
                  return result;
                }}
              />
            )}
          </CardFooter>
        </Card>
        {registered && (
          <>
            <PublicCrewsButton />
            <Dialog.Root open={showConfirmation} onOpenChange={setShowConfirmation}>
              <DialogContent className="max-w-md">
                <div className="space-y-2">
                  <DialogTitle>Registration confirmed</DialogTitle>
                  <DialogDescription>
                    Your crew has been registered. You should receive an email.
                  </DialogDescription>
                </div>
                <div className="space-y-2">
                  <PublicCrewsButton />
                  <DialogCancel className="w-full">Close</DialogCancel>
                </div>
              </DialogContent>
            </Dialog.Root>
          </>
        )}
      </Container>
    </main>
  );
}

function PublicCrewsButton() {
  return (
    <ButtonLink to="/2027/crews" size="lg" className="w-full py-3 text-center">
      View all other registered crews
    </ButtonLink>
  );
}

function EditCrewDialog({ crew }: { crew: ReturnType<typeof Route.useLoaderData>["crew"] }) {
  const hydrated = useHydrated();
  const navigate = Route.useNavigate();
  const [open, setOpen] = useState(false);
  const [saveError, setSaveError] = useState<string>();

  async function deleteCrew(): Promise<CrewActionResult> {
    const result = await deleteCrewFn({ data: { id: crew.id } });
    if (!result.ok && result.status === 401) {
      return { ...result, message: "Your session expired. Sign in again to delete the crew." };
    }
    if (!result.ok && result.status !== 404) return result;
    await navigate({ to: "/manager", reloadDocument: true, replace: true });
    return { ok: true };
  }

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
              ? "Your session expired. Sign in again to save crew details."
              : result.message || "Could not save your crew. Please try again.",
          );
          return;
        }
        await navigate({
          to: "/manager/crews/$slug",
          params: { slug: result.data.crew.slug },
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
      <Dialog.Trigger disabled={!hydrated} render={<Button variant="ghost" size="sm" />}>
        <Pencil size="1em" aria-hidden="true" />
        Edit
      </Dialog.Trigger>
      <DialogContent className="max-w-lg">
        <DialogTitle>Edit crew details</DialogTitle>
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
          <FormError message={saveError} className="font-medium" />
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <DialogFooter>
                {crew.managedCrewCount > 1 && (
                  <ConfirmCrewDialog
                    intent="delete"
                    name={crew.name}
                    action={deleteCrew}
                    disabled={isSubmitting}
                  />
                )}
                <div className="ml-auto flex gap-2">
                  <DialogCancel disabled={isSubmitting} />
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Saving…" : "Save"}
                  </Button>
                </div>
              </DialogFooter>
            )}
          </form.Subscribe>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
