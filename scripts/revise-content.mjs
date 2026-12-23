#!/usr/bin/env node
/**
 * Nawora content & UI revision.
 *
 * Applies the agreed corrections to the migrated content in src/content:
 * Nawora's own facts (2023, design-led printing, no awards or case studies),
 * the new contact numbers, and the printing pages reframed as Printing & Design.
 *
 * The script is deterministic: every file it edits starts from its committed
 * version (git show HEAD:<path>), so it can be re-run and reviewed at any time.
 * Structural changes are made with cheerio; plain copy changes are exact-string
 * or regular-expression replacements.
 *
 * Run: node scripts/revise-content.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import sharp from 'sharp';

const ROOT = path.resolve('.');
/**
 * The content state this revision is written against (the last commit before
 * the Nawora copy revision). Pinning it keeps the script deterministic even if
 * other work lands on HEAD in between runs.
 */
const BASE_COMMIT = process.env.REVISE_BASE ?? '4a5c720';
const CONTENT_DIRS = ['src/content/pages', 'src/content/posts', 'src/content/solutions'];
const UPLOADS = 'public/images/uploads/2026/10';

/** Pages removed from the site (each has a 301 in vercel.json). */
const REMOVED_FILES = [
  'src/content/pages/case-studies.json',
  'src/content/pages/awards-and-recognition.json',
  'src/content/pages/customised-gift-printing.json',
  'src/content/pages/services/pay-per-click.json',
  'src/content/pages/services/shopify-development.json',
];
const REMOVED_DIRS = ['src/content/portfolio'];

/** Paths that no longer exist; links to them are removed from every page. */
const REMOVED_PATHS = [
  '/case-studies/',
  '/portfolio/',
  '/awards-and-recognition/',
  '/customised-gift-printing/',
  '/services/pay-per-click/',
  '/services/shopify-development/',
];

const head = (rel) =>
  execFileSync('git', ['show', `${BASE_COMMIT}:${rel}`], {
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
  });

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
  );
}

function eachString(value, fn) {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => eachString(v, fn));
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, eachString(v, fn)]));
  return value;
}

/* ------------------------------------------------------------------ */
/* 1. Copy replacements, applied to every string in every content file */
/* ------------------------------------------------------------------ */

const GLOBAL_REPLACEMENTS = [
  // Phone tokens: the display value now carries the +94 prefix itself.
  [/0\{\{TEL_(WEB|PRINTING|DESIGN|OFFICE)\}\}/g, '{{TEL_$1}}'],
  // Migration leftovers.
  [/\{\{SITE_NAME\}\} Creation/g, '{{SITE_NAME}}'],
  [/Nawora Innovations Creation/g, 'Nawora Innovations'],
  [/Nawora Creation/g, 'Nawora'],
  // Metrics.
  [/(?<![\d])700\+/g, '200+'],
  [/(?<![\d])400\+/g, '100+'],
  // The shared stat bar.
  [
    /<strong data-count="">2011<\/strong>\s*<span>In business since<\/span>/g,
    '<strong data-count="">90%+</strong><span>Recurring loyal customers</span><span>Very high customer satisfaction</span>',
  ],
  // Dates.
  [/Since 2011 · Reg\. No\./g, ''],
  [/Since 2011 · /g, ''],
  [/Since 2011, /g, ''],
  [/Founded in 2011, /g, ''],
  [/founded in 2011, /g, ''],
  [/, founded in 2011/g, ''],
  [/ founded in 2011/g, ''],
  [/branding agency in Sri Lanka since 2011/g, 'branding agency in Sri Lanka'],
  [/web design and development company in Sri Lanka since 2011/g, 'web design and development company in Sri Lanka'],
  [/has built websites and software since 2011/g, 'has built websites and software for businesses across industries'],
  [/designed and built by its own team since 2011/g, 'designed and built by its own team'],
  [/team that has built websites since 2011/g, 'team that has built websites'],
  [/has served clients since 2011/g, 'has served clients across Sri Lanka and abroad'],
  [/served clients since 2011/g, 'served clients across Sri Lanka and abroad'],
  [/has been building since 2011/g, 'has been building'],
  [/since 2011/g, ''],
  [/commercial printing since 2013/gi, 'design-led printing'],
  [/offered printing since 2013/gi, 'offered design-led printing'],
  [/introduced printing in 2013/gi, 'offered printing from the start'],
  [/printing in 2013/gi, 'printing'],
  [/added commercial printing in 2013/gi, 'added commercial printing'],
  // Awards.
  [/\b5 business awards\b\.?/gi, ''],
  [/award-winning/gi, 'design-led'],
  // Printing & Gifts → Printing & Design (both raw and HTML-escaped).
  [/Printing &amp; Gifts/g, 'Printing &amp; Design'],
  [/Printing & Gifts/g, 'Printing & Design'],
  [/printing and gifts/gi, 'printing and design'],
  [/based in \{\{CITY\}\}/gi, 'serving {{CITY}}'],
  // Print-shop wording: order online or through the team; do not imply a visit.
  [/walk-in copy shop and print shop/gi, 'printing service'],
  [/walk-in copy shop/gi, 'printing service'],
  [/walk-in print shop/gi, 'design-led printing service'],
  [/Visit the print shop/gi, 'Contact the printing team'],
  [/Where is the office and print shop/gi, 'How do I contact the printing team'],
  [/Where is the print shop/gi, 'How do I contact the printing team'],
  [/the office and print shop is/gi, 'the printing service is'],
  [/office and print shop/gi, 'printing service'],
  [/the print shop is at/gi, 'the printing team serves'],
  [/the print shop at/gi, 'the printing team for'],
  [/print shop at/gi, 'printing service for'],
  [/print shop in/gi, 'printing service in'],
  [/print shop on/gi, 'printing service online'],
  [/print shop/gi, 'printing team'],
  [/\(walk-in services only\)/gi, ''],
  [/walk-in services only/gi, ''],
  [/walk-in customers/gi, 'customers'],
  // "walk-ins" in salon/POS copy is business-software language and stays.
  [/walk-in(?!s)/gi, ''],
  [/walk in to/gi, 'contact the team'],
  [/walk in/gi, 'contact the team'],
  [/Since 2011 our in-house team/gi, 'Our in-house team'],
  // Paid search: the PPC page is gone; the service is described as Google Ads.
  // The lookahead keeps the "/services/pay-per-click/" URL intact so the link
  // removal below can still find and delete it.
  [/pay-per-click(?!\/)/gi, 'Google Ads'],
  [/Pay per click/gi, 'Google Ads'],
  [/\bPPC\b/g, 'Google Ads'],
  // Wedding services become card design only.
  [/Wedding cards &amp; cake boxes/g, 'Wedding card design'],
  [/Wedding cards & cake boxes/g, 'Wedding card design'],
  [/wedding cards &amp; cake boxes/gi, 'wedding card design'],
  [/wedding cards & cake boxes/gi, 'wedding card design'],
  [/wedding cake boxes/gi, 'wedding cards'],
  [/cake boxes/gi, 'wedding cards'],
  [/wedding stationery/gi, 'wedding cards'],
  // Market counts.
  [/Clients in seven countries, served from our head office in Sri Lanka\./g, 'Clients worldwide, supported by our team in Sri Lanka.'],
  [/clients in seven markets/g, 'clients worldwide'],
  [/seven markets/g, 'markets'],
  [/seven countries/g, 'countries worldwide'],
  // Shopify is no longer one of our service pages.
  [/WordPress, Shopify and eCommerce/g, 'WordPress and eCommerce'],
  // UAE naming.
  [/>UAE</g, '>UAE (Dubai)<'],
  // Slogan leftover.
  [/Imagination Engineered\.?/gi, 'Behind Every Better Business.'],
];

