import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, notFound, redirect, useRouter } from "@tanstack/react-router";
import { ArrowLeft, CircleCheck, MapPin, Pencil, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Container } from "@/src/components/blocks/container";
import { Button, ButtonAnchor } from "@/src/components/ui/button";
import { DialogContent } from "@/src/components/ui/dialog";
import { CrewBioField, Field } from "@/src/features/crew/crew-fields";
import { crewDetailsFormInput, crewNameInput } from "@/src/features/crew/crew-validation";
import { CrewLineup } from "@/src/features/crew/manage-crews/crew-lineup";
import { finalizeCrewFn } from "@/src/features/crew/manage-crews/finalize-crew.fn";
import { getCrewFn } from "@/src/features/crew/manage-crews/get-crew.fn";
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

  return (
    <main className="flex-auto py-8 sm:py-12">
      <Container className="max-w-xl space-y-4 text-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            className="inline-flex items-center gap-2 text-sm font-medium text-blue-700 hover:underline"
            to="/crews"
            search={{ showAll: true }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Your crews
          </Link>
          <CrewSubmission key={crew.slug} crew={crew} />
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
        <CrewLineup key={crew.slug} slug={crew.slug} members={members} />
      </Container>
    </main>
  );
}

function CrewSubmission({
  crew,
}: {
  crew: Pick<ReturnType<typeof Route.useLoaderData>["crew"], "slug" | "status">;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  async function finalize() {
    setSubmitting(true);
    try {
      const result = await finalizeCrewFn({ data: { slug: crew.slug } });
      if (!result.ok) {
        toast.error(
          result.status === 401
            ? "Your session expired. Log in again to finalize your crew."
            : "Could not finalize your crew. Please try again.",
        );
        return;
      }
      await router.invalidate({ sync: true });
    } catch {
      toast.error("Could not finalize your crew. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (crew.status === "submitted") {
    return (
      <output className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800">
        <CircleCheck size="1em" aria-hidden="true" />
        Submitted
      </output>
    );
  }

  return (
    <Button variant="outline" disabled={submitting} onClick={() => void finalize()}>
      <Send size="1em" aria-hidden="true" />
      {submitting ? "Submitting…" : "Finalize crew"}
    </Button>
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
