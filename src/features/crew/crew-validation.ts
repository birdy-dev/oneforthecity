import { z } from "zod";

export const crewNameInput = z
  .string()
  .trim()
  .min(1, "Enter a crew name.")
  .max(100, "Use 100 characters or fewer.")
  .regex(/[\p{L}\p{N}]/u, "Enter a crew name with at least one letter or number.");

export const managerNameInput = z.string().trim().min(1, "Enter the manager name.").max(100);
export const managerEmailInput = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid manager email."));

export const createCrewInput = z.object({
  name: crewNameInput,
});

export const requestCrewCodeInput = z.object({ email: managerEmailInput });
export const crewCodeResendCooldownSeconds = 20;
export const crewCodeInput = z.string().regex(/^[0-9]{6}$/, "Enter the six-digit code.");
export const verifyCrewCodeInput = requestCrewCodeInput.extend({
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
const crewDetailsInput = z.object({
  name: crewNameInput,
  city: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  bio: z.string().max(500, "Use 500 characters or fewer.").trim().optional(),
  instagram: z
    .string()
    .trim()
    .regex(/^(?:@?[a-zA-Z0-9._]{1,30})?$/, "Enter a valid Instagram handle.")
    .transform((value) => value.replace(/^@/, ""))
    .optional(),
});
export const saveCrewInput = crewDetailsInput.extend({ slug: crewSlugInput });
export const crewDetailsFormInput = crewDetailsInput.required();
