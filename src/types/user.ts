import { z } from 'zod';

export const GENDERS = ['masculino', 'femenino', 'no_indica'] as const;
export const genderSchema = z.enum(GENDERS);
export type Gender = z.infer<typeof genderSchema>;

/** Current version of the privacy policy; bump it when the text changes. */
export const PRIVACY_POLICY_VERSION = '2026-12-draft';

/**
 * users/{uid}. Created when the user accepts the privacy policy (no personal
 * data is stored before consent). Personal fields stay optional until the
 * "Datos de perfil" onboarding step.
 */
export const userProfileSchema = z.object({
  nombre: z.string().trim().min(1).max(80).optional(),
  apellidos: z.string().trim().min(1).max(120).optional(),
  email: z.string().email(),
  fechaNacimiento: z.date().optional(),
  genero: genderSchema.optional(),
  photoURL: z.string().url().optional(),
  conditionIds: z.array(z.string().min(1)).max(50),
  privacyAcceptedAt: z.date(),
  privacyVersion: z.string().min(1),
  profileCompleted: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type UserProfile = z.infer<typeof userProfileSchema>;

export type PersonalData = Required<
  Pick<UserProfile, 'nombre' | 'apellidos' | 'fechaNacimiento' | 'genero'>
>;

export function hasPersonalData(profile: Partial<UserProfile> | null | undefined): boolean {
  return Boolean(profile?.nombre && profile.apellidos && profile.fechaNacimiento && profile.genero);
}
