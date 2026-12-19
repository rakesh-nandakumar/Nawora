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
  execFileSync('git', ['show', `HEAD:${rel}`], {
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
    '<strong data-count="">24/7</strong><span>Operation</span>',
  ],
  // Dates.
  [/Since 2011 · Reg\. No\./g, 'Reg. No.'],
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
  // Print-shop wording: we design and deliver print, so keep production quiet.
  [/walk-in copy shop and print shop/gi, 'printing service'],
  [/walk-in copy shop/gi, 'printing service'],
  [/walk-in print shop/gi, 'design-led printing service'],
  [/Visit the print shop/gi, 'Visit our office'],
  [/Where is the office and print shop/gi, 'Where is the office'],
  [/Where is the print shop/gi, 'Where is the office'],
  [/the office and print shop is/gi, 'the office is'],
  [/office and print shop/gi, 'office'],
  [/the print shop is at/gi, 'the office is at'],
  [/the print shop at/gi, 'our office at'],
  [/print shop at/gi, 'office at'],
  [/print shop in/gi, 'office in'],
  [/print shop on/gi, 'office on'],
  [/print shop/gi, 'printing team'],
  [/\(walk-in services only\)/gi, ''],
  [/walk-in services only/gi, ''],
  [/walk-in customers/gi, 'customers'],
  // "walk-ins" in salon/POS copy is business-software language and stays.
  [/walk-in(?!s)/gi, ''],
  [/walk in to/gi, 'visit'],
  [/walk in/gi, 'visit'],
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
  [/Clients in seven countries, served from our head office in Sri Lanka\./g, 'Clients worldwide, served from our head office in Sri Lanka.'],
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

function removeObsoleteFaqs($) {
  $('details.nw-faq').each((_, el) => {
    const $el = $(el);
    const text = $el.text().replace(/\s+/g, ' ').trim();
    if (!FAQ_DROP.some((re) => re.test(text))) return;
    const q = $el.find('.nw-faq__q').text().replace(/\s+/g, ' ').trim();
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
        node.mainEntity = node.mainEntity.filter((q) => {
          const name = (q.name ?? '').replace(/\s+/g, ' ').trim();
          if (droppedQuestions.has(name)) return false;
          const text = `${name} ${q.acceptedAnswer?.text ?? ''}`;
          return !FAQ_DROP.some((re) => re.test(text));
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
  { arc: { i: 9, d: 'M722.2 191.4Q756.0 136.0 781.9 200.6' }, x: 781.9, y: 200.6, label: 'Malaysia', lx: -12, ly: -6, anchor: 'end' },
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
    if (/seven countries/i.test($el.text())) $el.text('Clients worldwide, served from our head office in Sri Lanka.');
  });

  // Accessible description.
  svg.attr(
    'aria-label',
    'Map of the markets {{SITE_NAME}} delivers in: Sri Lanka, the United Kingdom, Canada, Australia, the United States, Spain, France, the United Arab Emirates, Singapore, Malaysia and the Maldives, with the head office in Sri Lanka.'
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
    $('.nw-hp-hero__float').html('<strong>24/7</strong><span>Operation</span>');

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
    $('.nw-hp-intro__badge').html('<span>24/7</span><strong>Operation</strong>');

    // Who we are.
    $('.nw-hp-intro__copy p.nw-lead').text(
      '{{SITE_NAME}} has a groundbreaking presence in the Sri Lankan market for ERP and POS systems, including high-traffic environments such as supermarkets, hotels and leading restaurants, among many other businesses.'
    );
    $('.nw-hp-intro__note').html(
      'Our own team designs, builds and supports enterprise software, web platforms, digital marketing and printing for organisations in Sri Lanka and abroad.'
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
    // No Canada office.
    $('.nw-officecard').remove();

    // Visit section: no walk-in / one-day wording.
    $('.nw-visit__note').remove();
    $('.nw-visit__badges li').each((_, li) => {
      const $li = $(li);
      if (/Walk-ins welcome|One-day service/i.test($li.text())) $li.remove();
    });
    $('.nw-visit__hours small').remove();
    $('.nw-visit__title').text('Head office');

    // The quick tile is about the office, not a shop.
    $('.nw-quick__tile .nw-quick__label').each((_, el) => {
      if (/Visit the print shop/i.test($(el).text())) $(el).text('Visit our office');
    });

    // Teams card.
    $('.nw-team__title').each((_, el) => {
      if (/Printing and gifts/i.test($(el).text())) $(el).text('Printing & Design');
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
      if ($opt.text().trim() === 'Printing and gifts') $opt.text('Printing and design');
    });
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
    $('.nw-offerings li, .nw-offerings--plain li').each((_, li) => {
      const $li = $(li);
      if (/Shopify/i.test($li.text())) $li.remove();
    });
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/services/printing.json': (data, $) => {
    // Remove the gifts counter and the shop/visit sections.
    const dropSection = (needle) => {
      $('.nw-eyebrow').each((_, el) => {
        const $el = $(el);
        if (!$el.text().includes(needle)) return;
        const band = $el.closest('.wp-block-group.alignfull');
        if (band.length) band.first().remove();
        else $el.closest('.nw-split').remove();
      });
    };
    dropSection('05 / Gifts');
    dropSection('07 / At the shop');
    dropSection('Visit us');
    $('.nw-related__title').each((_, el) => {
      const $el = $(el);
      if (/Gift printing/i.test($el.text())) $el.closest('.nw-related__card').remove();
    });
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/wedding-invitation.json': (data, $) => {
    $('h1').first().text('Wedding Card Design in {{CITY}}, Sri Lanka');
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
          .replace(/print our wedding cards/gi, 'design our wedding cards')
          .replace(/order wedding printing/gi, 'order wedding card design')
      );
    });
    $('.nw-related__title').each((_, el) => {
      const $el = $(el);
      if (/Gift printing/i.test($el.text())) $el.closest('.nw-related__card').remove();
    });
  },

  /* ---------------------------------------------------------------- */
  'src/content/pages/digital-offset-printing.json': (data, $) => {
    dropPrintShopReasons($);
    $('.nw-related__title').each((_, el) => {
      const $el = $(el);
      if (/Gift printing/i.test($el.text())) $el.closest('.nw-related__card').remove();
    });
  },

  'src/content/pages/digital-printing.json': (data, $) => {
    dropPrintShopReasons($);
    $('.nw-related__title').each((_, el) => {
      const $el = $(el);
      if (/Gift printing/i.test($el.text())) $el.closest('.nw-related__card').remove();
    });
  },
};

/** Replaces the "own print shop" / "one-day service" reasons with design-led ones. */
function dropPrintShopReasons($) {
  $('.nw-reason').each((_, el) => {
    const $el = $(el);
    const title = $el.find('.nw-reason__title').text();
    if (/print shop|one-day service/i.test(title)) {
      if (/print shop/i.test(title)) {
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
    if (typeof data.main === 'string') {
      const $ = cheerio.load(data.main, null, false);
      removeLinks($);
      removeObsoleteFaqs($);
      if (PAGE_RULES[rel]) PAGE_RULES[rel](data, $);
      data.main = $.html();
    }
    cleanJsonLd(data);

    // Final copy pass: some structural edits surface new copy.
    data = eachString(data, replaceCopy);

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
