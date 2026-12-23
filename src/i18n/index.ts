import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { es } from './es';

export const defaultNS = 'translation';
export const resources = { es: { translation: es } } as const;

/** Dedicated i18next instance (synchronous init: resources are bundled). */
export const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: 'es',
  fallbackLng: 'es',
  defaultNS,
  // Single namespace: ":" is not a namespace separator (keys like "en:milk").
  nsSeparator: false,
  initAsync: false,
  interpolation: { escapeValue: false },
});

export const t = i18n.t.bind(i18n);
