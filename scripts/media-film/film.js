// The film: one render(t) for every moment, so any frame can be drawn on its own.
import { filters, el, rnd } from './engine.js';
import { layer, ID } from './worlds.js';
import { SCENES } from './scenes.js';
import { LATE } from './scenes2.js';
const film = await (await fetch('film.json')).json(), words = await (await fetch('.build/words.json')).json();
await Promise.all([document.fonts.load('640 100px Archivo'), document.fonts.load('800 100px Archivo'), document.fonts.load('500 30px Geist'), document.fonts.load('600 30px Geist')]);
document.body.append(el(filters()));
const $ = (i) => document.getElementById(i), bg = layer($('bg')), wipe = layer($('wipe'));
const ctx = { at: film.at, w: (...ids) => ids.flatMap((id) => words[id].words.map((s) => film.at[id] + s)) };
const scenes = [...SCENES, ...LATE].map((s) => { const root = el('<div class="scene"></div>', $('stage')); return { ...s, root, draw: s.build(root, ctx) }; });
await Promise.all([...document.images].map((i) => i.decode().catch(() => { throw new Error('missing picture ' + i.src); })));
{ // film grain: hides banding in the gradients
	const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256), r = rnd(5);
	for (let i = 0; i < 65536; i++) { const v = r() > .5 ? 255 : 0; d.data.set([v, v, v, r() * 15], i * 4); }
	g.putImageData(d, 0, 0); $('grain').style.backgroundImage = `url(${c.toDataURL()})`;
}
const WIPE = .44, W = film.worlds;
function world(t) { let i = 0; while (i + 1 < W.length && t >= W[i + 1][0] - 1e-6) i++; return i; }
window.film = film;
window.render = (t) => {
	const i = world(t), cur = ID[W[i][1]], next = W[i + 1], s = scenes.find((x) => t >= x.a - 1e-6 && t < x.b - 1e-6) ?? scenes.at(-1);
	const look = s.look?.(t) ?? {};
	const fl = W[i][2] === 'flood' ? (t - W[i][0]) / .8 : 1;
	bg({ T: t, ...look, ...(fl < 1 ? { mode: 2, A: ID[W[i - 1][1]], B: cur, P: fl, C: [540, 1430] } : { mode: 0, A: cur }) });
	const w = next && next[2] !== 'flood' ? (t - next[0] + WIPE) / WIPE : 0;
	if (w > 0) { const n = scenes.find((x) => next[0] >= x.a - 1e-6 && next[0] < x.b - 1e-6); $('wipe').style.display = 'block'; wipe({ T: t, ...(n.look?.(next[0]) ?? {}), mode: 1, B: ID[next[1]], P: w, C: s.from ?? [540, 1000] }); } else $('wipe').style.display = 'none';
	for (const x of scenes) { const on = x === s; if (x.on !== on) { x.root.style.display = on ? 'block' : 'none'; x.on = on; } }
	s.draw(t);
	$('grain').style.backgroundPosition = `${(t * 7919) % 256 | 0}px ${(t * 6271) % 256 | 0}px`;
};
render(0); window.ready = true;
