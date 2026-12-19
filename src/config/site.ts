/**
 * Single source of truth for everything brand- or business-related.
 *
 * LAUNCH CHECKLIST: every value marked TODO is a placeholder for the new
 * business. Change it here and the whole site follows: canonical URLs, schema
 * IDs, the sitemap, robots.txt, llms.txt, the RSS feed, the web manifest, the
 * header, the footer and every migrated page (which stores {{TOKENS}}).
 */
export const PRODUCT_NAME = 'Nawora';

/** Main contact line for the site (web/software/IT). */
const PHONE_DISPLAY = '+94 76 375 374';
const PHONE_TEL = '+9476375374';

// Printing & Design contact line.
const PRINT_DISPLAY = '+94 78 885 833';
const PRINT_TEL = '+9478885833';

/** WhatsApp number for printing/enquiries. */
const WHATSAPP = '9478885833';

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
  slogan: 'Behind Every Better Business.',
  foundingDate: '2023',
  description: `Websites, custom software, ${PRODUCT_NAME} ERP, CRM and HRM, digital marketing, branding, design and printing from Nawora Innovations in Sri Lanka.`,

  certifications: CERTIFICATIONS,
  locale: 'en',
  language: 'en-LK',
  region: 'LK',
  currency: 'LKR',

  /** TODO: a real address on the production domain. */
  email: 'naworainnovations@gmail.com',
  telephone: PHONE_TEL,

  /** Departments, in the order the site shows them. */
  departments: [
    {
      key: 'printing',
      label: 'Printing & Design',
      short: 'Printing',
      tel: PRINT_TEL,
      display: PRINT_DISPLAY,
      whatsapp: WHATSAPP,
      note: 'Business documents, signage, packaging and wedding card design.',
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
    'Monday to Friday, 08:00–18:30<br>Saturday, 08:00–18:00<br>Sunday, 08:00–17:00',

  areaServed: ['Sri Lanka', 'United Kingdom', 'Canada', 'Australia', 'United States', 'Spain', 'UAE (Dubai)', 'Singapore', 'Malaysia', 'France', 'Maldives'],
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

export const ADDRESS_ONE_LINE = `${SITE.address.streetAddress}, ${SITE.address.locality} ${SITE.address.postalCode}, ${SITE.address.countryName}`;

export const ADDRESS_LINES = [
  SITE.address.streetAddress,
  `${SITE.address.locality} ${SITE.address.postalCode}`,
  SITE.address.region,
  SITE.address.countryName,
];

/** Derived, so changing the address updates every map link. */
export const MAP_URL = `https://maps.google.com/?q=${encodeURIComponent(ADDRESS_ONE_LINE)}`;