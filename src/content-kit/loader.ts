/**
 * Astro content loader for the .html files in src/content/: YAML settings between `---` lines,
 * followed by the page itself.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Loader, LoaderContext } from 'astro/loaders';
import { parse } from 'yaml';
import { expand } from './expand.ts';

/** 'home.html' is '/', 'services/seo.html' is '/services/seo/'. */
export function pathOf(file: string, prefix = '/'): string {
	const id = file.replaceAll('\\', '/').replace(/\.html$/, '');
	return id === 'home' ? '/' : `${prefix}${id}/`;
}

export function readPage(source: string, file: string, prefix = '/') {
	const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source.replace(/^\uFEFF/, ''));
	if (!match) throw new Error(`${file}: the file must start with a settings block between two --- lines`);
	const data = parse(match[1]) ?? {};
	const pagePath: string = data.path ?? pathOf(file, prefix);
	return {
		...data,
		path: pagePath,
		main: expand(match[2], { breadcrumbs: data.breadcrumbs ?? [] }),
	};
}

export function htmlPages({
	base,
	prefix = '/',
	transform,
}: {
	base: string;
	prefix?: string;
	/** Builds the rest of the page around what is in the file (used by blog posts). */
	transform?: (data: ReturnType<typeof readPage>) => Record<string, unknown>;
}): Loader {
	return {
		name: 'html-pages',
		async load({ config, store, parseData, watcher, logger }: LoaderContext) {
			const dir = path.join(fileURLToPath(config.root), base);
			const idOf = (file: string) => path.relative(dir, file).replaceAll('\\', '/').replace(/\.html$/, '');

			const add = async (file: string) => {
				const id = idOf(file);
				try {
					const page = readPage(fs.readFileSync(file, 'utf8'), path.relative(dir, file), prefix);
					const data = transform ? transform(page) : page;
					store.set({ id, data: await parseData({ id, data, filePath: file }) });
				} catch (error) {
					throw new Error(`${path.join(base, `${id}.html`)}: ${(error as Error).message}`, { cause: error });
				}
			};

			store.clear();
			const files = fs.readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html'));
			for (const file of files.sort()) await add(path.join(dir, file));

			if (!watcher) return;
			watcher.add(dir);
			const inDir = (file: string) => file.endsWith('.html') && !path.relative(dir, file).startsWith('..');
			const reload = (file: string) => {
				if (!inDir(file)) return;
				// A half-written file must not stop the dev server.
				add(file).catch((error) => logger.error(error.message));
			};
			watcher.on('add', reload);
			watcher.on('change', reload);
			watcher.on('unlink', (file) => inDir(file) && store.delete(idOf(file)));
		},
	};
}
