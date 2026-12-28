/**
 * The building blocks used in src/content/**\/*.html.
 *
 * Each entry turns one short tag (<nw-card>, <nw-faq>, …) into the full markup the stylesheets expect.
 * To change how every card looks, change it here; to change what a card says, edit the page.
 * Usage of every tag is documented in src/content/README.md.
 */
import { ICONS } from './icons.ts';
import { image } from './image.ts';
import { REACH_MAP } from './reach-map.ts';

export type Crumb = { name: string; path: string };
export type Context = { breadcrumbs: Crumb[] };

export type Block = {
	/** Attributes written on the tag. A bare attribute such as `flow` has the value ''. */
	attrs: Record<string, string>;
	/** The HTML between the opening and closing tag, with inner blocks already expanded. */
	inner: string;
	/** Position among siblings with the same tag, starting at 1. */
	index: number;
	context: Context;
};

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const has = (b: Block, name: string) => name in b.attrs;
const cls = (...names: Array<string | false | undefined>) => names.filter(Boolean).join(' ');

/** `name="value"` for each attribute that has a value. */
const attrs = (pairs: Record<string, string | undefined | false>) =>
	Object.entries(pairs)
		.filter((p): p is [string, string] => typeof p[1] === 'string')
		.map(([k, v]) => ` ${k}="${esc(v)}"`)
		.join('');

/** `flow` adds the even vertical spacing between direct children. */
const group = (name: string, flow: boolean) =>
	flow ? cls('wp-block-group', name, 'is-layout-flow wp-block-group-is-layout-flow') : name;

const div = (name: string, inner: string, flow = false, extra: Record<string, string | undefined | false> = {}) =>
	`<div${attrs({ class: group(name, flow), ...extra })}>${inner}</div>`;

export function icon(name: string, svg: Record<string, string> = {}): string {
	const body = ICONS[name];
	if (!body) throw new Error(`Unknown icon "${name}". The names are listed in src/content-kit/icons.ts.`);
	const { class: className, size = '18', stroke = '1.8', ...rest } = svg;
	return `<svg${attrs({
		class: className,
		viewBox: '0 0 24 24',
		width: size,
		height: size,
		fill: 'none',
		stroke: 'currentColor',
		'stroke-width': stroke,
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round',
		...rest,
	})}>${body}</svg>`;
}

/** The boxed icon above a card title. */
const badge = (name: string) =>
	`<span class="nw-offer__icon" aria-hidden="true">${icon(name, { size: '22', focusable: 'false' })}</span>`;

/** The arrow at the end of "Explore" and similar links. */
const arrow = (size: string) => icon('arrow-right', { size, stroke: '2' });

/** "Eyebrow" is the small label above a heading. */
const headingPair = (b: Block, flow: boolean) => {
	const tag = b.attrs.tag ?? (flow ? 'p' : 'span');
	const eyebrow = b.attrs.eyebrow ? `<${tag} class="nw-eyebrow">${esc(b.attrs.eyebrow)}</${tag}>` : '';
	return `${eyebrow}<h2>${esc(b.attrs.title ?? '')}</h2>`;
};

const number = (b: Block) => String(b.index).padStart(2, '0');

const windowFrame = (inner: string) =>
	`<div class="nw-window"><span class="nw-window__bar" aria-hidden="true"><i></i><i></i><i></i></span><div class="nw-window__view">${inner}</div></div>`;

