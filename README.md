# Nawora Group of Companies — website

The new **Nawora Innovations** website (formerly **Ants Creation**, ants.lk). This project rebuilds the existing WordPress site in [Astro](https://docs.astro.build). The design and content stay the same; the brand changes to Nawora Innovations, and the SEO is built out as fully as possible. It deploys to **Vercel**.

| | |
|---|---|
| Source design | `design/`: an HTTrack mirror of ants.lk (18 Dec 2026), kept untouched as the reference |
| Framework | Astro 7.5 (static output; one on-demand route for the enquiry form) |
| Hosting | Vercel |
| Status | **All phases complete:** brand, Astro rebuild, content migration and SEO |

> **Content and contact notes (December 2026).** The site now presents Nawora's own facts: founded 2023, a design-led software company with a strong ERP/POS presence in Sri Lanka, and printing as one of its services. Case studies, the portfolio, awards, PPC, Shopify and gift printing were removed, with 301 redirects in `vercel.json`.
>
> Contact details: the shared phone number is in `src/config/site.ts`; each company's email, social profiles and logos are in `src/config/companies.ts`.

---

## The group and its three companies

One website for the **Nawora Group of Companies**, built and run by Nawora Innovations.

| Company | Work | Email | Social media | Logo |
|---|---|---|---|---|
| Nawora Innovations | IT and technical services | naworainnovations@gmail.com | LinkedIn, Facebook, Instagram, TikTok | final |
| Nawora Media | Social media, posts, banners, publicity, branding | **pending** | Facebook, Instagram, TikTok: **pending** | final (`brand/nawora-media-*`) |
| Nawora Printing | Printing and signage | uses the Innovations address | none, on purpose | final, “Dots become ink” (`brand/nawora-printing-*`) |
| Group | Header, footer, share image | general enquiries go to Innovations | none | **placeholder** (`brand/nawora-group-*`) |

- **To add a pending email or link**, replace the `null` marked `PENDING` in `src/config/companies.ts`. Every card, page, enquiry and structured-data entry follows.
- **Until then**, a company with no email of its own shows the group address, and a social link still to come shows as a faded icon marked “Launching soon”.
- **To add the real group logo**, replace the `nawora-group-*` files in `public/brand/` and remove the group lines from `scripts/brand/build-brand.mjs`, so `npm run brand` does not overwrite it.
- **Which company a page speaks for** is decided by `companyForPath` in the same config file. `{{SITE_NAME}}`, `{{LEGAL_NAME}}` and `{{EMAIL}}` in the content follow it; `{{GROUP}}`, `{{INNOVATIONS}}`, `{{MEDIA}}` and `{{PRINTING}}` always name that one.

---

## Brand identity

The identity is the **halftone N**: an N built from a 7×7 grid of dots, followed by **Nawora**, with a small **INNOVATIONS** underneath.

- **Why dots:** every printed page is made of halftone dots and every screen of pixels. The mark covers both of the company's sides, print and digital, and echoes the dotted world map already on the site.
- **The red dot:** a single red dot at the top right is the only red element, as the red ant was in the old logo. It stands for *nava*, "new".
- **Type:**
  - **Nawora** is set in Archivo (Black weight, width 104), the site's heading font.
  - **INNOVATIONS** is set in IBM Plex Mono Medium in capitals, tracking 0.22em, the same style as the site's small labels.
- **Colours:** ink `#081120`, navy `#0B1431`, paper `#FAF8F5`, red `#E1251B` (deep red `#C42116`). All come from the site's CSS.

| Use | File (in `public/`) | Size on the site |
|---|---|---|
| Header (dark background) | `brand/nawora-logo-on-dark.svg` | **184 × 34 px** (about 158 px below 500 px wide) |
| **Footer** (dark background) | `brand/nawora-stacked-on-dark.svg` | **200 × 143 px** |
| Light backgrounds | `brand/nawora-logo-on-light.svg` | — |
| Printed pages (the header is hidden in print) | `brand/nawora-stacked-on-light.svg` | 120 pt wide, top of the page |
| One colour (print, embroidery, stamps) | `brand/nawora-logo-mono-ink.svg`, `brand/nawora-logo-mono-white.svg` | — |
| Stacked (square spaces, social, print) | `brand/nawora-stacked-*.svg` | — |
| Symbol only | `brand/nawora-symbol-*.svg`, `brand/nawora-symbol-512.png` | — |
| App icon | `brand/nawora-app-icon.svg` (navy: the source of the favicon, touch and PWA icons), `brand/nawora-app-icon-red.svg` (404 page, 88 px) | — |
| Schema.org `logo` | `brand/nawora-logo.png` | 1200 × 222 |
| Social share default | `brand/og-default.png` | 1200 × 630 |
| Browser and devices | `favicon.svg`, `favicon.ico` (16/32/48), `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | — |

Favicons use a simpler **5×5 dot-matrix N**, which stays legible at 16–32 px.

### Regenerating the brand files

All brand files are generated from code, so they are exact and reproducible:

```sh
npm run brand
```

- `scripts/brand/nawora-mark.mjs` holds the geometry, colours, spacing and every logo layout. Change the brand here.
- `scripts/brand/build-brand.mjs` writes every SVG, PNG and ICO into `public/`.
- `scripts/brand/fonts/` holds Archivo and IBM Plex Mono, both under the SIL Open Font License (licences included). The fonts are only used to draw the letter shapes; the exported files contain no font.

---

## Implementation plan

### Phase 0: Brand identity ✅
The halftone N identity is approved, and all files are generated (see above).

### Phase 1: Project foundation ✅
- Rename the package to `nawora-innovations`. Add `@astrojs/vercel`, `@astrojs/sitemap`, `@astrojs/rss`, `satori`, and as dev dependencies `cheerio` and `playwright`.
- **`src/config/site.ts` is the single source of truth.** It holds:
  - the site URL (`https://nawora.lk`)
  - name, legal name, registration number, slogan
  - emails, phones, WhatsApp
  - address, geo coordinates, opening hours
  - social profiles
  - verification codes, GA4 ID, IndexNow key

  Change the domain there and every canonical URL, sitemap entry, feed, Open Graph tag and schema follows.
- `astro.config.mjs` settings:
  - trailing-slash URLs that match WordPress (`/about/`)
  - HTML compression and stylesheet inlining
  - viewport prefetch
  - Vercel adapter
  - sitemap
- The web manifest is generated from config.

### Phase 2: Recover and move assets ✅
- Re-download what the mirror missed (6 theme scripts, `world-dots.svg`, 6 empty pages) from ants.lk.
- Fonts go to `public/fonts/` and images to `public/images/`, keeping the same webp files and srcsets.
- CSS is bundled in the original cascade order.
- The CSS class prefix is renamed from `ants-` to `nw-`.
- The new logo goes in at 184 px (header) and 238 px (footer).
- The theme scripts are ported to `src/scripts/`.

### Phase 3: Migrate content ✅
The one-off migration script has been removed; content is now edited by hand in `src/content/` (see [src/content/README.md](src/content/README.md)). What the migration did:
- It copied every page's main content **exactly as it was**, and:
  - rewrote links and asset paths
  - swapped "Ants Creation" and the other brand strings for tokens filled from `site.ts`
  - stored the pages as typed content collections
- Header, footer, navigation, consent banner, post cards and pagination are rebuilt as Astro components from the same markup.
- The enquiry form posts to `/api/enquiry`, which validates, blocks spam (honeypot and timing check, rate limiting) and sends email through Resend.

### Phase 4: SEO ✅
- **Every page:**
  - a unique title and description
  - a canonical URL
  - robots directives
  - hreflang `en-LK`
  - full Open Graph and Twitter cards, with a branded share image generated for each page
  - verification tags
- **Structured data:**
  - `Organization` / `LocalBusiness` (logo, address, geo, hours, contacts, awards)
  - `WebSite`, `WebPage` and `BreadcrumbList`
  - `BlogPosting` for posts, `Service` for service pages, `SoftwareApplication` for the Vero products, `Article` for case studies
  - `ItemList` and `FAQPage` where they fit
- **Crawling:**
  - XML and image sitemaps
  - `robots.txt`
  - `llms.txt` for AI search engines
  - an RSS feed at `/feed/`
  - IndexNow pings
- **Vercel (`vercel.json`):**
  - 301 redirects from every old WordPress URL
  - long-term caching
  - security headers (HSTS, CSP and others)
- **Performance:**
  - static HTML with no framework JavaScript
  - preloaded fonts and prioritised hero images
  - lazy loading below the fold
  - analytics only after cookie consent
  - target: Lighthouse 100 in all four categories
- **On-page:**
  - exactly one H1 per page
  - alt text on every image
  - breadcrumbs that match the schema
  - name, address and phone identical everywhere

### Verification
1. `npm run build` passes.
2. An SEO audit of `dist/` checks titles, descriptions, canonical URLs, H1s, OG images, JSON-LD, broken links and alt text. It also confirms **no "Ants" is left anywhere**.
3. A Playwright visual diff compares every original page with the new one at desktop and mobile widths. Only the logo and brand text may differ.
4. Forms are tested end to end.
5. Pages are checked with Google's Rich Results Test and Lighthouse.

---

## Commands

| Command | Action |
| :-- | :-- |
| `npm install` | Install dependencies |
| `npm run brand` | Regenerate all logo, icon and share-image files |
| `npm run prepare:assets` | Copy CSS, fonts, images and theme scripts from `design/` into the project |
| `npm run fetch:missing` | Re-download the files HTTrack saved empty from ants.lk |
| `npm run fetch:images` | Download any content image that is missing from `public/images/` |
| `astro dev --background` | Start the dev server in the background (`astro dev stop`, `status`, `logs`) |
| `npm run build` | Build the production site |
| `npm run serve` | Serve the built site on :4325 (production-like, gzip) |
| `npm run audit:seo` | Audit the built HTML: titles, canonicals, links, JSON-LD, leftover branding |
| `npm run diff:visual` | Playwright visual diff of the mirror against the dev server |
| `npm run test:interactions` | Playwright check of the nav, consent, form and map |
| `npm run indexnow` | Ping IndexNow with every URL (needs the key in `site.ts`) |

## Project structure

```text
/
├── design/              Reference: HTTrack mirror of ants.lk (do not edit)
├── public/
│   ├── brand/           Generated logos, symbol, app icons, OG image
│   ├── fonts/           Archivo, IBM Plex Mono, Source Serif 4 (OFL)
│   ├── images/          Theme images + uploads (same tree and srcsets)
│   └── favicon.*, apple-touch-icon.png, icon-*.png
├── scripts/
│   ├── brand/           Logo generator + fonts (OFL)
│   ├── prepare-assets.mjs
│   ├── fetch-missing.mjs, fetch-images.mjs
│   ├── seo-audit.mjs, visual-diff.mjs, interactions.mjs
│   └── indexnow.mjs
├── src/
│   ├── config/site.ts   Single source of truth (domain, NAP, brand paths, IDs)
│   ├── content/         Pages, posts and solutions (.html), open roles (.json)
│   ├── content-kit/     The <nw-…> building blocks and the content loader
│   ├── components/      layout (header, footer, consent) and seo
│   ├── layouts/         BaseLayout.astro
│   ├── lib/             brand tokens, URLs, schema.org graph
│   ├── pages/           Routes, OG cards, feed, robots, llms.txt, API
│   ├── scripts/         Ported theme scripts (nav, motion, form, contact)
│   └── styles/          Ported CSS with the nw- prefix
└── vercel.json          Redirects, caching and security headers
```

## Presentations (`/slide/`)

Two full-screen proposals for client meetings. They are not linked from the site, not in the sitemap and marked `noindex`; anyone who has the address can open them.

| Address | What it is |
| --- | --- |
| `/slide/` | Choose a presentation, and optionally type the client's name |
| `/slide/innovations/` | Nawora Innovations, with Nawora Printing as one part of it |
| `/slide/media/` | Nawora Media, with the packages and prices from `src/data/marketing-packages.ts` |

- **For a client:** add `?for=Client+Name` and the first and last slides are addressed to them.
- **Straight to a slide:** add its id, e.g. `/slide/innovations/#printing`.
- **Keys:** arrows, space or a clicker to move; `F` full screen; `I` all slides. On a phone, swipe; held upright, it asks to be turned.
- **Before a meeting:** open the presentation once on the computer you will use. The first viewing loads the films; after that it runs without a pause.
- **As a PDF:** print the page (Ctrl+P, save as PDF). Each slide becomes one page.
- **Client logos:** one list for both, `src/data/deck-clients.ts`. While it is empty, the slide shows the sectors served instead.
- **Words and slides:** `src/pages/slide/`; slide layouts in `src/components/deck/`; colours and type in `src/styles/deck.css`.

**The films.** The moving pictures are six-second loops made in 3D and saved as video in `public/video/deck/`, listed in `src/data/deck-films.json`. The page only plays them, so it stays smooth. The scenes are in `scripts/deck-film/films.py` and everything shown on a screen or on paper in them is in `scripts/deck-film/screens.html`. To change one, install Blender 4.5 and ffmpeg, then:

```
BLENDER=/path/to/blender FFMPEG=/path/to/ffmpeg node scripts/deck-film/render.mjs /path/to/work-folder erp pos
```

Leave out the names to make all of them. Finished frames in the work folder are reused, so empty that film's frames after changing its scene.

## Free tools and press page

Pages made for other websites to link to.

| Address | What it is |
| --- | --- |
| `/tools/` | The list of tools: salary (APIT, EPF, ETF), VAT, and WhatsApp link with QR code |
| `/embed/<tool>/` | The bare tool, for an iframe on another website. `noindex`, and the only path `vercel.json` lets others frame |
| `/press/` | Facts, descriptions, logo files and link code |

- **When tax or VAT rates change:** edit `src/lib/rates.ts`, including `CHECKED` and `period`, change the year and any figures in `src/lib/tools.ts` and `src/pages/tools/[slug].astro`, then run `npm run test:rates`. Budget 2027 proposes new income tax bands from 1 April 2027.
- **To add a tool:** add it to `src/lib/tools.ts` and draw it in `src/components/tools/ToolWidget.astro`.
- **Old addresses:** `vercel.json` sends every page in the ants.lk sitemap to its new page. It takes effect when `ants.lk` and `www.ants.lk` are added to the Vercel project.
- **Outreach plan and tracker:** `backlinks/`, on this computer only (not in git).

## Editing content

Each page is one file in `src/content/`: `pages/about.html` is `/about/`. A few settings sit at the top, and the body is HTML with short tags such as `<nw-card>` and `<nw-faq>`. The guide is [src/content/README.md](src/content/README.md).

## Before launch

- [ ] Set the real domain in `src/config/site.ts` (still `nawora.example`).
- [ ] Confirm the phone numbers and email in `src/config/site.ts`.
- [ ] Add the Vercel environment variables `RESEND_API_KEY` and `ENQUIRY_TO`.
- [ ] Add the Google Search Console and Bing Webmaster verification codes.
- [ ] Deploy, then submit the sitemap to Google and Bing and run the IndexNow ping.
- [ ] Update the Google Business Profile and social profiles with the new name and logo.

## Search (SEO)

- `scripts/seo-keywords.json` gives each main page one target keyword, with its average monthly Google searches in Sri Lanka (Google Ads data, December 2026). `npm run audit:seo` checks that the keyword is in the page's title, description, H1 and opening text, and also checks links, orphan pages, sitemaps, empty image files and structured data. Run it after `npm run build`.
- FAQ structured data is read from the visible FAQ (`src/lib/faq.ts`), so edit only the visible text.
- Old `/category/…` and `/blog/page/…` addresses redirect to `/blog/` (`vercel.json`).
- When a file in `public/images/uploads/` is replaced under the same name, raise `VERSION` in `src/lib/images.ts`. For a logo, raise its `?v=` in `src/config/companies.ts`.

To do once `nawora.lk` is connected in Vercel:

1. Add `nawora.lk` and `www.nawora.lk`, make `nawora.lk` the primary domain, and set the current preview domain to redirect (301) to it.
2. Fill `verification.google`, `verification.bing` and `analytics.ga4` in `src/config/site.ts`, then submit `https://nawora.lk/sitemap-index.xml` in Search Console and Bing Webmaster Tools.
3. Run `npm run build && npm run indexnow` to tell Bing about every page.
