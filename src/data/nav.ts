export type NavLink = { label: string; href: string; ariaLabel?: string };

export type NavGroup = {
  title: string;
  blurb: string;
  links?: NavLink[];
  /** Links under sub-headings, instead of one flat list. */
  groups?: Array<{ title: string; links: NavLink[] }>;
};

/** Primary mega-menu, matching the original site's header. */
export const primaryNav: Array<NavGroup | NavLink> = [
  {
    title: 'Group',
    blurb: 'Nawora Group of Companies: technology, media and print.',
    links: [
      { label: 'About Nawora Group', href: '/about/' },
      { label: 'Our story', href: '/about/#story' },
      { label: 'Group structure', href: '/about/#structure' },
      { label: 'Quality', href: '/quality-policy/' },
      { label: 'Company profile', href: '/company-profile/' },
      { label: 'Press & brand assets', href: '/press/' },
      { label: 'Industries we serve', href: '/industries/' },
      { label: 'Careers', href: '/careers/' },
      { label: 'Open vacancies', href: '/careers/vacancies/' },
    ],
  },
  {
    title: 'Solutions',
    blurb:
      'The Nawora family: ERP, CRM, HRM, POS, logistics and membership platforms, deployed in the cloud or on-premise.',
    links: [
      { label: 'All Solutions', href: '/solutions/' },
      { label: 'Nawora ERP', href: '/solutions/nawora-erp/' },
      { label: 'Nawora CRM', href: '/solutions/nawora-crm/' },
      { label: 'Nawora HRM', href: '/solutions/nawora-hrm/' },
      { label: 'Nawora POS & Inventory', href: '/solutions/pos-inventory/' },
      { label: 'Nawora Logistics Management', href: '/solutions/logistics-management/' },
      { label: 'Nawora Membership Management', href: '/solutions/membership-management/' },
      { label: 'Custom enterprise platforms', href: '/services/software-development/' },
      { label: 'Free business tools', href: '/tools/' },
    ],
  },
  {
    title: 'Services',
    blurb: 'Technology, media and print services from across the Group.',
    groups: [
      {
        title: 'Nawora Innovations',
        links: [
          { label: 'Web & software', href: '/services/web-development/' },
          { label: 'Web design & development', href: '/services/web-design-sri-lanka/' },
          { label: 'WordPress development', href: '/services/wordpress-development/' },
          { label: 'eCommerce development', href: '/services/ecommerce-development/' },
          { label: 'Custom software', href: '/services/software-development/' },
          { label: 'Android app development', href: '/services/mobile-app-development/' },
          { label: 'AI & analytics', href: '/services/ai-data-analytics/' },
          { label: 'Cybersecurity', href: '/cybersecurity-solutions/' },
          { label: 'Training & consultancy', href: '/services/corporate-training/' },
        ],
      },
      {
        title: 'Nawora Media',
        links: [
          { label: 'Social media advertising', href: '/services/social-media-advertising/' },
          { label: 'Digital marketing', href: '/services/digital-marketing/' },
          { label: 'Marketing packages', href: '/services/digital-marketing/#packages' },
          { label: 'SEO', href: '/services/search-engine-optimization/' },
          { label: 'Branding & identity', href: '/services/branding/' },
        ],
      },
      {
        title: 'Nawora Printing',
        links: [
          { label: 'All printing', href: '/services/printing/' },
          { label: 'Business cards & stationery', href: '/digital-offset-printing/' },
          { label: 'Signage, flex & stickers', href: '/digital-printing/' },
          { label: 'Wedding cards', href: '/wedding-invitation/' },
          { label: 'Business documents', href: '/printing-services/' },
          { label: 'All services', href: '/services/' },
        ],
      },
    ],
  },
  { label: 'Careers', href: '/careers/' },
  { label: 'Blogs', href: '/blog/' },
  { label: 'Contact', href: '/contacts/' },
];

/** Footer link columns. */
export const footerNav: Array<{ title: string; links: NavLink[] }> = [
  {
    title: 'Nawora Group',
    links: [
      { label: 'About Nawora Group', href: '/about/' },
      { label: 'Our story', href: '/about/#story' },
      { label: 'Group structure', href: '/about/#structure' },
      { label: 'Quality', href: '/quality-policy/' },
      { label: 'Company profile', href: '/company-profile/' },
      { label: 'Press & brand assets', href: '/press/' },
      { label: 'Industries we serve', href: '/industries/' },
      { label: 'Careers', href: '/careers/' },
      { label: 'Blogs', href: '/blog/' },
      { label: 'Open vacancies', href: '/careers/vacancies/' },
      { label: 'Contact', href: '/contacts/' },
    ],
  },
  {
    title: 'Nawora Innovations',
    links: [
      { label: 'Web design & development', href: '/services/web-design-sri-lanka/' },
      { label: 'eCommerce development', href: '/services/ecommerce-development/' },
      { label: 'Custom software', href: '/services/software-development/' },
      { label: 'Android app development', href: '/services/mobile-app-development/' },
      { label: 'Nawora ERP', href: '/solutions/nawora-erp/' },
      { label: 'Nawora CRM', href: '/solutions/nawora-crm/' },
      { label: 'Nawora HRM', href: '/solutions/nawora-hrm/' },
      { label: 'Nawora POS & Inventory', href: '/solutions/pos-inventory/' },
      { label: 'Nawora Logistics Management', href: '/solutions/logistics-management/' },
      { label: 'Nawora Membership Management', href: '/solutions/membership-management/' },
      { label: 'Training & consultancy', href: '/services/corporate-training/' },
      { label: 'Free business tools', href: '/tools/' },
    ],
  },
  {
    title: 'Nawora Media',
    links: [
      { label: 'Digital marketing', href: '/services/digital-marketing/' },
      { label: 'Social media advertising', href: '/services/social-media-advertising/' },
      { label: 'Marketing packages', href: '/services/digital-marketing/#packages' },
      { label: 'SEO', href: '/services/search-engine-optimization/' },
      { label: 'Branding & identity', href: '/services/branding/' },
    ],
  },
  {
    title: 'Nawora Printing',
    links: [
      { label: 'All printing', href: '/services/printing/' },
      { label: 'Business cards & stationery', href: '/digital-offset-printing/' },
      { label: 'Signage, flex & stickers', href: '/digital-printing/' },
      { label: 'Wedding card design', href: '/wedding-invitation/' },
      { label: 'Business document printing', href: '/printing-services/' },
    ],
  },
];

/** Small helper: is `href` the current page? Compares normalised paths. */
export function isCurrent(href: string, pathname: string): boolean {
  const clean = (p: string) => {
    const path = p.split('#')[0].split('?')[0];
    if (path === '') return pathname;
    return path.endsWith('/') ? path : `${path}/`;
  };
  return clean(href) === clean(pathname);
}