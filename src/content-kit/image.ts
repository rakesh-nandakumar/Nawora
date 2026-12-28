/** The <img> behind <nw-image>: dimensions and the list of sizes are read from the files in public/. */
import fs from 'node:fs';
import path from 'node:path';

const PUBLIC = path.resolve('public');
const SIZED = /-(\d+)x(\d+)(?=\.\w+$)/;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** Width and height from the header of a WebP or PNG file. */
function measure(file: string): [number, number] {
	const b = fs.readFileSync(file);
	if (b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
	const kind = b.toString('ascii', 12, 16);
	if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
	if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
	if (kind === 'VP8L') {
		const bits = b.readUInt32LE(21);
		return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
	}
	throw new Error(`Cannot read the size of ${file}`);
}

function dimensions(src: string): [number, number] {
	const sized = SIZED.exec(src);
	if (sized) return [Number(sized[1]), Number(sized[2])];
	const file = path.join(PUBLIC, src);
	if (!fs.existsSync(file)) throw new Error(`Image not found: public${src}`);
	return measure(file);
}

/** Every size of the same picture: the original and the resized copies with the same shape. */
function variants(src: string, width: number, height: number): string {
	const dir = path.posix.dirname(src);
	const ext = path.posix.extname(src);
	const stem = path.posix.basename(src, ext).replace(/-\d+x\d+$/, '');
	const name = new RegExp(`^${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(-\\d+x\\d+)?\\${ext}$`);
	const files = fs.existsSync(path.join(PUBLIC, dir)) ? fs.readdirSync(path.join(PUBLIC, dir)) : [];
	return files
		.filter((f) => name.test(f))
		.map((f) => ({ url: `${dir}/${f}`, size: dimensions(`${dir}/${f}`) }))
		.filter(({ size: [w, h] }) => Math.abs(w / h - width / height) < 0.02)
		.sort((a, b) => a.size[0] - b.size[0])
		.map(({ url, size: [w] }) => `${url} ${w}w`)
		.join(', ');
}

export function image(o: {
	src: string;
	alt: string;
	sizes?: string;
	size?: string;
	srcset?: string;
	eager?: boolean;
	priority?: boolean;
}): string {
	const [width, height] = dimensions(o.src);
	const size = o.size ?? 'large';
	const srcset = o.srcset ?? variants(o.src, width, height);
	return `<img width="${width}" height="${height}" src="${esc(o.src)}" class="attachment-${size} size-${size}" alt="${esc(o.alt)}" loading="${o.eager || o.priority ? 'eager' : 'lazy'}"${o.priority ? ' fetchpriority="high"' : ''} decoding="async"${o.sizes ? ` sizes="${esc(o.sizes)}"` : ''}${srcset.includes(',') ? ` srcset="${esc(srcset)}"` : ''}>`;
}
