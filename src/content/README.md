# Editing the site's content

One file is one page. The file name is the address.

| File | Address |
| :-- | :-- |
| `pages/home.html` | `/` |
| `pages/about.html` | `/about/` |
| `pages/services/web-development.html` | `/services/web-development/` |
| `posts/wordpress-vs-laravel.html` | `/wordpress-vs-laravel/` |
| `solutions/nawora-erp.html` | `/solutions/nawora-erp/` |
| `vacancies/full-stack-developer.json` | `/careers/vacancies/full-stack-developer/` |

The careers pages themselves are Astro files in `src/pages/careers/`. The header, footer and menu are in `src/components/layout/` and `src/data/nav.ts`.

## A page

```html
---
title: Web Development Company in Sri Lanka | {{SITE_NAME}}
description: Custom websites, online stores and Android apps, built in-house.
breadcrumbs:
  - { name: Home, path: / }
  - { name: Services, path: /services/ }
  - { name: Web & Software, path: /services/web-development/ }
---

<nw-page-head title="Web Development Company in Sri Lanka">
  <p>The introduction under the title.</p>
  <nw-actions>
    <nw-button href="/contacts/#enquiry">Discuss your project</nw-button>
  </nw-actions>
</nw-page-head>
<nw-content>
  <nw-band tone="tinted" flow>
    <nw-heading eyebrow="What is included" title="Web solutions we deliver" flow></nw-heading>
    <nw-cards cols="3" class="nw-offers" flow>
      <nw-card icon="globe" title="Custom website development" flow>
        Bespoke websites designed around your content and goals.
      </nw-card>
    </nw-cards>
  </nw-band>
</nw-content>
```

The part between the `---` lines is YAML. The rest is ordinary HTML plus the `nw-` tags below. Anything a tag does not cover can be written as plain HTML.

To add a page, copy a similar file, rename it and change the text. Then add it to the menu (`src/data/nav.ts`) or link to it from another page.

### Settings

| Setting | Meaning |
| :-- | :-- |
| `title`, `description` | Required in practice: the browser tab and search results |
| `breadcrumbs` | The trail above the title, ending with this page |
| `ogTitle`, `ogDescription` | Only if the social share text should differ |
| `ogType: article` | Blog posts |
| `published`, `modified` | Dates, for example `2026-10-11T17:22:48+05:30` |
| `jsonLd` | Extra structured data for search engines. FAQ data is made from the `<nw-faq>` tags, so do not write it here |
| `bodyClass`, `mainClass` | Rarely needed styling hooks |

## Names and numbers: use placeholders

Do not type the company name, phone number or email. These are filled in from `src/config/`:

`{{SITE_NAME}}` `{{LEGAL_NAME}}` `{{EMAIL}}` (follow the company the page belongs to) · `{{GROUP}}` `{{GROUP_FULL}}` `{{INNOVATIONS}}` `{{MEDIA}}` `{{PRINTING}}` · `{{TEL}}` `{{WA}}` · `{{PRODUCT_NAME}}` · `{{CITY}}` · `{{SITE_URL}}`

Whole blocks: `{{COMPANIES_SERVICES}}`, `{{COMPANIES_CONTACT}}`, `{{GROUP_TREE}}`, `{{MARKETING_PACKAGES}}`, `{{MARKETING_PACKAGES_SHORT}}`. Package prices (`{{PKG_STARTER}}` and so on) come from `src/data/marketing-packages.ts`.

## The tags

Always write a closing tag (`<nw-card …>…</nw-card>`), or self-close an empty one (`<nw-icon name="mail" />`). A misspelt tag or icon stops the build with a message naming the file.

**`flow`**: add it to give the items inside a block even vertical spacing. Most blocks on a page use it, so copy what the neighbouring block does.

### Page header

