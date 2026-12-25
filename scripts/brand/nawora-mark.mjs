// Nawora Group of Companies identity — geometry source of truth.
// Innovations: lockup/stacked/symbol with sub-line INNOVATIONS (final).
// Media: mediaLockup/mediaStacked/mediaSymbol, redrawn from the logo supplied on 2026-12-23 (final).
// Printing: "Dots become ink", chosen 2026-12-23 (final): printingDots, the halftone N turning into solid ink.
// Group: the same halftone N with its own sub-line. PLACEHOLDER until its logo arrives.
//
// Approved 2026-12-19 (concept "Halftone N"): a 7×7 halftone-dot N symbol with one red "new" dot,
// "Nawora" in Archivo (wght 900, wdth 104) and a small "INNOVATIONS" in IBM Plex Mono Medium.
// Every letter is converted to SVG outlines here, so the exported files need no fonts.
import * as fontkit from 'fontkit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FONTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fonts');
const r = (n) => Math.round(n * 100) / 100;

/* ---------- palette: the approved identity colours (2026-12-19 board) ----------
 * Fixed on purpose: the logo keeps these colours whatever the site theme uses,
 * so every logo, icon and favicon matches the approved identity board. */
export const COLORS = {
  ink: '#081120', ink2: '#0A1424', navy: '#0B1431', paper: '#FAF8F5', red: '#E1251B', redDeep: '#C42116', white: '#FFFFFF',
};
/** A theme: each colour is [hex, opacity]. ghost = null drops the faint empty-screen dots (one-colour use). */
export const THEMES = {
  onDark: { bg: COLORS.ink, fg: [COLORS.paper, 1], sub: [COLORS.paper, 0.74], acc: [COLORS.red, 1], ghost: [COLORS.paper, 0.16] },
  onLight: { bg: COLORS.paper, fg: [COLORS.ink2, 1], sub: [COLORS.ink2, 0.7], acc: [COLORS.red, 1], ghost: [COLORS.ink2, 0.14] },
  monoInk: { bg: COLORS.white, fg: [COLORS.ink2, 1], sub: [COLORS.ink2, 1], acc: [COLORS.ink2, 1], ghost: null },
  monoWhite: { bg: COLORS.ink, fg: [COLORS.white, 1], sub: [COLORS.white, 1], acc: [COLORS.white, 1], ghost: null },
  onRed: { bg: COLORS.red, fg: [COLORS.paper, 1], sub: [COLORS.paper, 0.85], acc: [COLORS.ink, 1], ghost: [COLORS.paper, 0.22] },
};
const paint = ([hex, o]) => (o >= 1 ? `fill="${hex}"` : `fill="${hex}" fill-opacity="${o}"`);

/* ---------- fonts & outlines ---------- */
const cache = new Map();
function font(file, vars) {
  const key = file + JSON.stringify(vars ?? {});
  if (!cache.has(key)) { const f = fontkit.openSync(path.join(FONTS, file)); cache.set(key, vars ? f.getVariation(vars) : f); }
  return cache.get(key);
}
const archivo = (wdth = 104) => font('Archivo-Variable.ttf', { wght: 900, wdth });
const plexMono = () => font('IBMPlexMono-Medium.ttf');

