/**
 * Digital marketing packages: names, monthly prices (LKR) and what each one includes.
 *
 * This is the only place to change a price or a line. src/lib/packages.ts turns it into the
 * package cards, the short price list and the {{PKG_…}} tokens used in page copy, FAQs and
 * structured data (src/content/pages).
 */
export interface MarketingPackage {
  /** Used in anchors and in the token names: 'starter' → {{PKG_STARTER}}. */
  id: string;
  name: string;
  summary: string;
  /** LKR per month. */
  monthly: number;
  /** Longer plans, paid as one amount. */
  terms?: Array<{ id: string; months: number; price: number }>;
  includes: string[];
}

export const MARKETING_PACKAGES: MarketingPackage[] = [
  {
    id: 'ai',
    name: 'AI Creative Studio',
    summary: 'Posters, short videos and campaign ideas, produced with AI.',
    monthly: 25000,
    includes: [
      '8 AI-generated promotional posters',
      '4 AI-generated short-form videos',
      '4 AI product or business promotional creatives',
      'AI-powered campaign concepts',
      'Creative copywriting and captions',
      'AI background generation and image enhancement',
      'AI-assisted product visualisation',
      'Social media format optimisation',
      'Monthly creative plan',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    summary: 'Your Facebook and Instagram pages, kept active every month.',
    monthly: 50000,
    terms: [
      { id: 'six', months: 6, price: 270000 },
      { id: 'year', months: 12, price: 550000 },
    ],
    includes: [
      '8 static social media posts',
      '2 short-form reels',
      'Monthly content calendar',
      'Caption writing and hashtags',
      'Facebook and Instagram management',
      'Basic audience management',
      'Basic Meta ads (1 campaign)',
      'Basic monthly performance report',
      'Basic Google Business Profile optimisation',
    ],
  },
  {
    id: 'standard',
    name: 'Standard',
    summary: 'More content, more ads and a content strategy each month.',
    monthly: 80000,
    includes: [
      '12 static social media posts',
      '4 short-form reels',
      'Monthly content strategy and calendar',
      'Creative captions and hashtag research',
      'Facebook and Instagram management',
      'Regular audience management',
      'Meta ads management (up to 2 campaigns)',
      'Audience targeting and optimisation',
      'Google Business Profile optimisation',
      'Monthly performance report and recommendations',
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    summary: 'Full management, with SEO, retargeting and influencer videos.',
    monthly: 150000,
    includes: [
      '16 static social media posts',
      '8 short-form reels',
      'Advanced monthly content strategy',
      'Creative copywriting and campaign concepts',
      'Facebook and Instagram management',
      'Active audience engagement',
      'Meta ads management (up to 3 campaigns)',
      'Audience retargeting and optimisation',
      'SEO keyword research and on-page recommendations',
      'Detailed monthly analytics report',
      'Monthly marketing strategy meeting',
      'Influencer collaboration videos (1 or 2)',
    ],
  },
];

/** Priced by quotation, after a conversation: any mix of these. */
export const CUSTOM_PACKAGE = {
  id: 'custom',
  name: 'Custom package',
  includes: [
    'Social media management',
    'Graphic design and promotional posters',
    'AI-generated posters and videos',
    'Professional photography',
    'Professional videography',
    'Instagram and Facebook advertising',
    'Google Ads',
    'SEO services',
    'Content strategy and planning',
    'Product and brand promotions',
    'Influencer marketing coordination',
    'Campaign management',
    'Business launch and promotional campaigns',
  ],
};
