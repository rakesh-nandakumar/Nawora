// Bakes what the launch film draws into assets/: Archivo's outlines at six points of its
// weight/width space (so type can stretch smoothly on any frame) and the outline of Sri Lanka.
//   node scripts/launch-video/bake-assets.mjs <world-atlas countries-10m.json> <topojson-client folder>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as fontkit from 'fontkit';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const out = path.join(here, 'assets');
const CH = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,&/+:;-–—’\'"!?@#%()[]{}<>=_*';
const font = fontkit.openSync(path.join(root, 'scripts/brand/fonts/Archivo-Variable.ttf'));
console.log(font.variationAxes, font.unitsPerEm, font.capHeight);
const masters = {};
for (const w of [500, 900]) for (const d of [62, 100, 125]) {
	const f = font.getVariation({ wght: w, wdth: d });
	const g = {};
	for (const c of CH) {
		const gl = f.glyphForCodePoint(c.codePointAt(0));
		g[c] = { a: Math.round(gl.advanceWidth), p: gl.path.commands.map((k) => [{ moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' }[k.command], ...k.args.map(Math.round)]) };
	}
	masters[`${w}_${d}`] = g;
}
for (const c of CH) { const n = new Set(Object.values(masters).map((m) => m[c].p.map((k) => k[0]).join(''))); if (n.size > 1) console.log('incompatible outlines:', c); }
fs.writeFileSync(path.join(out, 'archivo.json'), JSON.stringify({ upm: font.unitsPerEm, cap: font.capHeight, masters }));

const [atlas, topo] = process.argv.slice(2);
if (atlas) {
	const { feature } = createRequire(import.meta.url)(path.resolve(topo));
	const w = JSON.parse(fs.readFileSync(atlas));
	const f = feature(w, w.objects.countries).features.find((x) => x.properties.name === 'Sri Lanka');
	const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
	fs.writeFileSync(path.join(out, 'sri-lanka.json'), JSON.stringify(polys.map((p) => p[0].map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]))));
	console.log('Sri Lanka:', polys.length, 'polygons');
}
