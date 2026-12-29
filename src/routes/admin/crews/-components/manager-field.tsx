import { useId, useState } from "react";

import { Label } from "@/src/components/ui/label";
import { Select } from "@/src/components/ui/select";
import { managerAssignmentInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { InputField } from "@/src/features/crew/crew-fields";
import { maxManagedCrews } from "@/src/features/crew/crew-limits";
import type { CrewManager } from "@/src/routes/admin/crews/-components/admin-crew";

const newManager = "new";

export function useManagerChoice(initialId = "") {
  const [id, setId] = useState(initialId);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [attempted, setAttempted] = useState(false);
  const result = managerAssignmentInput.safeParse(
    id === newManager ? { type: "new", name, email } : { type: "existing", id },
  );

  function validate() {
    setAttempted(true);
    return result.data;
  }

  function error(field: string) {
    return attempted && result.error?.issues.find((issue) => issue.path[0] === field)?.message;
  }

  return {
    validate,
    dirty: id !== initialId || Boolean(name || email),
    fields: { id, name, email, setId, setName, setEmail, error },
  };
}

export function ManagerField({
  managers,
  fields,
}: {
  managers: CrewManager[];
  fields: ReturnType<typeof useManagerChoice>["fields"];
}) {
  const selectId = useId();
  const { id, name, email, setId, setName, setEmail, error } = fields;
  const selected = managers.find((manager) => manager.id === id);
  return (
    <div className="min-w-0 space-y-3">
      <div className="space-y-1">
        <Label htmlFor={selectId} className="block text-sm font-medium text-slate-800">
          Crew manager{" "}
          <span aria-hidden="true" className="text-ui-destructive">
            *
          </span>
        </Label>
        <Select
          id={selectId}
          required
          value={id}
          aria-invalid={Boolean(error("id"))}
          aria-describedby={error("id") ? selectId + "-error" : undefined}
          onChange={(event) => setId(event.target.value)}
        >
          <option value="" disabled hidden>
            Choose a manager
          </option>
          <option value={newManager}>Add a new manager</option>
          {managers.length > 0 && (
            <optgroup label="Existing managers">
              {managers.map((manager) => {
                const full = manager.crewCount >= maxManagedCrews;
                return (
                  <option key={manager.id} value={manager.id} disabled={full}>
                    {manager.name} ({manager.email}){full ? " - At capacity" : ""}
                  </option>
                );
              })}
            </optgroup>
          )}
        </Select>
        {error("id") && (
          <p id={selectId + "-error"} className="text-sm text-red-700">
            {error("id")}
          </p>
        )}
        {selected && (
          <p className="text-sm wrap-anywhere text-slate-600">
            {selected.email} · {selected.crewCount} of {maxManagedCrews} crews
          </p>
        )}
      </div>
      {id === newManager && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <InputField
              autoComplete="off"
              label="Manager name"
              maxLength={100}
              value={name}
              onValueChange={setName}
              errorMessage={error("name")}
            />
            <InputField
              autoComplete="off"
              label="Manager email"
              type="email"
              maxLength={254}
              value={email}
              onValueChange={setEmail}
              errorMessage={error("email")}
            />
          </div>
          <p className="text-sm text-slate-600">The manager will use this email to sign in.</p>
        </>
      )}
    </div>
  );
}
