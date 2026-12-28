import { useId } from "react";

import { Label } from "@/src/components/ui/label";
import { Select } from "@/src/components/ui/select";
import { TextInput } from "@/src/components/ui/text-input";
import type { ManagerAssignment } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { maxManagedCrews } from "@/src/features/crew/crew-limits";
import type { CrewManager } from "@/src/routes/admin/crews/-components/admin-crew";

const newManager = "new";

/** `id` is a manager ID, `new` to onboard one, or empty until the admin chooses. */
export type ManagerChoice = { id: string; name: string; email: string };

export function toManagerAssignment({ id, name, email }: ManagerChoice): ManagerAssignment {
  return id === newManager ? { type: "new", name, email } : { type: "existing", id };
}

export function ManagerField({
  managers,
  value,
  onChange,
  disabled,
}: {
  managers: CrewManager[];
  value: ManagerChoice;
  onChange: (value: ManagerChoice) => void;
  disabled?: boolean;
}) {
  const id = useId();

  return (
    <fieldset className="min-w-0 space-y-4" disabled={disabled}>
      <div className="space-y-1">
        <Label htmlFor={id} className="block text-sm font-medium text-slate-800">
          Crew manager
          <span aria-hidden="true" className="ml-1 text-ui-destructive">
            *
          </span>
        </Label>
        <Select
          id={id}
          required
          value={value.id}
          onChange={(event) => onChange({ ...value, id: event.target.value })}
        >
          <option value="" disabled hidden>
            Choose a manager
          </option>
          <option value={newManager}>Add a new manager</option>
          {managers.map((manager) => (
            <option
              key={manager.id}
              value={manager.id}
              disabled={manager.crewCount >= maxManagedCrews}
            >
              {`${manager.name} (${manager.email}) - ${manager.crewCount}/${maxManagedCrews} crews`}
            </option>
          ))}
        </Select>
      </div>
      {value.id === newManager && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <ManagerInput
              label="Manager name"
              maxLength={100}
              value={value.name}
              onValueChange={(name) => onChange({ ...value, name })}
            />
            <ManagerInput
              label="Manager email"
              type="email"
              maxLength={254}
              value={value.email}
              onValueChange={(email) => onChange({ ...value, email })}
            />
          </div>
          <p className="text-sm text-slate-600">
            The manager can sign in with a code sent to this email. They are not notified
            automatically.
          </p>
        </>
      )}
    </fieldset>
  );
}

function ManagerInput({
  label,
  onValueChange,
  ...props
}: {
  label: string;
  type?: "email";
  maxLength: number;
  value: string;
  onValueChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
        <span aria-hidden="true" className="ml-1 text-ui-destructive">
          *
        </span>
      </Label>
      <TextInput
        {...props}
        id={id}
        required
        autoComplete="off"
        onChange={(event) => onValueChange(event.target.value)}
      />
    </div>
  );
}
