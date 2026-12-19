export type NavLink = { label: string; href: string; ariaLabel?: string };

export type NavGroup = {
  title: string;
  blurb: string;
  links: NavLink[];
};

/** Primary mega-menu, matching the original site's header. */
export const primaryNav: Array<NavGroup | NavLink> = [
  {
    title: 'Company',
    blurb: 'Since 2011 · Sri Lanka · 5 business awards.',
    links: [
      { label: 'About Nawora Innovations', href: '/about/' },
      { label: 'Company details', href: '/about/#structure' },
      { label: 'Awards & Recognition', href: '/awards-and-recognition/' },
      { label: 'Quality', href: '/quality-policy/' },
      { label: 'Company profile', href: '/company-profile/' },
      { label: 'Industries we serve', href: '/industries/' },
    ],
  },
  {
    title: 'Printing & Gifts',
    blurb:
      'Business cards, company profiles, flex banners, signboards, stickers, packaging and printed gifts, from our own print shop in Gampaha. Delivery across Sri Lanka.',
    links: [
      { label: 'All printing & gifts', href: '/services/printing/' },
      {
        label: 'Digital offset: business cards, letterheads, company profiles',
        href: '/digital-offset-printing/',
      },
      { label: 'Flex, signboards, stickers & exhibition displays', href: '/digital-printing/' },
      { label: 'Personalised gifts, mugs & awards', href: '/customised-gift-printing/' },
      { label: 'Wedding cards, cake boxes & stationery', href: '/wedding-invitation/' },
      {
        label: 'Printing services: copies, laminating, binding (one-day service on many jobs)',
        href: '/printing-services/',
      },
    ],
  },
  {
    title: 'Solutions',
    blurb:
      'The Nawora family: ERP, CRM, HRM, POS, logistics, travel and membership platforms, deployed in the cloud or on-premise.',
    links: [
      { label: 'All Solutions', href: '/solutions/' },
      { label: 'Nawora ERP', href: '/solutions/nawora-erp/' },
      { label: 'Nawora CRM', href: '/solutions/nawora-crm/' },
      { label: 'Nawora HRM', href: '/solutions/nawora-hrm/' },
      { label: 'Nawora POS & Inventory', href: '/solutions/pos-inventory/' },
      { label: 'Nawora Logistics Management', href: '/solutions/logistics-management/' },
      { label: 'Nawora Travel CRM', href: '/solutions/travel-crm/' },
      { label: 'Nawora Membership Management', href: '/solutions/membership-management/' },
      { label: 'Custom enterprise platforms', href: '/services/software-development/' },
    ],
  },
  {
    title: 'Services',
    blurb:
      'Websites and software, digital marketing, branding, AI, security and training, from one team in Sri Lanka.',
    links: [
      { label: 'All services', href: '/services/' },
      { label: 'Web & software', href: '/services/web-development/' },
      { label: 'Web design & development', href: '/services/web-design-sri-lanka/' },
      { label: 'WordPress development', href: '/services/wordpress-development/' },
      { label: 'Shopify development', href: '/services/shopify-development/' },
      { label: 'eCommerce development', href: '/services/ecommerce-development/' },
      { label: 'Custom software', href: '/services/software-development/' },
      { label: 'Android app development', href: '/services/mobile-app-development/' },
      { label: 'Digital marketing', href: '/services/digital-marketing/' },
      { label: 'SEO', href: '/services/search-engine-optimization/' },
      { label: 'Pay per click', href: '/services/pay-per-click/' },
      { label: 'Social media advertising', href: '/services/social-media-advertising/' },
      { label: 'Branding & identity', href: '/services/branding/' },
      { label: 'Training & consultancy', href: '/services/corporate-training/' },
      { label: 'AI & analytics', href: '/services/ai-data-analytics/' },
      { label: 'Cybersecurity', href: '/cybersecurity-solutions/' },
    ],
  },
  { label: 'Case Studies', href: '/case-studies/' },
  { label: 'Insights', href: '/blog/' },
];

/** Footer link columns. */
export const footerNav: Array<{ title: string; links: NavLink[] }> = [
  {
    title: 'Company',
    links: [
      { label: 'About Nawora Innovations', href: '/about/' },
      { label: 'Company details', href: '/about/#structure' },
      { label: 'Awards & Recognition', href: '/awards-and-recognition/' },
      { label: 'Quality', href: '/quality-policy/' },
      { label: 'Company profile', href: '/company-profile/' },
      { label: 'Industries we serve', href: '/industries/' },
      { label: 'Case Studies', href: '/case-studies/' },
      { label: 'Insights', href: '/blog/' },
      { label: 'Contact', href: '/contacts/' },
    ],
  },
  {
    title: 'Printing & Gifts',
    links: [
      { label: 'All printing & gifts', href: '/services/printing/' },
      { label: 'Business cards & letterheads', href: '/digital-offset-printing/' },
      { label: 'Flex, signboards & stickers', href: '/digital-printing/' },
      { label: 'Personalised & corporate gifts', href: '/customised-gift-printing/' },
      { label: 'Wedding cards & cake boxes', href: '/wedding-invitation/' },
      { label: 'Printing services (one-day)', href: '/printing-services/' },
    ],
  },
  {
    title: 'Solutions',
    links: [
      { label: 'Nawora ERP', href: '/solutions/nawora-erp/' },
      { label: 'Nawora CRM', href: '/solutions/nawora-crm/' },
      { label: 'Nawora HRM', href: '/solutions/nawora-hrm/' },
      { label: 'Nawora POS & Inventory', href: '/solutions/pos-inventory/' },
      { label: 'Nawora Logistics Management', href: '/solutions/logistics-management/' },
      { label: 'Nawora Travel CRM', href: '/solutions/travel-crm/' },
      { label: 'Nawora Membership Management', href: '/solutions/membership-management/' },
      { label: 'Custom enterprise platforms', href: '/services/software-development/' },
    ],
  },
  {
    title: 'Services',
    links: [
      { label: 'Web & software', href: '/services/web-development/' },
      { label: 'Web design & development', href: '/services/web-design-sri-lanka/' },
      { label: 'eCommerce development', href: '/services/ecommerce-development/' },
      { label: 'Custom software', href: '/services/software-development/' },
      { label: 'Android app development', href: '/services/mobile-app-development/' },
      { label: 'Digital marketing', href: '/services/digital-marketing/' },
      { label: 'Branding & identity', href: '/services/branding/' },
      { label: 'Training & consultancy', href: '/services/corporate-training/' },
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
