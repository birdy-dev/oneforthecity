import { Dialog } from "@base-ui/react/dialog";
import { Switch } from "@base-ui/react/switch";
import { useForm } from "@tanstack/react-form";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { z } from "zod";

import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import {
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import { Label } from "@/src/components/ui/label";
import { PillSelector } from "@/src/components/ui/pill-selector";
import type { CrewCategory } from "@/src/features/crew/crew-categories";
import { crewCategoryLabels, u16CrewEligibilityMessage } from "@/src/features/crew/crew-categories";
import { Field } from "@/src/features/crew/crew-fields";
import {
  crewSizeRequirement,
  maxCrewMembers,
  minCrewMembers,
} from "@/src/features/crew/crew-limits";
import { crewNameInput } from "@/src/features/crew/crew-validation";
import type { AdminCrew, AdminCrewMember } from "@/src/routes/admin/crews/-components/admin-crew";
import { memberDisplayName } from "@/src/routes/admin/crews/-components/admin-crew";
import { MemberDialog } from "@/src/routes/admin/crews/-components/member-dialog";

const disciplines = ["breaking", "openstyle"] as const;
type Discipline = (typeof disciplines)[number];
const categoryOptions = disciplines.map((value) => ({ value, label: crewCategoryLabels[value] }));

const textInput = z.string().trim().max(100, "Use 100 characters or fewer.");

const membersInput = z
  .array(z.custom<AdminCrewMember>())
  .max(maxCrewMembers, `Crews can have up to ${maxCrewMembers} members.`);

const submittedCrewInput = z.object({
  name: crewNameInput,
  managerName: textInput.min(1, "Enter the representative name."),
  managerEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email("Enter a valid representative email.")),
  city: textInput,
  country: textInput,
  members: membersInput.min(minCrewMembers, crewSizeRequirement),
  category: z.enum(disciplines, "Select a category."),
  under16: z.boolean(),
});

const submitInput = submittedCrewInput.superRefine(({ under16, members }, context) => {
  if (under16 && members.some((member) => !member.under16)) {
    context.addIssue({ code: "custom", path: ["under16"], message: u16CrewEligibilityMessage });
  }
});

// Drafts only need a crew name: the rest can be finished later.
const draftInput = submittedCrewInput.extend({
  managerName: textInput,
  managerEmail: z.string().trim().toLowerCase().max(254),
  members: membersInput,
  category: z.enum(disciplines).or(z.literal("")),
});

export type CrewFormValues = Pick<
  AdminCrew,
  | "name"
  | "managerName"
  | "managerEmail"
  | "city"
  | "country"
  | "memberCount"
  | "status"
  | "categories"
> & { members: AdminCrewMember[] };

function toFormValues(crew?: AdminCrew) {
  const [category] = crew?.categories ?? [];
  return {
    name: crew?.name ?? "",
    managerName: crew?.managerName ?? "",
    managerEmail: crew?.managerEmail ?? "",
    city: crew?.city ?? "",
    country: crew?.country ?? "",
    members: crew?.members ?? [],
    category: (category?.replace(/^u16_/, "") ?? "") as Discipline | "",
    under16: category?.startsWith("u16_") ?? false,
  };
}

function toCrew(
  { city, country, category, under16, ...values }: z.output<typeof draftInput>,
  status: CrewFormValues["status"],
): CrewFormValues {
  return {
    ...values,
    city: city || null,
    country: country || null,
    memberCount: values.members.length,
    status,
    categories: category ? [toCategory(category, under16)] : [],
  };
}

function toCategory(discipline: Discipline, under16: boolean): CrewCategory {
  return under16 ? `u16_${discipline}` : discipline;
}

function FieldErrorMessage({ errors }: { errors: readonly ({ message?: string } | undefined)[] }) {
  const message = errors.find((error) => error?.message)?.message;
  if (!message) return null;
  return <p className="text-sm text-red-700">{message}</p>;
}

