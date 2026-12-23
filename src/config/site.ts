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
  /** TODO: production domain. One value controls every absolute URL. */
  url: 'https://nawora.example',

  name: 'Nawora Innovations',
  shortName: 'Nawora',
  /** TODO: the new legal entity. */
  legalName: 'Nawora Innovations Ltd',
  /** The software family: Vero became Nawora. */
  productName: PRODUCT_NAME,
  slogan: 'Behind Every Better Business.',
  foundingDate: '2023',
  description: `Websites, custom software, ${PRODUCT_NAME} ERP, CRM and HRM, digital marketing, branding, design and printing from Nawora Innovations in Sri Lanka.`,

  certifications: CERTIFICATIONS,
  locale: 'en',
  language: 'en-LK',
  region: 'LK',
  currency: 'LKR',

  /** Public contact details. */
  email: 'naworainnovations@gmail.com',
  telephone: PHONE_TEL,

  /** The single phone line: calls and WhatsApp for every service. */
  phone: { tel: PHONE_TEL, display: PHONE_DISPLAY, whatsapp: WHATSAPP },

  /** Local search content uses this as a service area, not as a visit address. */
  serviceAreaCity: 'Kandana',

  areaServed: ['Sri Lanka', 'United Kingdom', 'Canada', 'Australia', 'United States', 'Spain', 'UAE (Dubai)', 'Singapore', 'Malaysia', 'France', 'Maldives'],
  knowsLanguage: ['en', 'si'],

  /** Public social profiles used by structured data and the site footer. */
  sameAs: [
    'https://www.linkedin.com/company/nawora-innovations/',
    'https://www.tiktok.com/@nawora.innovation?_r=1&_t=ZS-9CTFhv7p2bH',
    'https://www.facebook.com/share/1Hsy37zMb4/',
    'https://www.instagram.com/nawora.innovations?dmpr=dmVmMXdieXNub3A3',
  ],

  /** Search-engine and analytics IDs, filled in at launch. */
  verification: {
    google: '',
    bing: '',
  },
  analytics: {
    ga4: '',
  },
  indexnow: {
    key: '',
  },

  brand: {
    logoOnDark: '/brand/nawora-logo-on-dark.svg',
    logoOnLight: '/brand/nawora-logo-on-light.svg',
    stackedOnDark: '/brand/nawora-stacked-on-dark.svg',
    stackedOnLight: '/brand/nawora-stacked-on-light.svg',
    appIconRed: '/brand/nawora-app-icon-red.svg',
    logoSchema: '/brand/nawora-logo.png',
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
