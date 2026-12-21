/**
 * The hero's score, generated live with the Web Audio API: nothing is
 * downloaded. thread-hero.ts loads it only when the visitor turns sound on.
 *
 * Notes are scheduled ahead of time on a fixed 84 bpm grid, so the music
 * never depends on the frame rate. Each chapter of the story is a mix of
 * parts (pad, bass, heartbeat, plucks, bells, drums, a press, a choir) that
 * fade in and out on the beat.
 *
 * Fast scrolling cannot make it stutter. A chapter change waits for the next
 * beat, and only the latest one counts, however many chapters were scrolled
 * past. No pitch ever slides, and no resonant filter sweeps with the scroll.
 * The rush of scrolling is a layer of air whose level follows the camera's
 * speed, updated at most 20 times a second. Whooshes are rate limited, and a
 * compressor and a limiter keep the sum in range. If the page stalls, the
 * notes it missed are skipped rather than played late, all at once.
 */

export type ScoreCue = 'ignite' | 'portal' | 'formed' | 'unformed' | 'pop';

export interface Score {
	/** The story's beat (index into BEATS), applied on the next beat. */
	chapter(i: number): void;
	/** Camera speed in world units per second; call as often as you like. */
	move(speed: number): void;
	/** The build-up before the finale's hit, 0..1. */
	tension(k: number): void;
	cue(c: ScoreCue): void;
	/** Musical time in beats, as heard. */
	beats(): number;
	readonly playing: boolean;
	setOn(on: boolean): void;
	/** Fades out while the hero is off screen, and back in. */
	duck(): void;
	resume(): void;
	/** Schedules what is due; called by the score's own timer unless created with manual: true. */
	pump(): void;
}

const BPM = 84;
const BEAT = 60 / BPM;
const STEP = BEAT / 4; // a sixteenth note
const LOOKAHEAD = 0.16;
const MASTER = 0.82;

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* harmony --------------------------------------------------------------------- */

interface Chord { root: number; pad: number[] }
const Am: Chord = { root: 45, pad: [57, 60, 64, 71] }; // A C E B
const F: Chord = { root: 41, pad: [53, 57, 60, 64] }; // F A C E
const Cc: Chord = { root: 48, pad: [55, 60, 62, 64] }; // G C D E
const G: Chord = { root: 43, pad: [55, 59, 62, 69] }; // G B D A
const Dm: Chord = { root: 50, pad: [53, 57, 62, 64] }; // F A D E
const E7: Chord = { root: 40, pad: [56, 59, 62, 64] }; // G# B D E
const Em: Chord = { root: 40, pad: [55, 59, 62, 64] }; // G B D E
const Esus: Chord = { root: 40, pad: [57, 59, 64, 71] }; // A B E B
const A: Chord = { root: 45, pad: [57, 61, 64, 71] }; // A C# E B
const D: Chord = { root: 50, pad: [54, 57, 62, 66] }; // F# A D F#

/** One progression per chapter, a chord a bar: intro, idea, design, build, grow, run, decide, proof, print, finale. */
const PROG: Chord[][] = [
	[Am],
	[Am, F],
	[Am, F, Cc, G],
	[Am, F, Cc, G],
	[F, G, Am, Cc],
	[Am, F, Cc, G],
	[Dm, Am, E7, Am],
	[F, G, Em, Am],
	[Am, F, Cc, G],
	[F, G, Esus, E7],
];
/** Once the mark has formed: home, in A major. */
const FORMED: Chord[] = [A, D, A, A];

/* the mix --------------------------------------------------------------------- */

const PARTS = ['pad', 'sub', 'heart', 'kick', 'hat', 'clap', 'pluck', 'bell', 'tick', 'press', 'choir'] as const;
type Part = (typeof PARTS)[number];
const LEVEL: Record<Part, number> = { pad: 0.5, sub: 0.5, heart: 0.95, kick: 0.62, hat: 0.16, clap: 0.3, pluck: 0.3, bell: 0.2, tick: 0.1, press: 0.42, choir: 0.24 };
const VERB: Record<Part, number> = { pad: 0.3, sub: 0, heart: 0.12, kick: 0.04, hat: 0.08, clap: 0.32, pluck: 0.28, bell: 0.7, tick: 0.2, press: 0.18, choir: 0.6 };
const ECHO: Partial<Record<Part, number>> = { pluck: 0.32, bell: 0.22, tick: 0.18 };

