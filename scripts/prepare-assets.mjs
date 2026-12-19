// Copies the mirrored WordPress theme assets into the Astro project and
// renames the `ants-` prefix to `nw-` everywhere.
//
//   design/wp-content/themes/ants-theme/assets/css/*.css  -> src/styles/
//   design/wp-content/themes/ants-theme/assets/fonts/      -> public/fonts/
//   design/wp-content/themes/ants-theme/assets/img/        -> public/images/
//   design/wp-content/uploads/                            -> public/images/uploads/
//
// The WordPress inline <style> blocks are collected once, deduplicated by id,
// and written to src/styles/wp-blocks.css in the order they first appear.
import fs from 'node:fs';
import path from 'node:path';

const DESIGN = path.resolve('design');
const THEME = path.join(DESIGN, 'wp-content/themes/ants-theme/assets');
const PUBLIC = path.resolve('public');
const STYLES = path.resolve('src/styles');
const RENAME = (text) =>
  text
    .replaceAll('ants-', 'nw-')
    .replaceAll('--ants', '--nw')
    .replaceAll('ants_', 'nw_')
    .replaceAll('ants/', 'nw/')
    .replaceAll('ants.lk', 'nawora.example');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
  );
}

function copyTree(from, to, filter = () => true) {
  let n = 0;
  for (const file of walk(from)) {
    const rel = path.relative(from, file);
    if (!filter(rel)) continue;
    const dest = path.join(to, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(file, dest);
    n++;
  }
  return n;
}

fs.mkdirSync(STYLES, { recursive: true });

// --- 1. WordPress core block styles, deduplicated by id, in document order ----
const pages = walk(DESIGN).filter((f) => f.endsWith('.html') && fs.statSync(f).size > 1000);
const blocks = new Map();
for (const page of pages) {
  const html = fs.readFileSync(page, 'utf8');
  const head = (html.match(/<head>([\s\S]*?)<\/head>/) ?? [, ''])[1];
  for (const m of head.matchAll(/<style([^>]*)>([\s\S]*?)<\/style>/g)) {
    const attrs = m[1];
    const key = (attrs.match(/id="([^"]+)"/) ?? attrs.match(/class="([^"]+)"/) ?? [, ''])[1];
    if (!key || blocks.has(key)) continue;
    // The local @font-face block is rewritten by hand in src/styles/fonts.css.
    if (key === 'wp-fonts-local') continue;
    blocks.set(key, m[2].trim());
  }
}
const wpBlocks = [...blocks]
  .map(([id, css]) => `/* ${id} */\n${css.replace(/\/\*# sourceURL=.*?\*\//g, '').trim()}`)
  .join('\n\n');
fs.writeFileSync(path.join(STYLES, 'wp-blocks.css'), RENAME(wpBlocks) + '\n');
console.log(`wp-blocks.css: ${blocks.size} style blocks`);

// --- 2. Theme stylesheets ------------------------------------------------------
const cssRename = (css) =>
  RENAME(css).replaceAll('../fonts/', '/fonts/').replaceAll('../img/', '/images/');

for (const [from, to] of [
  ['ants.minc03a.css', 'theme.css'],
  ['designe4d8.css', 'design.css'],
]) {
  const css = fs.readFileSync(path.join(THEME, 'css', from), 'utf8');
  fs.writeFileSync(path.join(STYLES, to), cssRename(css));
  console.log(`${to}: ${(css.length / 1024).toFixed(0)} KB`);
}

const print = fs.readFileSync(path.join(THEME, 'css', 'print9b76.css'), 'utf8');
fs.writeFileSync(path.join(STYLES, 'print.css'), `@media print {\n${cssRename(print)}\n}\n`);
console.log('print.css: wrapped in @media print');

// --- 3. Local font faces -------------------------------------------------------
fs.writeFileSync(
  path.join(STYLES, 'fonts.css'),
  `/* Local copies of the site fonts (OFL). The files live in public/fonts/. */
@font-face{font-family:Archivo;font-style:normal;font-weight:400 700;font-display:swap;src:url('/fonts/archivo-latin.woff2') format('woff2');}
@font-face{font-family:"Source Serif 4";font-style:normal;font-weight:400;font-display:swap;src:url('/fonts/source-serif-4-latin.woff2') format('woff2');}
@font-face{font-family:"IBM Plex Mono";font-style:normal;font-weight:400 500;font-display:swap;src:url('/fonts/plex-mono-latin.woff2') format('woff2');}
`
);

// --- 4. Fonts ------------------------------------------------------------------
const fontCount = copyTree(path.join(THEME, 'fonts'), path.join(PUBLIC, 'fonts'));
for (const file of ['OFL-Archivo.txt', 'OFL-IBMPlexMono.txt']) {
  fs.copyFileSync(path.join('scripts/brand/fonts', file), path.join(PUBLIC, 'fonts', file));
}
fs.writeFileSync(
  path.join(PUBLIC, 'fonts', 'README.txt'),
  `These webfonts are used by the site and are licensed under the SIL Open Font License 1.1.

- Archivo (variable) - Omnibus-Type. License: OFL-Archivo.txt
- IBM Plex Mono Medium - IBM. License: OFL-IBMPlexMono.txt
- Source Serif 4 - Adobe. Licensed under the SIL Open Font License 1.1.

The OFL allows the fonts to be bundled and served with this website; they may not be sold on their own.
`
);
console.log(`fonts: ${fontCount} + licenses`);

// --- 5. Theme images (the old logo, favicons and og-default are retired) ------
const retired = /^(logo\.svg|og-default\.png|favicon|apple-touch|icon-192)/;
const imgCount = copyTree(
  path.join(THEME, 'img'),
  path.join(PUBLIC, 'images'),
  (rel) => !retired.test(path.basename(rel)) && !rel.endsWith('.html')
);
console.log(`theme images: ${imgCount}`);

// --- 6. Uploads ----------------------------------------------------------------
const uploadCount = copyTree(
  path.join(DESIGN, 'wp-content/uploads'),
  path.join(PUBLIC, 'images/uploads')
);
console.log(`uploads: ${uploadCount}`);

// --- 7. Theme scripts ----------------------------------------------------------
const SCRIPTS = path.resolve('src/scripts');
fs.mkdirSync(SCRIPTS, { recursive: true });

// Project-specific additions to the ported scripts.
const EXTRA = {
  nav: {
    anchor: "var header = document.querySelector( '.nw-header' );",
    code: `
	/* Auto-hiding header: it slides away as you scroll down and comes back
	   the moment you scroll up. */
	var nwLastY = window.scrollY;
	window.addEventListener( 'scroll', function () {
		var y = window.scrollY;
		var panelOpen = document.querySelector( '.nw-nav__panel.is-open' );
		if ( y > nwLastY && y > 180 && ! panelOpen ) {
			header.classList.add( 'is-hidden' );
		} else if ( y < nwLastY || y <= 180 ) {
			header.classList.remove( 'is-hidden' );
		}
		nwLastY = y;
	}, { passive: true } );
`,
  },
  form: {
    anchor: "var status = document.querySelector( '.nw-enquiry__status' );",
    code: `
	// The static page cannot know when it was opened, so stamp it here: the
	// enquiry endpoint rejects submissions faster than a person can type.
	var nwTiming = form.querySelector( 'input[name="nw_t"]' );
	if ( nwTiming ) {
		nwTiming.value = String( Date.now() );
	}
	// /api/enquiry redirects back here with ?enquiry=sent or ?enquiry=error.
	var nwEnquiry = new URLSearchParams( window.location.search ).get( 'enquiry' );
	if ( nwEnquiry ) {
		// Result states are not landing pages.
		var nwRobots = document.createElement( 'meta' );
		nwRobots.name = 'robots';
		nwRobots.content = 'noindex, follow';
		document.head.appendChild( nwRobots );
	}
	if ( nwEnquiry && status ) {
		var nwOk = nwEnquiry === 'sent';
		status.innerHTML = '<p class="nw-alert ' + ( nwOk ? 'nw-alert--success' : 'nw-alert--error' ) + '">' +
			( nwOk
				? 'Thank you. Your enquiry is with the team and we will get back to you shortly.'
				: 'Some details need checking. Please review the form and send it again.' ) + '</p>';
		var nwAlert = status.querySelector( '.nw-alert' );
		if ( nwAlert ) {
			nwAlert.setAttribute( 'tabindex', '-1' );
			nwAlert.focus();
		}
	}
`,
  },
};

// Targeted edits to the ported scripts, as [find, replace] pairs.
const PATCHES = {
  motion: [
    // Count every figure up on load, in view or not (the client asked for it).
    ['if ( ! m || el.getBoundingClientRect().top < fold ) {', 'if ( ! m ) {'],
    ['counters.forEach( function ( el ) { io.observe( el ); } );', 'counters.forEach( function ( el ) { count( el ); } );'],
  ],
};

for (const name of ['nav', 'motion', 'form', 'contact', 'lightbox', 'case-filter']) {
  const js = fs.readFileSync(path.join(THEME, 'js', `${name}.js`), 'utf8');
  let out = RENAME(js)
    .replaceAll('antsLightbox', 'nwLightbox')
    .replaceAll('antsGaLoaded', 'nwGaLoaded');
  const extra = EXTRA[name];
  if (extra) {
    if (!out.includes(extra.anchor)) throw new Error(`anchor not found in ${name}: ${extra.anchor}`);
    out = out.replace(extra.anchor, extra.anchor + '\n' + extra.code);
  }
  for (const [find, replace] of PATCHES[name] ?? []) {
    if (!out.includes(find)) throw new Error(`patch anchor not found in ${name}: ${find}`);
    out = out.replace(find, replace);
  }
  // A verbatim port of plain JS: typed later, but it must be a module so
  // Astro's type checker treats it as one.
  fs.writeFileSync(
    path.join(SCRIPTS, `${name}.ts`),
    `// @ts-nocheck -- verbatim port of the original theme script.\n${out}\nexport {};\n`
  );
  console.log(`src/scripts/${name}.ts`);
}
