import * as cheerio from 'cheerio';
import { BLOCKS, type Context } from './components.ts';

type Node = any;

/** HTML that allows self-closing custom tags (<nw-icon name="x" />) and keeps characters as written. */
export const load = (html: string) =>
	cheerio.load(
		html,
		{ xml: { xmlMode: false, recognizeSelfClosing: true, decodeEntities: true, encodeEntities: 'utf8' } },
		false
	);

/**
 * Turns the body of a content file into the page's HTML. Spaces and line breaks mean what they do
 * in any HTML file. Comments are not published.
 */
export function expand(source: string, context: Context): string {
	const $ = load(source.replace(/\r\n/g, '\n'));
	$('*')
		.addBack()
		.contents()
		.filter((_, node: Node) => node.type === 'comment')
		.remove();

	const tags = $('*')
		.toArray()
		.filter((el: Node) => el.name.startsWith('nw-'));

	// Deepest first, so a block receives its inner blocks already expanded.
	for (const el of tags.reverse() as Node[]) {
		const block = BLOCKS[el.name];
		if (!block) throw new Error(`Unknown tag <${el.name}>. The tags are listed in src/content/README.md.`);
		const index = $(el).prevAll(el.name).length + 1;
		$(el).replaceWith(block({ attrs: el.attribs, inner: ($(el).html() ?? '').trim(), index, context }));
	}
	return $.html().trim();
}
