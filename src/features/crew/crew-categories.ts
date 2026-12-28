export const crewCategories = ["breaking", "openstyle", "u16_breaking", "u16_openstyle"] as const;

export type CrewCategory = (typeof crewCategories)[number];

export const crewCategoryLabels = {
  breaking: "Breaking",
  openstyle: "Open Style",
  u16_breaking: "U16 Breaking",
  u16_openstyle: "U16 Open Style",
} satisfies Record<CrewCategory, string>;

export const maxCrewCategories = 2;
export const u16CrewEligibilityMessage = "U16 categories require every member to be under 16.";

// Breaking is orange and Open Style is violet; U16 uses a lighter shade of the same color.
export const crewCategoryColors = {
  breaking: {
    badge: "bg-orange-100 text-orange-800",
    dot: "bg-orange-600",
    activeDot: "bg-white",
    active: "border-orange-700 bg-orange-700 text-white",
    activeCount: "text-orange-100",
  },
  u16_breaking: {
    badge: "bg-orange-50 text-orange-700 ring-1 ring-orange-200 ring-inset",
    dot: "bg-orange-300",
    activeDot: "bg-orange-600",
    active: "border-orange-300 bg-orange-200 text-orange-900",
    activeCount: "text-orange-800",
  },
  openstyle: {
    badge: "bg-violet-100 text-violet-800",
    dot: "bg-violet-600",
    activeDot: "bg-white",
    active: "border-violet-700 bg-violet-700 text-white",
    activeCount: "text-violet-100",
  },
  u16_openstyle: {
    badge: "bg-violet-50 text-violet-700 ring-1 ring-violet-200 ring-inset",
    dot: "bg-violet-300",
    activeDot: "bg-violet-600",
    active: "border-violet-300 bg-violet-200 text-violet-900",
    activeCount: "text-violet-800",
  },
} satisfies Record<
  CrewCategory,
  { badge: string; dot: string; activeDot: string; active: string; activeCount: string }
>;
