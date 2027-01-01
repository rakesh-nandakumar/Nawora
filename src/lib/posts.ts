/** The article list on /blog/: search box, topic filters and one card per post. */
import type { CollectionEntry } from 'astro:content';
import { formatPostDate, thumbnail } from '../content-kit/post';
import { brand } from './brand';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const searchIcon =
	'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>';

/** The words a search can match: headline, summary, topic and the article's subheadings. */
function searchText(post: CollectionEntry<'posts'>): string {
	const d = post.data;
	const headings = [...d.main.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].map((m) => m[1].replace(/<[^>]+>/g, ' '));
	return brand([d.heading, d.title, d.excerpt, d.description, d.category, ...headings].join(' '), d.path)
		.toLowerCase()
		.replace(/&amp;/g, '&')
		.replace(/e-commerce/g, 'e-commerce ecommerce')
		.replace(/\s+/g, ' ')
		.trim();
}

function card(post: CollectionEntry<'posts'>, index: number): string {
	const d = post.data;
	const image = thumbnail(d.path.replace(/^\/|\/$/g, ''));
	const heading = esc(brand(d.heading, d.path));
	const first = index === 0; // the wide card at the top
	return `<li class="wp-block-post" data-topic="${esc(d.category)}" data-search="${esc(searchText(post))}">
<div class="wp-block-group nw-card nw-insight">
<figure class="nw-insight__img wp-block-post-featured-image"><a href="${d.path}" tabindex="-1" aria-hidden="true"><img width="768" height="432" src="${image.small}" class="attachment-medium_large size-medium_large wp-post-image" alt="${esc(d.imageAlt)}" style="object-fit:cover;" decoding="async" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} srcset="${image.srcset}" sizes="(max-width: 900px) 100vw, ${first ? '640px' : '400px'}"></a></figure>
<div class="taxonomy-category nw-insight__cat wp-block-post-terms"><a href="/blog/?topic=${encodeURIComponent(d.category)}" data-pick-topic="${esc(d.category)}">${esc(d.category)}</a></div>
<h2 class="nw-insight__title wp-block-post-title"><a href="${d.path}">${heading}</a></h2>
<div class="nw-card__body wp-block-post-excerpt"><p class="wp-block-post-excerpt__excerpt">${esc(brand(d.excerpt, d.path))}</p></div>
<div class="nw-insight__date wp-block-post-date"><time datetime="${d.published}">${formatPostDate(d.published!)}</time></div>
</div></li>`;
}

export function postList(posts: CollectionEntry<'posts'>[]): string {
	const newest = [...posts].sort((a, b) => Date.parse(b.data.published!) - Date.parse(a.data.published!));
	const topics = [...new Set(newest.map((p) => p.data.category))].sort();
	const chip = (value: string, label: string) =>
		`<button type="button" class="nw-blog-topic" data-topic="${esc(value)}" aria-pressed="${value === ''}">${esc(label)}</button>`;

	return `<div class="wp-block-query nw-insights" data-blog>
<div class="nw-blog-tools" hidden>
<div class="nw-blog-search">${searchIcon}<label class="screen-reader-text" for="nw-blog-q">Search the articles</label><input type="search" id="nw-blog-q" placeholder="Search articles: POS, PDPA, WhatsApp, wedding cards…" autocomplete="off" enterkeyhint="search"></div>
<div class="nw-blog-topics" role="group" aria-label="Filter by topic">${chip('', 'All topics')}${topics.map((t) => chip(t, t)).join('')}</div>
<p class="nw-blog-count" role="status" aria-live="polite"></p>
</div>
<ul class="columns-3 nw-insights__grid wp-block-post-template is-layout-grid wp-container-core-post-template-is-layout-857727da wp-block-post-template-is-layout-grid">${newest.map(card).join('\n')}</ul>
<p class="nw-blog-empty" hidden>No article matches that yet. <button type="button" class="nw-blog-clear">Show all articles</button> or <a href="/contacts/#enquiry">ask us your question</a>.</p>
</div>`;
}