function outline(p, s, ox, oy) {
  let d = '';
  for (const { command, args } of p.commands) {
    const pts = []; for (let i = 0; i < args.length; i += 2) pts.push(r(ox + args[i] * s), r(oy - args[i + 1] * s));
    d += { moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' }[command] + pts.join(' ');
  }
  return d;
}
/** Set text as outlines. size in user units, track in em. */
function setText(f, str, { size, x = 0, y = 0, track = 0 }) {
  const run = f.layout(str); const s = size / f.unitsPerEm; let cx = x; let d = ''; let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
  run.glyphs.forEach((g, i) => {
    const pos = run.positions[i]; const gx = cx + pos.xOffset * s, gy = y - pos.yOffset * s; const bb = g.path.bbox;
    d += outline(g.path, s, gx, gy);
    x1 = Math.min(x1, gx + bb.minX * s); x2 = Math.max(x2, gx + bb.maxX * s); y1 = Math.min(y1, gy - bb.maxY * s); y2 = Math.max(y2, gy - bb.minY * s);
    cx += pos.xAdvance * s + track * size;
  });
  return { d, x1, x2, y1, y2 };
}

/* ---------- the halftone N ---------- */
const insideN = (x, y, sw) => x < sw || x > 1 - sw || (x >= y * (1 - sw) && x <= y * (1 - sw) + sw);

/**
 * Halftone N on a 0..100 box.
 *  n: grid size · sw: stem width (unit) · gamma: dot-size curve · thr: if set, binary dots (favicon)
 */
export function symbolDots(t, { n = 7, sw = 2 / 7, gamma = 0.45, fill = 0.95, thr = null, ghost = true, ss = 14 } = {}) {
  const c = 100 / n; let out = '';
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * c, cy = (j + 0.5) * c, R = c / 2; let hit = 0, tot = 0;
    for (let a = 0; a < ss; a++) for (let b = 0; b < ss; b++) {
      const dx = ((a + 0.5) / ss * 2 - 1) * R, dy = ((b + 0.5) / ss * 2 - 1) * R; if (dx * dx + dy * dy > R * R) continue; tot++;
      const x = (cx + dx) / 100, y = (cy + dy) / 100; if (x >= 0 && x <= 1 && y >= 0 && y <= 1 && insideN(x, y, sw)) hit++;
    }
    let cov = hit / tot;
    if (thr !== null) { if (cov < thr) continue; cov = 1; }
    const isRed = i === n - 1 && j === 0; // the "new" dot, top right
    if (cov < 0.05) { if (ghost && t.ghost) out += `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(c * 0.1)}" ${paint(t.ghost)}/>`; continue; }
    out += `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(R * fill * Math.pow(cov, gamma))}" ${paint(isRed ? t.acc : t.fg)}/>`;
  }
  return out;
}
/** Small-size symbol: 5×5 binary dot-matrix N (legible at 16–32 px). */
export const symbolDotsSmall = (t) => symbolDots(t, { n: 5, sw: 0.2, thr: 0.45, fill: 0.9, ghost: false });

/**
 * Printing symbol on the same 7×7 grid: three rows of dots that grow from .6 to .9 of full size,
 * then a row of touching dots that runs into solid ink. The red dot keeps its full size.
 */
export function printingDots(t) {
  const c = 100 / 7, full = c * 0.475;
  const at = (n) => r((n + 0.5) * c);
  // Diagonal dots per row as [column, radius]; the stems are columns 0, 1, 5 and 6 at full size.
  const rows = [[0.6, [[2, 4.3]]], [0.76, [[2, 6.75], [3, 2.4]]], [0.9, [[2, 6.79], [3, 6]]]];
  let dots = '';
  rows.forEach(([k, diagonal], j) => {
    for (const [i, q] of [...[0, 1, 5, 6].map((i) => [i, full]), ...diagonal]) {
      if (i === 6 && j === 0) continue; // the red dot, drawn last
      dots += `<circle cx="${at(i)}" cy="${at(j)}" r="${r(q * k)}"/>`;
    }
  });
  for (let i = 0; i < 7; i++) dots += `<circle cx="${at(i)}" cy="50" r="7.3"/>`;
  return `<g ${paint(t.fg)}>${dots}<path d="M.3 52H28.3V99.7H.3ZM71.7 52H99.7V99.7H71.7L36 50H66L71.7 58Z"/></g>` +
    `<circle cx="${at(6)}" cy="${at(0)}" r="${r(full)}" ${paint(t.acc)}/>`;
}

/* ---------- wrappers ---------- */
const TITLE = 'Nawora Innovations';
// PAD: a hair of breathing room so round letters (O, S) that overshoot the baseline are never clipped.
const PAD = 0.8;
const padVb = ([x, y, w, h]) => [x - PAD, y - PAD, w + 2 * PAD, h + 2 * PAD];
const svgDocTight = (vb, w, h, inner, title = TITLE) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.map(r).join(' ')}" width="${r(w)}" height="${r(h)}" role="img" aria-label="${title}"><title>${title}</title>${inner}</svg>`;

// Canvases (tiles, OG card) start at 0,0 and stay exact; lockups (negative top) get the padding.
const svgDoc = (vb, w, h, inner, title = TITLE) => {
  const p = vb[1] === 0 ? vb : padVb(vb);
  return svgDocTight(p, p[2], p[3], inner, title);
};