export const BLOCKS: Record<string, (b: Block) => string> = {
	/* ---------- page header ---------- */

	'nw-page-head': (b) => {
		const crumbs = b.context.breadcrumbs
			.map((c, i, all) =>
				i === all.length - 1
					? `<li><span aria-current="page">${esc(b.attrs.crumb ?? c.name)}</span></li>`
					: `<li><a href="${esc(c.path)}">${esc(c.name)}</a></li>`
			)
			.join('');
		// Everything inside <nw-media> or <nw-screen-media> goes beside the text.
		const at = b.inner.search(/<div class="nw-pagehead__media/);
		const copy = at < 0 ? b.inner : b.inner.slice(0, at);
		const media = at < 0 ? '' : b.inner.slice(at);
		const nav = `<nav class="nw-breadcrumbs wp-block-nw-page-header" aria-label="Breadcrumb"><ol>${crumbs}</ol></nav>`;
		const lead = copy.replace(/^\s*<p>/, '<p class="nw-lead nw-pagehead__lead">');
		const name = cls(
			'alignfull nw-dark nw-pagehead',
			media && 'has-media',
			media.includes('nw-pagehead__screen') && 'has-screen',
			media.includes('nw-glance') && 'has-glance'
		);
		return div(
			cls('wp-block-group', name),
			`<div class="nw-container nw-pagehead__grid"><div class="nw-pagehead__copy">${nav}<h1 class="nw-pagehead__title">${esc(b.attrs.title)}</h1>${lead}</div>${media}</div>`
		);
	},

	'nw-media': (b) => `<div class="nw-pagehead__media"><span class="nw-corner" aria-hidden="true"></span>\n${b.inner}</div>`,

	'nw-screen-media': (b) =>
		`<div class="nw-pagehead__media nw-pagehead__screen"><span class="nw-corner" aria-hidden="true"></span>\n${windowFrame(b.inner)}</div>`,

	'nw-actions': (b) => `<div class="nw-btns nw-pagehead__actions">${b.inner}</div>`,

	/** The wrapper around everything below the page header. */
	'nw-content': (b) =>
		`<div class="entry-content wp-block-post-content is-layout-flow wp-block-post-content-is-layout-flow">${b.inner}</div>`,

	'nw-button': (b) => {
		const style = b.attrs.style ?? 'primary';
		return `<a${attrs({
			class: `nw-btn nw-btn--${style}`,
			href: b.attrs.href,
			rel: b.attrs.rel,
			'aria-label': b.attrs.label,
		})}>${b.attrs.icon ? icon(b.attrs.icon, { class: 'nw-icon', 'aria-hidden': 'true', focusable: 'false' }) : ''}${b.inner}</a>`;
	},

	/* ---------- layout ---------- */

	/** A full-width horizontal band. */
	'nw-band': (b) => {
		const flow = has(b, 'flow');
		const name = cls('alignfull', b.attrs.tone && `nw-${b.attrs.tone}`, 'nw-band', b.attrs.class);
		return div(name, div('nw-container', b.inner, flow), flow, { id: b.attrs.id });
	},

	'nw-group': (b) => div(b.attrs.class ?? '', b.inner, true, { id: b.attrs.id }),

	/** Heading on the left, content on the right. */
	'nw-split': (b) => {
		const flow = has(b, 'flow');
		return div(
			'nw-split',
			div('nw-stack', headingPair(b, flow), flow) + div('nw-stack', b.inner, flow),
			flow
		);
	},

	/** Eyebrow and heading above a section. Its content, if any, is the note on the right. */
	'nw-heading': (b) => {
		const flow = has(b, 'flow');
		// A link goes beside the heading as it is; plain text becomes the note on the right.
		const content = b.inner.trim();
		const aside = !content ? '' : content.startsWith('<a ') ? content : `<p class="nw-sechead__aside">${b.inner}</p>`;
		return div(cls('nw-sechead', b.attrs.class), div('nw-sechead__main', headingPair(b, flow), flow) + aside, flow);
	},

	/* ---------- cards ---------- */

	'nw-cards': (b) =>
		div(cls('nw-hairgrid', `nw-hairgrid--${b.attrs.cols ?? '3'}`, b.attrs.class), b.inner, has(b, 'flow')),

	'nw-card': (b) => {
		const flow = has(b, 'flow');
		const a = b.attrs;
		const logo = a.logo
			? `<img class="nw-card__logo" src="${esc(a.logo)}" alt="${esc(a['logo-alt'] ?? '')}" aria-hidden="true" width="160" height="80" loading="lazy" decoding="async">`
			: '';
		const tag = flow ? 'p' : 'span';
		const label = a.label ? `<${tag} class="nw-label">${esc(a.label)}</${tag}>` : '';
		const link = a.href ? `<a class="nw-card__cta" href="${esc(a.href)}">${esc(a['link-text'] ?? '')} →</a>` : '';
		return div(
			cls('nw-card', a.icon && 'has-icon', a.logo && 'has-logo', a.class),
			[
				a.icon ? badge(a.icon) : '',
				logo,
				label,
				`<${a.level ?? 'h3'} class="nw-row__title">${esc(a.title ?? '')}</${a.level ?? 'h3'}>`,
				`<p class="nw-card__body">${b.inner}</p>`,
				link,
			]
				.filter(Boolean)
				.join('\n'),
			flow
		);
	},

	/** Numbered process. Steps number themselves in the order written. */
	'nw-steps': (b) => div('nw-process', b.inner, has(b, 'flow')),

	'nw-step': (b) => {
		const flow = has(b, 'flow');
		const tag = flow ? 'p' : 'span';
		return div(
			'nw-card nw-milestone',
			`<${tag} class="nw-label">${number(b)}</${tag}><h3 class="nw-row__title">${esc(b.attrs.title)}</h3><p class="nw-card__body">${b.inner}</p>`,
			flow
		);
	},

	/* ---------- "why us" ---------- */

	'nw-reasons': (b) => {
		const flow = has(b, 'flow');
		const a = b.attrs;
		const aside = a.aside ? `<p class="nw-reasons__aside">${esc(a.aside)}</p>` : '';
		const button = a.href
			? `<p class="nw-reasons__cta"><a class="nw-btn nw-btn--ink" href="${esc(a.href)}">${esc(a.button ?? '')}</a></p>`
			: '';
		return div(
			'nw-reasons',
			div('nw-reasons__head', headingPair(b, flow) + aside + button, flow) + div('nw-reasons__list', b.inner, flow),
			flow
		);
	},

	'nw-reason': (b) =>
		div(
			'nw-reason has-icon',
			`${badge(b.attrs.icon)}<h3 class="nw-reason__title">${esc(b.attrs.title)}</h3><p class="nw-reason__body">${b.inner}</p>`,
			has(b, 'flow')
		),

	/* ---------- FAQ (the FAQ structured data is generated from these) ---------- */

	'nw-faqs': (b) => div('nw-grid nw-grid--2 nw-qa', b.inner, has(b, 'flow')),

	'nw-faq': (b) =>
		`<details class="nw-faq nw-qa__item wp-block-nw-faq"${has(b, 'open') ? ' open=""' : ''}><summary><h3 class="nw-faq__q">${esc(b.attrs.q)}</h3><span class="nw-faq__sign" aria-hidden="true"></span></summary><div class="nw-faq__a">${
			/<(p|ul|ol|div|table)\b/.test(b.inner) ? b.inner : `<p>${b.inner}</p>`
		}</div></details>`,

	/* ---------- related pages ---------- */

	'nw-related': (b) => `<ul class="nw-related nw-related--${b.attrs.cols ?? '3'}" role="list">${b.inner}</ul>`,

	'nw-link': (b) => {
		// Above the title: an icon, or a picture.
		const top = b.attrs.image
			? `<span class="nw-related__media" aria-hidden="true">${image({ src: b.attrs.image, alt: b.attrs.alt ?? '', size: 'medium_large', sizes: 'auto, (min-width: 1100px) 300px, (min-width: 600px) 46vw, 92vw' })}</span>`
			: b.attrs.icon
				? badge(b.attrs.icon)
				: '';
		const note = b.inner.trim() ? `<span class="nw-related__note">${b.inner}</span>` : '';
		return `<li><a class="nw-related__card" href="${esc(b.attrs.href)}">${top} <span class="nw-related__body"><h3 class="nw-related__title">${esc(b.attrs.title)}</h3>${note} <span class="nw-related__more">${esc(b.attrs.more ?? 'Explore')}<span class="nw-related__go" aria-hidden="true">${arrow(b.attrs.arrow ?? '15')}</span></span></span></a></li>`;
	},

	/* ---------- closing call to action ---------- */

	'nw-cta': (b) => {
		const flow = has(b, 'flow');
		const name = cls('alignfull nw-cta', b.attrs.class);
		return div(
			name,
			`<div class="nw-container"><div class="nw-cta__panel"><div><h2>${esc(b.attrs.title)}</h2><p>${b.attrs.text ? esc(b.attrs.text) : ''}</p></div><div class="nw-cta__actions">${b.inner}</div></div></div>`,
			flow
		);
	},

	/* ---------- screenshots ---------- */

	'nw-screens': (b) =>
		`<div class="nw-screens__grid nw-screens__grid--${b.attrs.cols ?? '3'}">${b.inner}</div>`,

	'nw-screen': (b) =>
		`<figure class="nw-screen">${windowFrame(b.inner)}<figcaption class="nw-screen__caption"><span class="nw-screen__num" aria-hidden="true">${number(b)}</span>${esc(b.attrs.caption)}</figcaption></figure>`,

	/* ---------- blog cards ---------- */

	'nw-posts': (b) =>
		`<ul class="columns-3 nw-insights__grid wp-block-post-template is-layout-grid wp-container-core-post-template-is-layout-${b.attrs.layout ?? ''} wp-block-post-template-is-layout-grid">${b.inner}</ul>`,

	'nw-post': (b) => {
		const { href, title, alt, date } = b.attrs;
		const slug = href.replace(/^\/|\/$/g, '');
		const base = `/images/insights/${slug}`;
		const first = b.index === 1; // the first card is the wide one, at the top of the page
		const day = new Date(date).toLocaleDateString('en-US', { timeZone: 'Asia/Colombo', day: 'numeric', month: 'long', year: 'numeric' });
		const picture = `<figure class="nw-insight__img wp-block-post-featured-image"><a href="${esc(href)}" target="_self"><img width="768" height="432" src="${base}-768.webp" class="attachment-medium_large size-medium_large wp-post-image" alt="${esc(alt)}" style="object-fit:cover;" decoding="async" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} srcset="${base}-400.webp 400w, ${base}-768.webp 768w, ${base}.webp 1200w" sizes="(max-width: 900px) 100vw, ${first ? '640px' : '400px'}"></a></figure>`;
		return `<li class="wp-block-post">${div(
			'nw-card nw-insight',
			`${picture}<div class="taxonomy-category nw-insight__cat wp-block-post-terms"><a href="/category/nawora-answer-hub/" rel="tag">Nawora Answer Hub</a></div><h2 class="nw-insight__title wp-block-post-title"><a href="${esc(href)}" target="_self">${esc(title)}</a></h2><div class="nw-card__body wp-block-post-excerpt"><p class="wp-block-post-excerpt__excerpt">${b.inner}</p></div><div class="nw-insight__date wp-block-post-date"><time datetime="${esc(date)}">${day}</time></div>`,
			true
		)}</li>`;
	},

	/* ---------- products, clients, home tiles ---------- */

	'nw-products': (b) => `<ul class="nw-family__grid" role="list">${b.inner}</ul>`,

	'nw-product': (b) => {
		const a = b.attrs;
		const picture = image({
			src: a.image,
			alt: a.alt ?? '',
			sizes: 'auto, (min-width: 1100px) 340px, (min-width: 700px) 44vw, 88vw',
			size: 'medium_large',
		});
		return `<li><a class="nw-family__item" href="${esc(a.href)}"><span class="nw-family__media" aria-hidden="true"><span class="nw-family__window"><span class="nw-window__bar"><i></i><i></i><i></i></span> ${picture}</span></span> <span class="nw-family__body"><span class="nw-family__tag">${esc(a.tag)}</span> <span class="nw-family__name">${esc(a.name)}</span> <span class="nw-family__summary">${b.inner}</span> <span class="nw-family__more">Explore <span aria-hidden="true">→</span></span></span></a></li>`;
	},

	'nw-client-site': (b) => {
		const { href, name, logo } = b.attrs;
		const address = b.attrs.address ?? new URL(href).hostname.replace(/^www\./, '');
		// Without a logo file the client's name is set as text.
		const mark = logo
			? `<span class="nw-clientsite__logo" aria-hidden="true"><img src="${esc(logo)}" alt="${esc(b.attrs['logo-alt'] ?? `${name} logo`)}" width="160" height="80" loading="lazy" decoding="async"></span>`
			: `<span class="nw-clientsite__logo is-text" aria-hidden="true"><span aria-hidden="true">${esc(name)}</span></span>`;
		return `<a class="nw-clientsite" href="${esc(href)}" rel="noopener">${mark} <span class="nw-clientsite__name">${esc(name)}</span> <span class="nw-clientsite__url">${esc(address)} <span aria-hidden="true">↗</span></span></a>`;
	},

	'nw-tile': (b) => {
		const a = b.attrs;
		const at = b.inner.indexOf('<img ');
		const summary = (at < 0 ? b.inner : b.inner.slice(0, at)).trim();
		const picture = at < 0 ? '' : b.inner.slice(at);
		const variant = a.variant;
		const badgeHtml = a.icon ? `<span class="nw-bento__icon">${icon(a.icon, { class: 'nw-icon', size: '22', 'aria-hidden': 'true', focusable: 'false' })}</span> ` : '';
		const body = `<span class="nw-bento__body">${badgeHtml}<span class="nw-bento__unit">${esc(a.unit)}</span><h3 class="nw-bento__title">${esc(a.title)}</h3><span class="nw-bento__text">${summary}</span> <span class="nw-bento__more">${esc(a.more ?? 'Explore')}<span class="nw-bento__go" aria-hidden="true">${arrow('16')}</span></span></span>`;
		const photo = variant === 'photo' ? `<span class="nw-bento__photo" aria-hidden="true">${picture}</span> ` : '';
		const screen = variant === 'screen' ? ` <span class="nw-bento__screen" aria-hidden="true"><span class="nw-window__bar"><i></i><i></i><i></i></span>${picture}</span>` : '';
		return `<a class="${cls('nw-bento__tile', variant && `is-${variant}`)}" href="${esc(a.href)}">${photo}${body}${screen}</a>`;
	},

	/* ---------- smaller pieces ---------- */

	'nw-all-link': (b) => `<a class="nw-related__all" href="${esc(b.attrs.href)}">${b.inner}<span aria-hidden="true"> →</span></a>`,

	'nw-glance': (b) => {
		const note = b.attrs.note ? `<p class="nw-glance__note">${esc(b.attrs.note)}</p>` : '';
		return `<div class="nw-pagehead__media nw-glance"><span class="nw-glance__tag">${esc(b.attrs.title ?? 'At a glance')}</span><ul class="nw-glance__list" role="list">${b.inner}</ul>${note}</div>`;
	},

	'nw-point': (b) => `<li>${badge(b.attrs.icon)}<span>${b.inner}</span></li>`,

	'nw-window': (b) => windowFrame(b.inner),

	'nw-modhead': (b) =>
		`<div class="nw-modhead"><div><span class="nw-eyebrow">${esc(b.attrs.eyebrow)}</span><h2>${esc(b.attrs.title)}</h2></div><div class="nw-modhead__meta">${b.inner}</div></div>`,

	/** A numbered section of a policy page. */
	'nw-clause': (b) =>
		`<div class="nw-row" style="grid-template-columns:38px 1fr;padding-block:20px"><span class="nw-row__n" style="font-size:0.75rem">${b.index}</span><div><h3 style="font-size:1.063rem;margin-bottom:7px">${esc(b.attrs.title)}</h3>${b.inner.replaceAll('<p>', '<p style="margin:0;color:var(--nw-text-body);font-size:0.969rem">')}</div></div>`,

	/**
	 * A responsive picture. The other sizes of the file (name-400x300.webp, …) are found in
	 * public/ and listed for the browser automatically.
	 */
	'nw-image': (b) =>
		image({
			src: b.attrs.src,
			alt: b.attrs.alt ?? '',
			sizes: b.attrs.sizes,
			size: b.attrs.size,
			srcset: b.attrs.srcset,
			eager: has(b, 'eager'),
			priority: has(b, 'priority'),
		}),

	/* ---------- icons and graphics ---------- */

	'nw-icon': (b) =>
		icon(b.attrs.name, {
			class: 'nw-icon',
			size: b.attrs.size ?? '18',
			'aria-hidden': 'true',
			focusable: 'false',
		}),

	'nw-reach-map': () => REACH_MAP,
};