/** Each chapter's mix, in PARTS order. */
const MIX: number[][] = [
	/* intro  */ [0.75, 0.55, 1, 0, 0, 0, 0, 0.35, 0, 0, 0],
	/* idea   */ [0.85, 0.7, 0.55, 0, 0, 0, 0.75, 0.45, 0, 0, 0],
	/* design */ [0.9, 0.7, 0, 0, 0.35, 0, 0.9, 0.85, 0, 0, 0],
	/* build  */ [0.8, 0.9, 0, 0.7, 0.75, 0, 0.6, 0.3, 0.85, 0, 0],
	/* grow   */ [0.8, 1, 0, 1, 0.9, 0.9, 0.95, 0.6, 0, 0, 0],
	/* run    */ [0.8, 1, 0, 0.9, 0.8, 0.6, 0.7, 0.3, 0.6, 0, 0],
	/* decide */ [0.9, 0.9, 0.55, 0.5, 0.45, 0, 0.5, 0.2, 0.4, 0, 0],
	/* proof  */ [0.8, 0.8, 0, 0.6, 0.5, 0.3, 0.45, 0.7, 0, 0, 1],
	/* print  */ [0.8, 0.9, 0, 0.7, 0.6, 0, 0.5, 0.3, 0, 1, 0],
	/* finale */ [1, 0.8, 0.6, 0, 0, 0, 0.35, 0.6, 0, 0, 0.7],
];
const FORMED_MIX = [1, 1, 0, 0.55, 0.4, 0, 0.8, 1, 0, 0, 0.9];
/** How open the pad sounds in each chapter (lowpass, Hz). */
const BRIGHT = [700, 900, 1300, 1500, 2300, 1800, 1100, 1700, 1500, 1900];

