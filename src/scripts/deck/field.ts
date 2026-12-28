import { SHAPES, type Marks, type Rect, type Role, type Shape } from './shapes';

/**
 * The dots behind both presentations: one set, for the whole deck. On every slide change the same
 * dots fly into the next shape. Dot 0 is the red one from the logo; it always has a place to be.
 * Dots a slide does not need become the soft halftone in the background.
 */
export type Theme = 'ink' | 'paper' | 'red';
type RGB = [number, number, number];

const CREAM: RGB = [250, 248, 245];
const INK: RGB = [11, 11, 11];
const PRINT: RGB[] = [[0, 158, 224], [229, 0, 125], [255, 210, 0]];
const PALETTE: Record<Theme, { bg: string; fg: RGB; accent: RGB; ambient: number }> = {
	ink: { bg: '#0B0B0B', fg: CREAM, accent: [225, 37, 27], ambient: 0.3 },
	paper: { bg: '#F5F2ED', fg: INK, accent: [225, 37, 27], ambient: 0.13 },
	red: { bg: '#8B0D1A', fg: CREAM, accent: [255, 98, 82], ambient: 0.2 },
};

const VERT = `#version 300 es
in vec2 q; in vec3 p; in vec4 c; uniform vec2 s; out vec2 v; out vec4 k; out float e;
void main(){ float r=p.z+1.0; v=q*r; e=p.z; k=c; vec2 o=(p.xy+v)/s*2.0-1.0; gl_Position=vec4(o.x,-o.y,0.0,1.0); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 v; in vec4 k; in float e; uniform float d; out vec4 o;
void main(){ float a=clamp((e-length(v))*d+0.5,0.0,1.0)*k.a; o=vec4(k.rgb*a,a); }`;

export class Field {
	private n: number;
	private x; private y; private vx; private vy; private r; private a; private col;
	private stiff; private role; private slot;
	private data: Float32Array;
	private w = 1; private h = 1; private dpr = 1; private maxDpr = 2;
	private shapes: Array<{ shape: Shape; from: number }> = [];
	private hero: Shape['hero'];
	private red: HTMLElement | null = null;
	private slide: HTMLElement | null = null;
	private used = 1;
	private start = 0; private last = 0; private slow = 0; private raf = 0;
	private theme: Theme = 'ink'; private before: Theme = 'ink';
	private wipe = 1; private wx = 0; private wy = 0;
	private pointer = { x: -1e4, y: -1e4 };
	private gl: WebGL2RenderingContext | null = null;
	private c2d: CanvasRenderingContext2D | null = null;
	private uSize: WebGLUniformLocation | null = null; private uDpr: WebGLUniformLocation | null = null;

