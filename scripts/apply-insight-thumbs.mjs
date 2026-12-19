#!/usr/bin/env node
/**
 * Puts the Insight thumbnails (public/images/insights/, made by
 * scripts/make-insight-thumbs.mjs) into the content:
 *
 *   1. every card on the Insights lists (/blog/, /blog/page/2/, the category pages)
 *   2. the header picture of each post that already has one
 *   3. the post's `featuredImage` field
 *
 * It is idempotent: the old picture is removed and the new one written each run,
 * so running it twice changes nothing.
 *
 * Run: node scripts/apply-insight-thumbs.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const POSTS_DIR = 'src/content/posts';
const LISTS = [
  'src/content/pages/blog.json',
  'src/content/pages/blog/page/2.json',
  'src/content/pages/category/nawora-answer-hub.json',
  'src/content/pages/category/nawora-answer-hub/page/2.json',
];
const DIR = '/images/insights';

/** What each picture shows, for screen readers and image search. */
const ALT = {
  'wordpress-vs-laravel': 'A WordPress-style page-builder website beside a Laravel code editor showing routes, controller and model',
  'weekly-ecommerce-reports': 'E-commerce dashboard with weekly orders, conversion, returns and stock figures above a sales bar chart',
  'website-maintenance-guide': 'A business website with a maintenance checklist covering updates, backups, security, speed and content',
  'payment-gateway-options-sri-lanka': 'Online checkout page with card, wallet, bank transfer and cash on delivery payment options',
  'online-member-registration-payment-workflow': 'Four-step member registration flow: application form, payment, approval and a member card',
  'lead-management-sales-process': 'Sales funnel taking enquiries from the website, WhatsApp, calls and email through to won customers',
  'how-long-does-it-take-to-build-a-website-in-sri-lanka': 'Website project timeline with plan, design, build, content, test and launch phases',
  'data-privacy-governance-associations': 'A shield and lock protecting member records, with role-based access settings for staff',
  'courier-integration-ecommerce-sri-lanka': 'An online order connected by API to a courier, with a delivery route map and tracking steps',
  'how-to-choose-hr-payroll-software-sri-lanka': 'Payslip, attendance calendar, fingerprint clock-in device and leave approval in HR and payroll software',
  'how-to-choose-a-pos-system-sri-lanka': 'Point of sale screen with product tiles and a bill, next to a printed receipt with a barcode',
  'how-to-choose-a-web-design-company-in-sri-lanka': 'Three website designs compared side by side with star ratings, one of them shortlisted',
  'company-website-cost-in-sri-lanka-2026': 'A company website design beside an itemised quotation and a price tag in rupees',
  'ecommerce-website-cost-in-sri-lanka-2026-nawora-answer-hub': 'An online store with a shopping cart beside a chart of where an e-commerce website budget goes',
  'what-is-a-crm-for-sri-lankan-businesses': "CRM screen showing a customer's activity timeline, tags and a sales pipeline",
  'what-is-an-erp-system': 'ERP system hub connecting inventory, finance, sales, production, HR and purchasing modules',
  'what-is-a-membership-management-system': 'A member ID card, a registration list with renewal status and an event ticket',
  'whatsapp-crm-in-sri-lanka': 'A WhatsApp-style chat on a phone feeding a lead record with a follow-up reminder in a CRM',
};

const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const srcset = (slug) => `${DIR}/${slug}-400.webp 400w, ${DIR}/${slug}-768.webp 768w, ${DIR}/${slug}.webp 1200w`;

/** A card on the list pages. The first card is the wide one and is above the fold. */
function cardFigure(slug, href, first) {
  return (
    `<figure class="nw-insight__img wp-block-post-featured-image"><a href="${href}" target="_self">` +
    `<img width="768" height="432" src="${DIR}/${slug}-768.webp" class="attachment-medium_large size-medium_large wp-post-image" ` +
    `alt="${attr(ALT[slug])}" style="object-fit:cover;" decoding="async" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} ` +
    `srcset="${srcset(slug)}" sizes="${first ? '(max-width: 900px) 100vw, 640px' : '(max-width: 900px) 100vw, 400px'}"></a></figure>`
  );
}

/** The picture at the top of a post. */
function heroFigure(slug) {
  return (
    `<figure class="wp-block-post-featured-image"><img width="1200" height="675" src="${DIR}/${slug}.webp" ` +
    `class="attachment-nw-1200 size-nw-1200 wp-post-image" alt="${attr(ALT[slug])}" style="object-fit:cover;" decoding="async" fetchpriority="high" ` +
    `srcset="${srcset(slug)}" sizes="(max-width: 1200px) 100vw, 1200px"></figure>`
  );
}

const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 1) + '\n');
let touched = 0;

/* 1. list pages */
for (const file of LISTS) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  let n = 0;
  data.main = data.main.replace(/<li class="wp-block-post [^"]*">[\s\S]*?<\/li>/g, (li) => {
    const href = li.match(/<h2 class="nw-insight__title[^"]*"><a href="([^"]+)"/)?.[1];
    const slug = href?.replace(/^\/|\/$/g, '');
    if (!slug || !ALT[slug]) throw new Error(`${file}: no thumbnail for card ${href}`);
    const first = n === 0;
    n++;
    let out = li.replace(/<figure class="nw-insight__img[\s\S]*?<\/figure>\s*/, '');
    out = out.replace(/(<div class="wp-block-group nw-card nw-insight[^"]*">)(\s*)/, (_, open, ws) => `${open}${ws}${cardFigure(slug, href, first)}${ws}`);
    if (!out.includes('has-post-thumbnail')) out = out.replace('format-standard hentry', 'format-standard has-post-thumbnail hentry');
    return out;
  });
  write(file, data);
  console.log(`${file}: ${n} cards`);
  touched++;
}

/* 2 + 3. posts */
for (const name of fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.json'))) {
  const slug = name.replace(/\.json$/, '');
  if (!ALT[slug]) throw new Error(`No thumbnail defined for post ${slug}`);
  const file = path.join(POSTS_DIR, name);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const hasHero = /<figure class="wp-block-post-featured-image">/.test(data.main);
  if (hasHero) data.main = data.main.replace(/<figure class="wp-block-post-featured-image">[\s\S]*?<\/figure>/, heroFigure(slug));
  data.featuredImage = `{{SITE_URL}}${DIR}/${slug}.webp`;
  write(file, data);
  console.log(`${file}: featuredImage set${hasHero ? ', header picture replaced' : ''}`);
  touched++;
}
console.log(`Updated ${touched} files.`);
