import { crewCategories, type CrewCategory } from "@/src/features/crew/crew-categories";
import { CrewCategoryBadge } from "@/src/features/crew/crew-category-badge";

export function CrewCategoryList({
  registeredCategories,
}: {
  registeredCategories?: readonly CrewCategory[];
}) {
  return (
    <ul
      aria-label={registeredCategories ? "Registered categories" : "Available battle categories"}
      className="flex flex-wrap gap-2"
    >
      {(registeredCategories ?? crewCategories).map((category) => (
        <li key={category}>
          <CrewCategoryBadge category={category} className="px-3 py-1 text-sm" />
        </li>
      ))}
    </ul>
  );
}