function replaceCopy(text) {
  let out = text;
  for (const [re, to] of GLOBAL_REPLACEMENTS) out = out.replace(re, to);
  return out;
}

/** The printing pages, where the shop/counter language is replaced everywhere. */
const PRINTING_FILE =
  /(home|contacts|printing-services|wedding-invitation|digital-offset-printing|digital-printing)\.json$|pages\/services\/printing\.json$/;

const PRINT_REPLACEMENTS = [
  [/One-day service[^.<]*(\.|$)/gi, ''],
  [/One-day turnaround[^.<]*(\.|$)/gi, ''],
  [/Get a free print quote/gi, 'Get a free design & print quote'],
  [/Need something printed\? Send us the details\./gi, 'Need something designed? Send us the details.'],
  [
    /Printed on our own machines in \{\{CITY\}\}, where you can order and collect\./g,
    'Every job is designed and prepared by our own team, and delivered across Sri Lanka.',
  ],
  [/Our own printing team/g, 'Design-led printing'],
  [/At the counter/gi, 'Design and preparation'],
  [
    /Photocopies, laser printing, laminating, book binding, photo prints and ID photos printed from the photo you bring, every day the shop is open, including Sundays\./g,
    'Company profiles, reports, proposals, tender documents and manuals, laid out and prepared for print.',
  ],
  [/supplies wedding cards and other wedding cards to match/gi, 'with matching envelopes and RSVP cards'],
  [/wedding cards and other wedding cards/gi, 'matching envelopes and RSVP cards'],
  [/wedding cards and stationery/gi, 'wedding card design'],
  [/matching stationery/gi, 'matching cards'],
  [/gifts and wedding cards/gi, 'wedding cards'],
  [/with photocopies, laminating and binding/gi, 'prepared for print by our design team'],
  [/Products, retail and gifting\./g, 'Products and retail.'],
  [/ and a cake box/gi, ''],
  // Artefacts of the old "walk in" wording.
  [/>\s*visit\s*</gi, '>Contact us<'],
  [/\bvisit office in/gi, 'contact our team online in'],
  [/visit, in \{\{CITY\}\}/gi, 'our team serves businesses in {{CITY}}'],
  [/visit Monday to Friday/gi, 'contact us Monday to Friday'],
  [/or visit the printing team\./gi, 'or contact the printing team.'],
  [/visit the printing team any day of the week\./gi, 'contact the printing team by WhatsApp any day of the week.'],
  [/visit discuss your wedding printing/gi, 'message us about your wedding printing'],
  // Small grammar and leftovers from old shop copy.
  [/The head office are at/g, 'Our team serves'],
  [/They are open Monday/g, 'It is open Monday'],
  [/17:00 \./g, '17:00.'],
  [/with the number of copies and the finish/g, 'with the quantity and the finish'],
  [/its own design-led printing service/g, 'its own design and print team'],
  [/Collect at the shop/gi, 'Have it delivered'],
  [/Pick it up in Sri Lanka, or have it delivered anywhere in Sri Lanka\./gi, 'Have it delivered anywhere in Sri Lanka.'],
  [/approve the artwork without visiting/gi, 'approve the artwork online'],
  [/no surprises at collection/gi, 'no surprises when it arrives'],
  [/\{\{SITE_NAME\}\} was and offered printing from the start\./g, '{{SITE_NAME}} has offered printing from the start.'],
  [/\. open Monday to Friday/g, '. It is open Monday to Friday'],
  [/all at our own printing team/gi, 'all by our own team'],
  [/made in-house at the printing team/gi, 'made in-house by our printing team'],
  [/Wedding printing →/g, 'Wedding card design →'],
  [/Printing in \{\{CITY\}\}: frequently asked questions/g, 'Printing &amp; Design: frequently asked questions'],
  [/Come to the shop to see printed samples/gi, 'Ask us for printed sample photos'],
  [/Invitations, wedding card design designed as one set\./g, 'Invitations, envelopes and RSVP cards designed as one set.'],
  [/or collect it at our office/gi, 'or have it delivered'],
  [/Wedding invitations: frequently asked questions/gi, 'Wedding card design: frequently asked questions'],
  [/See printed samples at our shop/gi, 'Ask us for printed sample photos'],
];

function replacePrint(text) {
  let out = text;
  for (const [re, to] of PRINT_REPLACEMENTS) out = out.replace(re, to);
  return out;
}

/* ------------------------------------------------------------------ */
/* 2. Links to removed pages                                          */
/* ------------------------------------------------------------------ */

function isRemovedHref(href = '') {
  const clean = href.split('#')[0].split('?')[0];
  return REMOVED_PATHS.some((p) => clean === p.replace(/\/$/, '') || clean.startsWith(p));
}

const CARD_SELECTOR = [
  '.nw-related__card',
  '.nw-bento__tile',
  '.nw-hp-case',
  '.nw-cscard',
  '.nw-tile',
  '.nw-quick__tile',
  '.nw-offer',
  '.nw-award',
  '.nw-card',
  'tr',
  'li',
].join(', ');

function removeLinks($) {
  $('a[href]').each((_, a) => {
    const $a = $(a);
    if (!isRemovedHref($a.attr('href'))) return;

    const container = $a.closest(CARD_SELECTOR);
    if (container.length) {
      container.first().remove();
      return;
    }
    if ($a.hasClass('nw-link') || /^(Read|All|See all|More|View)/i.test($a.text().trim())) {
      $a.remove();
      return;
    }
    // Inline reference: keep the words, drop the link.
    $a.replaceWith($a.text());
  });

  // Empty leftovers.
  $('li')
    .filter((_, el) => $(el).children().length === 0 && !$(el).text().trim())
    .remove();
}

/* ------------------------------------------------------------------ */
/* 3. Questions and answers that no longer apply                      */
/* ------------------------------------------------------------------ */

