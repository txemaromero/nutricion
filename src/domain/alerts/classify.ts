import type { AlertCategory, AlertKind } from '@/types';

import { normalizeSearch } from '../history/history';

/** Category of an alert from AESAN's section heading or page label. */
export function alertCategoryOf(label: string): AlertCategory {
  const text = normalizeSearch(label);
  if (text.includes('complementos')) return 'supplements';
  if (text.includes('alergia') || text.includes('intolerancia')) return 'allergy';
  return 'general';
}

/** A new alert, more information on an earlier one, or its withdrawal. */
export function alertKindOf(title: string): AlertKind {
  const text = normalizeSearch(title);
  if (text.startsWith('ampliacion')) return 'update';
  if (text.includes('retirada de la alerta')) return 'withdrawal';
  return 'alert';
}
