export const MIN_PASSWORD_LENGTH = 8;

export type PasswordStrength = 'empty' | 'tooShort' | 'weak' | 'medium' | 'strong';

/**
 * Simple, explainable strength estimate for the registration form: length
 * plus character variety. The only hard rule is the 8-character minimum.
 */
export function passwordStrength(password: string): PasswordStrength {
  if (password.length === 0) return 'empty';
  if (password.length < MIN_PASSWORD_LENGTH) return 'tooShort';
  let score = 0;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (score >= 3) return 'strong';
  if (score >= 1) return 'medium';
  return 'weak';
}