const FAQ_DROP = [
  /gifts?\b/i,
  /cake boxes?/i,
  /print shop/i,
  /walk[- ]in/i,
  /photocop/i,
  /copy shop/i,
  /laminat/i,
  /book binding/i,
  /one[- ]day service/i,
  /awards?/i,
  /outside Sri Lanka/i,
  /do you work with clients outside/i,
  /shopify/i,
  /pay[- ]per[- ]click/i,
  /\bPPC\b/,
  /Canada|Quebec/i,
  /\b2011\b|\b2013\b/,
  /who founded/i,
];

const droppedQuestions = new Set();
/** Questions still present in the page's HTML; jsonLd is kept in step with them. */
const htmlQuestions = new Set();

function collectHtmlQuestions($) {
  $('details.nw-faq .nw-faq__q').each((_, el) => {
    const q = $(el).text().replace(/\s+/g, ' ').trim();
    if (q) htmlQuestions.add(q);
  });
}

function removeObsoleteFaqs($) {
  $('details.nw-faq, .nw-qa__item').each((_, el) => {
    const $el = $(el);
    const text = $el.text().replace(/\s+/g, ' ').trim();
    if (!FAQ_DROP.some((re) => re.test(text))) return;
    const q = $el.find('.nw-faq__q, h3').first().text().replace(/\s+/g, ' ').trim();
    if (q) droppedQuestions.add(q);
    $el.remove();
  });
}

function isRemovedUrl(url = '') {
  return REMOVED_PATHS.some((p) => url.includes(p));
}

/** Drops jsonLd nodes that point at removed pages (e.g. PPC and Shopify offers). */
function deepClean(value) {
  if (Array.isArray(value)) {
    return value.map(deepClean).filter((v) => v !== null);
  }
  if (value && typeof value === 'object') {
    if (typeof value.url === 'string' && isRemovedUrl(value.url)) return null;
    if (value.itemOffered && isRemovedUrl(value.itemOffered.url)) return null;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deepClean(v)]));
  }
  return value;
}

