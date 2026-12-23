// Migrates the HTTrack mirror in design/ into typed JSON content collections.
//
//   design/about/index.html  ->  src/content/pages/about.json
//   design/<post-slug>/      ->  src/content/posts/<post-slug>.json
//   design/portfolio/<slug>/ ->  src/content/portfolio/<slug>.json
//   design/solutions/<slug>/ ->  src/content/solutions/<slug>.json
//
// Every page keeps its original <main> markup. Links, assets and the brand
// names are rewritten; the final brand values are filled at render time from
// src/config/site.ts through the {{TOKENS}} written here.
import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { COMPANIES } from '../src/config/companies.ts';
import { SITE } from '../src/config/site.ts';

const DESIGN = path.resolve('design');
const OUT = path.resolve('src/content');
const ORIGIN = 'https://ants.lk';
const DOMAIN = new URL(SITE.url).hostname;
/** The software family was called Vero; it is now Nawora. */
const PRODUCT_SLUG = SITE.productName.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const TOKENS = [
  [/\bVero\b/g, '{{PRODUCT_NAME}}'],
  [/is-vero\b/g, 'is-nawora'],
  [/Ants Creation \(Pvt\) Ltd/g, '{{LEGAL_NAME}}'],
  [/ANTS CREATION \(PVT\) LTD/g, '{{LEGAL_NAME_UPPER}}'],
  [/Ants Answer Hub/g, 'Nawora Answer Hub'],
  [/\bANTS Lanka\b/g, '{{SITE_NAME}}'],
  [/\bAnts come up\b/g, '{{SITE_NAME}} comes up'],
  [/\bwith Ants\b/g, 'with {{SITE_NAME}}'],
  [/Ants Creation/g, '{{SITE_NAME}}'],
  [/ANTS CREATION/g, '{{SITE_NAME_UPPER}}'],
  [/hello@ants\.lk/g, '{{EMAIL}}'],
  [/https?:\/\/(?:www\.)?ants\.lk/g, '{{SITE_URL}}'],
  [/ants\.lk/g, '{{DOMAIN}}'],
  [/ants-answer-hub/g, 'nawora-answer-hub'],
  [/Reg\. No\. PV131969/g, ''],
  [/ants-/g, 'nw-'],
  [/ants_/g, 'nw_'],
  [/antsLightbox/g, 'nwLightbox'],
  // Contact details: longest forms first, raw numbers before display forms.
  [/No\. 12, Rest House Road, Gampaha 11000, Sri Lanka/g, '{{ADDRESS}}'],
  [/No\. 12, Rest House Road, Gampaha 11000/g, '{{ADDRESS_SHORT}}'],
  [/No\. 12, Rest House Road, Gampaha/g, '{{ADDRESS_SHORT}}'],
  [/No\. 12, Rest House Road/g, '{{STREET}}'],
  [/Rest[\s\u00a0]+House[\s\u00a0]+Road/g, '{{STREET}}'],
  [/Rest[\s\u00a0]+House(?:…|\.\.\.)/g, '{{STREET}}'],
  [/Gampaha 11000/g, '{{CITY}} {{POSTAL_CODE}}'],
  [/Gampaha/g, '{{CITY}}'],
  [/\+94765525654/g, '{{TEL_PRINTING_RAW}}'],
  [/\+94772820498/g, '{{TEL_WEB_RAW}}'],
  [/\+94772820431/g, '{{TEL_DESIGN_RAW}}'],
  [/\+94332232992/g, '{{TEL_OFFICE_RAW}}'],
  [/wa\.me\/94765525654/g, 'wa.me/{{WA_PRINTING}}'],
  [/wa\.me\/94772820498/g, 'wa.me/{{WA_WEB}}'],
  [/wa\.me\/94772820431/g, 'wa.me/{{WA_DESIGN}}'],
  [/(?:\+94\s?)?76\s?552\s?5654/g, '{{TEL_PRINTING}}'],
  [/(?:\+94\s?)?77\s?282\s?0498/g, '{{TEL_WEB}}'],
  [/(?:\+94\s?)?77\s?282\s?0431/g, '{{TEL_DESIGN}}'],
  [/(?:\+94\s?)?33\s?223\s?2992/g, '{{TEL_OFFICE}}'],
];

