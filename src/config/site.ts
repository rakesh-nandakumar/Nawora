import { COMPANIES, GROUP } from './companies.ts';

/**
 * Single source of truth for everything brand- or business-related.
 *
 * LAUNCH CHECKLIST: every value marked TODO is a placeholder for the new
 * business. Change it here and the whole site follows: canonical URLs, schema
 * IDs, the sitemap, robots.txt, llms.txt, the RSS feed, the web manifest, the
 * header, the footer and every migrated page (which stores {{TOKENS}}).
 */
export const PRODUCT_NAME = 'Nawora';

/** The one phone number: calls and WhatsApp, for every service. */
const PHONE_DISPLAY = '+94 78 885 833';
const PHONE_TEL = '+9478885833';
const WHATSAPP = '9478885833';

/** Certifications the business holds. Empty: Nawora has no ISO certification. */
const CERTIFICATIONS: Array<{ name: string; issuer: string }> = [];

export const SITE = {
  /** Production domain. One value controls every absolute URL. */
  url: 'https://nawora.lk',

  /** The group. Its three companies, with their emails and social profiles, are in companies.ts. */
  name: GROUP.name,
  fullName: GROUP.fullName,
  shortName: 'Nawora',
  /** The registered company that owns and runs this website. */
  legalName: COMPANIES.innovations.legalName!,
  /** The software family: Vero became Nawora. */
  productName: PRODUCT_NAME,
  slogan: 'Behind Every Better Business.',
  foundingDate: '2023',
  description: `Websites, custom software, ${PRODUCT_NAME} ERP, CRM and HRM, social media, digital marketing, branding and printing from ${GROUP.fullName} in Sri Lanka.`,

  certifications: CERTIFICATIONS,
  locale: 'en',
  language: 'en-LK',
  region: 'LK',
  currency: 'LKR',

  /** General enquiries. Each company's own address is in companies.ts. */
  email: GROUP.email,
  telephone: PHONE_TEL,

  /** The single phone line: calls and WhatsApp for all three companies. */
  phone: { tel: PHONE_TEL, display: PHONE_DISPLAY, whatsapp: WHATSAPP },

  /** Local search content uses this as a service area, not as a visit address. */
  serviceAreaCity: 'Kandana', // in Gampaha District

  areaServed: ['Sri Lanka', 'United Kingdom', 'Canada', 'Australia', 'United States', 'Spain', 'UAE (Dubai)', 'Singapore', 'Malaysia', 'France', 'Maldives'],
  knowsLanguage: ['en', 'si'],

  /** Search-engine and analytics IDs, filled in at launch. */
  verification: {
    google: '',
    bing: '',
  },
  analytics: {
    ga4: '',
  },
  indexnow: {
    key: '3f36b7a0116f6d5609532649f929d84d', // public by design: served at /<key>.txt, sent by `npm run indexnow`
  },

  brand: {
    logoOnDark: GROUP.logo.onDark,
    logoOnLight: GROUP.logo.onLight,
    stackedOnDark: GROUP.logo.stackedOnDark,
    stackedOnLight: GROUP.logo.stackedOnLight,
    appIconRed: '/brand/nawora-app-icon-red.svg',
    logoSchema: GROUP.logo.schema,
    symbol: '/brand/nawora-symbol-on-dark.svg',
    ogDefault: '/brand/og-default.png',
    themeColor: '#0B0B0B',
  },
} as const;

export type Site = typeof SITE;

/** Absolute URL for a path, e.g. url('/contacts/') → https://…/contacts/ */
export function url(path = '/'): string {
  if (/^https?:\/\//.test(path)) return path;
  return SITE.url + (path.startsWith('/') ? path : `/${path}`);
}
