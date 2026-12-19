import { Badge } from "@/src/components/ui/badge";
import {
  crewCategories,
  crewCategoryLabels,
  type CrewCategory,
} from "@/src/features/crew/crew-categories";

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
          <Badge className="bg-ui-muted px-3 py-1 text-sm text-inherit">
            {crewCategoryLabels[category]}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
