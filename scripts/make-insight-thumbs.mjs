#!/usr/bin/env node
/**
 * Insight thumbnails.
 *
 * Draws one topic-specific illustration for every article in src/content/posts
 * and writes it to public/images/insights/<slug>.webp (1200 wide) plus -768 and
 * -400 variants for srcset. Nothing is downloaded: every picture is SVG drawn here
 * in the site's own ink / red / gold palette over the halftone-dot texture that
 * comes from the logo, then rasterised with resvg and encoded with sharp.
 *
 * Artwork is 1200 x 675 (16:9, the card ratio). The single-post header crops it
 * to 2:1, so every scene keeps its subject inside the middle 600px band.
 *
 * Run:  node scripts/make-insight-thumbs.mjs            (all)
 *       node scripts/make-insight-thumbs.mjs what-is-an-erp-system  (one or more slugs)
 *       node scripts/make-insight-thumbs.mjs --sheet=<file.png>   (also write a contact sheet to review them)
 *
 * To add an Insight: draw its scene in SCENES below (key = the post's file name without .json),
 * add its alt text to ALT in scripts/apply-insight-thumbs.mjs, then run both scripts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';

const OUT = 'public/images/insights';
const FONT_DIR = path.resolve('scripts/brand/fonts');
const W = 1200;
const H = 675;

/* ------------------------------------------------------------------ palette */
const P = {
  ink: '#0B0B0B',
  dk: '#171314',
  dk2: '#211C1D',
  dk3: '#2C2627',
  paper: '#F5F2ED',
  tint: '#E9E3D9',
  tint2: '#D8D0C2',
  red: '#C8283D',
  redD: '#8B0D1A',
  gold: '#C9A227',
  goldL: '#E6C95C',
  mute: '#8A817B',
  soft: '#B9B0A5',
  green: '#3E9B6F',
};

/* ------------------------------------------------------------------ helpers */
let uid = 0;
const id = (p) => `${p}${++uid}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const attr = (o) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');

function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rect = (x, y, w, h, o = {}) =>
  `<rect ${attr({
    x, y, width: w, height: h, rx: o.r ?? 0,
    fill: o.fill ?? 'none', stroke: o.stroke, 'stroke-width': o.stroke ? (o.sw ?? 1.5) : undefined,
    opacity: o.op, 'stroke-dasharray': o.dash, transform: o.tf,
  })}/>`;
const circ = (cx, cy, r, o = {}) =>
  `<circle ${attr({
    cx, cy, r, fill: o.fill ?? 'none', stroke: o.stroke, 'stroke-width': o.stroke ? (o.sw ?? 1.5) : undefined,
    opacity: o.op, 'stroke-dasharray': o.dash, transform: o.tf,
  })}/>`;
const line = (x1, y1, x2, y2, o = {}) =>
  `<line ${attr({
    x1, y1, x2, y2, stroke: o.c ?? P.soft, 'stroke-width': o.sw ?? 2, 'stroke-linecap': 'round',
    'stroke-dasharray': o.dash, opacity: o.op,
  })}/>`;
const path_ = (d, o = {}) =>
  `<path ${attr({
    d, fill: o.fill ?? 'none', stroke: o.stroke, 'stroke-width': o.stroke ? (o.sw ?? 2) : undefined,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: o.op, 'stroke-dasharray': o.dash, transform: o.tf,
    'fill-rule': o.rule,
  })}/>`;
const poly = (pts, o = {}) =>
  `<polygon ${attr({ points: pts, fill: o.fill ?? 'none', stroke: o.stroke, 'stroke-width': o.stroke ? (o.sw ?? 2) : undefined, 'stroke-linejoin': 'round', opacity: o.op })}/>`;
const text = (x, y, s, o = {}) =>
  `<text ${attr({
    x, y, 'font-family': o.f === 'sans' ? 'Archivo' : 'IBM Plex Mono', 'font-size': o.s ?? 15, 'font-weight': o.w ?? 500,
    fill: o.c ?? P.ink, 'text-anchor': o.a ?? 'start', 'letter-spacing': o.ls, opacity: o.op,
  })}>${esc(s)}</text>`;
const g = (inner, tf, extra = '') => `<g ${tf ? `transform="${tf}"` : ''} ${extra}>${inner}</g>`;
const shadow = (inner) => g(inner, null, 'filter="url(#sh)"');
const skel = (x, y, w, o = {}) => rect(x, y, w, o.h ?? 8, { fill: o.c ?? P.tint2, r: (o.h ?? 8) / 2, op: o.op });

/** A card-ish container with a soft shadow. */
const card = (x, y, w, h, o = {}) =>
  shadow(rect(x, y, w, h, { fill: o.fill ?? P.paper, r: o.r ?? 14, stroke: o.stroke, sw: o.sw }));

/** Browser window: shadowed body, title bar, three dots, address pill. */
function win(x, y, w, h, o = {}) {
  const dark = o.dark;
  const body = dark ? P.dk2 : P.paper;
  const bar = dark ? P.dk3 : P.tint;
  const r = 14;
  return (
    shadow(rect(x, y, w, h, { fill: body, r, stroke: dark ? 'rgba(255,255,255,.1)' : undefined })) +
    path_(`M${x} ${y + 34}V${y + r}a${r} ${r} 0 0 1 ${r} -${r}H${x + w - r}a${r} ${r} 0 0 1 ${r} ${r}V${y + 34}Z`, { fill: bar }) +
    circ(x + 20, y + 17, 5, { fill: P.red }) +
    circ(x + 38, y + 17, 5, { fill: P.gold }) +
    circ(x + 56, y + 17, 5, { fill: dark ? '#5c5452' : '#B3AA9D' }) +
    (o.url === false ? '' : rect(x + 80, y + 9, Math.max(40, w - 104), 16, { fill: dark ? P.dk2 : '#fff', r: 8, op: dark ? 0.9 : 0.75 }))
  );
}

function avatar(cx, cy, r, o = {}) {
  const cid = id('av');
  return (
    `<clipPath id="${cid}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>` +
    circ(cx, cy, r, { fill: o.bg ?? P.tint2 }) +
    g(
      circ(cx, cy - r * 0.18, r * 0.36, { fill: o.fg ?? P.mute }) +
        path_(`M${cx - r * 0.78} ${cy + r}a${r * 0.78} ${r * 0.7} 0 0 1 ${r * 1.56} 0Z`, { fill: o.fg ?? P.mute }),
      null,
      `clip-path="url(#${cid})"`
    )
  );
}

function pill(x, y, w, h, fill, label, o = {}) {
  return (
    rect(x, y, w, h, { fill, r: h / 2, stroke: o.stroke }) +
    (label ? text(x + w / 2, y + h / 2 + (o.s ?? 12) * 0.36, label, { s: o.s ?? 12, c: o.c ?? '#fff', a: 'middle', ls: 0.6 }) : '')
  );
}

function barcode(x, y, w, h, c, seed = 7) {
  const r = rand(seed);
  let s = '';
  let cx = x;
  while (cx < x + w - 2) {
    const bw = 1.5 + Math.floor(r() * 3) * 1.5;
    if (r() > 0.32) s += rect(cx, y, Math.min(bw, x + w - cx), h, { fill: c });
    cx += bw + 1.5;
  }
  return s;
}

function qr(x, y, size, c, bg, seed = 3) {
  const n = 21;
  const cs = size / n;
  const r = rand(seed);
  let s = rect(x, y, size, size, { fill: bg, r: 4 });
  const finder = (fx, fy) =>
    rect(x + fx * cs, y + fy * cs, 7 * cs, 7 * cs, { fill: c }) +
    rect(x + (fx + 1) * cs, y + (fy + 1) * cs, 5 * cs, 5 * cs, { fill: bg }) +
    rect(x + (fx + 2) * cs, y + (fy + 2) * cs, 3 * cs, 3 * cs, { fill: c });
  s += finder(0, 0) + finder(14, 0) + finder(0, 14);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const inF = (i < 8 && j < 8) || (i > 12 && j < 8) || (i < 8 && j > 12);
      if (!inF && r() > 0.52) s += rect(x + i * cs, y + j * cs, cs, cs, { fill: c });
    }
  return s;
}

