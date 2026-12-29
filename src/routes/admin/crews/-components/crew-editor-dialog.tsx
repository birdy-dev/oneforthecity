import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { useId, useRef, useState } from "react";
import type { z } from "zod";

import { Button } from "@/src/components/ui/button";
import { DialogCancel, DialogContent, DialogFooter, DialogTitle } from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import type { saveAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import {
  adminCrewFormInput,
  managerAssignmentInput,
} from "@/src/features/crew/admin-crews/admin-crew-validation";
import type { CrewActionResult } from "@/src/features/crew/crew-action";
import { CrewCategoryChoices } from "@/src/features/crew/crew-category-choices";
import { CrewBioField, CrewManagerEmailField, Field } from "@/src/features/crew/crew-fields";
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
import type { ManagerChoice } from "@/src/routes/admin/crews/-components/manager-field";
import {
  ManagerField,
  toManagerAssignment,
} from "@/src/routes/admin/crews/-components/manager-field";

const saveError = "Could not save the crew. Your changes are still here. Please try again.";
const newMemberPrefix = "new-";
const noManager: ManagerChoice = { id: "", name: "", email: "" };

type CrewEditorValues = Omit<z.input<typeof saveAdminCrewInput>, "id" | "revision">;

// Adds a crew when `crew` is missing. Nothing is saved until the form is submitted: lineup edits stay in the dialog and the server
// saves them together with the details. Give the dialog a new key to load a different crew.
export function CrewEditorDialog({
  crew,
  members: savedMembers = [],
  managers,
  action,
}: Partial<AdminCrewDetails> & {
  managers: CrewManager[];
  action: (values: CrewEditorValues) => Promise<CrewActionResult>;
}) {
  const formId = useId();
  const newMemberCount = useRef(0);
  const [open, setOpen] = useState(true);
  const [error, setError] = useState("");
  const [registering, setRegistering] = useState(false);
  const [members, setMembers] = useState<CrewMember[]>(savedMembers);
  const [removedMemberIds, setRemovedMemberIds] = useState<string[]>([]);
  const [newManager, setNewManager] = useState<ManagerChoice | undefined>(
    crew ? undefined : noManager,
  );
  const finalized = crew?.status === "submitted";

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
      if (!id.startsWith(newMemberPrefix)) setRemovedMemberIds((current) => [...current, id]);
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
    onSubmitInvalid: () => setError("Fix the highlighted fields, then save again."),
    onSubmit: async ({ value, meta }) => {
      const manager =
        newManager && managerAssignmentInput.safeParse(toManagerAssignment(newManager));
      if (manager && !manager.success) {
        setError(manager.error.issues[0].message);
        return;
      }
      try {
        const result = await action({
          ...value,
          // Categories belong to a registration, so a draft is saved without them.
          categories: finalized || meta.register ? value.categories : [],
          members: members.map(({ id, alias, instagram, ...member }) => ({
            ...member,
            id: id.startsWith(newMemberPrefix) ? undefined : id,
            alias: alias ?? "",
            instagram: instagram ?? "",
          })),
          removedMemberIds,
          manager: manager?.data,
        });
        if (result.ok) setOpen(false);
        else setError(result.message || saveError);
      } catch {
        setError(saveError);
      }
    },
  });

  function submit(register: boolean) {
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
        setOpen(nextOpen);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogTitle>{crew ? "Edit crew" : "Add crew"}</DialogTitle>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <>
              <fieldset className="min-w-0 space-y-5" disabled={isSubmitting}>
                {/* The lineup has its own forms, so it can't be nested in this one. */}
                <form
                  id={formId}
                  className="space-y-4"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    submit(false);
                  }}
                >
                  <form.Field name="name">
                    {(field) => <Field field={field} label="Crew name" maxLength={100} />}
                  </form.Field>
                  <div className="grid grid-cols-2 gap-3">
                    <form.Field name="city">
                      {(field) => (
                        <Field field={field} label="City" maxLength={100} required={false} />
                      )}
                    </form.Field>
                    <form.Field name="country">
                      {(field) => (
                        <Field field={field} label="Country" maxLength={100} required={false} />
                      )}
                    </form.Field>
                  </div>
                  <form.Field name="instagram">
                    {(field) => (
                      <Field
                        field={field}
                        kind="instagram"
                        label="Crew Instagram"
                        required={false}
                      />
                    )}
                  </form.Field>
                  <form.Field name="bio">{(field) => <CrewBioField field={field} />}</form.Field>
                  {!crew || newManager ? (
                    <div className="space-y-3">
                      <ManagerField
                        managers={managers.filter(({ id }) => id !== crew?.managerId)}
                        value={newManager ?? noManager}
                        onChange={setNewManager}
                      />
                      {crew && (
                        <>
                          <p className="text-sm text-slate-600">
                            Only this crew is transferred. {crew.managerName} keeps their account
                            and other crews.
                          </p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setNewManager(undefined)}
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
                      onChangeEmail={() => setNewManager(noManager)}
                    />
                  )}
                </form>
                <CrewLineup members={members} actions={memberActions} />
                <form.Field name="categories">
                  {(field) => (
                    <section aria-label="Battle categories" className="space-y-3">
                      <div className="space-y-1">
                        <h3 className="text-sm font-medium text-slate-800">Battle categories</h3>
                        <p className="text-sm text-slate-600">
                          {crew && isRegistered(crew)
                            ? "To withdraw this crew, use Unregister instead."
                            : "Categories are only saved when you register the crew. Its manager then gets a confirmation email."}
                        </p>
                      </div>
                      <CrewCategoryChoices
                        selected={field.state.value}
                        u16Eligible={
                          members.length > 0 && members.every((member) => member.under16)
                        }
                        disabled={isSubmitting}
                        onChange={(categories) => {
                          field.handleChange(categories);
                          setError("");
                        }}
                      />
                    </section>
                  )}
                </form.Field>
              </fieldset>
              <FormError message={error} />
              <DialogFooter>
                <DialogCancel disabled={isSubmitting} />
                <Button
                  type="submit"
                  form={formId}
                  variant={finalized ? "primary" : "outline"}
                  disabled={isSubmitting}
                  aria-busy={isSubmitting && !registering}
                >
                  {isSubmitting && !registering ? "Saving…" : finalized ? "Save" : "Save draft"}
                </Button>
                {!finalized && (
                  <form.Subscribe selector={(state) => state.values.categories.length > 0}>
                    {(hasCategories) => (
                      <Button
                        disabled={isSubmitting || !hasCategories}
                        aria-busy={isSubmitting && registering}
                        onClick={() => submit(true)}
                      >
                        {isSubmitting && registering ? "Saving…" : "Save and register"}
                      </Button>
                    )}
                  </form.Subscribe>
                )}
              </DialogFooter>
            </>
          )}
        </form.Subscribe>
      </DialogContent>
    </Dialog.Root>
  );
}