/** Horizontal lockup: [symbol] Nawora / SUB-LINE (left-aligned under the name). Primary logo. */
export function lockup(t, { sub = 'INNOVATIONS', title = TITLE, dots = symbolDots } = {}) {
  const W = setText(archivo(), 'Nawora', { size: 100, track: -0.02 });
  const subSize = 26, subBase = 13 + 0.698 * subSize;
  const S0 = setText(plexMono(), sub, { size: subSize, track: 0.22, y: subBase });
  const S = setText(plexMono(), sub, { size: subSize, track: 0.22, x: W.x1 - S0.x1, y: subBase });
  const top = W.y1, H = subBase - top, gap = H * 0.24, tx = H + gap - W.x1;
  const inner = `<g transform="translate(0 ${r(top)}) scale(${r(H / 100)})">${dots(t)}</g>` +
    `<g transform="translate(${r(tx)} 0)"><path ${paint(t.fg)} d="${W.d}"/><path ${paint(t.sub)} d="${S.d}"/></g>`;
  const w = tx + W.x2;
  return { svg: svgDoc([0, top, w, H], w, H, inner, title), w, h: H };
}

/** Stacked lockup: symbol above, name and sub-line centred. For square-ish spaces, social, print. */
export function stacked(t, { sub = 'INNOVATIONS', title = TITLE, subSize = 30, subTrack = 0.3, dots = symbolDots } = {}) {
  const W = setText(archivo(), 'Nawora', { size: 100, track: -0.02 });
  const subBase = 18 + 0.698 * subSize, symH = 150;
  const S0 = setText(plexMono(), sub, { size: subSize, track: subTrack });
  const cx = (W.x1 + W.x2) / 2;
  const S = setText(plexMono(), sub, { size: subSize, track: subTrack, x: cx - (S0.x1 + S0.x2) / 2, y: subBase });
  const symY = W.y1 - 40 - symH;
  const inner = `<g transform="translate(${r(cx - symH / 2)} ${r(symY)}) scale(${r(symH / 100)})">${dots(t)}</g><path ${paint(t.fg)} d="${W.d}"/><path ${paint(t.sub)} d="${S.d}"/>`;
  const x1 = Math.min(W.x1, S.x1), x2 = Math.max(W.x2, S.x2);
  return { svg: svgDoc([x1, symY, x2 - x1, subBase - symY], x2 - x1, subBase - symY, inner, title), w: x2 - x1, h: subBase - symY };
}

/** Symbol alone, transparent background. */
export const symbol = (t, small = false, { title = TITLE, dots = symbolDots } = {}) => svgDoc([0, 0, 100, 100], 100, 100, small ? symbolDotsSmall(t) : dots(t), title);

/** App/favicon tile. small=true uses the 5×5 binary symbol. rad=0 for full-bleed (iOS/maskable). */
export function tile(t, { small = false, pad = 22, rad = 22, title = TITLE, dots = symbolDots } = {}) {
  const k = (100 - 2 * pad) / 100;
  return svgDoc([0, 0, 100, 100], 100, 100,
    `<rect width="100" height="100" rx="${rad}" fill="${t.bg}"/><g transform="translate(${pad} ${pad}) scale(${r(k)})">${small ? symbolDotsSmall(t) : dots(t)}</g>`, title);
}

/** Open Graph default card, 1200×630. */
export function ogCard(t = THEMES.onDark, opts = undefined) {
  const L = lockup(t, opts); const targetW = 760, s = targetW / L.w, h = L.h * s;
  const inner0 = L.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/<title>.*?<\/title>/, '');
  const vb = L.svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const x = (1200 - targetW) / 2, y = (630 - h) / 2 - 30;
  const tag = setText(plexMono(), 'IMAGINATION ENGINEERED.', { size: 28, track: 0.2, y: 0 });
  const tagX = 600 - (tag.x1 + tag.x2) / 2, tagY = y + h + 78;
  const tagD = setText(plexMono(), 'IMAGINATION ENGINEERED.', { size: 28, track: 0.2, x: tagX, y: tagY }).d;
  return svgDoc([0, 0, 1200, 630], 1200, 630,
    `<rect width="1200" height="630" fill="${t.bg}"/><rect x="${r(600 - 28)}" y="${r(tagY - 52)}" width="56" height="3" fill="${COLORS.red}"/>` +
    `<g transform="translate(${r(x)} ${r(y)}) scale(${r(s)}) translate(${r(-vb[0])} ${r(-vb[1])})">${inner0}</g><path ${paint(t.sub)} d="${tagD}"/>`);
}

/* ================================ Nawora Media ================================
 * Redrawn from the supplied artwork (2172 × 724 px). Coordinates below are pixels of that artwork;
 * MU converts them to the units used above (wordmark size 100 = 343 px). */
