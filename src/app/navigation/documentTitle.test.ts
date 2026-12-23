import { documentTitle } from './documentTitle';

describe('documentTitle (web page title, WCAG 2.4.2)', () => {
  it('names the page after the visible heading of the screen', () => {
    expect(documentTitle('Login')).toBe('Login · Nutrición');
    expect(documentTitle('Alerts')).toBe('Alertas alimentarias · Nutrición');
    expect(documentTitle('ProductDetail')).toBe('Detalle del producto · Nutrición');
  });

  it('has a title of its own for every screen', () => {
    const screens = [
      'Welcome',
      'Login',
      'Register',
      'Privacy',
      'PrivacyPolicy',
      'PersonalData',
      'Conditions',
      'EditConditions',
      'Home',
      'Scan',
      'Profile',
      'ProductDetail',
      'History',
      'ChangePassword',
      'ChangeEmail',
      'Alerts',
      'RegisterProduct',
      'CompleteProduct',
    ];
    for (const name of screens) {
      expect(documentTitle(name)).toMatch(/^[^.]+ · Nutrición$/);
    }
  });

  it('falls back to the app name', () => {
    expect(documentTitle(undefined)).toBe('Nutrición');
    expect(documentTitle('Unknown')).toBe('Nutrición');
  });
});