	constructor(
		private stage: HTMLElement,
		private canvas: HTMLCanvasElement,
		private bg: HTMLElement,
		private marks: Marks,
		private calm: boolean,
	) {
		const small = Math.min(innerWidth, innerHeight) < 560;
		this.n = small ? 1700 : 2900;
		this.maxDpr = small ? 2 : 1.75;
		const f = () => new Float32Array(this.n);
		this.x = f(); this.y = f(); this.vx = f(); this.vy = f(); this.r = f(); this.a = f(); this.stiff = f();
		this.col = new Float32Array(this.n * 3);
		this.role = new Uint8Array(this.n);
		this.data = new Float32Array(this.n * 7);
		// Which dot takes which place: shuffled, so neighbours arrive from all over. Dot 0 stays red.
		this.slot = Array.from({ length: this.n }, (_, i) => i);
		for (let i = this.n - 1; i > 1; i--) { const j = 1 + Math.floor(Math.random() * i); [this.slot[i], this.slot[j]] = [this.slot[j]!, this.slot[i]!]; }
		for (let i = 0; i < this.n; i++) this.stiff[i] = 0.65 + Math.random() * 0.7;
		this.setup();
		this.resize();
		for (let i = 0; i < this.n; i++) {
			const t = Math.random() * 6.283, d = Math.hypot(this.w, this.h) * (0.2 + Math.random() * 0.5);
			this.x[i] = this.w / 2 + Math.cos(t) * d; this.y[i] = this.h / 2 + Math.sin(t) * d;
		}
		document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.run()));
		canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.gl = null; });
		canvas.addEventListener('webglcontextrestored', () => this.setup());
	}

	private setup() {
		const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
		if (!gl) { this.c2d = this.canvas.getContext('2d'); return; }
		const make = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
		const prog = gl.createProgram()!;
		gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
		gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
		gl.linkProgram(prog);
		gl.useProgram(prog);
		const at = (name: string, size: number, stride: number, offset: number, per: number) => {
			const l = gl.getAttribLocation(prog, name);
			gl.enableVertexAttribArray(l);
			gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, offset);
			gl.vertexAttribDivisor(l, per);
		};
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
		at('q', 2, 0, 0, 0);
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
		at('p', 3, 28, 0, 1);
		at('c', 4, 28, 12, 1);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		this.uSize = gl.getUniformLocation(prog, 's');
		this.uDpr = gl.getUniformLocation(prog, 'd');
		this.gl = gl;
	}

	/** An element's box inside the stage. Ignores transforms, so it is right mid-animation and when the deck is turned. */
	private box(el: HTMLElement): Rect {
		let x = 0, y = 0;
		for (let e: HTMLElement | null = el; e && e !== this.stage; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
		return { x, y, w: el.offsetWidth, h: el.offsetHeight };
	}

	private build() {
		this.shapes = [];
		this.hero = undefined;
		this.used = 1;
		if (!this.slide) return;
		const els = [...this.slide.querySelectorAll<HTMLElement>('[data-field]')].filter((el) => el.offsetWidth > 0);
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
		for (const el of els) {
			const make = SHAPES[el.dataset.field!];
			if (!make) continue;
			const budget = Math.floor((this.n * 0.8) / els.length);
			const slots = [...this.slide.querySelectorAll<HTMLElement>('[data-slot]')].map((s) => this.box(s));
			const shape = make({ el, rect: this.box(el), budget, marks: this.marks, rem, slots });
			shape.count = Math.min(shape.count, this.n - this.used);
			this.shapes.push({ shape, from: this.used });
			this.used += shape.count;
			this.hero ??= shape.hero;
		}
		this.red = this.slide.querySelector('[data-red]');
	}

	resize() {
		this.w = this.stage.clientWidth || 1;
		this.h = this.stage.clientHeight || 1;
		this.dpr = Math.min(this.maxDpr, devicePixelRatio || 1);
		this.canvas.width = Math.round(this.w * this.dpr);
		this.canvas.height = Math.round(this.h * this.dpr);
		this.gl?.viewport(0, 0, this.canvas.width, this.canvas.height);
		this.build();
		if (this.calm) this.settle();
	}

	go(slide: HTMLElement, theme: Theme) {
		const first = !this.slide;
		this.slide = slide;
		this.build();
		this.start = performance.now();
		if (theme !== this.theme || first) {
			this.before = first ? theme : this.theme;
			this.theme = theme;
			this.wipe = first || this.calm ? 1 : 0;
			this.wx = this.x[0]!; this.wy = this.y[0]!;
			if (this.wipe) this.stage.style.backgroundColor = PALETTE[theme].bg;
			this.bg.style.backgroundColor = PALETTE[theme].bg;
			this.bg.style.clipPath = this.wipe ? 'none' : `circle(0px at ${this.wx}px ${this.wy}px)`;
		}
		if (this.calm) return this.settle();
		// A swirl to set off with.
		for (let i = 1; i < this.n; i++) {
			const dx = this.x[i]! - this.w / 2, dy = this.y[i]! - this.h / 2;
			const p = 0.9 + Math.random() * 1.5;
			this.vx[i]! += -dy * p + (Math.random() - 0.5) * this.w * 0.35;
			this.vy[i]! += dx * p + (Math.random() - 0.5) * this.w * 0.35;
		}
		this.run();
	}

	point(x: number, y: number) { this.pointer.x = x; this.pointer.y = y; }
	stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
	run() { if (!this.raf && !this.calm && this.slide) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); } }

	private tick = (now: number) => {
		this.raf = requestAnimationFrame(this.tick);
		const real = (now - this.last) / 1000;
		this.last = now;
		// Too slow for this screen: draw fewer pixels.
		this.slow = real > 0.026 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
		if (this.slow > 45 && this.maxDpr > 1) { this.maxDpr = 1; this.slow = 0; this.resize(); }
		this.step(Math.min(Math.max(real, 0), 1 / 30), Math.max(0, now - this.start) / 1000);
		this.draw();
	};

	/** Reduced motion: every dot straight to its place, one still picture. */
	private settle() {
		for (let i = 0; i < 3; i++) this.step(0, 4);
		this.draw();
	}

	private step(dt: number, t: number) {
		const { n, x, y, vx, vy, r, a, col, stiff, role, slot, w, h, calm } = this;
		const now = PALETTE[this.theme], was = PALETTE[this.before];
		const reach = Math.hypot(w, h);
		if (this.wipe < 1) {
			this.wipe = Math.min(1, this.wipe + dt / 0.95);
			const R = reach * this.wipe ** 2.2;
			this.bg.style.clipPath = this.wipe >= 1 ? 'none' : `circle(${R}px at ${this.wx}px ${this.wy}px)`;
			if (this.wipe >= 1) this.stage.style.backgroundColor = now.bg;
		}
		const R = this.wipe >= 1 ? Infinity : reach * this.wipe ** 2.2;
		// Loose at first, so the dots arc through the air; then firm, so shapes are crisp.
		const grip = t < 1.3 ? 7 + 95 * (t / 1.3) ** 2.4 : 102;
		const fade = calm ? 1 : 1 - Math.exp(-dt * 7);
		const tint = calm ? 1 : 1 - Math.exp(-dt * 26);
		const px = this.pointer.x, py = this.pointer.y, pr = Math.min(w, h) * 0.13;

		const move = (i: number, tx: number, ty: number, tr: number, ta: number, ro: Role, jump = false) => {
			if (calm || jump) { if (jump && !calm && Math.abs(tx - x[i]!) + Math.abs(ty - y[i]!) > 60) r[i] = 0; x[i] = tx; y[i] = ty; vx[i] = 0; vy[i] = 0; }
			else {
				const k = grip * stiff[i]!;
				const c = 1.72 * Math.sqrt(k);
				let ax = k * (tx - x[i]!) - c * vx[i]!, ay = k * (ty - y[i]!) - c * vy[i]!;
				const dx = x[i]! - px, dy = y[i]! - py, d = dx * dx + dy * dy;
				if (d < pr * pr && i) { const q = Math.sqrt(d) + 0.01, f = (1 - q / pr) * pr * 62; ax += (dx / q) * f; ay += (dy / q) * f; }
				vx[i]! += ax * dt; vy[i]! += ay * dt;
				x[i]! += vx[i]! * dt; y[i]! += vy[i]! * dt;
			}
			r[i]! += (tr - r[i]!) * fade;
			a[i]! += (ta - a[i]!) * fade;
			role[i] = ro;
			const pal = Math.hypot(x[i]! - this.wx, y[i]! - this.wy) < R ? now : was;
			const rgb = ro === 0 ? pal.fg : ro === 1 ? pal.accent : PRINT[ro - 2]!;
			for (let q = 0; q < 3; q++) col[i * 3 + q]! += (rgb[q]! - col[i * 3 + q]!) * tint;
		};

		for (const { shape, from } of this.shapes) {
			shape.frame(t, (i, tx, ty, tr, ta, ro, jump) => { if (i < shape.count) move(slot[from + i]!, tx, ty, tr, ta, ro, jump); });
		}

		// The red dot: where the slide puts it, or where the shape does.
		if (this.red && this.red.offsetWidth) {
			const b = this.box(this.red);
			move(0, b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 1, 1);
		} else if (this.hero) {
			const [hx, hy, hr] = this.hero(t);
			move(0, hx, hy, hr, 1, 1);
		} else move(0, w / 2, h * 1.1, 0, 0, 1);

		// The rest: a slow halftone swell, kept away from the words.
		const left = n - this.used;
		if (left > 0) {
			const gap = Math.sqrt((w * h * 1.12) / left);
			const cols = Math.ceil(w / gap) + 1;
			const strength = now.ambient * Number(this.slide?.dataset.ambient ?? 1);
			const quiet = this.slide?.dataset.quiet ?? 'left';
			for (let k = 0; k < left; k++) {
				const i = slot[this.used + k]!;
				const c = k % cols, row = Math.floor(k / cols);
				const tx = c * gap + (row % 2 ? gap / 2 : 0), ty = row * gap;
				const u = tx / w, v = ty / h;
				const s = 0.5 + 0.5 * Math.sin(u * 7 + t * 0.45 + Math.sin(v * 5 - t * 0.32) * 1.7);
				const q = quiet === 'left' ? u : quiet === 'right' ? 1 - u : quiet === 'top' ? v : quiet === 'bottom' ? 1 - v : quiet === 'all' ? 0.3 : quiet === 'corner' ? (1 - u) * v * 1.5 : 1;
				// Fades out towards the bottom, where the controls are.
				const low = Math.min(1, Math.max(0, (0.88 - v) * 7));
				const swell = s * s * Math.min(1, Math.max(0.06, (q - 0.3) * 1.7)) * low;
				move(i, tx, ty, gap * (0.05 + 0.3 * swell), strength * (0.35 + 0.65 * swell), 0);
			}
		}
	}

	private draw() {
		const { n, data, x, y, r, a, col, gl, c2d } = this;
		// Red is drawn last, on top.
		for (let k = 0; k < n; k++) {
			const i = n - 1 - k, o = k * 7;
			data[o] = x[i]!; data[o + 1] = y[i]!; data[o + 2] = r[i]!;
			data[o + 3] = col[i * 3]! / 255; data[o + 4] = col[i * 3 + 1]! / 255; data[o + 5] = col[i * 3 + 2]! / 255; data[o + 6] = a[i]!;
		}
		if (gl) {
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.uniform2f(this.uSize, this.w, this.h);
			gl.uniform1f(this.uDpr, this.dpr);
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
			gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
		} else if (c2d) {
			c2d.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
			c2d.clearRect(0, 0, this.w, this.h);
			for (let k = 0; k < n; k++) {
				const o = k * 7;
				if (data[o + 2]! < 0.15 || data[o + 6]! < 0.02) continue;
				c2d.fillStyle = `rgba(${Math.round(data[o + 3]! * 255)},${Math.round(data[o + 4]! * 255)},${Math.round(data[o + 5]! * 255)},${data[o + 6]!.toFixed(2)})`;
				c2d.beginPath();
				c2d.arc(data[o]!, data[o + 1]!, data[o + 2]!, 0, 6.2832);
				c2d.fill();
			}
		}
	}
}
