import { differenceInYears } from 'date-fns';
import { z } from 'zod';

import { t } from '@/i18n';
import { GENDERS } from '@/types';

import { MIN_PASSWORD_LENGTH } from './passwordStrength';

/** Minimum age to consent to the processing of personal data in Spain (LOPDGDD art. 7). */
export const MIN_AGE = 14;
export const MIN_BIRTH_YEAR = 1900;

export const emailField = () =>
  z
    .string()
    .trim()
    .min(1, { error: t('validation.required') })
    .pipe(z.email({ error: t('validation.email') }));

export const nameField = (max: number) =>
  z
    .string()
    .trim()
    .min(1, { error: t('validation.required') })
    .max(max, { error: t('validation.nameMax') });

export const birthDateField = (now: Date = new Date()) =>
  z
    .date({ error: t('validation.birthDate') })
    .refine((d) => d.getTime() <= now.getTime(), { error: t('validation.birthDateFuture') })
    .refine((d) => d.getFullYear() >= MIN_BIRTH_YEAR, { error: t('validation.birthDateTooOld') })
    .refine((d) => d.getTime() > now.getTime() || differenceInYears(now, d) >= MIN_AGE, {
      error: t('validation.minAge'),
    });

export const genderField = () => z.enum(GENDERS, { error: t('validation.gender') });

export const loginSchema = () =>
  z.object({
    email: emailField(),
    password: z.string().min(1, { error: t('validation.required') }),
  });
export type LoginForm = z.infer<ReturnType<typeof loginSchema>>;

export const personalDataSchema = (now?: Date) =>
  z.object({
    nombre: nameField(80),
    apellidos: nameField(120),
    fechaNacimiento: birthDateField(now),
    genero: genderField(),
  });
export type PersonalDataForm = z.infer<ReturnType<typeof personalDataSchema>>;

export const registerSchema = (now?: Date) =>
  personalDataSchema(now).extend({
    email: emailField(),
    password: z.string().min(MIN_PASSWORD_LENGTH, { error: t('validation.passwordMin') }),
  });
export type RegisterForm = z.infer<ReturnType<typeof registerSchema>>;

export function isValidEmail(value: string): boolean {
  return emailField().safeParse(value).success;
}
