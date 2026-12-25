// Generates every Nawora brand asset (group, Innovations, Media, Printing) from nawora-mark.mjs.
// Run: npm run brand   (writes to public/brand/ and the icon files in public/)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';
import { THEMES, MEDIA_THEMES, lockup, stacked, symbol, tile, ogCard, mediaLockup, mediaStacked, mediaSymbol, mediaTile, printingDots } from './nawora-mark.mjs';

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

const PRINTING = { sub: 'PRINTING', title: 'Nawora Printing', dots: printingDots };
// PLACEHOLDER: when the real group logo arrives, replace the nawora-group-* files and drop the group lines.
const GROUP = { sub: 'GROUP OF COMPANIES', title: 'Nawora Group of Companies' };
for (const [name, t] of Object.entries(variants)) {
  write(path.join(BRAND, `nawora-printing-logo-${name}.svg`), lockup(t, PRINTING).svg);
  write(path.join(BRAND, `nawora-printing-stacked-${name}.svg`), stacked(t, PRINTING).svg);
  write(path.join(BRAND, `nawora-printing-symbol-${name}.svg`), symbol(t, false, PRINTING));
  write(path.join(BRAND, `nawora-group-logo-${name}.svg`), lockup(t, GROUP).svg);
  write(path.join(BRAND, `nawora-group-stacked-${name}.svg`), stacked(t, { ...GROUP, subSize: 25, subTrack: 0.22 }).svg);
}
write(path.join(BRAND, 'nawora-printing-app-icon.svg'), tile(THEMES.onDark, PRINTING));
const mediaVariants = { 'on-dark': MEDIA_THEMES.onDark, 'on-light': MEDIA_THEMES.onLight, 'mono-ink': MEDIA_THEMES.monoInk, 'mono-white': MEDIA_THEMES.monoWhite };
for (const [name, t] of Object.entries(mediaVariants)) {
  write(path.join(BRAND, `nawora-media-logo-${name}.svg`), mediaLockup(t).svg);
  write(path.join(BRAND, `nawora-media-stacked-${name}.svg`), mediaStacked(t).svg);
  write(path.join(BRAND, `nawora-media-symbol-${name}.svg`), mediaSymbol(t));
}
write(path.join(BRAND, 'nawora-media-app-icon.svg'), mediaTile(MEDIA_THEMES.onDark));

console.log('Raster logos');
write(path.join(BRAND, 'nawora-group-logo.png'), png(lockup(THEMES.onLight, GROUP).svg, 1200));
write(path.join(BRAND, 'nawora-media-logo.png'), png(mediaLockup(MEDIA_THEMES.onLight).svg, 1200));
write(path.join(BRAND, 'nawora-printing-logo.png'), png(lockup(THEMES.onLight, PRINTING).svg, 1200));
write(path.join(BRAND, 'nawora-logo.png'), png(lockup(THEMES.onLight).svg, 1200));            // schema.org logo (transparent, for white backgrounds)
write(path.join(BRAND, 'nawora-logo-on-dark.png'), png(lockup(THEMES.onDark).svg, 1200));
write(path.join(BRAND, 'nawora-symbol-512.png'), png(symbol(THEMES.onLight), 512));
write(path.join(BRAND, 'og-default.png'), png(ogCard(THEMES.onDark, GROUP), 1200));

console.log('Icons');
const fav = tile(THEMES.onDark, { small: true, pad: 12, rad: 20 });
write(path.join(PUB, 'favicon.svg'), fav);
write(path.join(PUB, 'icon-96.png'), png(fav, 96)); // search results want a multiple of 48
const icoPngs = [16, 32, 48].map((s) => png(fav, s));
write(path.join(PUB, 'favicon.ico'), await pngToIco(icoPngs));
write(path.join(PUB, 'apple-touch-icon.png'), await sharp(png(tile(THEMES.onDark, { rad: 0 }), 180)).flatten({ background: THEMES.onDark.bg }).png().toBuffer());
write(path.join(PUB, 'icon-192.png'), png(tile(THEMES.onDark), 192));
write(path.join(PUB, 'icon-512.png'), png(tile(THEMES.onDark), 512));
write(path.join(PUB, 'icon-maskable-512.png'), png(tile(THEMES.onDark, { rad: 0, pad: 28 }), 512)); // content inside the 80% safe zone

const L = lockup(THEMES.onDark);
console.log(`\nHeader size: ${Math.round(34 * L.w / L.h)}×34 px · footer: ${Math.round(44 * L.w / L.h)}×44 px · ratio ${(L.w / L.h).toFixed(3)}:1`);