function brand(text) {
  let out = text;
  for (const [re, rep] of TOKENS) out = out.replace(re, rep);
  return out;
}

// --- ISO certification removal ----------------------------------------------
// The new business has no ISO certification, so every mention goes.
const ISO_PHRASES = [
  /\bISO\s*9001:2015\s*Certified\b/gi,
  /\bISO\s*9001:2015\s*certification\b/gi,
  /\bISO\s*9001:2015\b/gi,
  /\bISO\s*9001\b/gi,
  /\bISO[-\s]certified\b/gi,
  /\bISO\b/gi,
];

function stripIso(text, trim = true) {
  let out = text;
  for (const re of ISO_PHRASES) out = out.replace(re, '');
  out = out
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/([·–-])\s*(?=[·–-])/g, '');
  return trim ? out.trim() : out;
}

// --- URL mapping -------------------------------------------------------------
const SOCIAL = [
  [/linkedin\.com\/company\/ants-creation-pvt-ltd/, COMPANIES.innovations.socials.linkedin],
  [/facebook\.com\/antscreation/, COMPANIES.innovations.socials.facebook],
  [/instagram\.com\/antscreationlk/, COMPANIES.innovations.socials.instagram],
];

function mapAntsUrl(u) {
  let p = u.pathname;
  const q = u.search;
  const h = u.hash;

  if (p.startsWith('/wp-content/uploads/')) {
    return '/images/uploads/' + p.slice('/wp-content/uploads/'.length);
  }
  if (p.startsWith('/wp-content/themes/ants-theme/assets/img/')) {
    if (p.endsWith('/world-dots.html')) return '/images/world-dots.svg';
    return '/images/' + p.slice('/wp-content/themes/ants-theme/assets/img/'.length);
  }
  if (p.startsWith('/wp-content/themes/ants-theme/assets/fonts/')) {
    return '/fonts/' + p.slice('/wp-content/themes/ants-theme/assets/fonts/'.length);
  }
  if (p === '/wp-admin/admin-post.php') return '/api/enquiry/' + q;
  if (p.startsWith('/wp-json/') || p.startsWith('/wp-admin/')) return null;
  if (p === '/comments/feed/') return '/feed/';
  if (p === '/feed/' || p.endsWith('/feed/')) return '/feed/';

  p = p.replace(/^\/category\/ants-answer-hub/, '/category/nawora-answer-hub');
  p = p.replace(/^\/solutions\/vero-/, `/solutions/${PRODUCT_SLUG}-`);
  p = p.replace(/\/index[0-9a-f]*\.html$/, '/');
  p = p.replace(/\/index\.html$/, '/');
  if (p === '/index.html') p = '/';
  return p + q + h;
}

function mapUrl(value, base) {
  const v = value.trim();
  if (!v || v.startsWith('#') || /^(data:|mailto:|tel:|javascript:)/i.test(v)) return value;
  let u;
  try {
    u = new URL(v, base);
  } catch {
    return value;
  }
  if (
    /maps\.google\./i.test(u.hostname) ||
    (u.hostname === 'google.com' && u.pathname.startsWith('/maps'))
  ) return null;
  if (u.hostname === 'ants.lk' || u.hostname.endsWith('.ants.lk')) return mapAntsUrl(u);
  for (const [re, to] of SOCIAL) if (re.test(u.href)) return to;
  // Strip the old company name from any remaining legacy query URL.
  return value.replaceAll('Ants%20Creation%2C%20', '');
}

function mapSrcset(value, base) {
  return value
    .split(',')
    .map((part) => {
      const bits = part.trim().split(/\s+/);
      const mapped = mapUrl(bits[0], base);
      return [mapped ?? '', ...bits.slice(1)].join(' ').trim();
    })
    .filter(Boolean)
    .join(', ');
}

// --- File discovery ----------------------------------------------------------
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
  );
}

