/**
 * Single source of truth for everything brand- or business-related.
 *
 * LAUNCH CHECKLIST: every value marked TODO is a placeholder for the new
 * business. Change it here and the whole site follows: canonical URLs, schema
 * IDs, the sitemap, robots.txt, llms.txt, the RSS feed, the web manifest, the
 * header, the footer and every migrated page (which stores {{TOKENS}}).
 */
export const PRODUCT_NAME = 'Nawora';

/** Placeholder contact details until the new business's real ones are added. */
const PHONE_DISPLAY = '+94 00 000 0000';
const PHONE_TEL = '+94000000000';
const WHATSAPP = '94000000000';

/** Certifications the business holds. Empty: Nawora has no ISO certification. */
const CERTIFICATIONS: Array<{ name: string; issuer: string }> = [];

export const SITE = {
  /** TODO: production domain. One value controls every absolute URL. */
  url: 'https://nawora.example',

  name: 'Nawora Innovations',
  shortName: 'Nawora',
  /** TODO: the new legal entity. */
  legalName: 'Nawora Innovations (Pvt) Ltd',
  /** The software family: Vero became Nawora. */
  productName: PRODUCT_NAME,
  /** TODO: company registration number. */
  regNo: 'PV000000',
  slogan: 'Imagination Engineered.',
  foundingDate: '2011',
  description: `Websites, custom software, ${PRODUCT_NAME} ERP, CRM and HRM, digital marketing, branding and printing from Nawora Innovations in Sri Lanka.`,

  certifications: CERTIFICATIONS,
  locale: 'en',
  language: 'en-LK',
  region: 'LK',
  currency: 'LKR',

  /** TODO: a real address on the production domain. */
  email: 'hello@nawora.example',
  telephone: PHONE_TEL,

  /** Departments, in the order the site shows them. */
  departments: [
    {
      key: 'printing',
      label: 'Printing & gifts',
      short: 'Printing',
      tel: PHONE_TEL,
      display: PHONE_DISPLAY,
      whatsapp: WHATSAPP,
      note: 'Business cards, flex banners, stickers and gifts.',
    },
    {
      key: 'web',
      label: 'Web, software & IT',
      short: 'Web & software',
      tel: PHONE_TEL,
      display: PHONE_DISPLAY,
      whatsapp: WHATSAPP,
      note: 'Websites, custom software and the Nawora platforms.',
    },
    {
      key: 'design',
      label: 'Design & branding',
      short: 'Design',
      tel: PHONE_TEL,
      display: PHONE_DISPLAY,
      whatsapp: WHATSAPP,
      note: 'Logos, brand identity and design work.',
    },
  ],
  office: {
    tel: PHONE_TEL,
    display: PHONE_DISPLAY,
  },

  /** TODO: the new business's address. The map link is derived from it. */
  address: {
    streetAddress: 'Street address',
    locality: 'Your City',
    region: 'Province',
    postalCode: '00000',
    country: 'LK',
    countryName: 'Sri Lanka',
  },
  geo: { latitude: '0.0000000', longitude: '0.0000000' },
  openingHours: [
    {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '08:00',
      closes: '18:30',
    },
    { days: ['Saturday'], opens: '08:00', closes: '18:00' },
    { days: ['Sunday'], opens: '08:00', closes: '17:00' },
  ],
  openingHoursText:
    'Monday to Friday, 08:00–18:30<br>Saturday, 08:00–18:00<br>Sunday, 08:00–17:00 (walk-in services only)',

  awards: [
    'The Most Admired (IT) Company Of The Year — South Asian Business Excellence Awards, 2022',
    'Micro Category – Gold Winner — National Business Excellence Awards, 2023',
    'Bronze Award – IT & ICT Sector — SLIM SME Development Awards (SMEDA), 2022',
    'Best Business Technology Provider Of the Year — Commonwealth Business Excellence Awards, 2023',
    'Best Business Solution Provider Of The Year (IT) — South Asian Business Excellence Awards, 2019',
  ],
  areaServed: ['Sri Lanka', 'United Kingdom', 'Canada', 'Australia', 'United States', 'Spain', 'UAE'],
  knowsLanguage: ['en', 'si'],

  /** TODO: the new social profiles. */
  sameAs: [
    'https://www.linkedin.com/company/nawora-innovations/',
    'https://www.facebook.com/naworainnovations/',
    'https://www.instagram.com/naworainnovations/',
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

export const ADDRESS_ONE_LINE = `${SITE.address.streetAddress}, ${SITE.address.locality} ${SITE.address.postalCode}, ${SITE.address.countryName}`;

export const ADDRESS_LINES = [
  SITE.address.streetAddress,
  `${SITE.address.locality} ${SITE.address.postalCode}`,
  SITE.address.region,
  SITE.address.countryName,
];

/** Derived, so changing the address updates every map link. */
export const MAP_URL = `https://maps.google.com/?q=${encodeURIComponent(ADDRESS_ONE_LINE)}`;