export function createScore(ac: BaseAudioContext, opts: { manual?: boolean } = {}): Score {
	const now = () => ac.currentTime;

	/* the chain: parts → mix → compressor → limiter → master, with reverb and echo sends */
	const mix = ac.createGain();
	const comp = ac.createDynamicsCompressor();
	comp.threshold.value = -20;
	comp.knee.value = 8;
	comp.ratio.value = 3.5;
	comp.attack.value = 0.004;
	comp.release.value = 0.22;
	const limit = ac.createDynamicsCompressor();
	limit.threshold.value = -4;
	limit.knee.value = 0;
	limit.ratio.value = 20;
	limit.attack.value = 0.001;
	limit.release.value = 0.08;
	const master = ac.createGain();
	master.gain.value = 0;
	mix.connect(comp).connect(limit).connect(master).connect(ac.destination);

	const verb = ac.createConvolver();
	verb.buffer = impulse(3.4);
	const verbIn = ac.createGain();
	const verbOut = ac.createGain();
	verbOut.gain.value = 0.42;
	verbIn.connect(verb).connect(verbOut).connect(mix);

	const echoIn = ac.createGain();
	const echo = ac.createDelay(2);
	echo.delayTime.value = BEAT * 0.75;
	const echoFb = ac.createGain();
	echoFb.gain.value = 0.32;
	const echoTone = ac.createBiquadFilter();
	echoTone.type = 'lowpass';
	echoTone.frequency.value = 2600;
	const echoOut = ac.createGain();
	echoOut.gain.value = 0.24;
	echoIn.connect(echo).connect(echoTone).connect(echoFb).connect(echo);
	echoTone.connect(echoOut).connect(mix);
	echoOut.connect(verbIn);

	const padTone = ac.createBiquadFilter();
	padTone.type = 'lowpass';
	padTone.frequency.value = BRIGHT[0];
	padTone.Q.value = 0.4;
	const bus = {} as Record<Part, GainNode>;
	for (const part of PARTS) {
		const g = ac.createGain();
		g.gain.value = 0;
		if (part === 'pad') g.connect(padTone).connect(mix); else g.connect(mix);
		const v = ac.createGain();
		v.gain.value = VERB[part];
		(part === 'pad' ? padTone : g).connect(v).connect(verbIn);
		const e = ECHO[part];
		if (e) {
			const s = ac.createGain();
			s.gain.value = e;
			g.connect(s).connect(echoIn);
		}
		bus[part] = g;
	}

	/* noise, made once */
	const noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 2), ac.sampleRate);
	{
		const d = noise.getChannelData(0);
		for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
	}
	function impulse(seconds: number) {
		const len = Math.floor(ac.sampleRate * seconds);
		const buf = ac.createBuffer(2, len, ac.sampleRate);
		for (let ch = 0; ch < 2; ch++) {
			const d = buf.getChannelData(ch);
			for (let i = 0; i < len; i++) {
				const k = i / len;
				// a soft onset, then a long smooth tail
				d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 3) * Math.min(1, i / (ac.sampleRate * 0.012));
			}
		}
		return buf;
	}

	/* the rush of air while scrolling, and the finale's riser: steady sources, only their levels move */
	const air = ac.createBufferSource();
	air.buffer = noise;
	air.loop = true;
	const airTone = ac.createBiquadFilter();
	airTone.type = 'lowpass';
	airTone.frequency.value = 500;
	airTone.Q.value = 0.3;
	const airLow = ac.createBiquadFilter();
	airLow.type = 'highpass';
	airLow.frequency.value = 180;
	const airGain = ac.createGain();
	airGain.gain.value = 0;
	air.connect(airTone).connect(airLow).connect(airGain).connect(mix);
	airGain.connect(verbIn);
	const riser = ac.createBufferSource();
	riser.buffer = noise;
	riser.loop = true;
	riser.loopStart = 0.5;
	const riserTone = ac.createBiquadFilter();
	riserTone.type = 'bandpass';
	riserTone.frequency.value = 300;
	riserTone.Q.value = 1.1;
	const riserGain = ac.createGain();
	riserGain.gain.value = 0;
	riser.connect(riserTone).connect(riserGain).connect(mix);
	riserGain.connect(verbIn);
	air.start();
	riser.start();

	/* voices ---------------------------------------------------------------------- */
	let active = 0;
	/** Frees a voice's nodes once its source stops. */
	function track(src: AudioScheduledSourceNode, nodes: AudioNode[]) {
		active++;
		src.onended = () => {
			active--;
			for (const n of nodes) n.disconnect();
		};
	}
	/** A fire-and-forget envelope: up in `a` seconds, then a smooth decay over about `d`. */
	function env(t: number, a: number, d: number, peak: number) {
		const g = ac.createGain();
		g.gain.setValueAtTime(0, t);
		g.gain.linearRampToValueAtTime(peak, t + a);
		g.gain.setTargetAtTime(0, t + a, d / 4);
		return g;
	}
	function osc(type: OscillatorType, f: number, detune = 0) {
		const o = ac.createOscillator();
		o.type = type;
		o.frequency.value = f;
		o.detune.value = detune;
		return o;
	}
	function burst(t: number, out: AudioNode, a: number, d: number, peak: number, filter: BiquadFilterType, freq: number, q = 0.7) {
		const src = ac.createBufferSource();
		src.buffer = noise;
		src.loop = true;
		const fl = ac.createBiquadFilter();
		fl.type = filter;
		fl.frequency.value = freq;
		fl.Q.value = q;
		const g = env(t, a, d, peak);
		src.connect(fl).connect(g).connect(out);
		src.start(t, Math.random() * 1.5);
		src.stop(t + a + d * 1.6 + 0.02);
		track(src, [src, fl, g]);
	}

	interface PadVoice { gain: GainNode; stop(t: number): void }
	let pad: PadVoice[] = [];
	let padChord: Chord | null = null;
	function padOn(chord: Chord, t: number, attack = 0.5, peak = 0.12) {
		for (const v of pad) v.stop(t);
		padChord = chord;
		pad = chord.pad.map((n, k) => {
			const f = hz(n);
			const g = ac.createGain();
			g.gain.setValueAtTime(0, t);
			g.gain.setTargetAtTime(peak, t, attack);
			const pan = ac.createStereoPanner();
			pan.pan.value = (k / (chord.pad.length - 1) - 0.5) * 0.7;
			const tone = ac.createBiquadFilter();
			tone.type = 'lowpass';
			tone.frequency.value = Math.min(9000, f * 5);
			tone.Q.value = 0.3;
			const a = osc('sawtooth', f, -7), b = osc('sawtooth', f, 7), c = osc('triangle', f / 2);
			const cg = ac.createGain();
			cg.gain.value = k === 0 ? 0.8 : 0.25;
			a.connect(tone); b.connect(tone); c.connect(cg).connect(tone);
			tone.connect(g).connect(pan).connect(bus.pad);
			a.start(t); b.start(t); c.start(t);
			track(a, [a, b, c, cg, tone, g, pan]);
			return {
				gain: g,
				stop(at: number) {
					g.gain.setTargetAtTime(0, at, 0.9);
					for (const o of [a, b, c]) o.stop(at + 6);
				},
			};
		});
	}
	function sub(root: number, t: number, dur: number, peak: number, pulse = false) {
		const f = hz(root);
		const g = env(t, pulse ? 0.006 : 0.08, dur, peak);
		const a = osc('sine', f / 2), b = osc('triangle', f);
		const tone = ac.createBiquadFilter();
		tone.type = 'lowpass';
		tone.frequency.value = pulse ? 520 : 380;
		const bg = ac.createGain();
		bg.gain.value = 0.45;
		a.connect(g);
		b.connect(bg).connect(tone).connect(g);
		g.connect(bus.sub);
		const end = t + dur * 1.7 + 0.1;
		a.start(t); b.start(t); a.stop(end); b.stop(end);
		track(a, [a, b, bg, tone, g]);
	}
	/** One beat of the heart: a low thud you can still hear on a laptop. */
	function thump(t: number, peak: number, out: AudioNode = bus.heart) {
		const o = ac.createOscillator();
		o.frequency.setValueAtTime(96, t);
		o.frequency.exponentialRampToValueAtTime(52, t + 0.16);
		const o2 = ac.createOscillator();
		o2.frequency.setValueAtTime(190, t);
		o2.frequency.exponentialRampToValueAtTime(104, t + 0.12);
		const g = env(t, 0.006, 0.34, peak);
		const g2 = env(t, 0.004, 0.14, peak * 0.32);
		o.connect(g).connect(out);
		o2.connect(g2).connect(out);
		o.start(t); o2.start(t); o.stop(t + 0.7); o2.stop(t + 0.7);
		track(o, [o, o2, g, g2]);
		burst(t, out, 0.002, 0.05, peak * 0.25, 'lowpass', 400);
	}
	function kick(t: number, peak: number) {
		const o = ac.createOscillator();
		o.frequency.setValueAtTime(150, t);
		o.frequency.exponentialRampToValueAtTime(46, t + 0.1);
		const g = env(t, 0.003, 0.36, peak);
		o.connect(g).connect(bus.kick);
		o.start(t);
		o.stop(t + 0.7);
		track(o, [o, g]);
		burst(t, bus.kick, 0.001, 0.016, peak * 0.3, 'highpass', 2400);
	}
	const hat = (t: number, peak: number, open = false) => burst(t, bus.hat, 0.001, open ? 0.16 : 0.035, peak, 'highpass', open ? 6500 : 8000);
	function clap(t: number, peak: number) {
		for (const dt of [0, 0.011, 0.023]) burst(t + dt, bus.clap, 0.001, 0.02, peak * 0.7, 'bandpass', 1300, 0.9);
		burst(t + 0.03, bus.clap, 0.002, 0.16, peak, 'bandpass', 1150, 0.8);
	}
	function pluck(n: number, t: number, peak: number) {
		const f = hz(n);
		const a = osc('triangle', f), b = osc('square', f, 4);
		const bg = ac.createGain();
		bg.gain.value = 0.16;
		const tone = ac.createBiquadFilter();
		tone.type = 'lowpass';
		tone.Q.value = 0.6;
		tone.frequency.setValueAtTime(3400, t);
		tone.frequency.setTargetAtTime(650, t, 0.09);
		const g = env(t, 0.003, 0.5, peak);
		const pan = ac.createStereoPanner();
		pan.pan.value = ((n % 7) / 6 - 0.5) * 0.8;
		a.connect(tone); b.connect(bg).connect(tone);
		tone.connect(g).connect(pan).connect(bus.pluck);
		a.start(t); b.start(t); a.stop(t + 1); b.stop(t + 1);
		track(a, [a, b, bg, tone, g, pan]);
	}
	/** A bell: a sine, frequency-modulated by a decaying partial. */
	function bell(n: number, t: number, peak: number, out: AudioNode = bus.bell) {
		const f = hz(n);
		const car = osc('sine', f), mod = osc('sine', f * 3.51);
		const depth = ac.createGain();
		depth.gain.setValueAtTime(f * 2.2, t);
		depth.gain.setTargetAtTime(f * 0.15, t, 0.25);
		mod.connect(depth).connect(car.frequency);
		const g = env(t, 0.002, 2.4, peak);
		const pan = ac.createStereoPanner();
		pan.pan.value = (((n * 5) % 12) / 11 - 0.5) * 0.9;
		car.connect(g).connect(pan).connect(out);
		car.start(t); mod.start(t);
		car.stop(t + 4.2); mod.stop(t + 4.2);
		track(car, [car, mod, depth, g, pan]);
	}
	function tick(t: number, peak: number) {
		const o = osc('sine', 2300 + Math.random() * 900);
		const g = env(t, 0.001, 0.025, peak);
		o.connect(g).connect(bus.tick);
		o.start(t);
		o.stop(t + 0.08);
		track(o, [o, g]);
	}
	/** The press: a heavy "ka-chunk" with a metallic ring. */
	function press(t: number, peak: number) {
		burst(t, bus.press, 0.002, 0.09, peak, 'lowpass', 900);
		const o = ac.createOscillator();
		o.frequency.setValueAtTime(84, t);
		o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
		const g = env(t, 0.003, 0.22, peak * 0.9);
		o.connect(g).connect(bus.press);
		o.start(t);
		o.stop(t + 0.5);
		track(o, [o, g]);
		for (const [f, k] of [[1240, 0.12], [1870, 0.07]]) {
			const m = osc('sine', f);
			const mg = env(t + 0.06, 0.002, 0.18, peak * k);
			m.connect(mg).connect(bus.press);
			m.start(t + 0.06);
			m.stop(t + 0.5);
			track(m, [m, mg]);
		}
	}
	// the choir: saws through two vowel formants, each with a slow vibrato
	let choir: PadVoice[] = [];
	function choirOn(chord: Chord, t: number) {
		for (const v of choir) v.stop(t);
		choir = chord.pad.slice(1).map((n, k) => {
			const o = osc('sawtooth', hz(n + 12));
			const vib = osc('sine', 4.8 + k * 0.4);
			const vibDepth = ac.createGain();
			vibDepth.gain.value = 7;
			vib.connect(vibDepth).connect(o.detune);
			const f1 = ac.createBiquadFilter();
			f1.type = 'bandpass';
			f1.frequency.value = 760 + k * 40;
			f1.Q.value = 6;
			const f2 = ac.createBiquadFilter();
			f2.type = 'bandpass';
			f2.frequency.value = 1150 + k * 60;
			f2.Q.value = 7;
			const g = ac.createGain();
			g.gain.setValueAtTime(0, t);
			g.gain.setTargetAtTime(0.5, t, 0.9);
			o.connect(f1).connect(g);
			o.connect(f2).connect(g);
			g.connect(bus.choir);
			o.start(t);
			vib.start(t);
			track(o, [o, vib, vibDepth, f1, f2, g]);
			return {
				gain: g,
				stop(at: number) {
					g.gain.setTargetAtTime(0, at, 0.8);
					o.stop(at + 5);
					vib.stop(at + 5);
				},
			};
		});
	}

	/* one-shots ------------------------------------------------------------------- */
	let lastWhoosh = -9;
	function whoosh(t: number, strength: number) {
		if (t - lastWhoosh < 1.3 || strength < 0.05) return;
		lastWhoosh = t;
		const src = ac.createBufferSource();
		src.buffer = noise;
		src.loop = true;
		const bp = ac.createBiquadFilter();
		bp.type = 'bandpass';
		bp.Q.value = 0.8;
		bp.frequency.setValueAtTime(260, t);
		bp.frequency.exponentialRampToValueAtTime(2200, t + 0.45);
		bp.frequency.exponentialRampToValueAtTime(420, t + 1.2);
		const g = ac.createGain();
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(0.16 * strength, t + 0.38);
		g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
		const pan = ac.createStereoPanner();
		pan.pan.setValueAtTime(-0.6, t);
		pan.pan.linearRampToValueAtTime(0.6, t + 1.2);
		src.connect(bp).connect(g).connect(pan);
		pan.connect(mix);
		pan.connect(verbIn);
		src.start(t, Math.random());
		src.stop(t + 1.3);
		track(src, [src, bp, g, pan]);
	}
	function hit(t: number) {
		// a deep boom, a burst of light in sound, and the chord of home
		const o = ac.createOscillator();
		o.frequency.setValueAtTime(72, t);
		o.frequency.exponentialRampToValueAtTime(31, t + 0.9);
		const g = env(t, 0.005, 1.6, 0.9);
		o.connect(g).connect(mix);
		o.start(t);
		o.stop(t + 3);
		track(o, [o, g]);
		const src = ac.createBufferSource();
		src.buffer = noise;
		const lp = ac.createBiquadFilter();
		lp.type = 'lowpass';
		lp.frequency.setValueAtTime(7000, t);
		lp.frequency.exponentialRampToValueAtTime(240, t + 1.1);
		const ng = env(t, 0.003, 1.0, 0.5);
		src.connect(lp).connect(ng);
		ng.connect(mix);
		ng.connect(verbIn);
		src.start(t);
		src.stop(t + 2);
		track(src, [src, lp, ng]);
		burst(t, verbIn, 0.01, 2.6, 0.12, 'highpass', 5200);
		[69, 73, 76, 81, 85].forEach((n, k) => bell(n, t + k * 0.075, 0.5 - k * 0.05, mix));
	}
	function sparkle(t: number) {
		const top = (padChord ?? Am).pad;
		[0, 1, 2, 3].forEach((k) => bell(top[k % top.length] + 24, t + k * STEP * 0.5, 0.3, bus.bell));
	}

	/* the scheduler -------------------------------------------------------------- */
	let origin = now() + 0.08; // the time of step 0
	let step = 0, next = origin;
	let chapter = -1, want = 0, formed = false, wantFormed = false;
	let chordIdx = 0, changedAt = -99;
	let on = false, ducked = false, timer = 0;
	const gridAfter = (t: number) => origin + Math.ceil((t - origin) / STEP - 1e-6) * STEP;

	function realign() {
		const t = now() + 0.06;
		if (next < t) {
			step = Math.ceil((t - origin) / BEAT) * 4; // the next beat on the same grid, so the heartbeat stays in phase
			next = origin + step * STEP;
		}
	}

	function apply(i: number, t: number) {
		const first = chapter < 0;
		chapter = i;
		const m = formed ? FORMED_MIX : MIX[i];
		PARTS.forEach((part, k) => bus[part].gain.setTargetAtTime(m[k] * LEVEL[part], t, first ? 0.05 : 0.45));
		padTone.frequency.setTargetAtTime(formed ? 3200 : BRIGHT[i], t, 0.9);
		chordIdx = 0;
		changedAt = step;
		const chord = (formed ? FORMED : PROG[i])[0];
		if (chord !== padChord) {
			padOn(chord, t, first ? 0.6 : 0.35);
			if (m[10] > 0) choirOn(chord, t);
		}
		if (!first) whoosh(t, 0.35 + speedK * 0.9);
	}

	function play(n: number, t: number) {
		const s = n % 16;
		const busy = active > 110; // shed ornaments before anything can pile up
		if (chapter < 0 || (s % 4 === 0 && (want !== chapter || wantFormed !== formed))) {
			if (wantFormed !== formed) formed = wantFormed;
			apply(want, t);
		}
		const prog = formed ? FORMED : PROG[chapter];
		if (s === 0 && n - changedAt >= 8) {
			chordIdx = (chordIdx + 1) % prog.length;
			const chord = prog[chordIdx];
			if (chord !== padChord) {
				padOn(chord, t);
				if ((formed ? FORMED_MIX : MIX[chapter])[10] > 0) choirOn(chord, t);
			}
		}
		const chord = padChord ?? prog[0];
		const c = formed ? 10 : chapter;
		const r = chord.root;
		const tones = chord.pad;

		// bass: a long note per bar when calm, eighths when driving
		const driving = c === 3 || c === 4 || c === 5 || c === 8 || c === 10;
		if (driving) {
			if (s % 2 === 0) sub(r, t, STEP * 1.6, s % 4 === 0 ? 0.5 : 0.32, true);
		} else if (s === 0) sub(r, t, BEAT * 3.5, 0.55);

		// heartbeat: lub on beats one and three, dub a sixteenth later
		if (c === 0 || c === 1 || c === 6 || c === 9) {
			if (s === 0 || s === 8) thump(t, 0.9);
			if (s === 1 || s === 9) thump(t, 0.55);
		}

		// drums
		if (c === 3) { if (s === 0 || s === 10) kick(t, 0.85); }
		else if (c === 4 || c === 5 || c === 10) { if (s % 4 === 0) kick(t, s === 0 ? 0.9 : 0.75); }
		else if (c === 6 || c === 7) { if (s === 0 || s === 8) kick(t, 0.7); }
		else if (c === 8) { if (s === 0 || s === 6 || s === 8 || s === 14) kick(t, 0.8); }
		if (c === 2) { if (s % 4 === 2) hat(t, 0.5); }
		else if (c === 3 || c === 7 || c === 10) { if (s % 2 === 0) hat(t, s % 4 === 2 ? 0.7 : 0.35); }
		else if (c === 4 || c === 5) { hat(t, s % 4 === 2 ? 0.75 : 0.28, s === 14); }
		else if (c === 6) { if (s % 4 === 2) hat(t, 0.4); }
		else if (c === 8) { if (s % 4 === 2) hat(t, 0.6, true); }
		if ((c === 4 || c === 5 || c === 7) && (s === 4 || s === 12)) clap(t, 0.8);

		// plucked arpeggios, each chapter its own figure
		if (!busy) {
			const arp = (i: number) => tones[i % tones.length] + 12 * Math.floor(i / tones.length);
			if (c === 1 && s % 2 === 0) pluck(arp([0, 1, 2, 3, 2, 1, 0, 1][s / 2]), t, 0.5);
			else if (c === 2) { const pat = [0, 2, 4, 1, 3, 5, 2, 4, 6, 3, 5, 7, 4, 6, 5, 3]; pluck(arp(pat[s]), t, s % 4 === 0 ? 0.55 : 0.32); }
			else if (c === 3 && s % 2 === 0) pluck(arp([0, 2, 1, 3][(s / 2) % 4]), t, 0.4);
			else if (c === 4 && [0, 3, 6, 8, 10, 11, 14].includes(s)) pluck(arp([4, 5, 6, 7, 6, 5, 4][[0, 3, 6, 8, 10, 11, 14].indexOf(s)]), t, 0.5);
			else if (c === 5) pluck(arp([0, 1, 2, 3][s % 4] + (s >= 8 ? 4 : 0)), t, s % 4 === 0 ? 0.45 : 0.26);
			else if (c === 6 && s % 4 === 0) pluck(arp([0, 2, 1, 3][s / 4]), t, 0.4);
			else if (c === 7 && s % 4 === 2) pluck(arp(4 + (s / 4 | 0)), t, 0.32);
			else if (c === 8 && s % 2 === 0) pluck(arp([0, 3, 1, 3, 2, 3, 1, 3][s / 2]), t, 0.36);
			else if (c === 9 && s % 4 === 0) pluck(arp(4 + (s / 4)), t, 0.32);
			else if (c === 10 && s % 2 === 0) pluck(arp([4, 6, 5, 7, 6, 8, 7, 5][s / 2]), t, 0.42);

			// bells, sparse and high
			if ((c === 0 && s === 6 && n % 32 === 6) || (c === 2 && (s === 0 || s === 11)) || (c === 7 && s === 0) || (c === 9 && s === 0) || (c === 10 && (s === 0 || s === 7 || s === 10))) {
				bell(tones[(n >> 2) % tones.length] + 24, t, 0.55);
			} else if ((c === 1 || c === 4) && s === 12) bell(tones[3] + 24, t, 0.4);
			// typing and data ticks
			if ((c === 3 || c === 5 || c === 6) && Math.random() < (c === 3 ? 0.62 : 0.4)) tick(t, 0.3 + Math.random() * 0.5);
		}
		if (c === 8 && [0, 3, 6, 8, 11, 14].includes(s)) press(t, s === 0 || s === 8 ? 0.9 : 0.6);
	}

	function pump() {
		if (!on && !opts.manual) return;
		const t0 = now();
		if (next < t0 - 0.03) {
			// the page stalled (a long frame, a busy tab): skip what was missed rather than play it all at once
			step = Math.ceil((t0 + 0.02 - origin) / STEP);
			next = origin + step * STEP;
		}
		const end = t0 + LOOKAHEAD;
		while (next < end) {
			play(step, next);
			step++;
			next = origin + step * STEP;
		}
	}

	/* scrolling ------------------------------------------------------------------- */
	let speedRaw = 0, speedK = 0, lastMove = 0, tensionK = 0, lastTension = 0;
	function move(speed: number) {
		speedRaw += (speed - speedRaw) * 0.12;
		const t = now();
		if (t - lastMove < 0.05) return;
		lastMove = t;
		speedK = clamp((speedRaw - 2) / 30);
		airGain.gain.setTargetAtTime(0.01 + speedK * speedK * 0.1, t, 0.15);
		airTone.frequency.setTargetAtTime(420 + speedK * 4600, t, 0.15);
		if (chapter >= 0) padTone.frequency.setTargetAtTime((formed ? 3200 : BRIGHT[chapter]) + speedK * 700, t, 0.45);
	}
	function tension(k: number) {
		const t = now();
		if (Math.abs(k - tensionK) < 0.004 || t - lastTension < 0.05) return;
		lastTension = t;
		tensionK = k;
		riserGain.gain.setTargetAtTime(formed ? 0 : k * k * 0.14, t, 0.1);
		riserTone.frequency.setTargetAtTime(300 * Math.pow(2, k * 4.3), t, 0.1);
	}

	/* on and off ------------------------------------------------------------------- */
	let lastPop = -9;
	function fade(to: number) {
		const t = now();
		master.gain.cancelScheduledValues(t);
		master.gain.setTargetAtTime(to, t, to > 0 ? 0.5 : 0.22);
	}
	function startTimer() {
		if (!timer && !opts.manual) timer = window.setInterval(pump, 25);
	}
	function stopLater() {
		window.setTimeout(() => {
			if (on && !ducked) return;
			clearInterval(timer);
			timer = 0;
			if ('suspend' in ac) (ac as AudioContext).suspend().catch(() => {});
		}, 1400);
	}
	function wake() {
		const ctx = ac as AudioContext;
		const go = () => {
			realign();
			if (chapter < 0) apply(want, next);
			pump();
			startTimer();
			fade(MASTER);
		};
		if (ctx.state === 'suspended' && 'resume' in ctx) ctx.resume().then(go, go); else go();
	}

	return {
		chapter(i: number) {
			if (i !== 9) wantFormed = false;
			want = Math.max(0, Math.min(PROG.length - 1, i));
		},
		move,
		tension,
		cue(c: ScoreCue) {
			if (c === 'unformed') { wantFormed = false; return; }
			if (!on || ducked) { if (c === 'formed') wantFormed = true; return; }
			const t = now() + 0.03;
			if (c === 'formed') {
				wantFormed = formed = true;
				hit(t);
				apply(9, t);
				riserGain.gain.setTargetAtTime(0, t, 0.06);
			} else if (c === 'portal') {
				whoosh(t, 1);
				sparkle(gridAfter(t));
			} else if (c === 'ignite') {
				thump(t, 1, mix);
				bell(81, t, 0.4, mix);
			} else if (c === 'pop' && t - lastPop > 0.09 && active < 100) {
				lastPop = t;
				const tones = (padChord ?? Am).pad;
				bell(tones[Math.floor(Math.random() * tones.length)] + 24, gridAfter(t), 0.14);
			}
		},
		beats() {
			const lat = (ac as AudioContext).outputLatency || (ac as AudioContext).baseLatency || 0;
			return (now() - lat - origin) / BEAT;
		},
		get playing() { return on && !ducked; },
		setOn(next: boolean) {
			on = next;
			if (on && !ducked) wake();
			else { fade(0); stopLater(); }
		},
		duck() {
			if (ducked) return;
			ducked = true;
			if (on) { fade(0); stopLater(); }
		},
		resume() {
			if (!ducked) return;
			ducked = false;
			if (on) wake();
		},
		pump,
	};
}