| Tag | What it is |
| :-- | :-- |
| `<nw-page-head title="…">` | Title, breadcrumbs and the first `<p>` as the introduction. `crumb="…"` shortens the last breadcrumb on screen |
| `<nw-actions>` | The row of buttons |
| `<nw-button href style icon>` | `style`: `primary` (default), `ghost`, `outline`, `ink`, `white` |
| `<nw-media>` | A picture beside the title |
| `<nw-screen-media>` | A screenshot in a window frame beside the title |
| `<nw-glance title>` with `<nw-point icon>` | The "At a glance" list beside the title |
| `<nw-content>` | Wraps everything below the header |

### Sections

| Tag | What it is |
| :-- | :-- |
| `<nw-band tone id class>` | A full-width section. `tone`: `tinted`, `dark`, `dark-2`, or none |
| `<nw-heading eyebrow title>` | Section heading. Text inside becomes the note on the right |
| `<nw-split eyebrow title>` | Heading on the left, your content on the right |
| `<nw-group class>` | A plain box with even spacing |
| `<nw-modhead eyebrow title>` | The "Modules" heading on solution pages |
| `<nw-cta title text>` | Closing call to action, with `<nw-button>`s inside |

### Lists of things

| Tag | Items | What it is |
| :-- | :-- | :-- |
| `<nw-cards cols="3">` | `<nw-card icon title>` | Card grid. A card may also have `label`, `href` with `link-text`, or `logo` with `logo-alt` |
| `<nw-steps>` | `<nw-step title>` | Numbered process; numbers are automatic |
| `<nw-reasons eyebrow title aside button href>` | `<nw-reason icon title>` | "Why us" |
| `<nw-faqs>` | `<nw-faq q="Question?">` | FAQ. Add `open` to the one shown expanded |
| `<nw-related cols="3">` | `<nw-link href title icon>` | Related pages. Use `image` and `alt` for a picture instead of an icon |
| `<nw-screens cols="3">` | `<nw-screen caption>` | Numbered screenshots |
| `<nw-products>` | `<nw-product href name tag image alt>` | Other products |
| `<nw-posts>` | `<nw-post href title date alt>` | Blog cards |
| (inside a grid) | `<nw-client-site href name logo>` | A client's website |
| (home page) | `<nw-tile href unit title icon variant>` | Capability tile. `variant`: `photo` or `screen`, with an `<nw-image>` inside |
| (policy pages) | `<nw-clause title>` | Numbered section |

`<nw-all-link href>All services</nw-all-link>` inside an `<nw-heading>` puts a link beside it.

### Pictures and icons

```html
<nw-image src="/images/uploads/2026/10/team-768x1024.webp" alt="What the picture shows"
          sizes="(min-width: 980px) 460px, 92vw"></nw-image>
```

The file goes in `public/images/`. Its dimensions, and the list of smaller copies with names like `team-400x533.webp`, are read from disk. Add `priority` for the picture at the top of a page. `<nw-window>` puts a picture in a window frame.

`<nw-icon name="mail" />` draws an icon. The names are the keys in [src/content-kit/icons.ts](../content-kit/icons.ts).

## Add a blog post

1. Copy a file in `posts/` and rename it; the name becomes the address.
2. Fill in its settings: `title` (for search results), `heading`, `description`, `category` (one of the list in
   [src/content.config.ts](../content.config.ts)), `excerpt`, `imageAlt`, `published`. Below them, write only the
   article: the heading, byline, picture and structured data are added for you.
3. Make its thumbnail. Add a brief called `post-<name>` to `scripts/images/prompts.json`, run
   `generate.mjs` and `export.mjs`, add its headline to `thumbnails.mjs`, then run `npm run thumbs -- <name>`.

The /blog/ page lists every post by itself, newest first, with search and topic filters.

## Pictures

The photographs are generated, not stock: `scripts/images/prompts.json` holds the brief for each one and
the scripts beside it make them. They do not show Nawora's people or premises, so never write alt text or a
caption that says they do.

## Preview

```sh
astro dev --background   # http://localhost:4321, updates as you save
npm run build && npm run audit:seo
```

## Changing how a block looks

The markup behind each tag is in [src/content-kit/components.ts](../content-kit/components.ts), and the styles are in `src/styles/`. Restart the dev server after editing anything in `src/content-kit/`.
