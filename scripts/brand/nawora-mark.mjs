// Nawora Innovations identity — geometry source of truth.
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
const archivo = () => font('Archivo-Variable.ttf', { wght: 900, wdth: 104 });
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

/** Horizontal lockup: [symbol] Nawora / INNOVATIONS (left-aligned under the name). Primary logo. */
export function lockup(t) {
  const W = setText(archivo(), 'Nawora', { size: 100, track: -0.02 });
  const subSize = 26, subBase = 13 + 0.698 * subSize;
  const S0 = setText(plexMono(), 'INNOVATIONS', { size: subSize, track: 0.22, y: subBase });
  const S = setText(plexMono(), 'INNOVATIONS', { size: subSize, track: 0.22, x: W.x1 - S0.x1, y: subBase });
  const top = W.y1, H = subBase - top, gap = H * 0.24, tx = H + gap - W.x1;
  const inner = `<g transform="translate(0 ${r(top)}) scale(${r(H / 100)})">${symbolDots(t)}</g>` +
    `<g transform="translate(${r(tx)} 0)"><path ${paint(t.fg)} d="${W.d}"/><path ${paint(t.sub)} d="${S.d}"/></g>`;
  const w = tx + W.x2;
  return { svg: svgDoc([0, top, w, H], w, H, inner), w, h: H };
}

/** Stacked lockup: symbol above, name and INNOVATIONS centred. For square-ish spaces, social, print. */
export function stacked(t) {
  const W = setText(archivo(), 'Nawora', { size: 100, track: -0.02 });
  const subSize = 30, subTrack = 0.3, subBase = 18 + 0.698 * subSize, symH = 150;
  const S0 = setText(plexMono(), 'INNOVATIONS', { size: subSize, track: subTrack });
  const cx = (W.x1 + W.x2) / 2;
  const S = setText(plexMono(), 'INNOVATIONS', { size: subSize, track: subTrack, x: cx - (S0.x1 + S0.x2) / 2, y: subBase });
  const symY = W.y1 - 40 - symH;
  const inner = `<g transform="translate(${r(cx - symH / 2)} ${r(symY)}) scale(${r(symH / 100)})">${symbolDots(t)}</g><path ${paint(t.fg)} d="${W.d}"/><path ${paint(t.sub)} d="${S.d}"/>`;
  const x1 = Math.min(W.x1, S.x1), x2 = Math.max(W.x2, S.x2);
  return { svg: svgDoc([x1, symY, x2 - x1, subBase - symY], x2 - x1, subBase - symY, inner), w: x2 - x1, h: subBase - symY };
}

/** Symbol alone, transparent background. */
export const symbol = (t, small = false) => svgDoc([0, 0, 100, 100], 100, 100, small ? symbolDotsSmall(t) : symbolDots(t));

/** App/favicon tile. small=true uses the 5×5 binary symbol. rad=0 for full-bleed (iOS/maskable). */
export function tile(t, { small = false, pad = 22, rad = 22 } = {}) {
  const k = (100 - 2 * pad) / 100;
  return svgDoc([0, 0, 100, 100], 100, 100,
    `<rect width="100" height="100" rx="${rad}" fill="${t.bg}"/><g transform="translate(${pad} ${pad}) scale(${r(k)})">${small ? symbolDotsSmall(t) : symbolDots(t)}</g>`);
}

/** Open Graph default card, 1200×630. */
export function ogCard(t = THEMES.onDark) {
  const L = lockup(t); const targetW = 760, s = targetW / L.w, h = L.h * s;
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