// The form reads `crew` once: give the dialog a new key to load a different crew.
export function CrewFormDialog({
  open,
  onOpenChange,
  title,
  crew,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  crew?: AdminCrew;
  onSave: (values: CrewFormValues) => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const categoryId = useId();
  const under16Id = useId();
  const lineupId = useId();
  const [draftPromptOpen, setDraftPromptOpen] = useState(false);
  const [memberEditor, setMemberEditor] = useState<{
    key: number;
    open: boolean;
    member?: AdminCrewMember;
  }>({ key: 0, open: false });
  const [error, setError] = useState("");
  const form = useForm({
    defaultValues: toFormValues(crew),
    validators: { onSubmit: submitInput },
    onSubmit: ({ value }) => {
      onSave(toCrew(submitInput.parse(value), "submitted"));
      onOpenChange(false);
    },
  });

  function openMemberEditor(member?: AdminCrewMember) {
    setMemberEditor(({ key }) => ({ key: key + 1, open: true, member }));
  }

  function saveMember(member: AdminCrewMember) {
    const members = form.getFieldValue("members");
    form.setFieldValue(
      "members",
      members.some(({ id }) => id === member.id)
        ? members.map((current) => (current.id === member.id ? member : current))
        : [...members, member],
    );
  }

  function removeMember(member: AdminCrewMember) {
    form.setFieldValue(
      "members",
      form.getFieldValue("members").filter(({ id }) => id !== member.id),
    );
  }

  function saveDraft() {
    setDraftPromptOpen(false);
    setError("");
    const result = draftInput.safeParse(form.state.values);
    if (!result.success) {
      setError(`Could not save a draft: ${result.error.issues[0]?.message}`);
      return;
    }
    onSave(toCrew(result.data, "draft"));
    onOpenChange(false);
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen, event) => {
        // Leaving a form with changes asks whether to keep them as a draft.
        if (!nextOpen && form.state.isDirty) {
          event.cancel();
          setDraftPromptOpen(true);
          return;
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        className="max-w-lg"
        initialFocus={() => formRef.current?.querySelector("input") ?? false}
      >
        <DialogTitle>{title}</DialogTitle>
        <form
          className="space-y-5"
          noValidate
          ref={formRef}
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            void form.handleSubmit();
          }}
        >
          <form.Field name="name">
            {(field) => <Field field={field} label="Crew name" maxLength={100} />}
          </form.Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <form.Field name="managerName">
              {(field) => <Field field={field} label="Representative name" maxLength={100} />}
            </form.Field>
            <form.Field name="managerEmail">
              {(field) => (
                <Field field={field} label="Representative email" type="email" maxLength={254} />
              )}
            </form.Field>
            <form.Field name="city">
              {(field) => <Field field={field} label="City" required={false} maxLength={100} />}
            </form.Field>
            <form.Field name="country">
              {(field) => <Field field={field} label="Country" required={false} maxLength={100} />}
            </form.Field>
            <form.Field name="category">
              {(field) => {
                const [fieldError] = field.state.meta.errors;
                const errorId = `${categoryId}-error`;
                return (
                  <div className="space-y-1 sm:col-span-2">
                    <p id={categoryId} className="text-sm font-medium text-slate-800">
                      Category
                      <span aria-hidden="true" className="ml-1 text-ui-destructive">
                        *
                      </span>
                    </p>
                    <PillSelector
                      aria-labelledby={categoryId}
                      name={field.name}
                      options={categoryOptions}
                      required
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onValueChange={field.handleChange}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={fieldError ? errorId : undefined}
                    />
                    {fieldError && (
                      <p id={errorId} className="text-sm text-red-700">
                        {fieldError.message}
                      </p>
                    )}
                  </div>
                );
              }}
            </form.Field>
          </div>
          <form.Field name="under16">
            {(field) => (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-4 rounded-xl border border-ui-input/50 bg-ui-muted/40 px-4 py-3">
                  <div className="min-w-0 space-y-0.5">
                    <Label htmlFor={under16Id} className="block text-sm font-medium text-slate-800">
                      Under 16
                    </Label>
                    <form.Subscribe selector={(state) => state.values.category}>
                      {(category) => (
                        <p className="text-sm text-slate-600">
                          {category
                            ? `Competes in ${crewCategoryLabels[toCategory(category, true)]}`
                            : "Competes in U16 Breaking or U16 Open Style"}
                        </p>
                      )}
                    </form.Subscribe>
                  </div>
                  <Switch.Root
                    id={under16Id}
                    checked={field.state.value}
                    onCheckedChange={field.handleChange}
                    className="relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full bg-slate-300 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ui-ring data-checked:bg-ui-primary"
                  >
                    <Switch.Thumb className="size-5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-checked:translate-x-[18px] motion-reduce:transition-none" />
                  </Switch.Root>
                </div>
                <FieldErrorMessage errors={field.state.meta.errors} />
              </div>
            )}
          </form.Field>
          <form.Field name="members">
            {(field) => {
              const members = field.state.value;
              return (
                <section aria-labelledby={lineupId} className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <h3 id={lineupId} className="text-sm font-medium text-slate-800">
                      Crew lineup{" "}
                      <span className="font-normal text-slate-600 tabular-nums">
                        ({members.length}/{maxCrewMembers})
                      </span>
                    </h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-my-1"
                      disabled={members.length >= maxCrewMembers}
                      onClick={() => openMemberEditor()}
                    >
                      <Plus size="1em" aria-hidden="true" />
                      Add member
                    </Button>
                  </div>
                  {members.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-ui-input/60 px-4 py-3 text-sm text-slate-600">
                      No members yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-200 rounded-xl border border-ui-input/50">
                      {members.map((member) => {
                        const name = memberDisplayName(member);
                        return (
                          <li
                            key={member.id}
                            className="flex min-h-11 items-center gap-1 py-1 pr-1 pl-3"
                          >
                            <span className="min-w-0 flex-auto text-sm wrap-break-word">
                              {name}
                            </span>
                            {member.under16 && <Badge className="shrink-0">Under 16</Badge>}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-9"
                              aria-label={`Edit ${name}`}
                              onClick={() => openMemberEditor(member)}
                            >
                              <Pencil size={14} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-9 text-red-700 hover:bg-red-50"
                              aria-label={`Remove ${name}`}
                              onClick={() => removeMember(member)}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <FieldErrorMessage errors={field.state.meta.errors} />
                </section>
              );
            }}
          </form.Field>
          <FormError message={error} />
          <DialogFooter>
            <DialogCancel />
            <Button variant="outline" onClick={saveDraft}>
              Save draft
            </Button>
            <Button type="submit">Submit</Button>
          </DialogFooter>
        </form>
        <MemberDialog
          key={memberEditor.key}
          open={memberEditor.open}
          onOpenChange={(nextOpen) =>
            setMemberEditor((current) => ({ ...current, open: nextOpen }))
          }
          member={memberEditor.member}
          onSave={saveMember}
          onDelete={removeMember}
        />
        <Dialog.Root open={draftPromptOpen} onOpenChange={setDraftPromptOpen}>
          <DialogContent className="max-w-md">
            <div className="space-y-1">
              <DialogTitle>Save as draft?</DialogTitle>
              <DialogDescription>
                The crew will be saved to Crews in Draft so you can finish it later.
              </DialogDescription>
            </div>
            <DialogFooter className="flex-nowrap">
              <Button
                variant="ghost"
                className="mr-auto"
                onClick={() => {
                  setDraftPromptOpen(false);
                  onOpenChange(false);
                }}
              >
                Discard
              </Button>
              <DialogCancel>Keep editing</DialogCancel>
              <Button onClick={saveDraft}>Save as draft</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog.Root>
      </DialogContent>
    </Dialog.Root>
  );
}