function webPath(file) {
  let rel = path.relative(DESIGN, file).split(path.sep).join('/');
  rel = rel.replace(/\/index\.html$/, '/').replace(/^index\.html$/, '/');
  rel = rel.replace(/^category\/ants-answer-hub/, 'category/nawora-answer-hub');
  rel = rel.replaceAll('ants-answer-hub', 'nawora-answer-hub');
  rel = rel.replace(/^solutions\/vero-/, `solutions/${PRODUCT_SLUG}-`);
  return '/' + rel.replace(/\/$/, '/').replace(/^\/+/, '');
}

const SKIP = [
  /^\/wp-json\//,
  /^\/wp-content\//,
  /^\/feed\//,
  /^\/comments\//,
  /^\/category\/[^/]+\/feed\//,
  /^\/[^/]+\/feed\//,
  /^\/wp-json$/,
];

function isRealPage(file) {
  if (!file.endsWith('.html')) return false;
  if (fs.statSync(file).size < 1000) return false;
  const p = webPath(file);
  if (SKIP.some((re) => re.test(p))) return false;
  return true;
}

// --- JSON-LD -----------------------------------------------------------------
const DROP_TYPES = new Set([
  'Organization',
  'ProfessionalService',
  'LocalBusiness',
  'Place',
  'WebSite',
  'WebPage',
  'AboutPage',
  'ContactPage',
  'CollectionPage',
  'ItemPage',
  'BreadcrumbList',
  'Person',
]);

function deep(value, fn) {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => deep(v, fn));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deep(v, fn)]));
  }
  return value;
}

function ldUrl(value) {
  const v = value.trim();
  if (!/^https?:\/\/(?:www\.)?ants\.lk/.test(v)) return value;
  try {
    const u = new URL(v);
    const mapped = mapAntsUrl(u);
    return mapped ? `{{SITE_URL}}${mapped}` : '';
  } catch {
    return value;
  }
}

function types(node) {
  return [node['@type'] ?? []].flat();
}

// --- Main migration ----------------------------------------------------------
const records = [];
const leftovers = [];
const isoLeftovers = [];

