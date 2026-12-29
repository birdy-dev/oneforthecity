import { Dialog } from "@base-ui/react/dialog";
import { useForm, useStore } from "@tanstack/react-form";
import { useRef, useState } from "react";
import type { z } from "zod";

import { Button } from "@/src/components/ui/button";
import {
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import type { saveAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { adminCrewFormInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import type { CrewActionResult } from "@/src/features/crew/crew-action";
import { maxCrewCategories, u16CrewEligibilityMessage } from "@/src/features/crew/crew-categories";
import { CrewCategoryChoices, isCategoryEligible } from "@/src/features/crew/crew-category-choices";
import { CrewBioField, CrewManagerEmailField, Field } from "@/src/features/crew/crew-fields";
import { minCrewMembers, maxCrewMembers } from "@/src/features/crew/crew-limits";
import { crewMemberFormInput } from "@/src/features/crew/crew-validation";
import { CrewLineup } from "@/src/features/crew/manage-crews/crew-lineup";
import type {
  CrewMember,
  CrewMemberActions,
} from "@/src/features/crew/manage-crews/crew-member-dialog";
import type {
  AdminCrewDetails,
  CrewManager,
} from "@/src/routes/admin/crews/-components/admin-crew";
import { isRegistered } from "@/src/routes/admin/crews/-components/admin-crew";
import { ManagerField, useManagerChoice } from "@/src/routes/admin/crews/-components/manager-field";

const saveError = "Could not save the crew. Your changes are still here. Please try again.";
const newMemberPrefix = "new-";

type CrewEditorValues = Omit<z.input<typeof saveAdminCrewInput>, "id">;

// Keep lineup changes local until the editor saves them with the crew details.
export function CrewEditorDialog({
  crew,
  members: savedMembers = [],
  managers,
  action,
}: Partial<AdminCrewDetails> & {
  managers: CrewManager[];
  action: (values: CrewEditorValues) => Promise<CrewActionResult>;
}) {
  const editor = useRef<HTMLDivElement>(null);
  const [discard, setDiscard] = useState(false);
  const newMemberCount = useRef(0);
  const [open, setOpen] = useState(true);
  const [error, setError] = useState("");
  const [registering, setRegistering] = useState(false);
  const [members, setMembers] = useState<CrewMember[]>(savedMembers);
  const [assigning, setAssigning] = useState(!crew);
  const manager = useManagerChoice();
  const registered = crew && isRegistered(crew);
  const u16Eligible = members.length > 0 && members.every((member) => member.under16);
  const lineupChanged =
    members.length !== savedMembers.length ||
    members.some((member, index) => member !== savedMembers[index]);

  function showInvalidFields() {
    setError("Check the highlighted fields.");
    requestAnimationFrame(() =>
      editor.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
    );
  }

  // A lineup change clears the last error, since it may have been about the crew's size.
  const memberActions: CrewMemberActions = {
    save: async (values, id) => {
      const { alias, instagram, ...details } = crewMemberFormInput.parse(values);
      const member = {
        ...details,
        // The server replaces this temporary key with a real ID.
        id: id ?? `${newMemberPrefix}${++newMemberCount.current}`,
        alias: alias || null,
        instagram: instagram || null,
      };
      setError("");
      setMembers((current) =>
        id ? current.map((item) => (item.id === id ? member : item)) : [...current, member],
      );
      return { ok: true };
    },
    remove: async (id) => {
      setError("");
      setMembers((current) => current.filter((member) => member.id !== id));
      return { ok: true };
    },
  };

  const form = useForm({
    defaultValues: {
      name: crew?.name ?? "",
      city: crew?.city ?? "",
      country: crew?.country ?? "",
      instagram: crew?.instagram ?? "",
      bio: crew?.bio ?? "",
      categories: crew?.categories ?? [],
    },
    validators: { onSubmit: adminCrewFormInput },
    onSubmitMeta: { register: false },
    onSubmitInvalid: showInvalidFields,
    onSubmit: async ({ value, meta }) => {
      const assignment = assigning ? manager.validate() : undefined;
      if (assigning && !assignment) return showInvalidFields();
      try {
        const result = await action({
          ...value,
          // Categories belong to a registration, so a draft is saved without them.
          categories: registered || meta.register ? value.categories : [],
          members: members.map(({ id, alias, instagram, ...member }) => ({
            ...member,
            id: id.startsWith(newMemberPrefix) ? undefined : id,
            alias: alias ?? "",
            instagram: instagram ?? "",
          })),
          removedMemberIds: savedMembers
            .filter((saved) => !members.some((member) => member.id === saved.id))
            .map((member) => member.id),
          manager: assignment,
        });
        if (result.ok) setOpen(false);
        else setError(result.message || saveError);
      } catch {
        setError(saveError);
      }
    },
  });

  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  const categories = useStore(form.store, (state) => state.values.categories);
  const saveLabel = registered ? "Save" : "Save draft";

  function registrationIssue() {
    const missing = minCrewMembers - members.length;
    if (missing > 0)
      return `Add ${missing} more ${missing === 1 ? "member" : "members"} to register.`;
    if (members.length > maxCrewMembers)
      return `Remove members to reach the ${maxCrewMembers}-member limit.`;
    if (!categories.length) return "Select at least one battle category to register.";
    if (categories.some((category) => !isCategoryEligible(category, u16Eligible)))
      return u16CrewEligibilityMessage;
    return "";
  }

  const issue = registrationIssue();

  function submit(register: boolean) {
    if (form.state.isSubmitting) return;
    setError("");
    setRegistering(register);
    void form.handleSubmit({ register });
  }

  return (
    <Dialog.Root
      open={open}
      // A click outside shouldn't throw away a whole edited lineup.
      disablePointerDismissal
      onOpenChange={(nextOpen, event) => {
        if (form.state.isSubmitting) {
          event.cancel();
          return;
        }
        if (!nextOpen && (form.state.isDirty || lineupChanged || (assigning && manager.dirty))) {
          event.cancel();
          setDiscard(true);
          return;
        }
        setOpen(nextOpen);
      }}
    >
      <DialogContent
        ref={editor}
        className="flex max-h-[calc(100dvh-2rem)] max-w-lg flex-col space-y-0 overflow-hidden p-0"
      >
        <DialogTitle className="border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
          {crew ? "Edit crew" : "Add crew"}
        </DialogTitle>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          <fieldset
            className="min-w-0 space-y-5"
            disabled={isSubmitting}
            onChange={() => setError("")}
          >
            <div className="space-y-4">
              <form.Field name="name">
                {(field) => <Field field={field} label="Crew name" maxLength={100} />}
              </form.Field>
              <div className="grid grid-cols-2 gap-3">
                <form.Field name="city">
                  {(field) => <Field field={field} label="City" maxLength={100} required={false} />}
                </form.Field>
                <form.Field name="country">
                  {(field) => (
                    <Field field={field} label="Country" maxLength={100} required={false} />
                  )}
                </form.Field>
              </div>
              <form.Field name="instagram">
                {(field) => (
                  <Field field={field} kind="instagram" label="Crew Instagram" required={false} />
                )}
              </form.Field>
              <form.Field name="bio">{(field) => <CrewBioField field={field} />}</form.Field>
              {!crew || assigning ? (
                <div className="space-y-3">
                  <ManagerField
                    managers={managers.filter(({ id }) => id !== crew?.managerId)}
                    fields={manager.fields}
                  />
                  {crew && (
                    <>
                      <p className="text-sm text-slate-600">
                        Saving transfers access immediately. {crew.managerName} will lose access to
                        this crew and keep their other crews.
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setAssigning(false);
                          setError("");
                        }}
                      >
                        Keep {crew.managerName}
                      </Button>
                    </>
                  )}
                </div>
              ) : (
                <CrewManagerEmailField
                  email={crew.managerEmail}
                  changeLabel="Change crew manager"
                  disabled={isSubmitting}
                  onChangeEmail={() => setAssigning(true)}
                />
              )}
            </div>
            <CrewLineup members={members} actions={memberActions} />
            <section aria-label="Battle categories" className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-slate-800">Battle categories</h3>
                  <output className="text-xs text-slate-600 tabular-nums">
                    {categories.length} of {maxCrewCategories} selected
                  </output>
                </div>
                <p className="text-sm text-slate-600">
                  {registered
                    ? "Keep at least one category or withdraw registration from the crew page."
                    : "Drafts do not keep category selections. Registering sends a confirmation to the manager."}
                </p>
              </div>
              <CrewCategoryChoices
                selected={categories}
                u16Eligible={u16Eligible}
                disabled={isSubmitting}
                onChange={(categories) => {
                  form.setFieldValue("categories", categories);
                  setError("");
                }}
              />
            </section>
          </fieldset>
        </div>
        <div className="space-y-2 border-t border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
          <FormError message={error} />
          {!error && issue && <output className="block text-sm text-slate-600">{issue}</output>}
          <DialogFooter className="grid grid-cols-2 sm:flex">
            <DialogCancel disabled={isSubmitting} />
            <Button
              variant={registered ? "primary" : "outline"}
              disabled={isSubmitting || (registered && Boolean(issue))}
              aria-busy={isSubmitting && !registering}
              onClick={() => submit(false)}
            >
              {isSubmitting && !registering ? "Saving…" : saveLabel}
            </Button>
            {!registered && (
              <Button
                className="col-span-2"
                disabled={isSubmitting || Boolean(issue)}
                aria-busy={isSubmitting && registering}
                onClick={() => submit(true)}
              >
                {isSubmitting && registering ? "Registering…" : "Save and register"}
              </Button>
            )}
          </DialogFooter>
        </div>
        <Dialog.Root open={discard} onOpenChange={setDiscard}>
          <DialogContent>
            <DialogTitle>Discard changes?</DialogTitle>
            <DialogDescription>
              Your unsaved crew details and lineup changes will be lost.
            </DialogDescription>
            <DialogFooter>
              <DialogCancel>Keep editing</DialogCancel>
              <Button
                variant="destructive"
                onClick={() => {
                  setDiscard(false);
                  setOpen(false);
                }}
              >
                Discard changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog.Root>
      </DialogContent>
    </Dialog.Root>
  );
}
