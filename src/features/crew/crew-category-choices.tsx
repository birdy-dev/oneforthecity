import type { CrewCategory } from "@/src/features/crew/crew-categories";
import {
  crewCategories,
  crewCategoryLabels,
  maxCrewCategories,
  u16CrewEligibilityMessage,
} from "@/src/features/crew/crew-categories";
import { CrewCheckboxCard } from "@/src/features/crew/crew-fields";

export function isCategoryEligible(category: CrewCategory, u16Eligible: boolean) {
  return u16Eligible || !category.startsWith("u16_");
}

export function CrewCategoryChoices({
  selected,
  u16Eligible,
  disabled,
  onChange,
}: {
  selected: CrewCategory[];
  u16Eligible: boolean;
  disabled?: boolean;
  onChange: (categories: CrewCategory[]) => void;
}) {
  return (
    <>
      <div className="grid gap-2">
        {crewCategories.map((category) => {
          const checked = selected.includes(category);
          const selectable =
            isCategoryEligible(category, u16Eligible) && selected.length < maxCrewCategories;
          return (
            <CrewCheckboxCard
              key={category}
              checked={checked}
              disabled={disabled || (!checked && !selectable)}
              onCheckedChange={(nextChecked) =>
                onChange(
                  nextChecked
                    ? [...selected, category]
                    : selected.filter((choice) => choice !== category),
                )
              }
            >
              {crewCategoryLabels[category]}
            </CrewCheckboxCard>
          );
        })}
      </div>
      {!u16Eligible && <p className="text-sm text-slate-600">{u16CrewEligibilityMessage}</p>}
    </>
  );
}
