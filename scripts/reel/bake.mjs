/**
 * Turns every word of the reel into vector outlines, so the film draws the brand's own letter
 * shapes glyph by glyph (and can stretch them along Archivo's width axis). Writes .build/glyphs.json.
 */
import * as fontkit from 'fontkit';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { symbolDots, THEMES } from '../brand/nawora-mark.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const FONT = resolve(HERE, '../brand/fonts/Archivo-Variable.ttf');
const base = fontkit.openSync(FONT);
const cache = new Map();
const face = (wght, wdth) => {
	const k = `${wght}/${wdth}`;
	if (!cache.has(k)) cache.set(k, base.getVariation({ wght, wdth }));
	return cache.get(k);
};
const OP = { moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' };

/** One word: glyphs on a 1000-unit em, y down, baseline at 0. Tracking is in em. */
function word(text, wght, wdth, track) {
	const f = face(wght, wdth), k = 1000 / f.unitsPerEm, run = f.layout(text);
	let x = 0;
	const glyphs = run.glyphs.map((g, i) => {
		const p = run.positions[i], b = g.path.bbox;
		const cmds = g.path.commands.map(({ command, args }) => [OP[command], ...args.map((v, n) => +(n % 2 ? -v * k : v * k).toFixed(2))]);
		const out = { ch: text[i], x: +(x + p.xOffset * k).toFixed(2), cmds, box: [b.minX * k, -b.maxY * k, b.maxX * k, -b.minY * k].map((v) => (Number.isFinite(v) ? +v.toFixed(1) : 0)) };
		x += p.xAdvance * k + track * 1000;
		return out;
	});
	const ink = glyphs.filter((g) => g.ch !== ' ');
	return { glyphs, x1: Math.min(...ink.map((g) => g.x + g.box[0])), x2: Math.max(...ink.map((g) => g.x + g.box[2])), y1: Math.min(...ink.map((g) => g.box[1])), y2: Math.max(...ink.map((g) => g.box[3])) };
}

const words = {};
const set = (prefix, list, wght, wdth, track) => list.forEach((t) => { words[`${prefix}:${t}`] = word(t, wght, wdth, track); });
set('h', ['We', 'don’t', 'just', 'build', 'websites', 'develop', 'print', 'We turn', 'clicks', 'into', 'customers'], 760, 104, -0.042);
for (const w of [62, 100, 125]) set(`w${w}`, ['design'], 760, w, -0.03);
set('p', ['Websites', 'Mobile apps', 'ERP & POS', 'Social media', 'Print & signage'], 680, 106, -0.015);
set('logo', ['Nawora'], 900, 104, -0.02); // the wordmark, exactly as in the logo files
set('t', ['Behind', 'every', 'better', 'business.'], 520, 104, -0.012);

// the halftone N, read back from the logo generator: [x, y, r, kind]
const mark = [...symbolDots(THEMES.onDark).matchAll(/cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="(#\w+)"(?: fill-opacity="([\d.]+)")?/g)]
	.map((m) => ({ x: +m[1], y: +m[2], r: +m[3], kind: m[5] ? 'ghost' : m[4] === '#E1251B' ? 'red' : 'dot' }));

mkdirSync(resolve(HERE, '.build'), { recursive: true });
writeFileSync(resolve(HERE, '.build/glyphs.json'), JSON.stringify({ words, mark }));
console.log(Object.entries(words).map(([k, w]) => `${k} ${Math.round(w.x2 - w.x1)}`).join(' | '));
const n = ['w62:design', 'w100:design', 'w125:design'].map((k) => words[k].glyphs.map((g) => g.cmds.length).join());
console.log('design masters compatible:', n[0] === n[1] && n[1] === n[2], '| mark dots', mark.length, mark.filter((m) => m.kind === 'red'));