for (const file of walk(DESIGN).filter(isRealPage)) {
  const html = fs.readFileSync(file, 'utf8');
  const $ = cheerio.load(html);
  const pagePath = webPath(file);
  const source = path
    .relative(DESIGN, file)
    .split(path.sep)
    .join('/')
    .replaceAll('ants-answer-hub', 'nawora-answer-hub')
    .replace(/^solutions\/vero-/, `solutions/${PRODUCT_SLUG}-`);
  const base = ORIGIN + pagePath;

  const $main = $('main#ants-main').length ? $('main#ants-main') : $('main').first();
  if (!$main.length) {
    console.warn(`skip (no main): ${source}`);
    continue;
  }
  const mainClass = $main.attr('class') ?? '';

  // --- ISO certification removal ------------------------------------------------
  const hasIso = (el) => /\bISO\b/i.test($(el).text());
  const ISO_BLOCKS =
    '.ants-pill, .ants-tick, .ants-credential, .ants-iso, .ants-isomarks, .ants-proofrow__card, .ants-chrono__item, .ants-certs__iso, .ants-metrics__item';
  $main.find(ISO_BLOCKS).filter((_, el) => hasIso(el)).remove();
  $main.find('.ants-statbar > li').filter((_, el) => hasIso(el)).remove();
  $main.find('dl.ants-certs__facts > div').filter((_, el) => hasIso(el)).remove();
  $main.find('details').filter((_, el) => /\bISO\b|RoyalCert|05887/i.test($(el).text())).remove();
  $main.find('.ants-row').filter((_, el) => /RoyalCert|05887/i.test($(el).text())).remove();
  // "iso" ids on a quality section are just anchors; rename them.
  $main.find('#iso').attr('id', 'quality');
  $main.find('#iso-title').attr('id', 'quality-title');
  $main.find('[aria-labelledby="iso-title"]').attr('aria-labelledby', 'quality-title');
  $main.find('dl.ants-hairgrid--5').filter((_, el) => hasIso(el)).remove();
  $main.find('.ants-card--tight').filter((_, el) => hasIso(el)).remove();
  $main.find('img[src*="royalcert"], img[alt*="RoyalCert"]').each((_, el) => {
    $(el).closest('figure, .ants-isomarks').remove();
  });

  // Inline mentions in text nodes and attributes.
  $main.find('*').contents().each((_, node) => {
    if (node.type === 'text' && /\bISO\b/i.test(node.data)) {
      node.data = stripIso(node.data, false);
    }
  });
  for (const attr of ['alt', 'title', 'aria-label', 'placeholder']) {
    $main.find(`[${attr}]`).each((_, el) => {
      const $el = $(el);
      const value = $el.attr(attr);
      if (value && /\bISO\b/i.test(value)) $el.attr(attr, stripIso(value));
    });
  }
  // Empty atoms and rows left behind.
  $main
    .find('.ants-pill, .ants-tick, .ants-credential, .ants-iso, .ants-isomarks, .ants-badge')
    .filter((_, el) => $(el).text().trim() === '' && $(el).find('img,svg').length === 0)
    .remove();
  $main.find('dd, dt').filter((_, el) => $(el).text().trim() === '').remove();

  // Figures that count up (all of them animate on load, see motion.ts).
  $main.find('.ants-statbar strong, .ants-metrics__value, .ants-tick__v').each((_, el) => {
    const $el = $(el);
    if (/^\d{1,5}\+?$/.test($el.text().trim())) $el.attr('data-count', '');
  });

  // Rewrite every URL-bearing attribute and inline style inside <main>.
  const urlAttrs = ['href', 'src', 'action', 'poster', 'data-src', 'data-lightbox-src', 'data-ants-map'];
  const srcsetAttrs = ['srcset', 'data-srcset', 'data-lightbox-srcset'];
  $main.find('*').each((_, el) => {
    const $el = $(el);
    for (const attr of urlAttrs) {
      const v = $el.attr(attr);
      if (v == null) continue;
      if (attr === 'href' && /maps\.google\.|google\.com\/maps/i.test(v)) {
        $el.remove();
        continue;
      }
      const mapped = mapUrl(v, base);
      if (mapped == null) $el.removeAttr(attr);
      else $el.attr(attr, mapped);
    }
    for (const attr of srcsetAttrs) {
      const v = $el.attr(attr);
      if (v != null) $el.attr(attr, mapSrcset(v, base));
    }
    if ($el.attr('data-ants-map') != null) $el.removeAttr('data-ants-map');
    const style = $el.attr('style');
    if (style && style.includes('url(')) {
      $el.attr(
        'style',
        style.replace(/url\((['"]?)([^'")]+)\1\)/g, (m, quote, url) => {
          const mapped = mapUrl(url, base);
          return mapped == null ? '' : `url(${quote}${mapped}${quote})`;
        })
      );
    }
  });

  // Clean the WordPress form plumbing: the /api/enquiry endpoint validates itself.
  $main.find('form').each((_, form) => {
    const $form = $(form);
    $form.find('input[type="hidden"]').each((_, input) => {
      const $input = $(input);
      const name = $input.attr('name') ?? '';
      if (name === 'action' || name === '_wp_http_referer' || /nonce/.test(name)) $input.remove();
    });
    const timing = $form.find('input[name="ants_t"]');
    if (timing.length) timing.attr('value', '');
  });

  // External links open safely.
  $main.find('a[href]').each((_, a) => {
    const $a = $(a);
    const href = $a.attr('href') ?? '';
    if (!/^(https?:)?\/\//.test(href)) return;
    if (href.includes('ants.lk') || href.includes('nawora.')) return;
    const rel = ($a.attr('rel') ?? '').split(/\s+/).filter(Boolean);
    if (!rel.includes('noopener')) rel.push('noopener');
    $a.attr('rel', rel.join(' '));
  });

  // Breadcrumbs, before the markup is transformed.
  const breadcrumbs = [];
  $main.find('nav.ants-breadcrumbs li').each((_, li) => {
    const $li = $(li);
    const label = $li.text().trim();
    const href = $li.find('a').attr('href');
    const mapped = href ? mapUrl(href, base) : null;
    breadcrumbs.push({ name: stripIso(brand(label)), path: mapped ?? pagePath });
  });

  let main = brand($main.html() ?? '');

  // --- head metadata ---
  let title = stripIso(brand($('title').first().text().trim()));
  let description = stripIso(brand($('meta[name="description"]').attr('content')?.trim() ?? ''));
  let ogTitle = stripIso(brand($('meta[property="og:title"]').attr('content')?.trim() ?? ''));
  let ogDescription = stripIso(
    brand($('meta[property="og:description"]').attr('content')?.trim() ?? '')
  );
  const ogType = $('meta[property="og:type"]').attr('content') === 'article' ? 'article' : 'website';
  const published =
    $('meta[property="article:published_time"]').attr('content') ??
    $('meta[property="og:article:published_time"]').attr('content') ??
    undefined;
  const modified =
    $('meta[property="article:modified_time"]').attr('content') ??
    $('meta[property="og:article:modified_time"]').attr('content') ??
    undefined;
  const bodyClass = brand($('body').attr('class') ?? '');
  const h1 = stripIso(brand($main.find('h1').first().text().replace(/\s+/g, ' ').trim()));
  const wpId = Number((bodyClass.match(/(?:page-id|postid)-(\d+)/) ?? [])[1] ?? 0) || undefined;

  // --- JSON-LD ---
  const kept = [];
  let ldPublished;
  let ldModified;
  let ldImage;
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let data;
    try {
      data = JSON.parse(m[1]);
    } catch {
      console.warn(`bad JSON-LD in ${source}`);
      continue;
    }
    const nodes = data['@graph'] ?? (Array.isArray(data) ? data : [data]);
    for (const node of nodes) {
      const t = types(node);
      if (t.includes('WebPage') || t.includes('AboutPage') || t.includes('ContactPage') || t.includes('CollectionPage')) {
        ldPublished ??= node.datePublished;
        ldModified ??= node.dateModified;
      }
      if (t.includes('BlogPosting') || t.includes('Article')) {
        ldPublished ??= node.datePublished;
        ldModified ??= node.dateModified;
        if (node.image) ldImage ??= typeof node.image === 'string' ? node.image : node.image.url;
      }
      if (t.some((x) => DROP_TYPES.has(x))) continue;
      // ISO FAQ entries go with the ISO blocks on the page.
      let clean = node;
      if (t.includes('FAQPage') && Array.isArray(node.mainEntity)) {
        clean = {
          ...node,
          mainEntity: node.mainEntity.filter(
            (q) => !/\bISO\b|RoyalCert|05887|quality management system/i.test(JSON.stringify(q))
          ),
        };
        if (!clean.mainEntity.length) continue;
      }
      kept.push(
        deep(clean, (s) =>
          /^https?:/i.test(s) ? brand(ldUrl(s)) : stripIso(brand(ldUrl(s)))
        )
      );
    }
  }

  // Quality page: the certificate card and ISO FAQ are gone, so re-title it.
  if (pagePath === '/quality-policy/') {
    title = 'Quality Policy – {{SITE_NAME}}';
    description = 'Our quality policy and how our quality management system works on real projects.';
    ogTitle = title;
    ogDescription = description;
    main = main
      .replaceAll('Quality, Standards and Certification', 'Quality Policy')
      .replace(
        'Our quality policy, how our quality management system works, and the certification behind it.',
        'Our quality policy and how our quality management system works on real projects.'
      )
      .replaceAll('Certification is only meaningful', 'Quality is only meaningful');
  }

  const slug = pagePath === '/' ? 'home' : pagePath.replace(/^\/|\/$/g, '').replaceAll('/', '-');
  const ogPath = `/og/${slug}.png`;

  // Paginated archives: unique title and description per page.
  const pageMatch = pagePath.match(/\/page\/(\d+)\/$/);
  if (pageMatch) {
    const n = pageMatch[1];
    title = `${title} – Page ${n}`;
    if (description) description = `${description} Page ${n}.`;
  }
  if (!description) {
    description = pagePath.startsWith('/category/')
      ? `Guides and answers from the Nawora Answer Hub${pageMatch ? `, page ${pageMatch[1]}` : ''}.`
      : `${title}.`;
  }

  let featuredImage = ldImage ? brand(ldUrl(ldImage)) : undefined;
  if (featuredImage && featuredImage.includes('og-default')) {
    featuredImage = `{{SITE_URL}}${ogPath}`;
  }

  // Point every article image at the generated card and drop stale WP ids.
  const fixImages = (value) => {
    if (Array.isArray(value)) return value.map(fixImages);
    if (value && typeof value === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(value)) {
        if (k === 'image' && v && typeof v === 'object' && v.url) {
          out[k] = { '@type': 'ImageObject', url: `{{SITE_URL}}${ogPath}`, width: 1200, height: 630 };
        } else if (k === 'image' && typeof v === 'string') {
          out[k] = `{{SITE_URL}}${ogPath}`;
        } else if (k === 'thumbnailUrl') {
          out[k] = `{{SITE_URL}}${ogPath}`;
        } else {
          out[k] = fixImages(v);
        }
      }
      return out;
    }
    if (typeof value === 'string') {
      return value
        .replaceAll('{{SITE_URL}}/images/og-default.png', `{{SITE_URL}}${ogPath}`)
        .replaceAll('/images/og-default.png', ogPath);
    }
    return value;
  };

  const collection = pagePath.startsWith('/portfolio/') && pagePath !== '/portfolio/'
    ? 'portfolio'
    : pagePath.startsWith('/solutions/') && pagePath !== '/solutions/'
      ? 'solutions'
      : /single-post/.test(bodyClass) || ogType === 'article'
        ? 'posts'
        : 'pages';

  const record = {
    path: pagePath,
    title,
    description,
    ogType,
    ogTitle: ogTitle || undefined,
    ogDescription: ogDescription || undefined,
    bodyClass,
    mainClass,
    main,
    styles: [],
    jsonLd: fixImages(kept),
    published: published ?? ldPublished,
    modified: modified ?? ldModified,
    featuredImage,
    h1,
    wpId,
    breadcrumbs,
    source,
  };

  // Report anything still saying "ants" or "Vero" as a brand, not words like
  // "consultants" and not image filenames such as vero-hrm-illustration.webp.
  const scan = JSON.stringify(record).replace(/\/images\/[^"'\s\\]+/g, '');
  for (const m of scan.matchAll(/.{0,50}(?:\bAnts\b|\bVero\b|ants\.lk|ants-|ants_|antscreation).{0,50}/gi)) {
    leftovers.push({ source, match: m[0] });
  }
  // ISO mentions in visible text or structured data.
  const isoScan = [title, description, h1, JSON.stringify(record.jsonLd), main.replace(/<[^>]+>/g, ' ')].join('\n');
  for (const m of isoScan.matchAll(/.{0,40}\bISO\b.{0,40}/gi)) {
    isoLeftovers.push({ source, match: m[0] });
  }

  records.push({ collection, record });
}

// --- Write -------------------------------------------------------------------
fs.rmSync(OUT, { recursive: true, force: true });
const counts = {};
for (const { collection, record } of records) {
  const segments = record.path === '/' ? ['home'] : record.path.replace(/^\/|\/$/g, '').split('/');
  const dest = path.join(OUT, collection, ...segments) + '.json';
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, JSON.stringify(record, null, 1) + '\n');
  counts[collection] = (counts[collection] ?? 0) + 1;
}
console.log('migrated:', counts);

if (leftovers.length) {
  console.log(`\n${leftovers.length} leftover "ants" matches:`);
  const seen = new Set();
  for (const l of leftovers) {
    const key = l.source + l.match;
    if (seen.has(key)) continue;
    seen.add(key);
    console.log(`${l.source}: …${l.match.trim()}…`);
  }
} else {
  console.log('no leftover "ants" strings');
}

if (isoLeftovers.length) {
  console.log(`\n${isoLeftovers.length} leftover ISO mentions:`);
  const seen = new Set();
  for (const l of isoLeftovers) {
    const key = l.source + l.match;
    if (seen.has(key)) continue;
    seen.add(key);
    console.log(`${l.source}: …${l.match.trim()}…`);
  }
} else {
  console.log('no leftover ISO mentions');
}
