import { parse, type HTMLElement } from 'node-html-parser';

import { alertCategoryOf } from '@/domain/alerts/classify';
import type { AlertPage, ListedAlert } from '@/domain/alerts/sync';
import { normalizeSearch } from '@/domain/history/history';
import type { AlertProduct } from '@/types';

import { alertUrl } from './aesanClient';

/**
 * Reads AESAN's alert pages (D-33). Their layout, checked on 2026-12-17:
 * - list: one section per kind, its heading in h2[data-section] and its
 *   alerts as a.seeMoreCardSlide (date and title inside);
 * - alert: the title in the h1, the date in .pageInfo__date, the kind in
 *   .pageInfo__category, then .post-container blocks: a summary and the
 *   details, with the product data as "Label: value" lines.
 */

const ALERT_ID = /^\/alertas\/(\d{4}_\d+(?:_[a-z0-9]+)*)\/?$/;

const MONTHS: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

/** A calendar date, at noon UTC so that it shows the same day everywhere. */
function day(year: number, month: number, date: number): Date | null {
  if (!year || !month || !date) return null;
  return new Date(Date.UTC(year, month - 1, date, 12));
}

/** "16 Diciembre 2026" or "27/11/2026". */
export function parseAesanDate(text: string): Date | null {
  const plain = normalizeSearch(text);
  const numeric = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(plain);
  if (numeric) return day(Number(numeric[3]), Number(numeric[2]), Number(numeric[1]));
  const written = /(\d{1,2})\s+(?:de\s+)?([a-z]+)\s+(?:de\s+)?(\d{4})/.exec(plain);
  if (written) return day(Number(written[3]), MONTHS[written[2] ?? ''] ?? 0, Number(written[1]));
  return null;
}

const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The alerts on the list page, newest first as AESAN shows them. */
export function parseAlertList(html: string): ListedAlert[] {
  const seen = new Set<string>();
  const alerts: ListedAlert[] = [];
  for (const section of parse(html).querySelectorAll('section')) {
    const heading = section.querySelector('h2[data-section]');
    if (!heading) continue;
    const category = alertCategoryOf(heading.getAttribute('data-section') ?? heading.text);
    for (const card of section.querySelectorAll('a.seeMoreCardSlide')) {
      const id = ALERT_ID.exec(card.getAttribute('href') ?? '')?.[1];
      const publishedAt = parseAesanDate(
        card.querySelector('.seeMoreCard-heading__value')?.text ?? '',
      );
      const title = squash(
        card.querySelector('.seeMoreCard__text')?.text ?? card.getAttribute('title') ?? '',
      );
      if (!id || !publishedAt || !title || seen.has(id)) continue;
      seen.add(id);
      alerts.push({ id, url: alertUrl(id), title, publishedAt, category });
    }
  }
  return alerts;
}

/** Product data labels AESAN uses, by the field they fill. */
const FIELDS: Record<string, keyof AlertProduct> = {
  'nombre del producto': 'name',
  'denominacion del producto': 'name',
  denominacion: 'name',
  marca: 'brand',
  marcas: 'brand',
  'marca comercial': 'brand',
  'marcas comerciales': 'brand',
  lote: 'lots',
  lotes: 'lots',
  'numero de lote': 'lots',
  'numero de lotes': 'lots',
  'numeros de lote': 'lots',
  'numeros de lotes': 'lots',
  'fecha de consumo preferente': 'bestBefore',
  'fechas de consumo preferente': 'bestBefore',
  'fecha de caducidad': 'bestBefore',
  'fechas de caducidad': 'bestBefore',
  peso: 'format',
  'peso de unidad': 'format',
  'peso neto': 'format',
  'aspecto del producto': 'format',
  formato: 'format',
  presentacion: 'format',
  envase: 'format',
};

/** Longest value kept per field (foodAlertSchema). */
const MAX_LENGTH: Record<keyof AlertProduct, number> = {
  name: 300,
  brand: 200,
  lots: 500,
  bestBefore: 300,
  format: 300,
};

function field(line: string): [keyof AlertProduct, string] | null {
  const match = /^([^:]{3,45}):\s*(.+)$/.exec(line);
  if (!match) return null;
  const key = FIELDS[normalizeSearch(match[1] ?? '').replace(/\s+/g, ' ')];
  const value = squash(match[2] ?? '').replace(/\.$/, '');
  return key && value ? [key, value] : null;
}

function setField(product: AlertProduct, key: keyof AlertProduct, value: string): void {
  const joined = product[key] ? `${product[key]}; ${value}` : value;
  product[key] = joined.slice(0, MAX_LENGTH[key]);
}

function lines(element: HTMLElement): string[] {
  return element.structuredText
    .split('\n')
    .map(squash)
    .filter((line) => line.length > 0);
}

/**
 * Products named in the details: a new one starts at each "Nombre del
 * producto". When the names come as a plain list instead, the data given
 * once (brand, lots…) applies to each of them.
 */
function parseProducts(details: HTMLElement[]): AlertProduct[] {
  const products: AlertProduct[] = [];
  for (const line of details.flatMap(lines)) {
    const parsed = field(line);
    if (!parsed) continue;
    const [key, value] = parsed;
    if (key === 'name' || products.length === 0) products.push({});
    setField(products[products.length - 1]!, key, value);
  }
  if (products.some((product) => product.name)) return products;
  // Plain list items, not lists of links ("Puede ampliar información…").
  const names = details
    .flatMap((element) => element.querySelectorAll('li'))
    .filter((item) => !item.querySelector('a'))
    .map((item) => squash(item.text))
    .filter((name) => name.length > 0 && !field(name));
  if (names.length === 0) return products;
  const shared = products[0] ?? {};
  return names.slice(0, 50).map((name) => ({ ...shared, name: name.slice(0, MAX_LENGTH.name) }));
}

/** One alert's page. */
export function parseAlertPage(html: string): AlertPage {
  const root = parse(html);
  const posts = root.querySelectorAll('.post-container');
  const details = posts.slice(1);
  const distribution = details
    .flatMap(lines)
    .find((line) => normalizeSearch(line).includes('distribucion'));
  const categoryLabel = root.querySelector('.pageInfo__category')?.text ?? '';
  return {
    title: squash(root.querySelector('h1')?.text ?? ''),
    publishedAt: parseAesanDate(root.querySelector('.pageInfo__date')?.text ?? ''),
    category: categoryLabel.trim() ? alertCategoryOf(categoryLabel) : null,
    summary: (posts[0] ? lines(posts[0]).join('\n') : '').slice(0, 5000),
    products: parseProducts(details),
    ...(distribution !== undefined && { distribution: distribution.slice(0, 1000) }),
  };
}
