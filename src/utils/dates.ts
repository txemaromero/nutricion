import { format } from 'date-fns';
import { es } from 'date-fns/locale';

/** "3 de marzo de 1955" */
export function formatLongDate(date: Date): string {
  return format(date, "d 'de' MMMM 'de' yyyy", { locale: es });
}

/** "15/12/2026" */
export function formatShortDate(date: Date): string {
  return format(date, 'dd/MM/yyyy', { locale: es });
}

export type DayPart = 'morning' | 'afternoon' | 'night';

/** Greeting slot: mañana 6–13 h, tarde 14–20 h, noche el resto. */
export function dayPart(date: Date = new Date()): DayPart {
  const hour = date.getHours();
  if (hour >= 6 && hour < 14) return 'morning';
  if (hour >= 14 && hour < 21) return 'afternoon';
  return 'night';
}
