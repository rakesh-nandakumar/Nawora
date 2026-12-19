import { SITE, ADDRESS_ONE_LINE, MAP_URL } from '../config/site';

const DOMAIN = new URL(SITE.url).hostname;
const department = (key: string) => SITE.departments.find((d) => d.key === key) ?? SITE.departments[0];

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
  '{{REG_NO}}': SITE.regNo,
  '{{ADDRESS}}': ADDRESS_ONE_LINE,
  '{{ADDRESS_SHORT}}': `${SITE.address.streetAddress}, ${SITE.address.locality} ${SITE.address.postalCode}`,
  '{{STREET}}': SITE.address.streetAddress,
  '{{CITY}}': SITE.address.locality,
  '{{POSTAL_CODE}}': SITE.address.postalCode,
  '{{MAP_URL}}': MAP_URL,
};
for (const key of ['printing', 'web', 'design']) {
  const d = department(key);
  const token = key.toUpperCase();
  TOKENS[`{{TEL_${token}}}`] = d.display;
  TOKENS[`{{TEL_${token}_RAW}}`] = d.tel;
  TOKENS[`{{WA_${token}}}`] = d.whatsapp;
}
TOKENS['{{TEL_OFFICE}}'] = SITE.office.display;
TOKENS['{{TEL_OFFICE_RAW}}'] = SITE.office.tel;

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
