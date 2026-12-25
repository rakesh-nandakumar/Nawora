import { SITE } from '../config/site';
import { COMPANIES, GROUP, companyForPath, type Company } from '../config/companies';
import { COMPANY_TOKENS } from './companies';
import { PACKAGE_TOKENS } from './packages';

const DOMAIN = new URL(SITE.url).hostname;

/**
 * Fills the {{TOKENS}} written by scripts/migrate.mjs from the site config.
 * Changing SITE.url or a name updates every migrated page.
 *
 * {{SITE_NAME}}, {{LEGAL_NAME}} and {{EMAIL}} depend on the page: a printing page speaks as Nawora
 * Printing, a marketing page as Nawora Media, and pages about the whole business as the group
 * (see companyForPath). {{GROUP}}, {{INNOVATIONS}}, {{MEDIA}} and {{PRINTING}} name one of them anywhere.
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
  '{{ADDRESS}}': '',
  '{{ADDRESS_SHORT}}': '',
  '{{STREET}}': '',
  '{{CITY}}': SITE.serviceAreaCity,
  '{{POSTAL_CODE}}': '',
  '{{MAP_URL}}': '',
};
TOKENS['{{TEL}}'] = SITE.phone.display;
TOKENS['{{TEL_RAW}}'] = SITE.phone.tel;
TOKENS['{{WA}}'] = SITE.phone.whatsapp;
Object.assign(TOKENS, PACKAGE_TOKENS); // the marketing packages and their prices
Object.assign(TOKENS, COMPANY_TOKENS); // the company cards
Object.assign(TOKENS, {
  '{{GROUP}}': GROUP.name,
  '{{GROUP_FULL}}': GROUP.fullName,
  '{{INNOVATIONS}}': COMPANIES.innovations.name,
  '{{MEDIA}}': COMPANIES.media.name,
  '{{PRINTING}}': COMPANIES.printing.name,
});

/** The tokens that change with the company a page belongs to. */
function companyTokens(c: Company | null): Record<string, string> {
  if (!c) return {};
  const legal = c.legalName ?? c.name;
  return {
    '{{SITE_NAME}}': c.name,
    '{{SITE_NAME_UPPER}}': c.name.toUpperCase(),
    '{{LEGAL_NAME}}': legal,
    '{{LEGAL_NAME_UPPER}}': legal.toUpperCase(),
    '{{EMAIL}}': c.email ?? GROUP.email, // until a company has its own address, its mail goes to the main one
  };
}

/** `path` is the page the text appears on; without it the text speaks for the group. */
export function brand(text = '', path = '/'): string {
  const own = companyTokens(companyForPath(path));
  return text
    .replace(/\{\{[A-Z_]+\}\}/g, (token) => own[token] ?? TOKENS[token] ?? token)
    .replaceAll('Innovations’s', 'Innovations’'); // {{SITE_NAME}}’s, for a name that ends in s
}

/** Replaces tokens in every string of a JSON value. */
export function brandDeep<T>(value: T, path = '/'): T {
  if (typeof value === 'string') return brand(value, path) as T;
  if (Array.isArray(value)) return value.map((v) => brandDeep(v, path)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, brandDeep(v, path)])
    ) as T;
  }
  return value;
}
