import { dayPart, formatLongDate, formatShortDate } from './dates';
import { passwordStrength } from './passwordStrength';
import { isValidEmail, loginSchema, personalDataSchema, registerSchema } from './validation';

describe('passwordStrength', () => {
  it.each([
    ['', 'empty'],
    ['abc', 'tooShort'],
    ['abcdefgh', 'weak'],
    ['abcdefgh1', 'medium'],
    ['Abcdefgh1', 'medium'],
    ['Abcdefgh1!', 'strong'],
    ['una frase muy larga 2026', 'strong'],
  ] as const)('%j → %s', (password, expected) => {
    expect(passwordStrength(password)).toBe(expected);
  });
});

describe('dates', () => {
  it('formats dates in Spanish', () => {
    expect(formatLongDate(new Date(1955, 2, 3))).toBe('3 de marzo de 1955');
    expect(formatShortDate(new Date(2026, 11, 15))).toBe('15/12/2026');
  });

  it.each([
    [7, 'morning'],
    [13, 'morning'],
    [14, 'afternoon'],
    [20, 'afternoon'],
    [21, 'night'],
    [3, 'night'],
  ] as const)('%d h → %s', (hour, part) => {
    expect(dayPart(new Date(2026, 11, 15, hour))).toBe(part);
  });
});

describe('validation schemas', () => {
  const now = new Date(2026, 11, 15);
  const valid = {
    nombre: 'Ana',
    apellidos: 'García',
    fechaNacimiento: new Date(1955, 2, 3),
    genero: 'femenino' as const,
  };

  it('validates emails', () => {
    expect(isValidEmail(' ana@example.com ')).toBe(true);
    expect(isValidEmail('ana@')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('requires email and password to log in', () => {
    const result = loginSchema().safeParse({ email: '', password: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.message)).toEqual([
      'Este campo es obligatorio',
      'Este campo es obligatorio',
    ]);
  });

  it('accepts valid personal data and trims names', () => {
    const result = personalDataSchema(now).parse({ ...valid, nombre: '  Ana ' });
    expect(result.nombre).toBe('Ana');
  });

  it.each([
    [{ fechaNacimiento: new Date(2027, 0, 1) }, 'La fecha no puede ser futura'],
    [{ fechaNacimiento: new Date(1890, 0, 1) }, 'Revisa el año de nacimiento'],
    [{ fechaNacimiento: new Date(2015, 0, 1) }, 'Debes tener al menos 14 años'],
    [{ fechaNacimiento: undefined }, 'Indica tu fecha de nacimiento'],
    [{ genero: undefined }, 'Selecciona una opción'],
    [{ nombre: '' }, 'Este campo es obligatorio'],
    [{ apellidos: 'x'.repeat(121) }, 'Es demasiado largo'],
  ])('rejects %j', (override, message) => {
    const result = personalDataSchema(now).safeParse({ ...valid, ...override });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it('requires an 8-character password to register', () => {
    const base = { ...valid, email: 'ana@example.com' };
    expect(registerSchema(now).safeParse({ ...base, password: '1234567' }).success).toBe(false);
    expect(registerSchema(now).safeParse({ ...base, password: '12345678' }).success).toBe(true);
  });
});