/** Icons are drawn in a 48 x 48 box, then placed and scaled. */
const ICONS = {
  check: (c) => path_('M11 25l9 9 18-20', { stroke: c, sw: 5 }),
  cross: (c) => path_('M13 13l22 22M35 13L13 35', { stroke: c, sw: 5 }),
  plus: (c) => path_('M24 10v28M10 24h28', { stroke: c, sw: 5 }),
  shield: (c, c2) =>
    path_('M24 4l17 6.5V23c0 11-7.5 18-17 22C14.500 41 7 34 7 23V10.500Z', { fill: c }) + (c2 ? path_('M16 24l6 6 11-12', { stroke: c2, sw: 4.500 }) : ''),
  lock: (c, c2) =>
    path_('M15 21v-5a9 9 0 0 1 18 0v5', { stroke: c, sw: 4.500 }) + rect(10, 21, 28, 21, { fill: c, r: 5 }) + circ(24, 30.500, 3.600, { fill: c2 ?? P.ink }) + rect(22.700, 31, 2.600, 6, { fill: c2 ?? P.ink, r: 1 }),
  user: (c) => circ(24, 16, 8, { fill: c }) + path_('M8 42a16 13 0 0 1 32 0Z', { fill: c }),
  chat: (c, c2) =>
    path_('M8 10h32a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H22l-9 8v-8H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4Z', { fill: c }) +
    (c2 ? circ(15, 23, 2.500, { fill: c2 }) + circ(24, 23, 2.500, { fill: c2 }) + circ(33, 23, 2.500, { fill: c2 }) : ''),
  cart: (c) =>
    path_('M5 8h6l5 22h20l4-15H14', { stroke: c, sw: 4 }) + circ(19, 39, 3.500, { fill: c }) + circ(34, 39, 3.500, { fill: c }),
  box: (c, c2) =>
    poly('24,5 42,14 42,34 24,43 6,34 6,14', { fill: c }) + path_('M6 14l18 9 18-9M24 23v20', { stroke: c2 ?? P.ink, sw: 2.500, op: 0.6 }),
  pin: (c, c2) => path_('M24 45S9 29 9 18a15 15 0 0 1 30 0c0 11-15 27-15 27Z', { fill: c }) + circ(24, 18, 6, { fill: c2 ?? '#fff' }),
  truck: (c, c2) =>
    rect(3, 14, 26, 20, { fill: c, r: 3 }) + path_('M29 20h10l6 8v6H29Z', { fill: c }) + circ(14, 37, 5, { fill: c2 ?? P.ink, stroke: c, sw: 3 }) + circ(37, 37, 5, { fill: c2 ?? P.ink, stroke: c, sw: 3 }),
  coin: (c, c2) => circ(24, 24, 19, { fill: c }) + circ(24, 24, 13, { stroke: c2 ?? P.ink, sw: 2.500, op: 0.5 }) + text(24, 30, 'Rs', { s: 15, c: c2 ?? P.ink, a: 'middle', w: 700 }),
  bell: (c) => path_('M24 6c-8 0-12 6-12 14v8l-4 6h32l-4-6v-8c0-8-4-14-12-14Z', { fill: c }) + path_('M19 38a5 5 0 0 0 10 0', { fill: c }),
  clock: (c, c2) => circ(24, 24, 19, { stroke: c, sw: 4 }) + path_('M24 13v12l8 5', { stroke: c2 ?? c, sw: 4 }),
  star: (c) => poly('24,4 29.500,17.500 44,18.500 33,28 36.500,42 24,34.500 11.500,42 15,28 4,18.500 18.500,17.500', { fill: c }),
  gear: (c, c2) => {
    let s = '';
    for (let i = 0; i < 8; i++) s += rect(20.500, 2, 7, 9, { fill: c, r: 1.500, tf: `rotate(${i * 45} 24 24)` });
    return s + circ(24, 24, 15, { fill: c }) + circ(24, 24, 6.500, { fill: c2 ?? P.ink });
  },
  card: (c, c2) => rect(3, 9, 42, 30, { fill: c, r: 5 }) + rect(3, 16, 42, 7, { fill: c2 ?? P.ink }) + rect(8, 29, 14, 4, { fill: c2 ?? P.ink, r: 2, op: 0.6 }),
  bank: (c) =>
    poly('24,5 44,16 4,16', { fill: c }) + rect(9, 20, 5, 16, { fill: c }) + rect(21.500, 20, 5, 16, { fill: c }) + rect(34, 20, 5, 16, { fill: c }) + rect(5, 39, 38, 5, { fill: c, r: 1.500 }),
  db: (c, c2) =>
    path_('M7 11v26c0 3.500 7.500 6 17 6s17-2.500 17-6V11', { fill: c }) +
    `<ellipse cx="24" cy="11" rx="17" ry="6" fill="${c2 ?? P.goldL}"/>` +
    path_('M7 24c0 3.500 7.500 6 17 6s17-2.500 17-6', { stroke: c2 ?? P.goldL, sw: 2.500, op: 0.7 }),
  fingerprint: (c) =>
    path_('M10 20a14 14 0 0 1 28 0M15 40c-2-4-3-8-3-13a12 12 0 0 1 24 0c0 5 1 8 2 10M20 43c-1.500-4-2-9-2-15a6 6 0 0 1 12 0c0 4 0 8 1 11M24 28c0 6 1 10 2 13', { stroke: c, sw: 3 }),
  cal: (c, c2) => rect(5, 9, 38, 34, { fill: c, r: 5 }) + rect(5, 9, 38, 11, { fill: c2 ?? P.red, r: 5 }) + rect(13, 4, 4, 10, { fill: c, r: 2 }) + rect(31, 4, 4, 10, { fill: c, r: 2 }),
  refresh: (c) => path_('M38 20A15 15 0 0 0 10 17M10 28a15 15 0 0 0 28 3', { stroke: c, sw: 4 }) + poly('41,8 41,21 28,21', { fill: c }) + poly('7,40 7,27 20,27', { fill: c }),
  bolt: (c) => poly('27,3 10,27 22,27 19,45 38,19 26,19', { fill: c }),
  code: (c) => path_('M17 14L7 24l10 10M31 14l10 10-10 10M27 8L21 40', { stroke: c, sw: 4 }),
  mail: (c, c2) => rect(4, 10, 40, 28, { fill: c, r: 5 }) + path_('M6 14l18 14 18-14', { stroke: c2 ?? P.ink, sw: 3 }),
  phone: (c) => path_('M12 6h8l3 10-5 3a24 24 0 0 0 11 11l3-5 10 3v8a4 4 0 0 1-4 4A34 34 0 0 1 8 10a4 4 0 0 1 4-4Z', { fill: c }),
  eye: (c) => path_('M3 24s8-13 21-13 21 13 21 13-8 13-21 13S3 24 3 24Z', { stroke: c, sw: 3.500 }) + circ(24, 24, 6, { fill: c }),
  tag: (c, c2) => path_('M4 6h20l20 20-18 18L6 24Z', { fill: c }) + circ(14, 16, 3.500, { fill: c2 ?? P.ink }),
  wrench: (c) => path_('M33 5a10 10 0 0 0-9 13L6 36l6 6 18-18a10 10 0 0 0 13-9l-6 6-6-2-2-6Z', { fill: c }),
  rocket: (c, c2) =>
    path_('M24 3c8 5 11 14 9 25H15C13 17 16 8 24 3Z', { fill: c }) + circ(24, 18, 4.500, { fill: c2 ?? P.ink }) + path_('M15 28l-7 8 8-1ZM33 28l7 8-8-1Z', { fill: c2 ?? P.red }) + path_('M20 32h8l-4 11Z', { fill: P.gold }),
  doc: (c, c2) => path_('M10 4h20l10 10v30H10Z', { fill: c }) + path_('M30 4v10h10', { fill: c2 ?? P.tint2 }),
  list: (c) => rect(8, 12, 32, 4, { fill: c, r: 2 }) + rect(8, 22, 32, 4, { fill: c, r: 2 }) + rect(8, 32, 22, 4, { fill: c, r: 2 }),
  search: (c) => circ(21, 21, 13, { stroke: c, sw: 5 }) + path_('M31 31l12 12', { stroke: c, sw: 6 }),
  heart: (c) => path_('M24 42S5 30 5 17a10 10 0 0 1 19-4 10 10 0 0 1 19 4c0 13-19 25-19 25Z', { fill: c }),
  chart: (c) => rect(6, 26, 8, 16, { fill: c, r: 2 }) + rect(20, 14, 8, 28, { fill: c, r: 2 }) + rect(34, 6, 8, 36, { fill: c, r: 2 }),
  people: (c) => circ(17, 17, 7, { fill: c }) + path_('M3 41a14 12 0 0 1 28 0Z', { fill: c }) + circ(34, 19, 6, { fill: c, op: 0.7 }) + path_('M30 31a12 10 0 0 1 16 10H34Z', { fill: c, op: 0.7 }),
};
const icon = (name, x, y, s, c, c2) => g(ICONS[name](c, c2), `translate(${x} ${y}) scale(${s / 48})`);

/** A round badge with an icon in it. */
const badge = (cx, cy, r, fill, name, c, c2) => circ(cx, cy, r, { fill }) + icon(name, cx - r * 0.52, cy - r * 0.52, r * 1.04, c, c2);

const arrow = (x1, y1, x2, y2, c = P.soft, sw = 2.5, dash) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const hl = 11;
  const p = (ang) => `${x2 - hl * Math.cos(a + ang)},${y2 - hl * Math.sin(a + ang)}`;
  return line(x1, y1, x2 - 3 * Math.cos(a), y2 - 3 * Math.sin(a), { c, sw, dash }) + poly(`${x2},${y2} ${p(0.5)} ${p(-0.5)}`, { fill: c });
};

/* --------------------------------------------------------------- background */
const CORNERS = { tr: [W, 0], tl: [0, 0], br: [W, H], bl: [0, H] };
function background(corner) {
  const [cx, cy] = CORNERS[corner];
  let dots = '';
  const step = 24;
  for (let y = step / 2; y < H; y += step)
    for (let x = step / 2; x < W; x += step) {
      const d = Math.hypot(x - cx, y - cy);
      const r = 8.5 * (1 - d / 640);
      if (r > 0.9) dots += circ(x, y, r, { fill: P.red, op: 0.34 });
      else dots += circ(x, y, 1.6, { fill: '#fff', op: 0.07 });
    }
  return (
    `<defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1B1617"/><stop offset="1" stop-color="#0B0B0B"/></linearGradient>
      <radialGradient id="glow" cx="${cx}" cy="${cy}" r="680" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${P.redD}" stop-opacity=".7"/><stop offset="1" stop-color="${P.redD}" stop-opacity="0"/></radialGradient>
      <filter id="sh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="15" flood-color="#000" flood-opacity=".55"/></filter>
      <filter id="sh2" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000" flood-opacity=".5"/></filter>
    </defs>` +
    rect(0, 0, W, H, { fill: 'url(#bg)' }) +
    rect(0, 0, W, H, { fill: 'url(#glow)' }) +
    dots
  );
}

/* ------------------------------------------------------------------- scenes */
const mono = (x, y, s, c = P.mute, size = 13, a = 'start') => text(x, y, s, { s: size, c, a, ls: 0.5 });

