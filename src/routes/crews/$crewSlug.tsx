import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Container } from "@/src/components/blocks/container";
import { Button } from "@/src/components/ui/button";
import { CrewBioField, Field } from "@/src/features/crew/crew-fields";
import { crewDetailsFormInput, crewNameInput } from "@/src/features/crew/crew-validation";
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
    return result.crew;
  },
  head: () => ({
    meta: [{ title: "Crew details | One for the City" }, { name: "robots", content: "noindex" }],
  }),
  component: CrewPage,
});

function CrewPage() {
  const crew = Route.useLoaderData();
  return <CrewDetailsForm key={crew.slug} crew={crew} />;
}

function CrewDetailsForm({ crew }: { crew: ReturnType<typeof Route.useLoaderData> }) {
  const navigate = Route.useNavigate();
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
              ? "Your session expired. Sign in again to save crew details."
              : result.message || "Could not save your crew. Please try again.",
          );
          return;
        }
        await navigate({ to: "/crews", replace: true });
        toast.success("Crew details saved.");
      } catch {
        setSaveError("Could not save your crew. Please try again.");
      }
    },
  });

  return (
    <main className="flex-auto py-12 sm:py-20">
      <Container className="max-w-lg space-y-6 text-slate-900">
        <Link className="text-sm font-medium text-blue-700 hover:underline" to="/crews">
          Your crews
        </Link>
        <h1 className="font-display text-5xl font-semibold tracking-tighter text-blue-600">
          Crew details
        </h1>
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
                label="Instagram"
                maxLength={31}
                placeholder="@crewname"
                required={false}
              />
            )}
          </form.Field>
          <form.Field name="bio">{(field) => <CrewBioField field={field} />}</form.Field>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button type="submit" disabled={isSubmitting}>
                Save crew details
              </Button>
            )}
          </form.Subscribe>
          {saveError && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {saveError}
            </p>
          )}
        </form>
      </Container>
    </main>
  );
}
