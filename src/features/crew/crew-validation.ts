import { z } from "zod";

import { crewCategories, maxCrewCategories } from "@/src/features/crew/crew-categories";
import { idInput } from "@/src/lib/db/id";

export const crewNameInput = z
  .string()
  .trim()
  .min(1, "Enter a crew name.")
  .max(100, "Use 100 characters or fewer.")
  .regex(/[\p{L}\p{N}]/u, "Enter a crew name with at least one letter or number.");

export const managerNameInput = z
  .string()
  .trim()
  .min(1, "Enter the manager name.")
  .max(100, "Use 100 characters or fewer.");
export const managerEmailInput = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid manager email."));

export const createCrewInput = z.object({
  name: crewNameInput,
});
export const deleteCrewInput = z.object({ id: idInput });

export const requestCrewCodeInput = z.object({
  email: managerEmailInput,
  purpose: z.enum(["sign-in", "register"]).default("sign-in"),
});
export const crewCodeResendCooldownSeconds = 15;
export const crewCodeInput = z.string().regex(/^[0-9]{6}$/, "Enter the six-digit code.");
export const verifyCrewCodeInput = z.object({
  email: managerEmailInput,
  otp: crewCodeInput,
  registration: createCrewInput.extend({ managerName: managerNameInput }).optional(),
});

export function crewSlugForName(name: string) {
  return name
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
}

export const crewSlugInput = z.string().min(1).max(300);
export const reopenCrewInput = z.object({ slug: crewSlugInput });
export const crewCategoriesInput = z
  .array(z.enum(crewCategories))
  .max(maxCrewCategories, `Select up to ${maxCrewCategories} categories.`)
  .refine((categories) => new Set(categories).size === categories.length, {
    message: "Select each category only once.",
  });
export const registeredCategoriesInput = crewCategoriesInput.min(
  1,
  "Select at least one category.",
);
export const finalizeCrewInput = z.object({
  slug: crewSlugInput,
  categories: registeredCategoriesInput,
});
const instagramInput = z
  .string()
  .trim()
  .regex(/^(?:@?[a-zA-Z0-9._]{1,30})?$/, "Enter a valid Instagram handle.")
  .transform((value) => value.replace(/^@/, ""));

const crewDetailsInput = z.object({
  name: crewNameInput,
  city: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  bio: z.string().max(500, "Use 500 characters or fewer.").trim().optional(),
  instagram: instagramInput.optional(),
});
const crewEdit = { slug: crewSlugInput, crewId: idInput, revision: z.int().nonnegative() };
export const saveCrewInput = crewDetailsInput.extend(crewEdit);
export const crewDetailsFormInput = crewDetailsInput.required();

export const crewMemberFormInput = z.object({
  firstName: z.string().trim().min(1, "Enter a first name.").max(100),
  lastName: z.string().trim().min(1, "Enter a last name.").max(100),
  alias: z.string().trim().max(100),
  instagram: instagramInput,
  under16: z.boolean(),
});
export const addCrewMemberInput = crewMemberFormInput
  .partial({ alias: true, instagram: true })
  .extend({ slug: crewSlugInput, under16: crewMemberFormInput.shape.under16.default(false) });
export const crewMemberIdInput = idInput;
export const deleteCrewMemberInput = z.object({ ...crewEdit, id: crewMemberIdInput });
export const updateCrewMemberInput = crewMemberFormInput.extend(deleteCrewMemberInput.shape);