const SCENES = {
  /* ---- WordPress vs Laravel ---- */
  'wordpress-vs-laravel': () => {
    let s = win(90, 118, 470, 390);
    s += rect(114, 166, 96, 14, { fill: P.ink, r: 7 });
    for (let i = 0; i < 4; i++) s += rect(366 + i * 46, 169, 34, 8, { fill: P.tint2, r: 4 });
    s += rect(114, 196, 422, 128, { fill: P.red, r: 10 });
    s += poly('114,324 214,248 290,296 364,236 536,324', { fill: P.redD, op: 0.75 });
    s += circ(470, 238, 20, { fill: P.goldL });
    s += rect(138, 222, 160, 16, { fill: '#fff', r: 8 }) + rect(138, 248, 112, 10, { fill: '#fff', r: 5, op: 0.6 }) + rect(138, 272, 84, 26, { fill: P.gold, r: 13 });
    for (let i = 0; i < 3; i++) {
      const x = 114 + i * 144;
      s += rect(x, 342, 134, 144, { fill: '#fff', r: 9, stroke: P.tint2 });
      s += rect(x + 10, 352, 114, 60, { fill: i === 1 ? P.gold : P.tint, r: 6, op: i === 1 ? 0.85 : 1 });
      s += skel(x + 10, 424, 90) + skel(x + 10, 442, 114, { c: P.tint }) + skel(x + 10, 458, 70, { c: P.tint });
    }
    s += shadow(circ(560, 216, 24, { fill: P.gold })) + icon('plus', 546, 202, 28, P.ink);

    // Laravel side
    s += win(640, 150, 470, 330, { dark: true });
    const lines = [[0, 80, P.red], [1, 150, P.soft], [2, 110, P.goldL], [1, 190, P.soft], [2, 70, P.red], [0, 130, P.goldL], [1, 100, P.soft]];
    lines.forEach(([ind, w, c], i) => {
      const y = 202 + i * 26;
      s += text(662, y + 9, String(i + 1), { s: 12, c: '#6b6261' });
      s += rect(694 + ind * 22, y, w, 9, { fill: c, r: 4.500, op: 0.9 });
      if (ind === 1) s += rect(694 + ind * 22 + w + 10, y, 40, 9, { fill: P.goldL, r: 4.500, op: 0.7 });
    });
    const boxes = [['routes', P.dk3], ['controller', P.dk3], ['model', P.red]];
    boxes.forEach(([label, fill], i) => {
      const x = 664 + i * 144;
      s += rect(x, 396, 118, 52, { fill, r: 10, stroke: 'rgba(255,255,255,.14)' }) + text(x + 59, 427, label, { s: 14, c: '#fff', a: 'middle' });
      if (i < 2) s += arrow(x + 122, 422, x + 140, 422, P.soft, 2.500);
    });
    s += shadow(circ(600, 330, 38, { fill: P.dk, stroke: P.gold, sw: 3 })) + text(600, 339, 'VS', { s: 26, f: 'sans', w: 800, c: P.goldL, a: 'middle' });
    return s;
  },

  /* ---- Weekly e-commerce reports ---- */
  'weekly-ecommerce-reports': () => {
    let s = win(110, 92, 980, 500);
    s += path_('M110 126h66v452a14 14 0 0 1-14 14h-38a14 14 0 0 1-14-14Z', { fill: P.dk });
    [0, 1, 2, 3, 4].forEach((i) => (s += rect(128, 148 + i * 46, 30, 30, { fill: i === 1 ? P.red : P.dk3, r: 8 })));
    const kpi = [['ORDERS', '412', '+8%', P.green], ['CONVERSION', '3.4%', '+0.3', P.green], ['RETURNS', '2.1%', '-0.4', P.green], ['STOCK', '96%', '-3%', P.red]];
    kpi.forEach(([label, val, d, dc], i) => {
      const x = 198 + i * 220;
      s += rect(x, 144, 204, 100, { fill: '#fff', r: 12, stroke: P.tint2 });
      s += mono(x + 16, 170, label, P.mute, 12);
      s += text(x + 16, 214, val, { s: 36, f: 'sans', w: 800, c: P.ink });
      s += pill(x + 132, 196, 56, 22, dc === P.green ? '#DDEFE5' : '#F4D9DD', d, { c: dc === P.green ? '#237A52' : P.redD, s: 12 });
    });
    s += rect(198, 262, 584, 306, { fill: '#fff', r: 12, stroke: P.tint2 });
    s += mono(218, 290, 'THIS WEEK', P.mute, 12);
    const bars = [150, 118, 176, 138, 202, 164, 120];
    const base = 536;
    bars.forEach((v, i) => {
      const x = 226 + i * 76;
      s += rect(x, base - v, 44, v, { fill: i === 4 ? P.red : P.ink, r: 8 });
      s += mono(x + 22, base + 22, 'MTWTFSS'[i], P.mute, 13, 'middle');
    });
    const pts = bars.map((v, i) => [248 + i * 76, base - v - 34 - (i % 3) * 8]);
    s += path_('M' + pts.map((p) => p.join(' ')).join('L'), { stroke: P.gold, sw: 4 }) + pts.map(([x, y]) => circ(x, y, 6, { fill: P.paper, stroke: P.gold, sw: 3.500 })).join('');
    s += rect(802, 262, 266, 306, { fill: '#fff', r: 12, stroke: P.tint2 });
    const segs = [[0.46, P.red], [0.28, P.gold], [0.26, P.ink]];
    let ang = -90;
    segs.forEach(([f, c]) => {
      const a0 = (ang * Math.PI) / 180;
      const a1 = ((ang + f * 360) * Math.PI) / 180;
      const R = 70;
      const cx = 935;
      const cy = 380;
      const large = f > 0.5 ? 1 : 0;
      s += path_(`M${cx + R * Math.cos(a0)} ${cy + R * Math.sin(a0)}A${R} ${R} 0 ${large} 1 ${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)}`, { stroke: c, sw: 26 });
      ang += f * 360;
    });
    s += text(935, 388, 'Top 10', { s: 18, f: 'sans', w: 800, a: 'middle' });
    [P.red, P.gold, P.ink].forEach((c, i) => (s += circ(826, 486 + i * 26, 6, { fill: c }) + skel(842, 482 + i * 26, 120 - i * 18)));
    s += shadow(circ(1062, 96, 52, { fill: P.dk, stroke: P.gold, sw: 3 }));
    s += path_('M1062 52A44 44 0 1 1 1018 96', { stroke: P.gold, sw: 6 });
    s += text(1062, 100, '30', { s: 28, f: 'sans', w: 800, c: '#fff', a: 'middle' }) + text(1062, 120, 'MIN', { s: 11, c: P.goldL, a: 'middle', ls: 1 });
    return s;
  },

  /* ---- Website maintenance ---- */
  'website-maintenance-guide': () => {
    let s = win(100, 130, 590, 400);
    s += rect(124, 178, 120, 14, { fill: P.ink, r: 7 });
    [0, 1, 2].forEach((i) => (s += rect(430 + i * 80, 181, 60, 8, { fill: P.tint2, r: 4 })));
    s += rect(124, 210, 542, 136, { fill: P.tint, r: 10 }) + rect(148, 236, 200, 18, { fill: P.ink, r: 9 }) + skel(148, 268, 260, { c: P.tint2 }) + skel(148, 286, 210, { c: P.tint2 }) + rect(148, 310, 96, 20, { fill: P.red, r: 10 });
    [0, 1, 2].forEach((i) => (s += rect(124 + i * 186, 364, 170, 134, { fill: '#fff', r: 10, stroke: P.tint2 }) + skel(138 + i * 186, 380, 90) + skel(138 + i * 186, 400, 138, { c: P.tint }) + skel(138 + i * 186, 418, 110, { c: P.tint })));
    // checklist
    s += card(660, 100, 340, 410, { r: 16 });
    s += mono(686, 140, 'MAINTENANCE', P.mute, 13);
    const items = [['Updates', true], ['Backups', true], ['Security', true], ['Speed', true], ['Content', false]];
    items.forEach(([label, done], i) => {
      const y = 166 + i * 64;
      s += rect(684, y, 292, 50, { fill: done ? '#fff' : P.tint, r: 10, stroke: P.tint2 });
      s += circ(712, y + 25, 15, { fill: done ? P.green : 'none', stroke: done ? undefined : P.soft, sw: 2.500 });
      if (done) s += icon('check', 702, y + 15, 20, '#fff');
      s += text(740, y + 31, label, { s: 18, f: 'sans', w: 700 });
      s += rect(896, y + 20, 56, 10, { fill: done ? '#DDEFE5' : P.tint2, r: 5 });
    });
    s += shadow(icon('gear', 40, 70, 150, P.red, P.dk)) + shadow(icon('shield', 130, 410, 130, P.gold, P.ink));
    s += icon('wrench', 930, 450, 74, P.goldL);
    return s;
  },

  /* ---- Payment gateways ---- */
  'payment-gateway-options-sri-lanka': () => {
    let s = shadow(g(rect(0, 0, 320, 200, { fill: P.red, r: 18 }) + rect(0, 40, 320, 40, { fill: P.dk }) + rect(28, 112, 64, 46, { fill: P.goldL, r: 8 }) + line(28, 135, 92, 135, { c: P.redD, sw: 2 }) + line(60, 112, 60, 158, { c: P.redD, sw: 2 }) + [0, 1, 2, 3].map((i) => rect(28 + i * 66, 172, 50, 8, { fill: '#fff', r: 4, op: 0.75 })).join('') + circ(268, 142, 24, { fill: P.gold, op: 0.95 }) + circ(246, 142, 24, { fill: '#fff', op: 0.5 }), 'translate(70 340) rotate(-9)'));
    // checkout panel
    s += card(310, 110, 400, 450, { r: 18 });
    s += mono(340, 152, 'CHECKOUT', P.mute, 13);
    s += rect(340, 170, 340, 66, { fill: P.tint, r: 12 }) + rect(354, 184, 38, 38, { fill: P.red, r: 8 }) + icon('box', 359, 189, 28, '#fff', P.redD) + skel(404, 188, 120, { c: P.tint2 }) + skel(404, 208, 80, { c: P.tint2 }) + text(666, 214, 'Rs 8,400', { s: 18, f: 'sans', w: 800, a: 'end' });
    s += line(340, 262, 680, 262, { c: P.tint2, sw: 2 });
    s += text(340, 296, 'Total', { s: 18, f: 'sans', w: 600, c: P.mute }) + text(680, 298, 'Rs 8,400', { s: 28, f: 'sans', w: 800, a: 'end' });
    s += rect(340, 330, 340, 56, { fill: '#fff', r: 12, stroke: P.tint2 }) + skel(360, 354, 180) + qr(620, 336, 44, P.ink, '#fff', 11);
    s += rect(340, 410, 340, 62, { fill: P.red, r: 14 }) + text(510, 449, 'Pay now', { s: 22, f: 'sans', w: 800, c: '#fff', a: 'middle' });
    s += icon('lock', 348, 492, 24, P.mute) + skel(380, 498, 150, { c: P.tint2 });
    // payment methods
    const methods = [['card', 'Cards', true], ['phone', 'Wallets', false], ['bank', 'Bank transfer', false], ['coin', 'Cash on delivery', false]];
    methods.forEach(([ic, label, sel], i) => {
      const y = 124 + i * 108;
      s += shadow(rect(770, y, 330, 88, { fill: sel ? P.paper : P.dk3, r: 16, stroke: sel ? P.gold : 'rgba(255,255,255,.14)', sw: sel ? 3 : 1.500 }));
      s += rect(790, y + 18, 52, 52, { fill: sel ? P.red : P.dk, r: 12 }) + icon(ic, 800, y + 28, 32, sel ? '#fff' : P.soft, sel ? P.redD : P.dk3);
      s += text(860, y + 54, label, { s: 20, f: 'sans', w: 700, c: sel ? P.ink : '#fff' });
      s += circ(1064, y + 44, 12, { fill: sel ? P.gold : 'none', stroke: sel ? undefined : P.mute, sw: 2.500 }) + (sel ? icon('check', 1055, y + 35, 18, P.ink) : '');
    });
    return s;
  },

  /* ---- Online member registration & payment workflow ---- */
  'online-member-registration-payment-workflow': () => {
    let s = '';
    const steps = [
      ['1', 'APPLY'],
      ['2', 'PAY'],
      ['3', 'APPROVE'],
      ['4', 'MEMBER'],
    ];
    const x0 = 96;
    const cw = 232;
    const gap = 28;
    steps.forEach(([n, label], i) => {
      const x = x0 + i * (cw + gap);
      const y = 170;
      s += card(x, y, cw, 330, { r: 18, fill: i === 3 ? P.gold : P.paper });
      s += mono(x + 24, y + 38, label, i === 3 ? P.ink : P.mute, 13);
      if (i === 0) {
        [0, 1, 2].forEach((k) => (s += skel(x + 24, y + 76 + k * 52, 60, { c: P.tint2, h: 7 }) + rect(x + 24, y + 90 + k * 52, 184, 28, { fill: '#fff', r: 7, stroke: P.tint2 })));
        s += rect(x + 24, y + 258, 90, 32, { fill: P.red, r: 16 });
      }
      if (i === 1) {
        s += rect(x + 24, y + 70, 184, 110, { fill: P.dk, r: 12 }) + rect(x + 24, y + 92, 184, 20, { fill: P.dk3 }) + rect(x + 40, y + 132, 36, 26, { fill: P.goldL, r: 5 }) + circ(x + 176, y + 144, 14, { fill: P.red }) + circ(x + 162, y + 144, 14, { fill: P.gold, op: 0.85 });
        s += rect(x + 24, y + 204, 184, 40, { fill: P.tint, r: 10 }) + text(x + 116, y + 231, 'Rs 5,000', { s: 18, f: 'sans', w: 800, a: 'middle' });
        s += rect(x + 24, y + 258, 184, 32, { fill: P.ink, r: 16 });
      }
      if (i === 2) {
        s += rect(x + 24, y + 70, 184, 60, { fill: '#fff', r: 10, stroke: P.tint2 }) + avatar(x + 56, y + 100, 20) + skel(x + 88, y + 90, 90) + skel(x + 88, y + 108, 60, { c: P.tint });
        s += rect(x + 24, y + 144, 184, 60, { fill: '#fff', r: 10, stroke: P.tint2 }) + avatar(x + 56, y + 174, 20, { bg: P.tint }) + skel(x + 88, y + 164, 80) + skel(x + 88, y + 182, 100, { c: P.tint });
        s += badge(x + 116, y + 258, 34, P.green, 'check', '#fff');
      }
      if (i === 3) {
        s += shadow(rect(x + 20, y + 76, 192, 120, { fill: P.dk, r: 14 }));
        s += avatar(x + 62, y + 130, 28, { bg: P.dk3, fg: P.soft }) + skel(x + 104, y + 110, 90, { c: '#fff', op: 0.85 }) + skel(x + 104, y + 130, 64, { c: P.soft, op: 0.6 }) + pill(x + 104, y + 150, 66, 22, P.gold, 'ACTIVE', { c: P.ink, s: 11 });
        s += barcode(x + 28, y + 226, 176, 40, P.ink, 5);
        s += mono(x + 116, y + 292, 'NW-0214', P.ink, 13, 'middle');
      }
      s += circ(x + cw - 34, y + 34, 18, { fill: i === 3 ? P.ink : P.red }) + text(x + cw - 34, y + 41, n, { s: 20, f: 'sans', w: 800, c: '#fff', a: 'middle' });
      if (i < 3) s += arrow(x + cw + 4, y + 165, x + cw + gap - 4, y + 165, P.goldL, 3);
    });
    s += rect(96, 548, 1008, 8, { fill: P.dk3, r: 4 }) + rect(96, 548, 760, 8, { fill: P.gold, r: 4 });
    return s;
  },

  /* ---- Lead management ---- */
  'lead-management-sales-process': () => {
    let s = '';
    const sources = [['web', P.red], ['chat', P.gold], ['phone', P.goldL], ['mail', P.soft]];
    const labels = ['Website', 'WhatsApp', 'Calls', 'Email'];
    sources.forEach(([ic, c], i) => {
      const y = 128 + i * 106;
      s += shadow(rect(80, y, 210, 84, { fill: P.dk3, r: 16, stroke: 'rgba(255,255,255,.14)' }));
      s += rect(98, y + 18, 48, 48, { fill: P.dk, r: 12 }) + (ic === 'web' ? circ(122, y + 42, 14, { stroke: c, sw: 3 }) + path_(`M108 ${y + 42}h28M122 ${y + 28}c-8 8-8 20 0 28M122 ${y + 28}c8 8 8 20 0 28`, { stroke: c, sw: 2.500 }) : icon(ic, 106, y + 26, 32, c, P.dk));
      s += text(160, y + 49, labels[i], { s: 18, f: 'sans', w: 700, c: '#fff' });
      s += arrow(294, y + 42, 350, 310, P.mute, 2, '4 6');
    });
    // funnel
    const tiers = [[350, 850, 130, 190, P.red, 'ENQUIRIES'], [370, 830, 190, 250, '#a81f33', 'QUALIFIED'], [400, 800, 250, 310, P.gold, 'QUOTED']];
    s += shadow(poly('350,130 850,130 760,362 590,362 590,420 560,420 560,362 440,362', { fill: P.dk2, stroke: 'rgba(255,255,255,.12)' }));
    s += poly('360,140 840,140 806,232 394,232', { fill: P.red });
    s += poly('398,242 802,242 770,320 430,320', { fill: '#E2A32B' });
    s += poly('438,330 762,330 742,380 458,380', { fill: P.goldL });
    s += text(600, 195, 'ENQUIRIES', { s: 18, c: '#fff', a: 'middle', ls: 2 }) + text(600, 288, 'QUALIFIED', { s: 17, c: P.ink, a: 'middle', ls: 2 }) + text(600, 363, 'QUOTED', { s: 15, c: P.ink, a: 'middle', ls: 2 });
    s += rect(560, 380, 80, 70, { fill: P.dk2 }) + arrow(600, 400, 600, 470, P.goldL, 4);
    // won card
    s += card(880, 150, 250, 190, { r: 18 });
    s += mono(904, 186, 'WON', P.mute, 13);
    s += text(904, 252, '38%', { s: 54, f: 'sans', w: 800 }) + mono(904, 282, 'ENQUIRY TO SALE', P.mute, 12);
    s += badge(1090, 188, 22, P.green, 'check', '#fff');
    s += skel(904, 306, 160, { c: P.tint }) + rect(904, 306, 104, 8, { fill: P.gold, r: 4 });
    // follow-up
    s += card(880, 368, 250, 120, { r: 18, fill: P.dk3, stroke: 'rgba(255,255,255,.14)' });
    s += badge(920, 428, 24, P.red, 'bell', '#fff') + text(960, 424, 'Follow up', { s: 19, f: 'sans', w: 700, c: '#fff' }) + mono(960, 448, 'TODAY 3:00 PM', P.goldL, 13);
    s += shadow(rect(546, 456, 108, 56, { fill: P.paper, r: 14 })) + icon('user', 566, 465, 38, P.ink) + badge(626, 484, 18, P.gold, 'check', P.ink);
    return s;
  },

  /* ---- How long to build a website ---- */
  'how-long-does-it-take-to-build-a-website-in-sri-lanka': () => {
    let s = win(100, 100, 840, 490);
    s += mono(130, 168, 'PROJECT TIMELINE', P.mute, 13);
    for (let i = 0; i < 8; i++) {
      const x = 330 + i * 72;
      s += mono(x + 28, 168, 'W' + (i + 1), P.mute, 13, 'middle') + line(x, 184, x, 560, { c: P.tint2, sw: 1.500, dash: '3 6' });
    }
    const rows = [['Plan', 0, 1.2, P.ink], ['Design', 1, 2.6, P.red], ['Build', 2.8, 3.6, P.gold], ['Content', 3.6, 2.6, P.goldL], ['Test', 6.2, 1, P.mute], ['Launch', 7, 1, P.green]];
    rows.forEach(([label, start, len, c], i) => {
      const y = 196 + i * 60;
      s += text(130, y + 28, label, { s: 17, f: 'sans', w: 700 });
      s += rect(330 + start * 72, y + 8, Math.min(len * 72, 8 * 72 - start * 72), 32, { fill: c, r: 16 });
      s += rect(330 + start * 72 + 14, y + 20, Math.min(44, len * 72 - 28), 8, { fill: '#fff', r: 4, op: 0.55 });
    });
    s += line(690, 184, 690, 566, { c: P.red, sw: 3 }) + poly('678,184 702,184 690,200', { fill: P.red });
    // calendar
    s += card(912, 128, 198, 250, { r: 18 });
    s += path_('M912 160a18 18 0 0 1 18-18h162a18 18 0 0 1 18 18v28H912Z', { fill: P.red });
    s += mono(1011, 172, 'LAUNCH DAY', '#fff', 14, 'middle');
    s += text(1011, 292, '20', { s: 96, f: 'sans', w: 800, a: 'middle' });
    s += mono(1011, 340, 'GO LIVE', P.mute, 14, 'middle');
    s += shadow(circle_pin(1010, 470));
    return s;
    function circle_pin(cx, cy) {
      return rect(cx - 78, cy - 36, 156, 72, { fill: P.dk3, r: 36, stroke: 'rgba(255,255,255,.14)' }) + icon('rocket', cx - 60, cy - 24, 48, P.paper, P.red) + text(cx + 22, cy + 8, 'Live', { s: 24, f: 'sans', w: 800, c: '#fff', a: 'middle' });
    }
  },

  /* ---- Data privacy & governance ---- */
  'data-privacy-governance-associations': () => {
    let s = '';
    // member record
    s += card(90, 140, 330, 380, { r: 18 });
    s += mono(116, 180, 'MEMBER RECORD', P.mute, 13);
    s += avatar(160, 244, 30) + skel(206, 230, 130) + skel(206, 250, 90, { c: P.tint });
    [['Name', 'visible'], ['NIC', 'masked'], ['Phone', 'masked'], ['Payments', 'locked']].forEach(([k, v], i) => {
      const y = 296 + i * 52;
      s += rect(116, y, 278, 40, { fill: '#fff', r: 9, stroke: P.tint2 }) + text(132, y + 26, k, { s: 14, c: P.mute });
      s += v === 'visible' ? skel(236, y + 16, 100, { c: P.tint2 }) : v === 'masked' ? text(380, y + 28, '•••• ••••', { s: 16, c: P.ink, a: 'end' }) : icon('lock', 356, y + 9, 22, P.red);
    });
    // shield hub
    s += shadow(icon('shield', 470, 150, 260, P.red));
    s += circ(600, 280, 150, { stroke: P.gold, sw: 2, dash: '2 10', op: 0.8 });
    s += icon('lock', 560, 248, 80, '#fff', P.red);
    s += line(420, 330, 470, 310, { c: P.goldL, sw: 3, dash: '4 6' }) + line(730, 310, 780, 330, { c: P.goldL, sw: 3, dash: '4 6' });
    s += shadow(icon('db', 540, 440, 120, P.dk3, P.goldL)) + line(600, 410, 600, 440, { c: P.goldL, sw: 3, dash: '4 6' });
    // access roles
    s += card(780, 140, 330, 380, { r: 18 });
    s += mono(806, 180, 'WHO CAN SEE WHAT', P.mute, 13);
    [['Admin', [1, 1, 1], P.ink], ['Finance', [0, 1, 0], P.red], ['Staff', [1, 0, 0], P.gold], ['Volunteer', [0, 0, 0], P.mute]].forEach(([role, on, c], i) => {
      const y = 204 + i * 76;
      s += rect(806, y, 278, 62, { fill: '#fff', r: 10, stroke: P.tint2 }) + avatar(836, y + 31, 16, { bg: c, fg: '#fff' }) + text(864, y + 37, role, { s: 16, f: 'sans', w: 700 });
      on.forEach((v, k) => (s += rect(966 + k * 38, y + 21, 30, 20, { fill: v ? P.green : P.tint2, r: 10 }) + circ(966 + k * 38 + (v ? 20 : 10), y + 31, 7, { fill: '#fff' })));
    });
    return s;
  },

  /* ---- Courier integration ---- */
  'courier-integration-ecommerce-sri-lanka': () => {
    let s = '';
    s += card(80, 150, 310, 370, { r: 18 });
    s += mono(106, 190, 'ORDER #1042', P.mute, 13) + pill(300, 172, 66, 24, P.gold, 'PAID', { c: P.ink, s: 11 });
    [0, 1, 2].forEach((i) => (s += rect(106, 212 + i * 62, 258, 52, { fill: '#fff', r: 10, stroke: P.tint2 }) + rect(116, 222 + i * 62, 32, 32, { fill: [P.red, P.gold, P.ink][i], r: 7, op: 0.9 }) + skel(160, 228 + i * 62, 120) + skel(160, 246 + i * 62, 70, { c: P.tint })));
    s += rect(106, 408, 258, 1.5, { fill: P.tint2 }) + skel(106, 428, 80, { c: P.tint2 }) + rect(106, 456, 258, 44, { fill: P.red, r: 12 }) + text(235, 485, 'Send to courier', { s: 16, f: 'sans', w: 800, c: '#fff', a: 'middle' });
    // API connector
    s += line(396, 335, 456, 335, { c: P.goldL, sw: 3, dash: '4 7' }) + shadow(rect(448, 302, 100, 66, { fill: P.dk, r: 16, stroke: P.gold, sw: 3 })) + icon('code', 470, 312, 24, P.goldL) + text(498, 357, 'API', { s: 14, c: '#fff', a: 'middle', ls: 1 }) + text(524, 335, '', {});
    s += line(552, 335, 612, 335, { c: P.goldL, sw: 3, dash: '4 7' });
    s += arrow(596, 335, 616, 335, P.goldL, 3);
    // map
    s += shadow(rect(616, 110, 504, 450, { fill: P.paper, r: 20 }));
    const clip = id('mp');
    s += `<clipPath id="${clip}"><rect x="616" y="110" width="504" height="450" rx="20"/></clipPath>`;
    let map = rect(616, 110, 504, 450, { fill: P.tint });
    [[0, 180, 504, 24, -8], [60, 300, 504, 18, 14], [180, 0, 24, 450, 0], [330, 0, 18, 450, 6]].forEach(([x, y, w, h, rot]) => (map += rect(616 + x, 110 + y, w, h, { fill: '#fff', op: 0.9, tf: `rotate(${rot} ${616 + x + w / 2} ${110 + y + h / 2})` })));
    map += rect(700, 170, 110, 70, { fill: P.tint2, r: 8, op: 0.8 }) + rect(880, 340, 160, 90, { fill: P.tint2, r: 8, op: 0.8 }) + rect(680, 400, 120, 70, { fill: P.tint2, r: 8, op: 0.8 });
    s += g(map, null, `clip-path="url(#${clip})"`);
    s += path_('M690 470C730 380 800 440 850 360S960 340 1030 220', { stroke: P.red, sw: 6, dash: '2 14' }) + circ(690, 470, 12, { fill: P.ink, stroke: '#fff', sw: 4 });
    s += shadow(icon('pin', 1000, 150, 64, P.red, '#fff'));
    s += shadow(rect(770, 318, 112, 70, { fill: P.dk, r: 16 })) + icon('truck', 786, 326, 80, P.goldL, P.dk);
    s += shadow(rect(640, 440, 460, 100, { fill: P.dk, r: 16, op: 0.97 }));
    ['PACKED', 'PICKED UP', 'OUT', 'DELIVERED'].forEach((l, i) => {
      const cx = 680 + i * 128;
      s += circ(cx, 480, 12, { fill: i < 3 ? P.gold : 'none', stroke: i < 3 ? undefined : P.soft, sw: 3 }) + (i < 3 ? icon('check', cx - 7, 473, 14, P.ink) : '');
      if (i < 3) s += line(cx + 16, 480, cx + 112, 480, { c: i < 2 ? P.gold : P.mute, sw: 3, dash: i < 2 ? undefined : '3 6' });
      s += mono(cx, 520, l, i < 3 ? '#fff' : P.mute, 11, 'middle');
    });
    return s;
  },

  /* ---- HR & payroll ---- */
  'how-to-choose-hr-payroll-software-sri-lanka': () => {
    let s = card(100, 100, 360, 475, { r: 18 });
    s += mono(128, 142, 'PAYSLIP', P.mute, 13) + pill(364, 124, 68, 24, P.gold, 'MARCH', { c: P.ink, s: 11 });
    s += avatar(158, 204, 26) + skel(198, 192, 140) + skel(198, 212, 90, { c: P.tint });
    [['Basic salary', P.ink, '+'], ['Allowances', P.ink, '+'], ['EPF', P.red, '−'], ['APIT', P.red, '−'], ['ETF', P.mute, '']].forEach(([k, c, sign], i) => {
      const y = 264 + i * 44;
      s += text(128, y + 5, k, { s: 15, c: P.mute }) + rect(330, y - 8, 102, 12, { fill: c, r: 6, op: 0.22 }) + text(330, y + 4, sign, { s: 14, c });
      s += line(128, y + 22, 432, y + 22, { c: P.tint, sw: 1.500 });
    });
    s += rect(128, 486, 304, 64, { fill: P.ink, r: 12 }) + mono(148, 513, 'NET PAY', P.goldL, 12) + text(414, 530, 'Rs 142,800', { s: 22, f: 'sans', w: 800, c: '#fff', a: 'end' });
    // attendance calendar
    s += card(500, 100, 340, 310, { r: 18 });
    s += mono(526, 142, 'ATTENDANCE', P.mute, 13);
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d, i) => (s += mono(542 + i * 42, 172, d, P.mute, 12, 'middle')));
    const r2 = rand(9);
    for (let k = 0; k < 28; k++) {
      const x = 542 + (k % 7) * 42;
      const y = 198 + Math.floor(k / 7) * 48;
      const weekend = k % 7 > 4;
      const v = r2();
      const c = weekend ? P.tint2 : v > 0.86 ? P.red : v > 0.76 ? P.gold : P.green;
      s += circ(x, y + 14, 15, { fill: c, op: weekend ? 0.6 : 1 });
    }
    s += circ(542 + 2 * 42, 198 + 48 + 14, 19, { stroke: P.ink, sw: 3 });
    // fingerprint device
    s += shadow(rect(880, 100, 230, 310, { fill: P.dk3, r: 24, stroke: 'rgba(255,255,255,.14)' }));
    s += rect(900, 122, 190, 80, { fill: P.dk, r: 12 }) + text(995, 160, '08:02', { s: 32, f: 'sans', w: 800, c: P.goldL, a: 'middle' }) + mono(995, 186, 'CHECKED IN', P.soft, 12, 'middle');
    s += circ(995, 296, 62, { fill: P.dk, stroke: P.red, sw: 3 }) + icon('fingerprint', 955, 256, 80, P.paper);
    s += circ(995, 296, 76, { stroke: P.red, sw: 2, dash: '3 9', op: 0.7 });
    // leave request
    s += card(500, 436, 610, 139, { r: 18, fill: P.dk3, stroke: 'rgba(255,255,255,.14)' });
    s += avatar(552, 506, 28, { bg: P.dk, fg: P.soft }) + text(600, 498, 'Leave request', { s: 20, f: 'sans', w: 700, c: '#fff' }) + mono(600, 524, '2 DAYS · ANNUAL LEAVE', P.soft, 13);
    s += pill(850, 478, 110, 44, P.green, 'APPROVE', { s: 13 }) + pill(974, 478, 100, 44, 'none', 'DECLINE', { c: P.soft, s: 13, stroke: P.mute });
    return s;
  },

  /* ---- POS ---- */
  'how-to-choose-a-pos-system-sri-lanka': () => {
    let s = shadow(rect(90, 96, 700, 440, { fill: P.dk3, r: 26, stroke: 'rgba(255,255,255,.16)', sw: 2 }));
    s += rect(112, 118, 656, 396, { fill: P.paper, r: 12 });
    s += rect(112, 118, 656, 44, { fill: P.dk, r: 12 }) + rect(112, 150, 656, 12, { fill: P.dk }) + mono(132, 146, 'COUNTER 1', P.goldL, 13) + mono(748, 146, 'OPEN', P.green, 13, 'end');
    const tiles = [P.red, P.gold, P.ink, P.goldL, P.redD, P.mute, P.gold, P.red, P.ink, P.goldL, P.mute, P.redD];
    tiles.forEach((c, i) => {
      const x = 130 + (i % 4) * 106;
      const y = 182 + Math.floor(i / 4) * 106;
      s += rect(x, y, 94, 94, { fill: '#fff', r: 12, stroke: P.tint2 }) + rect(x + 12, y + 12, 70, 44, { fill: c, r: 8, op: 0.9 }) + skel(x + 12, y + 68, 54) + skel(x + 12, y + 82, 34, { c: P.tint, h: 6 });
    });
    s += rect(566, 176, 190, 326, { fill: '#fff', r: 12, stroke: P.tint2 });
    [0, 1, 2].forEach((i) => (s += skel(580, 198 + i * 34, 100, { c: P.tint2 }) + text(742, 207 + i * 34, 'x' + (i + 1), { s: 14, c: P.mute, a: 'end' })));
    s += line(580, 306, 742, 306, { c: P.tint2, sw: 2, dash: '3 6' }) + text(580, 340, 'Total', { s: 15, c: P.mute }) + text(742, 342, '3,850', { s: 24, f: 'sans', w: 800, a: 'end' });
    s += rect(580, 366, 162, 48, { fill: P.red, r: 12 }) + text(661, 397, 'CHARGE', { s: 16, c: '#fff', a: 'middle', ls: 1.500 });
    s += rect(580, 424, 76, 62, { fill: P.tint, r: 10 }) + icon('coin', 596, 438, 36, P.gold) + rect(666, 424, 76, 62, { fill: P.tint, r: 10 }) + icon('card', 679, 442, 50, P.ink, P.paper);
    // receipt
    const rx = 850;
    const zig = Array.from({ length: 12 }, (_, i) => `${rx + i * 20 + 10},${i % 2 ? 540 : 556}`).join(' ');
    s += shadow(poly(`${rx},120 ${rx + 240},120 ${rx + 240},548 ${zig} ${rx},548`, { fill: '#fff' }));
    s += text(rx + 120, 164, 'RECEIPT', { s: 16, c: P.ink, a: 'middle', ls: 3 }) + line(rx + 20, 184, rx + 220, 184, { c: P.tint2, sw: 2, dash: '4 5' });
    [0, 1, 2, 3].forEach((i) => (s += skel(rx + 24, 208 + i * 34, 90 + (i % 2) * 20, { c: P.tint2 }) + skel(rx + 170, 208 + i * 34, 46, { c: P.tint })));
    s += line(rx + 20, 352, rx + 220, 352, { c: P.tint2, sw: 2, dash: '4 5' }) + text(rx + 24, 388, 'TOTAL', { s: 15, c: P.mute }) + text(rx + 216, 390, '3,850', { s: 24, f: 'sans', w: 800, a: 'end' });
    s += barcode(rx + 30, 420, 180, 62, P.ink, 21) + mono(rx + 120, 506, '0 4821 7730', P.mute, 12, 'middle');
    // scanner beam
    s += line(796, 330, 836, 330, { c: P.red, sw: 4 }) + poly('826,300 826,360 856,330', { fill: P.red, op: 0.25 });
    return s;
  },

  /* ---- Choose a web design company ---- */
  'how-to-choose-a-web-design-company-in-sri-lanka': () => {
    let s = '';
    const wires = [
      { x: 80, dim: true },
      { x: 430, dim: false },
      { x: 780, dim: true },
    ];
    wires.forEach(({ x, dim }, i) => {
      const y = dim ? 150 : 112;
      const w = 340;
      const h = dim ? 270 : 300;
      s += win(x, y, w, h, { dark: dim });
      const c1 = dim ? P.dk3 : P.tint;
      const c2 = dim ? '#463f3f' : P.tint2;
      s += rect(x + 22, y + 56, w - 44, h * 0.34, { fill: dim ? P.dk3 : P.red, r: 10 });
      if (!dim) s += circ(x + w - 70, y + 90, 16, { fill: P.goldL }) + poly(`${x + 22},${y + 56 + h * 0.34} ${x + 110},${y + 108} ${x + 170},${y + 140} ${x + 230},${y + 100} ${x + w - 22},${y + 56 + h * 0.34}`, { fill: P.redD, op: 0.7 });
      [0, 1, 2].forEach((k) => (s += rect(x + 22 + k * 100, y + 70 + h * 0.34 + 14, 92, h * 0.22, { fill: c1, r: 8 })));
      s += skel(x + 22, y + h - 32, 140, { c: c2 });
    });
    // ratings under each
    [[80, 3, false], [430, 5, true], [780, 3, false]].forEach(([x, n, hot]) => {
      const y = hot ? 440 : 440;
      s += shadow(rect(x, y, 340, hot ? 118 : 104, { fill: hot ? P.paper : P.dk3, r: 16, stroke: hot ? P.gold : 'rgba(255,255,255,.14)', sw: hot ? 3 : 1.500 }));
      for (let k = 0; k < 5; k++) s += icon('star', x + 26 + k * 34, y + 20, 26, k < n ? (hot ? P.gold : P.soft) : hot ? P.tint2 : '#4a4343');
      s += skel(x + 26, y + 62, 180, { c: hot ? P.tint2 : '#4a4343' }) + skel(x + 26, y + 80, 120, { c: hot ? P.tint : '#3a3333' });
      if (hot) s += pill(x + 220, y + 60, 94, 30, P.red, 'SHORTLIST', { s: 11 });
    });
    s += shadow(badge(608, 92, 32, P.green, 'check', '#fff'));
    s += shadow(g(circ(0, 0, 38, { fill: '#fff', op: 0.16 }) + circ(0, 0, 38, { stroke: P.goldL, sw: 7 }) + line(28, 28, 62, 62, { c: P.goldL, sw: 11 }), 'translate(700 318)'));
    return s;
  },

  /* ---- Company website cost ---- */
  'company-website-cost-in-sri-lanka-2026': () => {
    let s = win(80, 118, 560, 430);
    s += rect(106, 168, 110, 14, { fill: P.ink, r: 7 });
    [0, 1, 2, 3].forEach((i) => (s += rect(390 + i * 56, 171, 44, 8, { fill: P.tint2, r: 4 })));
    s += rect(106, 200, 508, 150, { fill: P.dk, r: 10 }) + rect(132, 228, 220, 20, { fill: '#fff', r: 10 }) + skel(132, 262, 280, { c: P.soft, op: 0.6 }) + skel(132, 280, 230, { c: P.soft, op: 0.6 }) + rect(132, 308, 110, 24, { fill: P.red, r: 12 });
    s += circ(520, 275, 52, { fill: P.gold, op: 0.9 }) + icon('building', 0, 0, 0, '#000');
    [0, 1, 2].forEach((i) => (s += rect(106 + i * 172, 366, 160, 150, { fill: '#fff', r: 10, stroke: P.tint2 }) + circ(136 + i * 172, 404, 16, { fill: [P.red, P.gold, P.ink][i] }) + skel(124 + i * 172, 438, 110) + skel(124 + i * 172, 458, 84, { c: P.tint }) + skel(124 + i * 172, 476, 100, { c: P.tint })));
    // quote card
    s += card(690, 98, 400, 470, { r: 20 });
    s += mono(720, 142, 'QUOTATION', P.mute, 13) + pill(980, 124, 80, 26, P.red, 'LKR', { s: 12 });
    [['Design', 70], ['Pages', 100], ['Content', 56], ['Hosting', 40]].forEach(([k, w], i) => {
      const y = 176 + i * 64;
      s += rect(720, y, 340, 52, { fill: '#fff', r: 10, stroke: P.tint2 }) + text(738, y + 32, k, { s: 17, f: 'sans', w: 700 });
      s += rect(1060 - 18 - w * 1.5, y + 21, w * 1.5, 10, { fill: i === 1 ? P.gold : P.tint2, r: 5 });
    });
    s += rect(720, 440, 340, 100, { fill: P.ink, r: 14 }) + mono(742, 474, 'TOTAL', P.goldL, 13) + text(1040, 520, 'Rs 80,000', { s: 36, f: 'sans', w: 800, c: '#fff', a: 'end' });
    // tag
    s += shadow(g(path_('M0 40L60 0H190a18 18 0 0 1 18 18v44a18 18 0 0 1-18 18H60Z', { fill: P.gold }) + circ(56, 40, 9, { fill: P.dk }) + text(130, 54, 'Rs', { s: 36, f: 'sans', w: 800, c: P.ink, a: 'middle' }), 'translate(560 440) rotate(-12)'));
    return s;
  },

  /* ---- E-commerce website cost ---- */
  'ecommerce-website-cost-in-sri-lanka-2026-nawora-answer-hub': () => {
    let s = win(80, 108, 640, 460);
    s += rect(106, 158, 100, 14, { fill: P.ink, r: 7 }) + shadow(rect(556, 150, 140, 30, { fill: '#fff', r: 15 })) + icon('cart', 640, 156, 18, P.ink) + circ(662, 154, 9, { fill: P.red }) + text(662, 158, '3', { s: 11, c: '#fff', a: 'middle' });
    s += rect(106, 194, 588, 70, { fill: P.red, r: 10 }) + rect(128, 214, 160, 14, { fill: '#fff', r: 7 }) + skel(128, 238, 100, { c: '#fff', op: 0.6 }) + pill(560, 218, 110, 24, P.gold, 'SALE', { c: P.ink, s: 12 });
    const prod = [P.gold, P.ink, P.red, P.goldL, P.mute, P.redD];
    prod.forEach((c, i) => {
      const x = 106 + (i % 3) * 200;
      const y = 280 + Math.floor(i / 3) * 142;
      s += rect(x, y, 188, 130, { fill: '#fff', r: 10, stroke: P.tint2 }) + rect(x + 10, y + 10, 168, 70, { fill: P.tint, r: 8 }) + (i % 2 ? circ(x + 94, y + 45, 26, { fill: c }) : rect(x + 68, y + 20, 52, 50, { fill: c, r: 10 }));
      s += skel(x + 12, y + 92, 90) + text(x + 176, y + 118, 'Rs ' + [1990, 4500, 2750, 890, 3200, 1250][i], { s: 13, c: P.ink, a: 'end' });
    });
    // cost breakdown
    s += card(760, 128, 340, 420, { r: 20 });
    s += mono(788, 172, 'WHERE THE BUDGET GOES', P.mute, 13);
    const segs = [['Design', 0.28, P.red], ['Build', 0.34, P.ink], ['Payments', 0.14, P.gold], ['Hosting', 0.12, P.goldL], ['Care', 0.12, P.mute]];
    let x0 = 788;
    segs.forEach(([, f, c]) => {
      const w = f * 284;
      s += rect(x0, 192, w - 3, 38, { fill: c, r: 7 });
      x0 += w;
    });
    segs.forEach(([k, f, c], i) => {
      const y = 262 + i * 56;
      s += circ(798, y + 14, 8, { fill: c }) + text(818, y + 20, k, { s: 17, f: 'sans', w: 700 }) + text(1070, y + 20, Math.round(f * 100) + '%', { s: 17, c: P.mute, a: 'end' });
      s += rect(818, y + 32, 252, 6, { fill: P.tint, r: 3 }) + rect(818, y + 32, 252 * f * 2.4, 6, { fill: c, r: 3 });
    });
    s += shadow(g(path_('M0 34L52 0H160a16 16 0 0 1 16 16v36a16 16 0 0 1-16 16H52Z', { fill: P.gold }) + circ(48, 34, 8, { fill: P.dk }) + text(110, 46, 'Rs', { s: 30, f: 'sans', w: 800, a: 'middle' }), 'translate(968 530) rotate(-10)'));
    return s;
  },

  /* ---- What is a CRM ---- */
  'what-is-a-crm-for-sri-lankan-businesses': () => {
    let s = win(80, 100, 1040, 480);
    s += rect(80, 134, 270, 446, { fill: P.tint });
    s += rect(100, 152, 230, 36, { fill: '#fff', r: 18 }) + icon('search', 112, 161, 18, P.mute) + skel(142, 166, 90, { c: P.tint2 });
    [0, 1, 2, 3, 4].forEach((i) => {
      const y = 204 + i * 70;
      s += rect(96, y, 238, 62, { fill: i === 1 ? '#fff' : 'none', r: 12, stroke: i === 1 ? P.red : undefined, sw: 2.500 });
      s += avatar(130, y + 31, 20, { bg: [P.red, P.gold, P.ink, P.mute, P.goldL][i], fg: '#fff' }) + skel(164, y + 16, 100, { c: P.tint2 }) + skel(164, y + 36, 64, { c: P.tint2, op: 0.7 });
    });
    // contact
    s += avatar(440, 216, 38, { bg: P.gold, fg: P.ink }) + text(496, 214, 'Nimali Perera', { s: 26, f: 'sans', w: 800 }) + mono(496, 242, 'KANDY · CUSTOMER SINCE 2025', P.mute, 13);
    ['HOT LEAD', 'QUOTE SENT', 'WHATSAPP'].forEach((t, i) => (s += pill(496 + i * 92, 258, 84, 26, i === 0 ? P.red : i === 1 ? P.gold : P.dk, t, { c: i === 1 ? P.ink : '#fff', s: 10 })));
    s += line(384, 316, 384, 540, { c: P.tint2, sw: 3 });
    [['chat', 'WhatsApp enquiry', 'Mon 9:12', P.green], ['phone', 'Follow-up call', 'Tue 2:30', P.gold], ['doc', 'Quotation sent', 'Wed 11:05', P.red], ['mail', 'Email reminder', 'Fri 8:00', P.ink]].forEach(([ic, t, tm, c], i) => {
      const y = 322 + i * 56;
      s += circ(384, y + 18, 18, { fill: c }) + icon(ic, 374, y + 8, 20, '#fff', c === P.gold ? P.ink : c);
      s += rect(418, y, 330, 42, { fill: '#fff', r: 10, stroke: P.tint2 }) + text(436, y + 27, t, { s: 16, f: 'sans', w: 700 }) + mono(732, y + 26, tm, P.mute, 12, 'end');
    });
    // pipeline
    s += rect(790, 150, 304, 410, { fill: '#fff', r: 14, stroke: P.tint2 });
    s += mono(814, 184, 'PIPELINE', P.mute, 13);
    [['New', 1, P.mute], ['Contacted', 0.78, P.goldL], ['Quoted', 0.56, P.gold], ['Won', 0.34, P.green]].forEach(([k, f, c], i) => {
      const y = 208 + i * 84;
      const w = 256 * f;
      s += rect(814 + (256 - w) / 2, y, w, 56, { fill: c, r: 12 }) + text(942, y + 35, k, { s: 17, f: 'sans', w: 800, c: c === P.mute || c === P.green ? '#fff' : P.ink, a: 'middle' });
    });
    s += text(814, 540, '24 leads this week', { s: 14, c: P.mute });
    return s;
  },

  /* ---- What is an ERP ---- */
  'what-is-an-erp-system': () => {
    let s = '';
    const cx = 600;
    const cy = 337;
    const mods = [
      ['box', 'INVENTORY', P.gold],
      ['coin', 'FINANCE', P.goldL],
      ['cart', 'SALES', P.red],
      ['gear', 'PRODUCTION', P.soft],
      ['people', 'HR & PAYROLL', P.paper],
      ['truck', 'PURCHASING', P.gold],
    ];
    const pos = [[-380, -128], [0, -226], [380, -128], [-380, 128], [0, 226], [380, 128]];
    mods.forEach(([ic, label, c], i) => {
      const [dx, dy] = pos[i];
      s += line(cx, cy, cx + dx, cy + dy, { c: P.goldL, sw: 2.500, dash: '3 8', op: 0.8 });
    });
    s += circ(cx, cy, 150, { stroke: P.gold, sw: 1.500, dash: '2 9', op: 0.6 });
    s += shadow(circ(cx, cy, 108, { fill: P.red }));
    s += circ(cx, cy, 108, { stroke: '#fff', sw: 2, op: 0.25 });
    // halftone N mark inside the hub
    const N = [
      [1, 0, 0, 0, 0, 0, 1], [1, 1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 0, 0, 1], [1, 0, 0, 1, 0, 0, 1], [1, 0, 0, 0, 1, 0, 1], [1, 0, 0, 0, 0, 1, 1], [1, 0, 0, 0, 0, 0, 1],
    ];
    N.forEach((row, r) => row.forEach((v, c) => (s += circ(cx - 66 + c * 22, cy - 80 + r * 22 + 2, v ? 7.500 : 2.200, { fill: v ? '#fff' : '#fff', op: v ? 1 : 0.28 }))));
    s += circ(cx + 66, cy - 78, 7.500, { fill: P.goldL });
    s += mono(cx, cy + 102, '', '#fff');
    mods.forEach(([ic, label, c], i) => {
      const [dx, dy] = pos[i];
      const x = cx + dx - 112;
      const y = cy + dy - 52;
      s += shadow(rect(x, y, 224, 104, { fill: P.paper, r: 18 }));
      s += rect(x + 18, y + 22, 60, 60, { fill: P.dk, r: 14 }) + icon(ic, x + 30, y + 34, 36, c, P.dk);
      s += mono(x + 92, y + 48, label, P.ink, 13) + skel(x + 92, y + 62, 90, { c: P.tint2 }) + skel(x + 92, y + 78, 56, { c: P.tint });
    });
    return s;
  },

  /* ---- Membership management ---- */
  'what-is-a-membership-management-system': () => {
    let s = '';
    s += shadow(g(rect(0, 0, 400, 240, { fill: P.dk3, r: 20, stroke: 'rgba(255,255,255,.14)' }), 'translate(120 130) rotate(-9 200 120)'));
    s += shadow(g(
      rect(0, 0, 420, 250, { fill: P.paper, r: 22 }) +
        path_('M0 22a22 22 0 0 1 22-22h376a22 22 0 0 1 22 22v52H0Z', { fill: P.red }) +
        mono(28, 46, 'ANNUAL MEMBER', '#fff', 15) + circ(380, 38, 14, { fill: P.goldL }) + circ(362, 38, 14, { fill: '#fff', op: 0.7 }) +
        avatar(80, 150, 40, { bg: P.tint, fg: P.mute }) + skel(144, 124, 190, { h: 12, c: P.ink }) + skel(144, 150, 130, { h: 9, c: P.tint2 }) +
        pill(144, 172, 82, 26, P.green, 'ACTIVE', { s: 11 }) + mono(240, 190, 'EXPIRES 12/2027', P.mute, 12) +
        barcode(28, 214, 364, 18, P.ink, 17),
      'translate(150 190) rotate(-2 210 125)'
    ));
    // registrations list
    s += card(660, 98, 440, 480, { r: 20 });
    s += mono(690, 142, 'REGISTRATIONS', P.mute, 13) + pill(1000, 124, 70, 26, P.gold, 'NEW 12', { c: P.ink, s: 11 });
    [['Active', P.green], ['Renewal due', P.gold], ['Active', P.green], ['Pending', P.mute], ['Active', P.green]].forEach(([st, c], i) => {
      const y = 170 + i * 70;
      s += rect(690, y, 380, 58, { fill: '#fff', r: 12, stroke: P.tint2 }) + avatar(724, y + 29, 18, { bg: [P.red, P.gold, P.ink, P.mute, P.goldL][i], fg: '#fff' }) + skel(756, y + 17, 120) + skel(756, y + 35, 76, { c: P.tint });
      s += pill(940, y + 16, 116, 26, c, st.toUpperCase(), { c: c === P.gold ? P.ink : '#fff', s: 11 });
    });
    s += shadow(badge(640, 470, 50, P.red, 'refresh', '#fff')) + mono(640, 548, 'RENEWALS', P.goldL, 13, 'middle');
    s += shadow(g(
      path_('M0 0h160a10 10 0 0 1 10 10v28a10 10 0 0 0 0 20v28a10 10 0 0 1-10 10H0a10 10 0 0 1-10-10V58a10 10 0 0 0 0-20V10A10 10 0 0 1 0 0Z', { fill: P.gold }) +
        mono(85, 38, 'EVENT TICKET', P.ink, 13, 'middle') + barcode(24, 52, 122, 24, P.ink, 4),
      'translate(480 500) rotate(6)'
    ));
    return s;
  },

  /* ---- WhatsApp CRM ---- */
  'whatsapp-crm-in-sri-lanka': () => {
    let s = '';
    s += shadow(rect(120, 70, 300, 540, { fill: P.dk, r: 44, stroke: 'rgba(255,255,255,.22)', sw: 3 }));
    s += rect(136, 90, 268, 500, { fill: '#EAE2D6', r: 32 });
    s += path_('M136 122a32 32 0 0 1 32-32h204a32 32 0 0 1 32 32v34H136Z', { fill: '#1F5C47' });
    s += avatar(176, 124, 20, { bg: P.paper, fg: P.mute }) + skel(206, 112, 100, { c: '#fff' }) + skel(206, 132, 60, { c: '#fff', op: 0.6 });
    const bubble = (x, y, w, h, fill, out, lines) =>
      rect(x, y, w, h, { fill, r: 16 }) + path_(out ? `M${x + w - 4} ${y + h - 16}l14 16h-22Z` : `M${x + 4} ${y + h - 16}l-14 16h22Z`, { fill }) + lines.map(([lx, lw, ly]) => skel(x + lx, y + ly, lw, { c: out ? '#fff' : P.tint2, op: out ? 0.8 : 1, h: 7 })).join('');
    s += bubble(152, 176, 190, 62, '#fff', false, [[16, 150, 18], [16, 100, 36]]);
    s += bubble(214, 256, 174, 62, '#2E7D5B', true, [[16, 134, 18], [16, 90, 36]]);
    s += bubble(152, 338, 150, 48, '#fff', false, [[16, 110, 20]]);
    s += bubble(196, 404, 192, 78, '#2E7D5B', true, [[16, 150, 18], [16, 120, 36], [16, 70, 54]]);
    s += rect(150, 520, 200, 40, { fill: '#fff', r: 20 }) + circ(374, 540, 20, { fill: '#2E7D5B' }) + icon('chat', 364, 530, 20, '#fff');
    // sync
    s += line(436, 337, 520, 337, { c: P.goldL, sw: 3, dash: '4 7' }) + shadow(badge(478, 337, 28, P.dk, 'bolt', P.goldL)) + line(536, 337, 560, 337, { c: P.goldL, sw: 3 }) + arrow(540, 337, 566, 337, P.goldL, 3);
    // CRM panel
    s += card(580, 110, 530, 460, { r: 20 });
    s += mono(610, 154, 'LEAD · FROM WHATSAPP', P.mute, 13) + pill(986, 134, 90, 26, P.red, 'HOT', { s: 12 });
    s += avatar(646, 222, 32, { bg: P.gold, fg: P.ink }) + text(696, 220, 'Nimali Perera', { s: 24, f: 'sans', w: 800 }) + mono(696, 246, '+94 77 123 4567', P.mute, 14);
    s += line(610, 282, 1080, 282, { c: P.tint2, sw: 2 });
    ['Quote requested', 'Follow up Friday', 'Kandy'].forEach((t, i) => (s += pill(610 + [0, 164, 342][i], 298, [150, 166, 86][i], 30, [P.gold, P.dk, P.tint2][i], t.toUpperCase(), { c: i === 1 ? '#fff' : P.ink, s: 10 })));
    s += rect(610, 350, 470, 78, { fill: '#fff', r: 12, stroke: P.tint2 }) + icon('bell', 628, 368, 40, P.red) + text(682, 384, 'Reminder · Fri 10:00 AM', { s: 17, f: 'sans', w: 700 }) + skel(682, 398, 200, { c: P.tint2 });
    s += mono(610, 466, 'ASSIGNED TO', P.mute, 12);
    [0, 1, 2].forEach((i) => (s += avatar(624 + i * 34, 498, 18, { bg: [P.red, P.ink, P.gold][i], fg: '#fff' }) + circ(624 + i * 34, 498, 18, { stroke: P.paper, sw: 3 })));
    s += rect(870, 476, 210, 46, { fill: P.red, r: 12 }) + text(975, 506, 'Send quotation', { s: 16, f: 'sans', w: 800, c: '#fff', a: 'middle' });
    return s;
  },
};

