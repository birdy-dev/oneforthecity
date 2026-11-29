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
