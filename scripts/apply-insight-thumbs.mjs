#!/usr/bin/env node
/**
 * Puts the Insight thumbnails (public/images/insights/, photos fetched by
 * scripts/fetch-insight-photos.mjs) into the content:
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
  'wordpress-vs-laravel': 'Laptop screen showing source code in a code editor',
  'weekly-ecommerce-reports': 'Laptop on a desk showing a line chart and a pie chart of business figures',
  'website-maintenance-guide': 'Two colleagues looking at website code on a large screen',
  'payment-gateway-options-sri-lanka': 'A hand holding a bank card above a laptop keyboard to pay online',
  'online-member-registration-payment-workflow': 'Hands on a laptop keyboard while filling in an online registration form',
  'lead-management-sales-process': 'Colleagues planning at a whiteboard covered in sticky notes in a bright office',
  'how-long-does-it-take-to-build-a-website-in-sri-lanka': 'Overhead view of a team sketching a website wireframe in a notebook beside a laptop',
  'data-privacy-governance-associations': 'A laptop on a small table showing a padlock and a "Secured" message on its screen',
  'courier-integration-ecommerce-sri-lanka': 'A courier in a red cap handing a parcel to a customer at the door',
  'how-to-choose-hr-payroll-software-sri-lanka': 'A person signing a paper form next to an open laptop',
  'how-to-choose-a-pos-system-sri-lanka': 'A smiling cashier using a touchscreen point-of-sale terminal at the counter',
  'how-to-choose-a-web-design-company-in-sri-lanka': 'Two designers looking at a tablet and colour samples while planning a design project',
  'company-website-cost-in-sri-lanka-2026': 'A web developer working on a laptop at a desk in an office',
  'ecommerce-website-cost-in-sri-lanka-2026-nawora-answer-hub': 'Two women at a table with a laptop and cardboard boxes, packing orders for an online store',
  'what-is-a-crm-for-sri-lankan-businesses': 'Two business people shaking hands across a meeting table',
  'what-is-an-erp-system': 'A warehouse worker scanning stock on a shelf with a handheld scanner and a tablet',
  'what-is-a-membership-management-system': 'A woman organising papers at a registration desk',
  'whatsapp-crm-in-sri-lanka': 'Hands holding a smartphone with a text conversation open',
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
