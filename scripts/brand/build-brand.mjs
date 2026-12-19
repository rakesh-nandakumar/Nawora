// Generates every Nawora Innovations brand asset from nawora-mark.mjs.
// Run: npm run brand   (writes to public/brand/ and the icon files in public/)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';
import { THEMES, lockup, stacked, symbol, tile, ogCard } from './nawora-mark.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PUB = path.join(ROOT, 'public');
const BRAND = path.join(PUB, 'brand');
fs.mkdirSync(BRAND, { recursive: true });

const png = (svg, width, background) => new Resvg(svg, { fitTo: { mode: 'width', value: width }, background, font: { loadSystemFonts: false } }).render().asPng();
const write = (file, data) => { fs.writeFileSync(file, data); console.log('  ' + path.relative(ROOT, file).replaceAll('\\', '/')); };

const variants = { 'on-dark': THEMES.onDark, 'on-light': THEMES.onLight, 'mono-ink': THEMES.monoInk, 'mono-white': THEMES.monoWhite };

console.log('Vector logos');
for (const [name, t] of Object.entries(variants)) {
  write(path.join(BRAND, `nawora-logo-${name}.svg`), lockup(t).svg);
  write(path.join(BRAND, `nawora-stacked-${name}.svg`), stacked(t).svg);
  write(path.join(BRAND, `nawora-symbol-${name}.svg`), symbol(t));
}
write(path.join(BRAND, 'nawora-app-icon.svg'), tile(THEMES.onDark));
write(path.join(BRAND, 'nawora-app-icon-red.svg'), tile(THEMES.onRed));

console.log('Raster logos');
write(path.join(BRAND, 'nawora-logo.png'), png(lockup(THEMES.onLight).svg, 1200));            // schema.org logo (transparent, for white backgrounds)
write(path.join(BRAND, 'nawora-logo-on-dark.png'), png(lockup(THEMES.onDark).svg, 1200));
write(path.join(BRAND, 'nawora-symbol-512.png'), png(symbol(THEMES.onLight), 512));
write(path.join(BRAND, 'og-default.png'), png(ogCard(), 1200));

console.log('Icons');
const fav = tile(THEMES.onDark, { small: true, pad: 12, rad: 20 });
write(path.join(PUB, 'favicon.svg'), fav);
const icoPngs = [16, 32, 48].map((s) => png(fav, s));
write(path.join(PUB, 'favicon.ico'), await pngToIco(icoPngs));
write(path.join(PUB, 'apple-touch-icon.png'), await sharp(png(tile(THEMES.onDark, { rad: 0 }), 180)).flatten({ background: THEMES.onDark.bg }).png().toBuffer());
write(path.join(PUB, 'icon-192.png'), png(tile(THEMES.onDark), 192));
write(path.join(PUB, 'icon-512.png'), png(tile(THEMES.onDark), 512));
write(path.join(PUB, 'icon-maskable-512.png'), png(tile(THEMES.onDark, { rad: 0, pad: 28 }), 512)); // content inside the 80% safe zone

const L = lockup(THEMES.onDark);
console.log(`\nHeader size: ${Math.round(34 * L.w / L.h)}×34 px · footer: ${Math.round(44 * L.w / L.h)}×44 px · ratio ${(L.w / L.h).toFixed(3)}:1`);
