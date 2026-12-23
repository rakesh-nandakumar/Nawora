/**
 * Nawora Group of Companies: the group and its three companies.
 *
 * This is the only place their emails, social profiles and logos are set. The header, footer,
 * contact page, about page, home page, enquiry form, structured data and llms.txt all read it.
 *
 * WAITING FOR (search for "PENDING"):
 *   1. Nawora Media's email address
 *   2. Nawora Media's Facebook, Instagram and TikTok links
 *   3. The group logo and the Nawora Printing logo: replace the files named below in public/brand/
 * A `null` value is shown on the site as "coming soon", never as a link.
 */
export type Network = 'linkedin' | 'facebook' | 'instagram' | 'tiktok';
export type CompanyKey = 'innovations' | 'media' | 'printing';

export const NETWORK_NAMES: Record<Network, string> = {
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
};

export interface Company {
  key: CompanyKey;
  name: string;
  /** Registered name, only where there is one. */
  legalName?: string;
  /** What the company is, in a few words. */
  role: string;
  /** One sentence for cards. */
  summary: string;
  services: Array<{ label: string; href: string }>;
  /** Its main page on this site. */
  href: string;
  linkLabel: string;
  /** null = its own address is still to come. */
  email: string | null;
  /** Only the networks the company uses. null = profile still to come. */
  socials: Partial<Record<Network, string | null>>;
  /** Shown when the company has no social profiles of its own. */
  socialNote?: string;
  logo: { onDark: string; onLight: string; stackedOnDark: string; stackedOnLight: string; schema: string };
}

/** Logo files follow one naming pattern: nawora[-company]-logo-on-dark.svg and so on. */
const logo = (prefix: string) => ({
  onDark: `/brand/${prefix}-logo-on-dark.svg`,
  onLight: `/brand/${prefix}-logo-on-light.svg`,
  stackedOnDark: `/brand/${prefix}-stacked-on-dark.svg`,
  stackedOnLight: `/brand/${prefix}-stacked-on-light.svg`,
  schema: `/brand/${prefix}-logo.png`,
});

const INNOVATIONS_EMAIL = 'naworainnovations@gmail.com';

export const GROUP = {
  /** Used in titles and running text. */
  name: 'Nawora Group',
  /** The full, proper term. */
  fullName: 'Nawora Group of Companies',
  /** General enquiries. */
  email: INNOVATIONS_EMAIL,
  logo: logo('nawora-group'), // PENDING: placeholder artwork
} as const;

export const COMPANIES: Record<CompanyKey, Company> = {
  innovations: {
    key: 'innovations',
    name: 'Nawora Innovations',
    legalName: 'Nawora Innovations Ltd',
    role: 'IT & technical services',
    summary: 'Websites, apps, custom software and the Nawora ERP, CRM, HRM and POS platforms, with AI, cybersecurity and IT support.',
    services: [
      { label: 'Websites & online stores', href: '/services/web-development/' },
      { label: 'Custom software & apps', href: '/services/software-development/' },
      { label: 'ERP, CRM, HRM & POS', href: '/solutions/' },
      { label: 'AI & cybersecurity', href: '/cybersecurity-solutions/' },
    ],
    href: '/services/web-development/',
    linkLabel: 'IT & technical services',
    email: INNOVATIONS_EMAIL,
    socials: {
      linkedin: 'https://www.linkedin.com/company/nawora-innovations/',
      facebook: 'https://www.facebook.com/share/1Hsy37zMb4/',
      instagram: 'https://www.instagram.com/nawora.innovations?dmpr=dmVmMXdieXNub3A3',
      tiktok: 'https://www.tiktok.com/@nawora.innovation?_r=1&_t=ZS-9CTFhv7p2bH',
    },
    logo: logo('nawora'),
  },
  media: {
    key: 'media',
    name: 'Nawora Media',
    role: 'Social media & publicity',
    summary: 'Social media management, posts, banners, ad campaigns, branding and publicity that get your business seen.',
    services: [
      { label: 'Social media & ads', href: '/services/social-media-advertising/' },
      { label: 'Digital marketing', href: '/services/digital-marketing/' },
      { label: 'Branding & design', href: '/services/branding/' },
      { label: 'Monthly packages', href: '/services/digital-marketing/#packages' },
    ],
    href: '/services/digital-marketing/',
    linkLabel: 'Media & marketing services',
    email: null, // PENDING
    socials: {
      facebook: null, // PENDING
      instagram: null, // PENDING
      tiktok: null, // PENDING
    },
    logo: logo('nawora-media'),
  },
  printing: {
    key: 'printing',
    name: 'Nawora Printing',
    role: 'Printing & signage',
    summary: 'Business cards, stationery, signage, stickers, packaging and wedding cards, delivered anywhere in Sri Lanka.',
    services: [
      { label: 'Business cards & stationery', href: '/digital-offset-printing/' },
      { label: 'Signage, flex & stickers', href: '/digital-printing/' },
      { label: 'Wedding cards', href: '/wedding-invitation/' },
      { label: 'Business documents', href: '/printing-services/' },
    ],
    href: '/services/printing/',
    linkLabel: 'Printing services',
    email: INNOVATIONS_EMAIL, // shared with Nawora Innovations, on purpose
    socials: {},
    socialNote: 'No social pages: find Nawora Printing here on the website.',
    logo: logo('nawora-printing'), // PENDING: placeholder artwork
  },
};

export const COMPANY_LIST: Company[] = [COMPANIES.innovations, COMPANIES.media, COMPANIES.printing];

/* ---------------------------------------------------------------- which company runs which page */

const MEDIA_PATHS = [
  '/services/digital-marketing/',
  '/services/digital-marketing-gampaha/',
  '/services/social-media-advertising/',
  '/services/search-engine-optimization/',
  '/services/conversion-rate-optimization/',
  '/services/branding/',
  '/brand-development/',
  '/brand-refresh/',
  '/brand-strategy/',
];
const PRINTING_PATHS = ['/services/printing/', '/digital-offset-printing/', '/digital-printing/', '/wedding-invitation/', '/printing-services/'];
/** Pages about the whole business. A trailing * covers everything below that path. */
const GROUP_PATHS = [
  '/', '/about/', '/contacts/', '/services/', '/industries/', '/company-profile/', '/quality-policy/', '/404/',
  '/privacy-policy/', '/terms/', '/cookie-policy/', '/careers/*', '/blog/*', '/category/*',
];

/** The company a page belongs to, or null for pages about the whole group. */
export function companyForPath(path = '/'): Company | null {
  const p = path.endsWith('/') ? path : `${path}/`;
  if (MEDIA_PATHS.includes(p)) return COMPANIES.media;
  if (PRINTING_PATHS.includes(p)) return COMPANIES.printing;
  if (GROUP_PATHS.some((g) => (g.endsWith('*') ? p.startsWith(g.slice(0, -1)) : g === p))) return null;
  return COMPANIES.innovations;
}

/** The company that handles an option of the enquiry form's "service" list; null for "Something else". */
export function companyForService(service: string): Company | null {
  if (service === 'marketing' || service === 'branding') return COMPANIES.media;
  if (service === 'printing') return COMPANIES.printing;
  if (!service || service === 'other') return null;
  return COMPANIES.innovations;
}

/** The company that hires for a careers department. */
export function companyForDepartment(department: string): Company {
  if (department === 'Printing & design') return COMPANIES.printing;
  if (department === 'Marketing') return COMPANIES.media;
  return COMPANIES.innovations;
}