export const MEDIA_COLORS = { red: '#D81836', grey: '#A9A9A9' };
export const MEDIA_THEMES = {
  onDark: { ...THEMES.onDark, fg: [COLORS.white, 1], sub: [MEDIA_COLORS.grey, 1], acc: [MEDIA_COLORS.red, 1] },
  onLight: { ...THEMES.onLight, acc: [MEDIA_COLORS.red, 1] },
  monoInk: THEMES.monoInk,
  monoWhite: THEMES.monoWhite,
};
const MEDIA_TITLE = 'Nawora Media';
const MU = 100 / 343;
const SYM = { x: 155.6, y: 168.2, w: 414.4, h: 358.3 };

/** Dot N with the red play button, drawn with its top-left corner at 0,0 and the given height. */
function mediaDots(t, height) {
  const k = height / SYM.h;
  const X = (x) => r((x - SYM.x) * k), Y = (y) => r((y - SYM.y) * k), R = (n) => r(n * k);
  const dot = (x, y, q) => `<circle cx="${X(x)}" cy="${Y(y)}" r="${R(q)}" ${paint(t.fg)}/>`;
  let out = '';
  for (const x of [183.4, 247.9, 477.7, 542.2]) for (let j = 0; j < 6; j++) out += dot(x, 196 + j * 60.55, 27.8);
  for (const [x, y, q] of [[311.8, 208, 15.3], [311.8, 258, 26.5], [364.8, 268.7, 14.5], [365.4, 309.4, 14.8], [415.3, 327.8, 14.8], [364.8, 435.2, 14.8], [416.2, 437, 26.5], [416.2, 493.4, 15.8]]) out += dot(x, y, q);
  // Play button: a triangle with rounded corners (three arcs of radius q joined by straight sides).
  const q = 8, P = [[315, 316], [407, 370.3], [315, 425]];
  let d = '';
  P.forEach((p, i) => {
    const a = P[(i + 2) % 3], b = P[(i + 1) % 3];
    const u = (v) => { const l = Math.hypot(v[0] - p[0], v[1] - p[1]); return [(v[0] - p[0]) / l, (v[1] - p[1]) / l]; };
    const ua = u(a), ub = u(b), half = Math.acos(ua[0] * ub[0] + ua[1] * ub[1]) / 2, l = q / Math.tan(half);
    d += `${i ? 'L' : 'M'}${X(p[0] + ua[0] * l)} ${Y(p[1] + ua[1] * l)}A${R(q)} ${R(q)} 0 0 1 ${X(p[0] + ub[0] * l)} ${Y(p[1] + ub[1] * l)}`;
  });
  return out + `<path ${paint(t.acc)} d="${d}Z"/>`;
}

/** "Nawora" with the letter positions of the artwork; the o has a round counter with a red dot in it. */
function mediaWord(t) {
  const lefts = [666, 942, 1147, 1461, 1705, 1841].map((x) => (x - 666) * MU);
  let d = '', dot = '', y1 = 0, x2 = 0;
  const widths = [107, 101, 100, 109, 101, 101]; // Archivo width axis per letter, matched to the artwork
  [...'Nawora'].forEach((ch, i) => {
    const f = archivo(widths[i]), s = 100 / f.unitsPerEm, g = f.layout(ch).glyphs[0];
    const bb = g.path.bbox, ox = lefts[i] - bb.minX * s;
    y1 = Math.min(y1, -bb.maxY * s); x2 = Math.max(x2, ox + bb.maxX * s);
    let part = outline(g.path, s, ox, 0);
    if (i === 3) {
      const cx = r(ox + ((bb.minX + bb.maxX) / 2) * s), cy = r(-((bb.minY + bb.maxY) / 2) * s), c = 12.8;
      const outer = part.split('Z').filter(Boolean).map((q) => q + 'Z').sort((a, b) => b.length - a.length);
      const span = (q) => { const n = q.match(/-?[\d.]+/g).map(Number).filter((_, k) => k % 2 === 0); return Math.max(...n) - Math.min(...n); };
      part = outer.sort((a, b) => span(b) - span(a))[0];
      const dir = area(part) > 0 ? 0 : 1; // opposite direction to the outer contour, so it cuts a hole
      part += `M${r(cx - c)} ${cy}A${c} ${c} 0 1 ${dir} ${r(cx + c)} ${cy}A${c} ${c} 0 1 ${dir} ${r(cx - c)} ${cy}Z`;
      dot = `<circle cx="${cx}" cy="${cy}" r="8.2" ${paint(t.acc)}/>`;
    }
    d += part;
  });
  return { svg: `<path ${paint(t.fg)} d="${d}"/>${dot}`, x1: 0, x2, y1 };
}
/** Signed area of a contour's points (y down): > 0 is clockwise on screen. */
function area(d) {
  const n = d.match(/-?[\d.]+/g).map(Number); let a = 0;
  for (let i = 0; i < n.length; i += 2) { const j = (i + 2) % n.length; a += n[i] * n[j + 1] - n[j] * n[i + 1]; }
  return a / 2;
}