function cleanJsonLd(data) {
  data.jsonLd = (data.jsonLd ?? [])
    .map((node) => {
      if (node?.['@type'] === 'FAQPage' && Array.isArray(node.mainEntity)) {
        const asked = [...htmlQuestions].map((q) => q.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
        node.mainEntity = node.mainEntity.filter((q) => {
          const name = (q.name ?? '').replace(/\s+/g, ' ').trim();
          if (droppedQuestions.has(name)) return false;
          const text = `${name} ${q.acceptedAnswer?.text ?? ''}`;
          if (FAQ_DROP.some((re) => re.test(text))) return false;
          // When the page has FAQ HTML, only keep questions that are still asked.
          if (asked.length) {
            const n = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
            if (!asked.some((a) => a === n || a.startsWith(n) || n.startsWith(a))) return false;
          }
          return true;
        });
        return node.mainEntity.length ? node : null;
      }
      return node;
    })
    .filter(Boolean)
    .map(deepClean)
    .filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* 4. International reach: new markets and pins                       */
/* ------------------------------------------------------------------ */

const NEW_MARKETS = [
  { code: 'FR', name: 'France', region: 'Europe' },
  { code: 'SG', name: 'Singapore', region: 'Asia' },
  { code: 'MY', name: 'Malaysia', region: 'Asia' },
  { code: 'MV', name: 'Maldives', region: 'Asia' },
];

const NEW_PINS = [
  // x = (lon + 180) × 1000/360, y follows the map's Mercator-like projection.
  { arc: { i: 7, d: 'M722.2 191.4Q614.4 -10.0 506.5 70.9' }, x: 506.5, y: 70.9, label: 'France', lx: 12, ly: 5, anchor: 'start' },
  { arc: { i: 8, d: 'M722.2 191.4Q759.0 140.0 788.3 205.0' }, x: 788.3, y: 205.0, label: 'Singapore', lx: 12, ly: 14, anchor: 'start' },
  { arc: { i: 9, d: 'M722.2 191.4Q756.0 136.0 781.9 200.6' }, x: 781.9, y: 200.6, label: 'Malaysia', lx: 12, ly: -4, anchor: 'start' },
  { arc: { i: 10, d: 'M722.2 191.4Q717.0 160.0 704.2 198.1' }, x: 704.2, y: 198.1, label: 'Maldives', lx: -12, ly: 16, anchor: 'end' },
];

function upgradeReach($) {
  const svg = $('svg.nw-reach__overlay').first();
  if (!svg.length) return;

  // Heading and aside.
  $('h2').each((_, el) => {
    const $el = $(el);
    const t = $el.text();
    if (/seven markets/i.test(t)) {
      $el.text(t.replace(/Which seven markets does/, 'Which markets does').replace(/serving clients in seven markets/i, 'serving clients worldwide'));
    }
  });
  $('.nw-sechead__aside').each((_, el) => {
    const $el = $(el);
    if (/seven countries/i.test($el.text())) $el.text('Clients worldwide, supported by our team in Sri Lanka.');
  });

  // Accessible description.
  svg.attr(
    'aria-label',
    'Map of the markets {{SITE_NAME}} serves: Sri Lanka, the United Kingdom, Canada, Australia, the United States, Spain, France, the United Arab Emirates, Singapore, Malaysia and the Maldives, supported by our team in Sri Lanka.'
  );

  // UAE label.
  svg.find('text.nw-reach__label').each((_, t) => {
    if ($(t).text().trim() === 'UAE') $(t).text('UAE (Dubai)');
  });

  // Arcs and pins.
  for (const pin of NEW_PINS) {
    svg.append(`<path class="nw-reach__arc" style="--i:${pin.arc.i}" d="${pin.arc.d}"></path>`);
  }
  for (const pin of NEW_PINS) {
    svg.append(
      `<g class="nw-reach__pin" transform="translate(${pin.x} ${pin.y})"><circle r="4.5"></circle><text class="nw-reach__label" x="${pin.lx}" y="${pin.ly}" text-anchor="${pin.anchor}">${pin.label}</text></g>`
    );
  }

  // Market list.
  const list = $('.nw-reach__markets').first();
  if (list.length) {
    for (const m of NEW_MARKETS) {
      list.append(
        `<li class="nw-reach__market"><span class="nw-reach__code" aria-hidden="true">${m.code}</span><span class="nw-reach__name">${m.name}</span><span class="nw-reach__region">${m.region}</span></li>`
      );
    }
  }
}

function upgradeChips($) {
  const chips = $('.nw-chips').first();
  if (!chips.length) return;
  chips.find('li.nw-chip').each((_, li) => {
    if ($(li).text().trim() === 'UAE') $(li).text('UAE (Dubai)');
  });
  for (const m of NEW_MARKETS) {
    chips.append(`<li class="nw-chip">${m.name}</li>`);
  }
}

/* ------------------------------------------------------------------ */
/* 5. Image assets                                                    */
/* ------------------------------------------------------------------ */

/** Height for a width, matching the migrated filenames (half pixels round down). */
const variantHeight = (w, ratio) => Math.round(w * ratio - 1e-6);

async function regenerateVariants(base, widths) {
  const source = path.join(UPLOADS, `${base}-1200x670.webp`);
  if (!fs.existsSync(source)) return;
  const meta = await sharp(source).metadata();
  const ratio = meta.height / meta.width;
  for (const w of widths) {
    const out = path.join(UPLOADS, `${base}-${w}x${variantHeight(w, ratio)}.webp`);
    const size = fs.existsSync(out) ? fs.statSync(out).size : 0;
    if (size > 0) continue;
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await sharp(source).resize({ width: w }).webp({ quality: 82 }).toFile(out);
  }
  const full = path.join(UPLOADS, `${base}.webp`);
  if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
    await sharp(source).webp({ quality: 84 }).toFile(full);
  }
}

const SRCSET = (base, widths = [300, 400, 768, 800, 900, 1024, 1200], ratio = 670 / 1200) =>
  widths
    .map((w) => `/images/uploads/2026/10/${base}-${w}x${variantHeight(w, ratio)}.webp ${w}w`)
    .join(', ');

/* ------------------------------------------------------------------ */
/* 6. Page-specific structural edits                                  */
/* ------------------------------------------------------------------ */

const PAGE_RULES = {
  /* ---------------------------------------------------------------- */
  'src/content/pages/home.json': (data, $) => {
    // Hero: no date pill, no award pill.
    $('.nw-pills').remove();

    // Hero lead: no founding date, no "print everything" claim.
    $('.nw-hp-hero__lead').text(
      '{{SITE_NAME}} is a Sri Lankan software and design company. We build websites and custom software, and our own {{PRODUCT_NAME}} ERP, CRM, HRM and POS platforms run businesses across Sri Lanka. Our design team also delivers branding, digital marketing and printing.'
    );

    // Hero float and stat bar.
    $('.nw-hp-hero__float').html('<strong>Recommended</strong><span>by word of mouth</span>');

    // Intro: the two images.
    const introMain = $('.nw-hp-intro__main img');
    if (introMain.length) {
      introMain.attr({
        width: '1024',
        height: '572',
        src: '/images/uploads/2026/10/erp-warehouse-stock-review-1024x572.webp',
        class: 'attachment-large size-large',
        alt: 'Operations manager checking stock levels on a tablet between warehouse shelves of boxed goods',
        sizes: '(min-width: 980px) 520px, 92vw',
        srcset: SRCSET('erp-warehouse-stock-review'),
      });
      introMain.removeAttr('loading');
    }
    const introInset = $('.nw-hp-intro__inset img');
    if (introInset.length) {
      introInset.attr({
        width: '768',
        height: '512',
        src: '/images/uploads/2026/10/client-project-planning-meeting-768x512.webp',
        class: 'attachment-medium_large size-medium_large',
        alt: 'Consultant and client planning a project together at a desk',
        loading: 'lazy',
        sizes: 'auto, (min-width: 980px) 240px, 40vw',
        srcset:
          '/images/uploads/2026/10/client-project-planning-meeting-768x512.webp 768w, /images/uploads/2026/10/client-project-planning-meeting-300x200.webp 300w, /images/uploads/2026/10/client-project-planning-meeting-1024x683.webp 1024w, /images/uploads/2026/10/client-project-planning-meeting-400x267.webp 400w, /images/uploads/2026/10/client-project-planning-meeting-800x533.webp 800w, /images/uploads/2026/10/client-project-planning-meeting-1200x800.webp 1200w, /images/uploads/2026/10/client-project-planning-meeting-900x600.webp 900w, /images/uploads/2026/10/client-project-planning-meeting.webp 1536w',
      });
    }
    $('.nw-hp-intro__badge').html('<strong>20+</strong><span>industries served</span>');

    // Who we are.
    $('.nw-hp-intro__copy p.nw-lead').text(
      '{{SITE_NAME}} has a groundbreaking presence in the Sri Lankan market for ERP and POS systems, including high-traffic environments such as supermarkets, hotels and leading restaurants, among many other businesses.'
    );
    $('.nw-hp-intro__note').html(
      'Our own team designs, builds and supports enterprise software, web platforms, digital marketing and printing for organisations in Sri Lanka and abroad. More than 90% of our customers keep coming back, their satisfaction is very high, and their good word of mouth is our best introduction.'
    );

    // Bento: Printing & Design becomes a plain icon tile; Digital Marketing
    // becomes the photo tile, and the two swap places.
    const $printing = $('.nw-bento__tile[href="/services/printing/"]').first();
    const $marketing = $('.nw-bento__tile[href="/services/digital-marketing/"]').first();
    if ($printing.length && $marketing.length) {
      const printerIcon =
        '<span class="nw-bento__icon"><svg class="nw-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg></span>';
      $printing.removeClass('is-photo').find('.nw-bento__photo').remove();
      $printing.find('.nw-bento__body').prepend(printerIcon);
      $printing.find('.nw-bento__unit').text('Printing');
      $printing.find('.nw-bento__title').text('Printing & Design');
      $printing.find('.nw-bento__text').text(
        'Business documents, company profiles, signage, packaging and wedding cards, designed by us and delivered across Sri Lanka.'
      );

      $marketing.addClass('is-photo').find('.nw-bento__icon').remove();
      $marketing.find('.nw-bento__body').prepend(
        `<span class="nw-bento__photo" aria-hidden="true"><img width="1200" height="670" src="/images/uploads/2026/10/customer-chat-agent-messaging-1200x670.webp" class="attachment-large size-large" alt="Customer support agent answering chats and social messages on a phone and laptop" loading="lazy" sizes="auto, (min-width: 1100px) 600px, 92vw" decoding="async" srcset="${SRCSET('customer-chat-agent-messaging')}"></span>`
      );
      $marketing.find('.nw-bento__text').text(
        'SEO, social media advertising, conversion optimisation, and video and podcast production.'
      );

      // Swap the two tiles: marketing takes the printing slot and vice versa.
      $printing.before($marketing);
    }

    // Printing & Design section.
    $('.nw-hp-print .nw-eyebrow').text('04 — Printing & Design');
    $('.nw-hp-print h2').first().text('Printing & design, delivered across Sri Lanka');
    $('.nw-hp-print__intro p').first().text(
      'Business documents, company profiles, signage, packaging and wedding cards, designed by our team and delivered across Sri Lanka.'
    );
    $('.nw-hp-print__intro .nw-btn--primary').text('Get a free design & print quote');
    $('.nw-hp-print__intro .nw-btn--outline').html('All printing &amp; design');
    $('.nw-hp-print__visit').remove();

    $('.nw-hp-print__item h3 a[href="/customised-gift-printing/"]').closest('li').remove();
    $('.nw-hp-print__item h3 a[href="/wedding-invitation/"]').text('Wedding card design');
    $('.nw-hp-print__item h3 a[href="/wedding-invitation/"]')
      .closest('li')
      .find('p')
      .text('Invitation cards, envelopes and RSVP cards, in Sinhala, Tamil or English.');

    // Awards band and selected-work band. The case card links are already
    // gone by now, so the band is found by its eyebrow.
    $('.nw-trophies').closest('.wp-block-group').remove();
    $('.nw-eyebrow').each((_, el) => {
      if (/Selected work/.test($(el).text())) $(el).closest('.wp-block-group.alignfull').remove();
    });

    // Renumber the remaining section eyebrows.
    $('.nw-eyebrow').each((_, el) => {
      const $el = $(el);
      const t = $el.text();
      if (t.startsWith('07 — Value proposition')) $el.text(t.replace('07', '05'));
      if (t.startsWith('08 — International reach')) $el.text(t.replace('08', '06'));
    });

    upgradeReach($);
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/about.json': (data, $) => {
    data.title = 'About {{SITE_NAME}}: Software, Web & Design in Sri Lanka';
    data.ogTitle = data.title;
    data.description = '{{SITE_NAME}} is a Sri Lankan software, web, design and print company. See the markets we serve.';
    data.ogDescription = data.description;

    // History and awards sections go.
    $('#history').remove();
    $('#accolades').remove();

    // One line about the beginning, in Who we are.
    const who = $('p.nw-lead').first();
    if (who.length) {
      who.after('<p>Nawora Innovations began in 2023.</p>');
    }

    // Values heading.
    $('h2').each((_, el) => {
      const $el = $(el);
      if (/Which Seven values/.test($el.text())) $el.text($el.text().replace('Which Seven values', 'Which values'));
    });

    // Renumber what is left.
    const renumber = [
      ['03 — Our team', '02 — Our team'],
      ['04 — Value proposition', '03 — Value proposition'],
      ['05 — Certifications', '04 — Certifications'],
      ['07 — Global reach', '05 — Global reach'],
    ];
    $('.nw-eyebrow').each((_, el) => {
      const $el = $(el);
      const t = $el.text();
      for (const [from, to] of renumber) if (t === from) $el.text(to);
    });

    upgradeReach($);
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/contacts.json': (data, $) => {
    $('.nw-pagehead__lead').first().text(
      'Tell us what you need. Our team works with clients in Sri Lanka and worldwide, and will guide you to the right next step.'
    );
    $('.nw-quick, #visit, .nw-officecard').remove();
    $('#abroad').remove();
    $('#faq details').each((_, el) => {
      const $el = $(el);
      const question = $el.find('summary').text();
      if (/where is the office|when is the office|office.*open/i.test(question)) $el.remove();
      if (/how do i contact/i.test(question))
        $el.find('.nw-faq__a p').text('Call or WhatsApp us on {{TEL}}, email {{EMAIL}}, or send your project details through the form on this page.');
      if (/which languages/i.test(question))
        $el.find('.nw-faq__a p').text('Our team serves customers in English and Sinhala by phone, WhatsApp, email and online. Wedding invitations can also be typeset in Tamil, and our design team lays out the wording for you to approve.');
    });
    data.title = 'Contact {{SITE_NAME}}: Start a Project Enquiry';
    data.description = 'Tell {{SITE_NAME}} what you need through the project enquiry form, or contact the team by phone, WhatsApp or email.';
    data.ogTitle = data.title;
    data.ogDescription = data.description;
    if (Array.isArray(data.jsonLd)) {
      data.jsonLd = data.jsonLd.map((schema) => {
        if (!Array.isArray(schema.mainEntity)) return schema;
        const mainEntity = schema.mainEntity
          .filter((item) => !/where is .*office|office.*open/i.test(item.name || ''))
          .map((item) => {
            if (/how do i contact/i.test(item.name || '')) {
              item.acceptedAnswer.text = 'Call or WhatsApp us on {{TEL}}, email {{EMAIL}}, or send your project details through the form on this page.';
            }
            if (/which languages/i.test(item.name || '')) {
              item.acceptedAnswer.text = 'Our team serves customers in English and Sinhala by phone, WhatsApp, email and online.';
            }
            return item;
          });
        return { ...schema, mainEntity };
      });
    }

    // Teams card.
    $('.nw-team__title').each((_, el) => {
      if (/printing and (gifts|design)/i.test($(el).text())) $(el).text('Printing & Design');
    });
    $('.nw-team__note').each((_, el) => {
      const $el = $(el);
      if (/gifts/i.test($el.text()))
        $el.text('Business cards, signage, stickers, packaging and wedding cards, delivered anywhere in Sri Lanka. Send files by WhatsApp.');
    });

    // Market chips keep their list and gain the new markets.
    upgradeChips($);

    // Enquiry form: hand off to WhatsApp.
    const form = $('form.nw-enquiry__form');
    form.attr('data-wa', '{{WA_PRINTING}}');
    form.find('button[type="submit"]').text('Send via WhatsApp');
    form.find('.nw-check span').text(
      'I consent to {{SITE_NAME}} sending the details above to our WhatsApp in order to respond to this enquiry.'
    );
    form.find('option').each((_, opt) => {
      const $opt = $(opt);
      if (/^printing and (gifts|design)$/i.test($opt.text().trim())) $opt.text('Printing and design');
    });

    const entry = $('.entry-content').first();
    const blockHtml = (selector) => entry.children().filter((_, el) => $(el).is(selector) || $(el).find(selector).length).first().toString();
    const enquiry = blockHtml('.nw-contact__main');
    const faq = blockHtml('#faq');
    const contact = blockHtml('#direct-lines');
    if (enquiry && faq && contact) {
      entry.empty();
      entry.append(enquiry, faq, contact);
    }

  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/services/branding.json': (data, $) => {
    $('.nw-reason').each((_, el) => {
      const $el = $(el);
      if (!/Since 2011/i.test($el.find('.nw-reason__title').text())) return;
      $el.find('.nw-reason__title').text('Design-led');
      $el.find('.nw-reason__body').text(
        'Creative production and design have been part of {{SITE_NAME}} from the start, carried through print and digital.'
      );
    });
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/quality-policy.json': (data, $) => {
    $('a[href="/awards-and-recognition/"]').remove();
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/company-profile.json': (data, $) => {
    $('*').each((_, el) => {
      const $el = $(el);
      if ($el.children().length) return;
      if (/printed gifts/i.test($el.text()))
        $el.text($el.text().replace(/printed gifts/gi, 'printed materials'));
    });
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/industries.json': (data, $) => {
    // The retail example mentions a printing-shop counter; keep it as a
    // retail counter instead of a print-shop reference.
    $('*').each((_, el) => {
      const $el = $(el);
      if ($el.children().length) return;
      if (/printing-shop counters/i.test($el.text()))
        $el.text($el.text().replace(/printing-shop counters/gi, 'retail counters'));
    });
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/services.json': (data, $) => {
    $('h2').each((_, el) => {
      const $el = $(el);
      if (/Commercial Printing/.test($el.text())) $el.text('Printing & Design');
      if (/Our Printing & (Gifts|Design) services/.test($el.text())) $el.text('Our Printing & Design services');
    });
    const printing = $('#printing .nw-lead, #printing p').first();
    if (printing.length)
      printing.text(
        '{{SITE_NAME}} designs and delivers business documents, company profiles, signage, packaging and wedding cards across Sri Lanka.'
      );
    $('a[href="/wedding-invitation/"]').each((_, a) => {
      const $a = $(a);
      if (/cake boxes/i.test($a.text())) $a.text('Wedding card design');
    });
    $('a[href="/printing-services/"]').each((_, a) => {
      const $a = $(a);
      if (/copies, laminating/i.test($a.text())) $a.text('Business document printing');
    });
    $('.nw-offerings li, .nw-offerings--plain li').each((_, li) => {
      const $li = $(li);
      if (/Shopify/i.test($li.text())) $li.remove();
    });
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/services/printing.json': (data, $) => {
    data.title = 'Printing & Design in Sri Lanka – {{SITE_NAME}}';
    data.ogTitle = data.title;
    data.description =
      '{{SITE_NAME}} designs business documents, company profiles, signage, packaging and wedding cards, delivered across Sri Lanka.';
    data.ogDescription = data.description;

    $('.nw-pagehead__title').first().text('Printing & Design in {{CITY}}, Sri Lanka');
    $('.nw-pagehead__lead').first().text(
      '{{SITE_NAME}} designs business documents, company profiles, signage, packaging and wedding cards. We prepare the artwork and deliver the finished print anywhere in Sri Lanka.'
    );

    // The gifts counter, the shop section and the visit block go.
    removeBandByEyebrow($, '05 / Gifts');
    removeBandByEyebrow($, '07 / At the shop');
    removeBandByEyebrow($, 'Visit us');
    removeBandByEyebrow($, 'Made in {{CITY}}');

    // The one-day card in the pagehead row.
    $('.nw-card').each((_, el) => {
      if (/One-day service/.test($(el).text())) $(el).remove();
    });

    // Wedding section: card design, no cake boxes or stationery.
    $('#invitations-title').text('Wedding card design');
    $('#invitations-title')
      .closest('.nw-printline__copy')
      .find('.nw-platform__body')
      .text(
        'Invitation cards, envelopes, RSVP and thank-you cards, in Sinhala, Tamil or English, with foiling or embossing if you want it. Our design team lays out the wording for you to approve.'
      );
    $('li')
      .filter((_, el) => $(el).text().trim() === 'wedding cards')
      .remove();

    // Counter questions do not belong on a design page.
    removeFaqByQuestion($, /Where is your office|When did .*start printing/i);

    // The office card under the pagehead reads "Our office / office in City".
    $('*').each((_, el) => {
      const $el = $(el);
      if ($el.children().length) return;
      if ($el.text().trim() === 'office in {{CITY}}') $el.text('Delivery across Sri Lanka');
    });

    // Jump links to sections that no longer exist.
    $('.nw-jump a').each((_, a) => {
      const $a = $(a);
      if (/^(Gifts|At the shop)$/i.test($a.text().trim())) $a.remove();
    });
    $('*').each((_, el) => {
      const $el = $(el);
      if ($el.children().length) return;
      if (/Products, retail and gifting/i.test($el.text()))
        $el.text($el.text().replace(/Products, retail and gifting/i, 'Products and retail'));
    });

    // Renumber the wedding section after the gifts section is gone.
    $('.nw-eyebrow').each((_, el) => {
      const $el = $(el);
      if ($el.text().includes('06 / Weddings')) $el.text($el.text().replace('06', '05'));
    });

    $('.nw-related__title').each((_, el) => {
      const $el = $(el);
      if (/Gift printing/i.test($el.text())) $el.closest('.nw-related__card').remove();
    });
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/wedding-invitation.json': (data, $) => {
    data.title = 'Wedding Card Design in Sri Lanka – {{SITE_NAME}}';
    data.ogTitle = data.title;
    data.description =
      '{{SITE_NAME}} designs wedding invitation cards, envelopes and RSVP cards in Sinhala, Tamil or English, delivered across Sri Lanka.';
    data.ogDescription = data.description;

    $('h1').first().text('Wedding Card Design in {{CITY}}, Sri Lanka');
    $('.nw-pagehead__lead').first().text(
      '{{SITE_NAME}} designs wedding invitation cards in Sinhala, Tamil or English, with matching envelopes and RSVP cards, and delivers them across Sri Lanka. Foiling and embossing are available, and our design team lays out the wording for you to approve.'
    );
    $('.nw-eyebrow').each((_, el) => {
      const $el = $(el);
      if (/Printing & (Gifts|Design)/.test($el.text())) $el.text('Printing & Design · wedding cards');
    });
    $('h2').each((_, el) => {
      const $el = $(el);
      $el.text(
        $el
          .text()
          .replace(/wedding printing/gi, 'wedding card design')
          .replace(/wedding stationery/gi, 'wedding cards')
          .replace(/What wedding cards can we prepare/i, 'What can we design for your wedding')
          .replace(/print our wedding cards/gi, 'design our wedding cards')
          .replace(/order wedding printing/gi, 'order wedding card design')
      );
    });

    // The old cake-box card is not a wedding-card service.
    $('.nw-row__title').each((_, el) => {
      const $el = $(el);
      if ($el.text().trim() !== 'wedding cards') return;
      const card = $el.closest('.nw-card');
      (card.length ? card : $el.parent()).remove();
    });

    // The cake-box question becomes an envelope/RSVP question.
    $('details.nw-faq').each((_, el) => {
      const $el = $(el);
      if (!/Do you print wedding cards/i.test($el.find('.nw-faq__q').text())) return;
      $el.find('.nw-faq__q').text('Do you design matching envelopes and RSVP cards?');
      $el
        .find('.nw-faq__a')
        .html(
          '<p>Yes. We design matching envelopes, RSVP and thank-you cards as one set, so everything looks the same. Tell us how many you need and the date of the wedding, and we will include them in the quote.</p>'
        );
      droppedQuestions.add('Do you print wedding cards?');
    });

    $('.nw-related__title').each((_, el) => {
      const $el = $(el);
      if (/Gift printing/i.test($el.text())) $el.closest('.nw-related__card').remove();
    });
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/printing-services.json': (data, $) => {
    data.title = 'Business Document Printing in Sri Lanka – {{SITE_NAME}}';
    data.ogTitle = data.title;
    data.description =
      '{{SITE_NAME}} designs and prepares business documents: company profiles, reports, proposals, tender documents and manuals, delivered across Sri Lanka.';
    data.ogDescription = data.description;

    const $pagehead = $('.nw-pagehead').first();
    $pagehead.find('h1').text('Business Document Printing in {{CITY}}, Sri Lanka');
    $pagehead.find('.nw-pagehead__lead').text(
      '{{SITE_NAME}} designs and prepares business documents: company profiles, reports, proposals, tender documents and manuals. Our design team shapes the content and layout, and the finished documents are delivered across Sri Lanka.'
    );
    $pagehead.find('.nw-pagehead__media').html(
      '<span class="nw-corner" aria-hidden="true"></span><img width="1024" height="768" src="/images/uploads/2026/10/print-business-stationery-illustration-1024x768.webp" class="attachment-large size-large" alt="Illustration of business cards, a letterhead and a company profile" loading="eager" fetchpriority="high" decoding="async" sizes="(min-width: 980px) 460px, 92vw" srcset="/images/uploads/2026/10/print-business-stationery-illustration-1024x768.webp 1024w, /images/uploads/2026/10/print-business-stationery-illustration-300x225.webp 300w, /images/uploads/2026/10/print-business-stationery-illustration-768x576.webp 768w, /images/uploads/2026/10/print-business-stationery-illustration-400x300.webp 400w, /images/uploads/2026/10/print-business-stationery-illustration-800x600.webp 800w, /images/uploads/2026/10/print-business-stationery-illustration-1200x900.webp 1200w">'
    );

    // The old page was a copy counter. Rebuild the body around document design.
    $pagehead.nextAll().remove();
    $pagehead.after(`
<div class="wp-block-group alignfull nw-band is-layout-flow wp-block-group-is-layout-flow">
  <div class="nw-container">
    <div class="nw-sechead">
      <div class="nw-sechead__main">
        <span class="nw-eyebrow">What we design</span>
        <h2>Company profiles, reports, proposals, tenders and manuals</h2>
      </div>
      <p class="nw-sechead__aside">Design and preparation is the work: we shape the content, the layout and the finished document.</p>
    </div>
    <div class="nw-grid nw-grid--2">
      <div class="nw-card">
        <h3 class="nw-row__title">Company profiles</h3>
        <p class="nw-card__body">Who you are, what you do and the work you have delivered, designed for clients and tenders.</p>
      </div>
      <div class="nw-card">
        <h3 class="nw-row__title">Business and annual reports</h3>
        <p class="nw-card__body">Readable reports with charts, tables and a layout that holds up in print.</p>
      </div>
      <div class="nw-card">
        <h3 class="nw-row__title">Proposals and pitch documents</h3>
        <p class="nw-card__body">Persuasive proposals for clients and partners, with the structure and visuals that make the case.</p>
      </div>
      <div class="nw-card">
        <h3 class="nw-row__title">Tender documents</h3>
        <p class="nw-card__body">Submissions assembled to the buyer’s format, with every section checked, indexed and print-ready.</p>
      </div>
      <div class="nw-card">
        <h3 class="nw-row__title">Manuals and operational documents</h3>
        <p class="nw-card__body">Staff manuals, standard procedures and technical documents that people can actually follow.</p>
      </div>
      <div class="nw-card">
        <h3 class="nw-row__title">Stationery and supporting documents</h3>
        <p class="nw-card__body">Letterheads, forms and the everyday documents a business hands to clients and staff.</p>
      </div>
    </div>
  </div>
</div>

<div class="wp-block-group alignfull nw-tinted nw-band is-layout-flow wp-block-group-is-layout-flow">
  <div class="nw-container">
    <div class="nw-sechead">
      <div class="nw-sechead__main">
        <span class="nw-eyebrow">How it works</span>
        <h2>How does a document project work?</h2>
      </div>
    </div>
    <div class="nw-grid nw-grid--2">
      <div class="nw-card">
        <span class="nw-label">01</span>
        <h3 class="nw-row__title">Brief and structure</h3>
        <p class="nw-card__body">Tell us what the document is for and who reads it. We agree the sections and what each one must say.</p>
      </div>
      <div class="nw-card">
        <span class="nw-label">02</span>
        <h3 class="nw-row__title">Content and editing</h3>
        <p class="nw-card__body">Send what you have. We tighten the wording, fill the gaps and keep one voice throughout.</p>
      </div>
      <div class="nw-card">
        <span class="nw-label">03</span>
        <h3 class="nw-row__title">Design and layout</h3>
        <p class="nw-card__body">Typography, tables, charts and images are laid out as one designed document, in your brand.</p>
      </div>
      <div class="nw-card">
        <span class="nw-label">04</span>
        <h3 class="nw-row__title">Review and delivery</h3>
        <p class="nw-card__body">You check one proof, we make the final corrections, and the finished documents are printed and delivered.</p>
      </div>
    </div>
  </div>
</div>

<div class="wp-block-group alignfull nw-cta is-layout-flow wp-block-group-is-layout-flow">
  <div class="nw-container">
    <div class="nw-cta__panel">
      <div>
        <h2>Need a document designed and delivered?</h2>
        <p>Send what you have. We will shape it into something you can hand over with confidence.</p>
      </div>
      <div class="nw-cta__actions">
        <a class="nw-btn nw-btn--white" href="/contacts/?service=printing#enquiry">Send your documents</a>
        <a class="nw-btn nw-btn--ghost" href="https://wa.me/{{WA_PRINTING}}" rel="noopener">WhatsApp Printing {{TEL_PRINTING}}</a>
      </div>
    </div>
  </div>
</div>`);

    data.jsonLd = [
      {
        '@type': 'Service',
        '@id': '{{SITE_URL}}/printing-services/#service',
        name: 'Business document printing',
        url: '{{SITE_URL}}/printing-services/',
        areaServed: [{ '@type': 'Country', name: 'Sri Lanka' }],
        description:
          '{{SITE_NAME}} designs and prepares business documents, company profiles, reports, proposals, tender documents and manuals, delivered across Sri Lanka.',
      },
    ];
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/digital-offset-printing.json': (data, $) => {
    $('.nw-pagehead__lead').first().text(
      '{{SITE_NAME}} designs and prints business cards, letterheads and company profiles, in matte or gloss with spot UV or foiling. We also print flyers, brochures, posters and calendars, and deliver anywhere in Sri Lanka.'
    );
    dropPrintShopReasons($);
    $('.nw-related__title').each((_, el) => {
      const $el = $(el);
      if (/Gift printing/i.test($el.text())) $el.closest('.nw-related__card').remove();
    });
  },

  'src/content/pages/digital-printing.json': (data, $) => {
    $('.nw-pagehead__lead').first().text(
      'Digital and flex printing in {{CITY}}: flex banners, vinyl stickers, UV printing, and laser cutting and engraving. Signboards are designed and printed in-house, with an external installer arranged on request. Labels, packaging and exhibition displays are also available, delivered anywhere in Sri Lanka, with free quotes.'
    );
    dropPrintShopReasons($);
    $('.nw-related__title').each((_, el) => {
      const $el = $(el);
      if (/Gift printing/i.test($el.text())) $el.closest('.nw-related__card').remove();
    });
  },
};

/** Removes the band (alignfull block) that holds an eyebrow with this text. */
function removeBandByEyebrow($, needle) {
  $('.nw-eyebrow').each((_, el) => {
    const $el = $(el);
    if (!$el.text().includes(needle)) return;
    const band = $el.closest('.wp-block-group.alignfull');
    if (band.length) band.first().remove();
    else $el.closest('.nw-split').remove();
  });
}

function removeFaqByQuestion($, re) {
  $('details.nw-faq').each((_, el) => {
    const $el = $(el);
    const q = $el.find('.nw-faq__q').text().replace(/\s+/g, ' ').trim();
    if (!re.test(q)) return;
    droppedQuestions.add(q);
    $el.remove();
  });
}

/** Removes Shopify from service pages; blog posts may keep platform comparisons. */
function scrubShopify($) {
  $('tr, li').each((_, el) => {
    if (/Shopify/i.test($(el).text())) $(el).remove();
  });
  $('*').each((_, el) => {
    const $el = $(el);
    if ($el.children().length) return;
    let t = $el.text();
    if (!/Shopify/i.test(t)) return;
    t = t
      .replace(/WordPress and Shopify builds/g, 'WordPress and custom builds')
      .replace(/WordPress and Shopify/g, 'WordPress and custom')
      .replace(/Shopify, WordPress or custom online stores/g, 'WordPress or custom online stores')
      .replace(/We build on Shopify or WordPress/g, 'We build on WordPress or a custom stack')
      .replace(/Shopify or WordPress/g, 'WordPress or a custom stack')
      .replace(/Shopify, WooCommerce or custom online stores/g, 'WooCommerce or custom online stores')
      .replace(/Covers WordPress and Shopify sites/g, 'Covers WordPress and other popular platforms')
      .replace(/including WordPress and Shopify sites/g, 'including WordPress and other popular platforms')
      .replace(/Shopify or a custom online store/g, 'a custom online store')
      .replace(/custom-built, WordPress or Shopify/g, 'custom-built, WordPress or another platform')
      .replace(/Shopify/g, 'a hosted platform');
    $el.text(t);
  });
}

/** Shared cleanup for the printing pages. */
function scrubPrintingPage($) {
  // The old counter/visit block belongs to the shop, not to design-led printing.
  $('.nw-hp-print__visit').remove();
  $('section[aria-label="Visit, delivery and contact"]').attr('aria-label', 'Delivery and contact');
  const deliveryGrid = $('section[aria-label="Delivery and contact"] .nw-hairgrid').first();
  if (deliveryGrid.length) deliveryGrid.removeClass('nw-hairgrid--4').addClass('nw-hairgrid--2');
  // The "Printing services" related card still describes the copy counter.
  $('a.nw-related__card[href="/printing-services/"]').remove();
}

/** Replaces the "own print shop" / "one-day service" reasons with design-led ones. */
function dropPrintShopReasons($) {
  $('.nw-reason').each((_, el) => {
    const $el = $(el);
    const title = $el.find('.nw-reason__title').text();
    if (/print shop|printing team|one-day service/i.test(title)) {
      if (/print shop|printing team/i.test(title)) {
        $el.find('.nw-reason__title').text('Design-led printing');
        $el.find('.nw-reason__body').text(
          'Every job is designed and prepared by our own team, so the artwork and the finished print match.'
        );
      } else {
        $el.remove();
      }
    }
  });
}

/* ------------------------------------------------------------------ */
/* 7. Run                                                             */
/* ------------------------------------------------------------------ */

async function main() {
  // Image variants used by the home page.
  await regenerateVariants('customer-chat-agent-messaging', [300, 400, 768, 800, 900, 1024, 1200]);
  await regenerateVariants('erp-warehouse-stock-review', [300, 400, 768, 800, 900, 1024, 1200]);

  const removed = new Set(REMOVED_FILES);
  const files = CONTENT_DIRS.flatMap(walk)
    .map((f) => path.relative(ROOT, f).replace(/\\/g, '/'))
    .filter((f) => f.endsWith('.json') && !removed.has(f));

  let changed = 0;
  for (const rel of files) {
    let data;
    try {
      data = JSON.parse(head(rel));
    } catch {
      continue;
    }

    // Copy replacements over every string field.
    data = eachString(data, replaceCopy);

    // Structure.
    droppedQuestions.clear();
    htmlQuestions.clear();
    if (typeof data.main === 'string') {
      const $ = cheerio.load(data.main, null, false);
      removeLinks($);
      removeObsoleteFaqs($);
      if (!rel.startsWith('src/content/posts/')) scrubShopify($);
      if (PRINTING_FILE.test(rel)) scrubPrintingPage($);
      if (PAGE_RULES[rel]) PAGE_RULES[rel](data, $);
      collectHtmlQuestions($);
      data.main = $.html();
    }
    cleanJsonLd(data);

    // Final copy pass: some structural edits surface new copy.
    data = eachString(data, replaceCopy);
    if (PRINTING_FILE.test(rel)) data = eachString(data, replacePrint);

    // Guard against a duplicate line left by an earlier overlapping run.
    if (typeof data.main === 'string') {
      data.main = data.main.replace(
        /(<p>Nawora Innovations began in 2023\.<\/p>)\1+/g,
        '$1'
      );
    }

    fs.writeFileSync(rel, JSON.stringify(data, null, 1) + '\n');
    changed++;
  }

  // Removed pages and the portfolio collection.
  for (const rel of REMOVED_FILES) if (fs.existsSync(rel)) fs.rmSync(rel);
  for (const dir of REMOVED_DIRS) if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  console.log(`Revised ${changed} content files.`);

  // Report anything that still needs attention.
  const BANNED = [
    'print shop',
    'walk-in',
    'walk in',
    ' Creation',
    '2011',
    '2013',
    '700+',
    '400+',
    'Quebec',
    'Canada office',
    'case-stud',
    '/portfolio/',
    'awards-and-recognition',
    'pay-per-click',
    'shopify-development',
    'Imagination Engineered',
    '000 0000',
    'nawora.example',
    'customised-gift-printing',
    'Clients in seven',
    'seven markets',
    '5 business awards',
  ];
  // Walk-ins in salon/POS copy are business-software language and stay.
  const WALK_IN_ALLOWED = /appointment|salon|lead-management|pos-system|billing|grocery|restaurant|fmcg|credit-balance/;
  const problems = [];
  for (const rel of files) {
    const text = fs.readFileSync(rel, 'utf8');
    for (const term of BANNED) {
      if (term === 'walk-in' && WALK_IN_ALLOWED.test(rel)) continue;
      if (text.includes(term)) problems.push(`${rel}: ${term}`);
    }
  }
  if (problems.length) {
    console.warn('\nStill to fix:');
    for (const p of problems) console.warn('  ' + p);
  } else {
    console.log('No banned terms left in content.');
  }
}

await main();
