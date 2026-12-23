import { SITE, ADDRESS_ONE_LINE, MAP_URL } from '../config/site';
import { PACKAGE_TOKENS } from './packages';

const DOMAIN = new URL(SITE.url).hostname;

/**
 * Fills the {{TOKENS}} written by scripts/migrate.mjs from the site config.
 * Changing SITE.url or SITE.name updates every migrated page.
 */
const TOKENS: Record<string, string> = {
  '{{SITE_NAME}}': SITE.name,
  '{{SITE_NAME_UPPER}}': SITE.name.toUpperCase(),
  '{{LEGAL_NAME}}': SITE.legalName,
  '{{LEGAL_NAME_UPPER}}': SITE.legalName.toUpperCase(),
  '{{PRODUCT_NAME}}': SITE.productName,
  '{{EMAIL}}': SITE.email,
  '{{SITE_URL}}': SITE.url,
  '{{DOMAIN}}': DOMAIN,
  '{{ADDRESS}}': ADDRESS_ONE_LINE,
  '{{ADDRESS_SHORT}}': `${SITE.address.streetAddress}, ${SITE.address.locality} ${SITE.address.postalCode}`,
  '{{STREET}}': SITE.address.streetAddress,
  '{{CITY}}': SITE.address.locality,
  '{{POSTAL_CODE}}': SITE.address.postalCode,
  '{{MAP_URL}}': MAP_URL,
};
TOKENS['{{TEL}}'] = SITE.phone.display;
TOKENS['{{TEL_RAW}}'] = SITE.phone.tel;
TOKENS['{{WA}}'] = SITE.phone.whatsapp;
Object.assign(TOKENS, PACKAGE_TOKENS); // the marketing packages and their prices

export function brand(text = ''): string {
  return text.replace(/\{\{[A-Z_]+\}\}/g, (token) => TOKENS[token] ?? token);
}

/** Replaces tokens in every string of a JSON value. */
export function brandDeep<T>(value: T): T {
  if (typeof value === 'string') return brand(value) as T;
  if (Array.isArray(value)) return value.map((v) => brandDeep(v)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, brandDeep(v)])
    ) as T;
  }
  return value;
}
