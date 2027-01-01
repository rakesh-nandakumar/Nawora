/**
 * Turns a blog post file (settings plus the article body) into a full page: breadcrumbs, heading,
 * byline, thumbnail and structured data. The thumbnail is public/images/posts/<slug>.webp,
 * made by scripts/images/thumbnails.mjs.
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export const thumbnail = (slug: string) => {
	const base = `/images/posts/${slug}`;
	return {
		src: `${base}.webp`,
		srcset: `${base}-400.webp 400w, ${base}-768.webp 768w, ${base}.webp 1200w`,
		small: `${base}-768.webp`,
		/** 1200×630 JPEG for link previews. */
		share: `${base}-og.jpg`,
	};
};

export const formatPostDate = (iso: string) =>
	new Date(iso).toLocaleDateString('en-US', { timeZone: 'Asia/Colombo', day: 'numeric', month: 'long', year: 'numeric' });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function postPage(data: any) {
	const slug = data.path.replace(/^\/|\/$/g, '');
	for (const key of ['heading', 'category', 'excerpt', 'imageAlt', 'published']) {
		if (!data[key]) throw new Error(`a post needs "${key}" in its settings`);
	}
	const { heading, published } = data;
	const modified = data.modified ?? published;
	const url = `{{SITE_URL}}${data.path}`;
	const image = thumbnail(slug);

	const main = `<div style="height:var(--wp--preset--spacing--md)" aria-hidden="true" class="wp-block-spacer"></div>
<nav class="nw-breadcrumbs wp-block-nw-breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li><a href="/blog/">Insights</a></li><li><span aria-current="page">${esc(heading)}</span></li></ol></nav>
<h1 class="wp-block-post-title">${esc(heading)}</h1>
<div class="wp-block-group nw-byline is-layout-flex wp-block-group-is-layout-flex">
<p class="nw-byline__by">By <a href="/about/">{{SITE_NAME}}</a></p>
<div class="wp-block-post-date"><time datetime="${published}">${formatPostDate(published)}</time></div>
</div>
<figure class="wp-block-post-featured-image"><img width="1200" height="675" src="${image.src}" class="attachment-nw-1200 size-nw-1200 wp-post-image" alt="${esc(data.imageAlt)}" style="object-fit:cover;" decoding="async" fetchpriority="high" srcset="${image.srcset}" sizes="(max-width: 1200px) 100vw, 1200px"></figure>
<div class="entry-content wp-block-post-content has-global-padding is-layout-constrained wp-block-post-content-is-layout-constrained">
${data.main}
</div>
<div style="height:var(--wp--preset--spacing--band)" aria-hidden="true" class="wp-block-spacer"></div>`;

	return {
		...data,
		main,
		ogType: 'article',
		bodyClass: 'single-post',
		mainClass: 'wp-block-group has-global-padding is-layout-constrained wp-block-group-is-layout-constrained',
		modified,
		featuredImage: `{{SITE_URL}}${image.src}`,
		shareImage: image.share,
		breadcrumbs: [
			{ name: 'Home', path: '/' },
			{ name: 'Insights', path: '/blog/' },
			{ name: heading, path: data.path },
		],
		jsonLd: [
			{
				'@type': 'BlogPosting',
				'@id': `${url}#article`,
				headline: heading,
				mainEntityOfPage: { '@id': `${url}#webpage` },
				datePublished: published,
				dateModified: modified,
				inLanguage: 'en-LK',
				articleSection: data.category,
				publisher: { '@id': '{{SITE_URL}}/#organization' },
				author: { '@id': '{{SITE_URL}}/#organization' },
				image: { '@type': 'ImageObject', url: `{{SITE_URL}}${image.src}`, width: 1200, height: 675 },
				description: data.excerpt,
			},
		],
	};
}