/* MEDIA: five slab capitals drawn by hand from a 3× enlargement (cap height 229, baseline 270, left edge 43). */
const MEDIA_CAPS =
  'M46 41L126 41L180 163L234 41L314 41L314 73L291 73L296 236L317 236L317 270L229 270L229 236L252 236L248 108L201 219L159 219L112 108L108 236L131 236L131 270L43 270L43 236L64 236L69 73L46 73Z' +
  'M538 41L708 41L708 102L672 102L672 78L609 78L609 130L685 130L685 171L609 171L609 233L672 233L672 206L708 206L708 270L538 270L538 236L560 236L560 73L538 73Z' +
  'M940 41L1042 41C1108 41 1141 86 1141 155.5C1141 225 1108 270 1042 270L940 270L940 236L963 236L963 73L940 73ZM1011 78L1011 233L1036 233C1072 233 1088 202 1088 155.5C1088 109 1072 78 1036 78Z' +
  'M1371 41L1489 41L1489 73L1454 73L1454 236L1489 236L1489 270L1371 270L1371 236L1406 236L1406 73L1371 73Z' +
  'M1805 41L1856 41L1928 236L1950 236L1950 270L1858 270L1858 236L1879 236L1869 208L1792 208L1782 236L1803 236L1803 270L1711 270L1711 236L1733 236ZM1830.5 97L1804 173L1857 173Z';
const CAPS = { x1: 43, x2: 1950, base: 270, cap: 229 };
function mediaCaps(t, x, base, k) {
  let i = 0;
  const d = MEDIA_CAPS.replace(/-?[\d.]+/g, (n) => String(i++ % 2 ? r(base + (n - CAPS.base) * k) : r(x + (n - CAPS.x1) * k)));
  return `<path fill-rule="evenodd" ${paint(t.sub)} d="${d}"/>`;
}
const CAPK = MU / 3;

/** Horizontal Media logo, as supplied. */
export function mediaLockup(t) {
  const W = mediaWord(t), base = (530 - 402) * MU, tx = (666 - SYM.x) * MU, top = Math.min(W.y1, (SYM.y - 402) * MU);
  const inner = `<g transform="translate(0 ${r((SYM.y - 402) * MU)})">${mediaDots(t, SYM.h * MU)}</g><g transform="translate(${r(tx)} 0)">${W.svg}${mediaCaps(t, 0, base, CAPK)}</g>`;
  const w = tx + W.x2, h = base - top;
  return { svg: svgDoc([0, top, w, h], w, h, inner, MEDIA_TITLE), w, h };
}
/** Stacked Media logo: symbol above, name and MEDIA centred, in the proportions of stacked(). */
export function mediaStacked(t) {
  const W = mediaWord(t), symH = 142, symW = symH * SYM.w / SYM.h, symY = W.y1 - 40 - symH, k = CAPK * 1.06;
  const cx = W.x2 / 2, base = 18 + CAPS.cap * k, capW = (CAPS.x2 - CAPS.x1) * k;
  const inner = `<g transform="translate(${r(cx - symW / 2)} ${r(symY)})">${mediaDots(t, symH)}</g>${W.svg}${mediaCaps(t, cx - capW / 2, base, k)}`;
  return { svg: svgDoc([0, symY, W.x2, base - symY], W.x2, base - symY, inner, MEDIA_TITLE), w: W.x2, h: base - symY };
}
/** Media symbol on a 100 × 100 box. */
export const mediaSymbol = (t) => {
  const h = 100 * SYM.h / SYM.w;
  return svgDoc([0, 0, 100, 100], 100, 100, `<g transform="translate(0 ${r((100 - h) / 2)})">${mediaDots(t, h)}</g>`, MEDIA_TITLE);
};
/** Media tile for profile pictures and app icons. */
export function mediaTile(t, { pad = 22, rad = 22 } = {}) {
  const w = 100 - 2 * pad, h = w * SYM.h / SYM.w;
  return svgDoc([0, 0, 100, 100], 100, 100, `<rect width="100" height="100" rx="${rad}" fill="${t.bg}"/><g transform="translate(${pad} ${r((100 - h) / 2)})">${mediaDots(t, h)}</g>`, MEDIA_TITLE);
}