// 'building' icon used by the company-website scene (tiny helper kept out of the main set)
ICONS.building = (c) => rect(8, 6, 32, 38, { fill: c, r: 3 }) + [0, 1, 2].map((r) => [0, 1].map((k) => rect(15 + k * 12, 12 + r * 10, 6, 6, { fill: '#fff' })).join('')).join('');

/* ----------------------------------------------------------------- pipeline */
const CORNER_FOR = [
  'tr', 'bl', 'tr', 'br', 'tl', 'bl', 'tr', 'br', 'tl', 'tr', 'bl', 'tr', 'tl', 'br', 'tr', 'bl', 'tl', 'tr',
];

const slugs = Object.keys(SCENES);

function svgFor(slug) {
  uid = 0;
  const corner = CORNER_FOR[slugs.indexOf(slug) % CORNER_FOR.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${background(corner)}${SCENES[slug]()}</svg>`;
}

const fontFiles = [path.join(FONT_DIR, 'Archivo-Variable.ttf'), path.join(FONT_DIR, 'IBMPlexMono-Medium.ttf')];

async function render(slug) {
  const svg = svgFor(slug);
  const png = new Resvg(svg, {
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'IBM Plex Mono' },
    fitTo: { mode: 'width', value: W },
  }).render().asPng();
  fs.mkdirSync(OUT, { recursive: true });
  const base = sharp(png);
  for (const [suffix, width] of [['', 1200], ['-768', 768], ['-400', 400]]) {
    await base.clone().resize(width).webp({ quality: 84, effort: 5 }).toFile(path.join(OUT, `${slug}${suffix}.webp`));
  }
  return png;
}

async function main() {
  const args = process.argv.slice(2);
  const sheet = args.find((a) => a.startsWith('--sheet='))?.slice(8);
  const want = args.filter((a) => !a.startsWith('--'));
  const todo = want.length ? want : slugs;
  const unknown = todo.filter((s) => !SCENES[s]);
  if (unknown.length) throw new Error('No scene for: ' + unknown.join(', '));
  const pngs = [];
  for (const slug of todo) {
    pngs.push([slug, await render(slug)]);
    console.log('  ' + slug);
  }
  if (sheet) {
    const tw = 480;
    const th = 270;
    const cols = 3;
    const rows = Math.ceil(pngs.length / cols);
    const comps = [];
    for (let i = 0; i < pngs.length; i++)
      comps.push({ input: await sharp(pngs[i][1]).resize(tw, th).toBuffer(), left: (i % cols) * tw, top: Math.floor(i / cols) * th });
    await sharp({ create: { width: tw * cols, height: th * rows, channels: 3, background: '#fff' } }).composite(comps).png().toFile(sheet);
    console.log('Contact sheet: ' + sheet);
  }
  console.log(`Wrote ${todo.length} thumbnails to ${OUT}/`);
}

await main();
