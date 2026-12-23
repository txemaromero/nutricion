import { OffError } from '@/data/off/offClient';

import { reportBackgroundError, scanErrorMessage } from './useProduct';

describe('scanErrorMessage', () => {
  it.each([
    ['network', /No hay conexión/],
    ['timeout', /tarda demasiado/],
    ['rate_limited', /Espere un minuto/],
    ['server', /no responde ahora mismo/],
  ] as const)('explains %s errors', (kind, message) => {
    expect(scanErrorMessage(new OffError(kind, 'x'))).toMatch(message);
  });

  it('falls back to a generic message', () => {
    expect(scanErrorMessage(new Error('x'))).toMatch(/error inesperado/);
  });
});

describe('reportBackgroundError', () => {
  it('logs only the error type, never data', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    reportBackgroundError(new TypeError('Diabetes Nutella 3017620422003'));
    expect(warn).toHaveBeenCalledWith('Background task failed:', 'TypeError');
    warn.mockRestore();
  });
});
