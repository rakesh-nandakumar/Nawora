/**
 * The home hero's WebGL film. Loaded on demand by thread-hero.ts.
 *
 * A glowing thread runs through five stations (design, build, run, proof,
 * print). Scroll progress p (0..1) drives a camera along a hand-placed shot
 * list; the thread draws itself just ahead of the camera, and at the end the
 * camera rises to show that the whole thread spells the Nawora "N".
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
	type V3, THREAD, SPARK, DESIGN, BUILD, RING, RING_FLOOR, PROOF, PRINT, END,
	RING_RADIUS, RING_SCREENS, SCREEN_W, SCREEN_H, DIAG, ringPoint,
	ARTBOARD, WIREFRAME, BUILD_SCREENS, PHONE, PRINT_SLOT, PRINT_STACK, PRINT_TABLE,
	INDUSTRIES, industryHub,
} from './world';
import { painter, CHIPS, type Painter } from './screens';

export interface SceneOptions {
	tier: 'high' | 'low';
	reduced: boolean;
	onProgress?: (k: number) => void;
}

export interface Projected { x: number; y: number; visible: boolean; depth: number }

export interface SceneApi {
	/** Renders progress p at time t (seconds); mouse in -1..1. */
	frame(p: number, t: number, dt: number, mx: number, my: number): void;
	resize(w: number, h: number): void;
	project(at: V3): Projected;
	/** Camera turn rate (radians per second), smoothed, for the text's parallax. */
	turn: { yaw: number; pitch: number };
	/** Camera speed in world units per second, smoothed, for the sound. */
	speed: number;
}

const v3 = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
	const k = clamp((v - a) / (b - a));
	return k * k * (3 - 2 * k);
};
const rand = (() => {
	let s = 7;
	return () => ((s = (s * 16807) % 2147483647) / 2147483647);
})();

/* shaders --------------------------------------------------------------------- */

const THREAD_VERT = /* glsl */ `
	uniform float uWiden;
	varying float vU;
	varying vec3 vN;
	varying vec3 vV;
	varying float vDist;
	void main() {
		vU = uv.x;
		vec4 mv = modelViewMatrix * vec4(position + normal * uWiden, 1.0);
		vN = normalize(normalMatrix * normal);
		vV = normalize(-mv.xyz);
		vDist = -mv.z;
		gl_Position = projectionMatrix * mv;
	}
`;

const THREAD_FRAG = /* glsl */ `
	uniform float uDraw;
	uniform float uTime;
	uniform float uAlpha;
	uniform float uFog;
	uniform float uCore;
	uniform float uSoft;
	uniform float uHead;
	uniform float uFlow;
	uniform float uNear;
	uniform vec3 uColor;
	varying float vU;
	varying vec3 vN;
	varying vec3 vV;
	varying float vDist;
	void main() {
		float drawn = 1.0 - smoothstep(uDraw - 0.0006, uDraw, vU);
		if (drawn <= 0.0) discard;
		float facing = abs(dot(vN, vV));
		float pulse = 0.5 + 0.5 * sin(vU * uFlow - uTime * 5.0);
		float head = exp(-pow((uDraw - vU) * 260.0, 2.0)) * uHead;
		vec3 col = uColor * (0.85 + 0.45 * pulse);
		col = mix(col, vec3(4.0, 2.6, 2.1), pow(facing, 4.0) * uCore);
		col += vec3(6.0, 3.2, 2.4) * head;
		float fog = exp(-vDist * uFog);
		float a = drawn * uAlpha * fog * mix(1.0, pow(facing, 2.0), uSoft) * smoothstep(uNear * 0.3, uNear, vDist);
		gl_FragColor = vec4(col * a, a);
	}
`;

const FLOW_FRAG = /* glsl */ `
	uniform float uTime;
	uniform float uAlpha;
	uniform vec3 uColor;
	varying float vU;
	void main() {
		float dash = smoothstep(0.0, 0.08, fract(vU * 9.0 - uTime * 0.9)) * (1.0 - smoothstep(0.3, 0.42, fract(vU * 9.0 - uTime * 0.9)));
		float a = uAlpha * (0.18 + dash);
		gl_FragColor = vec4(uColor * a, a);
	}
`;

const POINTS_VERT = /* glsl */ `
	attribute float aSize;
	attribute float aSeed;
	uniform float uPx;
	uniform float uTime;
	uniform float uFog;
	uniform float uTwinkle;
	varying float vA;
	void main() {
		vec4 mv = modelViewMatrix * vec4(position, 1.0);
		float d = -mv.z;
		gl_PointSize = aSize * uPx / max(d, 0.1);
		float tw = mix(1.0, 0.55 + 0.45 * sin(uTime * (0.6 + aSeed * 1.7) + aSeed * 40.0), uTwinkle);
		vA = tw * exp(-d * uFog) * smoothstep(0.4, 2.0, d);
		gl_Position = projectionMatrix * mv;
	}
`;

const POINTS_FRAG = /* glsl */ `
	uniform vec3 uColor;
	uniform float uAlpha;
	varying float vA;
	void main() {
		float d = length(gl_PointCoord - 0.5);
		float a = smoothstep(0.5, 0.0, d);
		a = a * a * vA * uAlpha;
		gl_FragColor = vec4(uColor * a, a);
	}
`;

const GRID_VERT = /* glsl */ `
	varying vec3 vW;
	void main() {
		vec4 w = modelMatrix * vec4(position, 1.0);
		vW = w.xyz;
		gl_Position = projectionMatrix * viewMatrix * w;
	}
`;

const GRID_FRAG = /* glsl */ `
	uniform vec3 uCam;
	uniform float uFinale;
	varying vec3 vW;
	float grid(vec2 p) {
		vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p);
		return 1.0 - min(min(g.x, g.y), 1.0);
	}
	void main() {
		float minor = grid(vW.xz / 2.0);
		float major = grid(vW.xz / 10.0);
		float d = distance(vW.xz, uCam.xz);
		float fade = mix(exp(-d * 0.055), 0.55 * exp(-length(vW.xz - vec2(0.0, -30.0)) * 0.012), uFinale);
		float a = (minor * 0.05 + major * 0.12) * fade;
		gl_FragColor = vec4(vec3(0.95, 0.9, 0.86) * a, a);
	}
`;

/** Vignette, a touch of chromatic aberration and film grain, after tone mapping. */
const FinishShader = {
	uniforms: {
		tDiffuse: { value: null },
		uTime: { value: 0 },
		uAberr: { value: 0.006 },
		uRes: { value: new THREE.Vector2(1, 1) },
	},
	vertexShader: /* glsl */ `
		varying vec2 vUv;
		void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
	`,
	fragmentShader: /* glsl */ `
		uniform sampler2D tDiffuse;
		uniform float uTime;
		uniform float uAberr;
		uniform vec2 uRes;
		varying vec2 vUv;
		float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
		void main() {
			vec2 c = vUv - 0.5;
			float d = dot(c, c);
			vec2 off = c * uAberr * (0.4 + d * 3.0);
			vec3 col;
			col.r = texture2D(tDiffuse, vUv + off).r;
			col.g = texture2D(tDiffuse, vUv).g;
			col.b = texture2D(tDiffuse, vUv - off).b;
			col *= 1.0 - smoothstep(0.12, 0.62, d) * 0.7;
			col += (hash(vUv * uRes + fract(uTime) * 91.0) - 0.5) * 0.045;
			gl_FragColor = vec4(col, 1.0);
		}
	`,
};

/* textures -------------------------------------------------------------------- */

function glowTexture() {
	const c = document.createElement('canvas');
	c.width = c.height = 256;
	const g = c.getContext('2d')!;
	const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
	r.addColorStop(0, 'rgba(255,255,255,1)');
	r.addColorStop(0.08, 'rgba(255,236,226,0.9)');
	r.addColorStop(0.22, 'rgba(255,110,80,0.35)');
	r.addColorStop(0.5, 'rgba(255,58,38,0.08)');
	r.addColorStop(1, 'rgba(255,40,20,0)');
	g.fillStyle = r;
	g.fillRect(0, 0, 256, 256);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

/* the scene ------------------------------------------------------------------- */

export async function createScene(canvas: HTMLCanvasElement, opts: SceneOptions): Promise<SceneApi> {
	const high = opts.tier === 'high';
	const progress = opts.onProgress ?? (() => {});

	const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
	renderer.setClearColor(0x000000, 1);
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.toneMappingExposure = 1.05;
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	let pixelRatio = Math.min(window.devicePixelRatio || 1, high ? 1.75 : 1.25);
	renderer.setPixelRatio(pixelRatio);

	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0x000000);
	const fog = new THREE.FogExp2(0x000000, 0.03);
	scene.fog = fog;

	const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 600);
	/** Objects that bob gently in place. */
	const floating: THREE.Object3D[] = [];
	const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
	const glow = glowTexture();
	const time = { value: 0 };

	/* lights */
	scene.add(new THREE.HemisphereLight(0x8a96ff, 0x140806, 0.5));
	const headLight = new THREE.PointLight(0xff5236, 24, 14, 1.6);
	scene.add(headLight);
	const ringLight = new THREE.PointLight(0xff4a30, 0, 16, 1.4);
	ringLight.position.set(RING[0], RING[1] + 0.4, RING[2]);
	scene.add(ringLight);
	const printLight = new THREE.PointLight(0xfff0e0, 0, 12, 1.4);
	printLight.position.set(PRINT_TABLE[0] - 0.5, 3.2, PRINT_TABLE[2] + 1);
	scene.add(printLight);

	progress(0.15);

	/* thread ------------------------------------------------------------------ */
	const curve = new THREE.CatmullRomCurve3(THREAD.map(v3), false, 'centripetal', 0.5);
	const SAMPLES = 3000;
	const pts = curve.getSpacedPoints(SAMPLES);
	const length = curve.getLength();
	const frames = curve.computeFrenetFrames(SAMPLES, false);

	/** Point on the thread at u (0..1, by length), from the sample table. */
	const at = (u: number, out = new THREE.Vector3()) => {
		const f = clamp(u) * SAMPLES;
		const i = Math.min(SAMPLES - 1, Math.floor(f));
		return out.copy(pts[i]).lerp(pts[i + 1], f - i);
	};
	const nearestU = (p: THREE.Vector3, from = 0) => {
		let best = from, bd = Infinity;
		for (let i = Math.floor(from * SAMPLES); i <= SAMPLES; i += 2) {
			const d = pts[i].distanceToSquared(p);
			if (d < bd) { bd = d; best = i / SAMPLES; }
		}
		return best;
	};

	interface ThreadLook { color: THREE.Color; alpha?: number; fog?: number; core?: number; soft?: number; head?: number; flow?: number; near?: number }
	const threadUniforms = (o: ThreadLook) => ({
		uDraw: { value: 0 },
		uTime: time,
		uAlpha: { value: o.alpha ?? 1 },
		uFog: { value: o.fog ?? 0.012 },
		uCore: { value: o.core ?? 1 },
		uSoft: { value: o.soft ?? 0 },
		uHead: { value: o.head ?? 1 },
		uFlow: { value: o.flow ?? length * 3.2 },
		uWiden: { value: 0 },
		uNear: { value: o.near ?? 0.4 },
		uColor: { value: o.color },
	});
	const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false } as const;

	const segs = high ? 2400 : 1400;
	const coreMat = new THREE.ShaderMaterial({ vertexShader: THREAD_VERT, fragmentShader: THREAD_FRAG, uniforms: threadUniforms({ color: new THREE.Color(2.6, 0.32, 0.18), near: 1.1 }), ...additive });
	const glowMat = new THREE.ShaderMaterial({ vertexShader: THREAD_VERT, fragmentShader: THREAD_FRAG, uniforms: threadUniforms({ color: new THREE.Color(1.0, 0.12, 0.06), alpha: 0.4, core: 0, soft: 1, head: 0.35, near: 7 }), ...additive });
	const core = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.04, 8, false), coreMat);
	const halo = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.2, 10, false), glowMat);
	core.frustumCulled = halo.frustumCulled = false;
	scene.add(core, halo);

	// two fine fibres spiralling around the thread
	const fibreMats: THREE.ShaderMaterial[] = [];
	for (const phase of [0, Math.PI]) {
		const fp: THREE.Vector3[] = [];
		for (let i = 0; i <= SAMPLES; i += 2) {
			const s = (i / SAMPLES) * length;
			const a = (s / 0.9) * Math.PI * 2 + phase;
			const r = 0.13 + 0.05 * Math.sin(s * 0.7 + phase);
			fp.push(pts[i].clone()
				.addScaledVector(frames.normals[i], Math.cos(a) * r)
				.addScaledVector(frames.binormals[i], Math.sin(a) * r));
		}
		const fc = new THREE.CatmullRomCurve3(fp);
		const mat = new THREE.ShaderMaterial({ vertexShader: THREAD_VERT, fragmentShader: THREAD_FRAG, uniforms: threadUniforms({ color: new THREE.Color(1.6, 0.5, 0.35), alpha: 0.7, core: 0.4, head: 0, near: 6 }), ...additive });
		const m = new THREE.Mesh(new THREE.TubeGeometry(fc, high ? 3000 : 1600, 0.008, 4, false), mat);
		m.frustumCulled = false;
		scene.add(m);
		fibreMats.push(mat);
	}
	const threadMats = [coreMat, glowMat, ...fibreMats];

	progress(0.35);

	/* the head of the thread: a spark with a light and an anamorphic streak */
	const headSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1.8, 1.3, 1.1), ...additive }));
	headSprite.scale.setScalar(1.6);
	const streak = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(0.9, 0.28, 0.2), ...additive }));
	streak.scale.set(7, 0.14, 1);
	scene.add(headSprite, streak);

	// the very first spark, where the story begins
	const origin = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1.5, 1.0, 0.85), ...additive }));
	origin.position.copy(v3(SPARK));
	origin.scale.setScalar(1.6);
	const originStreak = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(0.8, 0.22, 0.15), ...additive }));
	originStreak.position.copy(origin.position);
	originStreak.scale.set(12, 0.16, 1);
	scene.add(origin, originStreak);

	/* packets of data running along the drawn thread */
	const PACKETS = high ? 220 : 110;
	const packetGeo = new THREE.BufferGeometry();
	const packetPos = new Float32Array(PACKETS * 3);
	const packetSeed = Float32Array.from({ length: PACKETS }, () => rand());
	packetGeo.setAttribute('position', new THREE.BufferAttribute(packetPos, 3));
	packetGeo.setAttribute('aSize', new THREE.BufferAttribute(Float32Array.from({ length: PACKETS }, () => 0.07 + rand() * 0.12), 1));
	packetGeo.setAttribute('aSeed', new THREE.BufferAttribute(packetSeed, 1));
	const pointsUniforms = (color: THREE.Color, fogK: number, twinkle: number, alpha = 1) => ({
		uPx: { value: 500 }, uTime: time, uFog: { value: fogK }, uTwinkle: { value: twinkle }, uColor: { value: color }, uAlpha: { value: alpha },
	});
	const packetMat = new THREE.ShaderMaterial({ vertexShader: POINTS_VERT, fragmentShader: POINTS_FRAG, uniforms: pointsUniforms(new THREE.Color(3, 1.6, 1.2), 0.02, 0.3), ...additive });
	const packets = new THREE.Points(packetGeo, packetMat);
	packets.frustumCulled = false;
	scene.add(packets);

	/* dust: depth cues everywhere */
	const DUST = high ? 3200 : 1500;
	const dustGeo = new THREE.BufferGeometry();
	const dp = new Float32Array(DUST * 3);
	for (let i = 0; i < DUST; i++) {
		dp[i * 3] = -48 + rand() * 96;
		dp[i * 3 + 1] = -4 + rand() * 18;
		dp[i * 3 + 2] = -78 + rand() * 96;
	}
	dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
	dustGeo.setAttribute('aSize', new THREE.BufferAttribute(Float32Array.from({ length: DUST }, () => 0.02 + rand() * 0.05), 1));
	dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: DUST }, () => rand()), 1));
	const dustMat = new THREE.ShaderMaterial({ vertexShader: POINTS_VERT, fragmentShader: POINTS_FRAG, uniforms: pointsUniforms(new THREE.Color(1.4, 1.35, 1.3), 0.05, 1, 0.9), ...additive });
	const dust = new THREE.Points(dustGeo, dustMat);
	dust.frustumCulled = false;
	scene.add(dust);

	/* floor grid */
	const gridMat = new THREE.ShaderMaterial({ vertexShader: GRID_VERT, fragmentShader: GRID_FRAG, uniforms: { uCam: { value: new THREE.Vector3() }, uFinale: { value: 0 } }, ...additive });
	const grid = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), gridMat);
	grid.rotation.x = -Math.PI / 2;
	grid.position.set(0, -3.4, -30);
	scene.add(grid);

	progress(0.45);

	/* screens ----------------------------------------------------------------- */
	/** obj, when set, is the screen's frame: screens the camera is close to but not facing dim a little. */
	interface Screen { painter: Painter; tex: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial; station: THREE.Vector3; on: number; last: number; gain: number; obj?: THREE.Object3D }
	/** Light screens are held down a little so their whites don't bloom. */
	const GAIN: Record<string, number> = { web: 0.76, pos: 0.9, phone: 0.88 };
	const screens: Screen[] = [];
	const texScale = high ? 1 : 0.6;
	const bezelMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, metalness: 0.55, roughness: 0.38 });
	const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.26, 0.16), toneMapped: false });

	function screenTexture(kind: string, station: V3, live = true) {
		const p = painter(kind, texScale);
		p.draw(1.5);
		const tex = new THREE.CanvasTexture(p.canvas);
		tex.colorSpace = THREE.SRGBColorSpace;
		tex.anisotropy = anisotropy;
		if (p.live) {
			tex.generateMipmaps = false;
			tex.minFilter = THREE.LinearFilter;
		}
		const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: true });
		mat.color.setScalar(0);
		if (p.live && live) screens.push({ painter: p, tex, mat, station: v3(station), on: 0, last: -1, gain: GAIN[kind] ?? 0.96 });
		return { tex, mat, p };
	}

	/** A floating monitor: bezel, live screen and a red status light. */
	function monitor(kind: string, w: number, h: number, station: V3, phone = false) {
		const g = new THREE.Group();
		const before = screens.length;
		const bezel = new THREE.Mesh(new RoundedBoxGeometry(w + (phone ? 0.08 : 0.16), h + (phone ? 0.16 : 0.16), phone ? 0.08 : 0.1, 3, phone ? 0.08 : 0.05), bezelMat);
		const { mat } = screenTexture(kind, station);
		const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
		glass.position.z = (phone ? 0.08 : 0.1) / 2 + 0.002;
		g.add(bezel, glass);
		if (!phone) {
			const led = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.012), ledMat);
			led.position.set(0, -h / 2 - 0.05, 0.06);
			g.add(led);
		}
		scene.add(g);
		if (screens.length > before) screens[before].obj = g;
		return g;
	}

	// design station: the brand artboard, a wireframe screen, a pen curve and swatches
	{
		const { mat } = screenTexture('brand', DESIGN);
		const board = new THREE.Group();
		const w = 6.6, h = w * 0.6;
		board.add(new THREE.Mesh(new RoundedBoxGeometry(w + 0.12, h + 0.12, 0.06, 3, 0.04), bezelMat));
		const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
		face.position.z = 0.032;
		board.add(face);
		board.position.copy(v3(ARTBOARD));
		board.lookAt(ARTBOARD[0] - 10, ARTBOARD[1] + 0.4, ARTBOARD[2] - 1.2);
		scene.add(board);

		const wireMon = monitor('wire', SCREEN_W * 0.82, SCREEN_H * 0.82, DESIGN);
		wireMon.position.copy(v3(WIREFRAME));
		wireMon.lookAt(-28, 0.9, -21.5);

		const swatches = [0xff3a26, 0xf2eee7, 0x3ddc84, 0x16392b];
		swatches.forEach((col, i) => {
			const m = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.42, 0.03, 2, 0.06), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, emissive: col, emissiveIntensity: 0.12 }));
			m.position.set(ARTBOARD[0] - 0.7 - i * 0.12, ARTBOARD[1] + 2.35 + (i % 2) * 0.25, ARTBOARD[2] + 2.6 - i * 0.62);
			m.rotation.set(0.15 * i, -1.35 + i * 0.1, 0.12 - i * 0.05);
			m.userData.bob = i;
			floating.push(m);
			scene.add(m);
		});
	}

	// a pen-tool curve drawn in front of the artboard, with its handles
	const penCurve = new THREE.CubicBezierCurve3(
		new THREE.Vector3(-20.7, -0.4, -17.4),
		new THREE.Vector3(-21.2, 3.8, -17.6),
		new THREE.Vector3(-20.4, -0.9, -23.6),
		new THREE.Vector3(-20.9, 3.4, -24.4),
	);
	const penMat = new THREE.ShaderMaterial({ vertexShader: THREAD_VERT, fragmentShader: THREAD_FRAG, uniforms: threadUniforms({ color: new THREE.Color(2.2, 2.1, 2.0), core: 0.5, head: 1, flow: 40 }), ...additive });
	scene.add(new THREE.Mesh(new THREE.TubeGeometry(penCurve, 120, 0.018, 6, false), penMat));
	{
		const handleMat = new THREE.LineBasicMaterial({ color: 0xff6a50, transparent: true, opacity: 0.3 });
		const [a, b, c, d] = [penCurve.v0, penCurve.v1, penCurve.v2, penCurve.v3];
		scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([a, b, d, c]), handleMat));
		const knob = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.95, 0.9) });
		for (const p of [a, b, c, d]) {
			const k = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), knob);
			k.position.copy(p);
			scene.add(k);
		}
	}

	// build station: three monitors above the thread, and a phone
	for (const s of BUILD_SCREENS) {
		const m = monitor(s.kind, SCREEN_W, SCREEN_H, BUILD);
		m.position.copy(v3(s.pos));
		m.lookAt(v3(s.face));
	}
	{
		const ph = monitor('phone', 0.72, 1.5, BUILD, true);
		ph.position.copy(v3(PHONE));
		ph.lookAt(-21.5, 1.3, -37.5);
		ph.rotateZ(-0.08);
		ph.userData.bob = 7;
		floating.push(ph);
	}

	// the ring of live business screens, with lines feeding each from the thread
	const flowMats: THREE.ShaderMaterial[] = [];
	const ringGlows: THREE.Sprite[] = [];
	const ringCenter = v3(RING);
	for (const s of RING_SCREENS) {
		const m = monitor(s.kind, SCREEN_W, SCREEN_H, RING);
		const p = ringPoint(s.angle, RING_RADIUS, s.y);
		m.position.set(p[0], p[1], p[2]);
		// light spilling round the back of the screen
		const spill = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(0.9, 0.3, 0.22), ...additive, opacity: 0 }));
		const back = ringPoint(s.angle, RING_RADIUS + 0.5, s.y);
		spill.position.set(back[0], back[1], back[2]);
		spill.scale.set(7.5, 4.6, 1);
		ringGlows.push(spill);
		scene.add(spill);
		m.lookAt(RING[0], s.y, RING[2]);
		m.rotateX(s.tilt);
		const foot = new THREE.Vector3(p[0], p[1] - SCREEN_H / 2 - 0.12, p[2]);
		const mid = ringCenter.clone().lerp(foot, 0.5);
		mid.y = RING_FLOOR - 0.35;
		const feed = new THREE.QuadraticBezierCurve3(ringCenter.clone().setY(RING_FLOOR), mid, foot);
		const mat = new THREE.ShaderMaterial({
			vertexShader: THREAD_VERT, fragmentShader: FLOW_FRAG,
			uniforms: { uTime: time, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(2.2, 0.5, 0.32) }, uWiden: { value: 0 } },
			...additive,
		});
		flowMats.push(mat);
		scene.add(new THREE.Mesh(new THREE.TubeGeometry(feed, 80, 0.014, 5, false), mat));
	}
	const ringFloorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.25, 0.15), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
	const ringFloor = new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS + 0.6, 0.012, 6, 160), ringFloorMat);
	ringFloor.rotation.x = Math.PI / 2;
	ringFloor.position.set(RING[0], RING_FLOOR - 0.3, RING[2]);
	scene.add(ringFloor);
	const ringFloor2 = ringFloor.clone();
	ringFloor2.scale.setScalar(0.55);
	scene.add(ringFloor2);

	progress(0.6);

	/* proof: a constellation of clients in industry clusters */
	const nodeCount = INDUSTRIES.length * 19;
	const nodes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), nodeCount + INDUSTRIES.length);
	const nodeHome: THREE.Vector3[] = [];
	const nodeHub: number[] = [];
	const lineVerts: number[] = [];
	const hubs = INDUSTRIES.map((_, i) => v3(industryHub(i)));
	hubs.forEach((hub, h) => {
		for (let k = 0; k < 19; k++) {
			const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
			const p = hub.clone().addScaledVector(dir, 0.45 + rand() * 1.05);
			nodeHome.push(p);
			nodeHub.push(h);
			lineVerts.push(hub.x, hub.y, hub.z, p.x, p.y, p.z);
		}
		const next = hubs[(h + 1) % hubs.length];
		lineVerts.push(hub.x, hub.y, hub.z, next.x, next.y, next.z);
		const tp = at(nearestU(hub));
		lineVerts.push(hub.x, hub.y, hub.z, tp.x, tp.y, tp.z);
	});
	hubs.forEach((h) => { nodeHome.push(h); nodeHub.push(-1); });
	const nodeColor = new THREE.Color();
	nodeHome.forEach((_, i) => {
		const hub = nodeHub[i] < 0;
		nodes.setColorAt(i, hub ? nodeColor.setRGB(2.4, 0.45, 0.3) : rand() < 0.2 ? nodeColor.setRGB(2.0, 0.42, 0.26) : nodeColor.setRGB(1.35, 1.3, 1.26));
	});
	scene.add(nodes);
	const proofLinesMat = new THREE.LineBasicMaterial({ color: new THREE.Color(1.4, 0.4, 0.3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
	const proofLines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3)), proofLinesMat);
	scene.add(proofLines);
	const nodeMatrix = new THREE.Matrix4();
	const nodeQuat = new THREE.Quaternion();
	const nodeScale = new THREE.Vector3();
	const nodePos = new THREE.Vector3();

	/* print: a press throws sheets across the thread onto a table of finished work */
	const slot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 0.7, 0.45), toneMapped: false }));
	slot.position.copy(v3(PRINT_SLOT));
	scene.add(slot);
	const slotGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1.1, 0.3, 0.22), ...additive }));
	slotGlow.position.copy(slot.position);
	slotGlow.scale.set(0.8, 2.6, 1);
	scene.add(slotGlow);
	// paper is unlit, so the printed work reads true whatever light the thread throws
	const paperMat = (kind: string) => {
		const { tex } = screenTexture(kind, PRINT, false);
		return new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, color: new THREE.Color(0.9, 0.9, 0.88) });
	};
	const paperKinds: Array<[string, number, number]> = [['card', 0.7, 0.4], ['letter', 0.5, 0.707], ['brochure', 0.9, 0.64]];
	const paperMats = paperKinds.map(([k]) => paperMat(k));
	const sheets: Array<{ mesh: THREE.Mesh; phase: number; spin: number; drift: number; layer: number }> = [];
	const SHEETS = high ? 18 : 10;
	for (let i = 0; i < SHEETS; i++) {
		const k = i % 3;
		const mesh = new THREE.Mesh(new THREE.PlaneGeometry(paperKinds[k][1], paperKinds[k][2]), paperMats[k]);
		scene.add(mesh);
		sheets.push({ mesh, phase: i / SHEETS, spin: (rand() - 0.5) * 2.4, drift: (rand() - 0.5) * 1.2, layer: rand() });
	}
	const flat = (w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, rz: number) => {
		const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
		m.position.set(PRINT_TABLE[0] + x, PRINT_TABLE[1] + y, PRINT_TABLE[2] + z);
		m.rotation.set(-Math.PI / 2, 0, rz);
		scene.add(m);
		return m;
	};
	{
		// the table's surface, just catching the light
		const top = new THREE.Mesh(new RoundedBoxGeometry(5.4, 0.08, 4.0, 2, 0.04), new THREE.MeshStandardMaterial({ color: 0x0d0d10, metalness: 0.3, roughness: 0.55 }));
		top.position.set(PRINT_TABLE[0] + 0.3, PRINT_TABLE[1] - 0.06, PRINT_TABLE[2]);
		scene.add(top);
		// what has already landed
		for (let i = 0; i < 12; i++) {
			const k = i % 3;
			const m = new THREE.Mesh(new THREE.PlaneGeometry(paperKinds[k][1], paperKinds[k][2]), paperMats[k]);
			m.position.set(PRINT_STACK[0] + (rand() - 0.5) * 0.3, PRINT_STACK[1] + 0.01 + i * 0.012, PRINT_STACK[2] + (rand() - 0.5) * 0.4);
			m.rotation.set(-Math.PI / 2, 0, (rand() - 0.5) * 0.6);
			scene.add(m);
		}
		// finished work laid out: brochure, letterhead, a fan of cards, the card's back
		flat(1.8, 1.28, paperMats[2], -0.2, 0.01, -1.3, 0.1);
		flat(1.06, 1.5, paperMats[1], -1.65, 0.015, 0.25, -0.16);
		const back = paperMat('cardback');
		for (let i = 0; i < 5; i++) {
			const c = flat(0.77, 0.44, i === 4 ? back : paperMats[0], 0.9 + i * 0.05, 0.02 + i * 0.004, 0.75 - i * 0.03, 0.55 - i * 0.2);
			if (i === 4) c.position.set(PRINT_TABLE[0] + 0.1, PRINT_TABLE[1] + 0.04, PRINT_TABLE[2] + 1.35);
		}
		// packaging: a tea box standing on the table
		const front = paperMat('teabox');
		const side = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.18, 0.13) });
		const teaBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.02, 0.36), [side, side, side, side, front, side]);
		teaBox.position.set(PRINT_TABLE[0] + 1.6, PRINT_TABLE[1] + 0.51, PRINT_TABLE[2] - 0.9);
		teaBox.rotation.y = -0.55;
		scene.add(teaBox);
	}
	const bez = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, t: number, out: THREE.Vector3) => {
		const u = 1 - t;
		return out.set(0, 0, 0)
			.addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t)
			.addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
	};
	const slotP = v3(PRINT_SLOT), stackP = v3(PRINT_STACK);
	const lift = new THREE.Vector3(), fall = new THREE.Vector3(), rest = new THREE.Vector3();

	/* the end of the thread: a pulsing ring */
	const endRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.02, 8, 80), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.5, 0.35), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending }));
	endRing.position.copy(v3(END));
	endRing.lookAt(END[0], END[1], END[2] + 10);
	scene.add(endRing);

	/* beacons over each station, bright in the finale */
	const beacons = [SPARK, DESIGN, BUILD, RING, PROOF, PRINT, END].map((p) => {
		const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(2, 0.6, 0.45), ...additive, opacity: 0 }));
		s.position.set(p[0], p[1] + 0.2, p[2]);
		s.scale.setScalar(7);
		scene.add(s);
		return s;
	});

	/* small figures floating near the stations */
	const chipSpots: V3[] = [
		[-21.6, 3.8, -16.5], [-22.2, -0.4, -26.2],
		[-26.3, 4.4, -43.5], [-21.2, 4.3, -44.5], [-22.4, -0.2, -40.5],
		[-3.2, 3.9, -29.5], [3.4, 0.3, -27.2], [1.8, 4.2, -33.6], [-2.6, -0.2, -24.8], [4.6, 3.4, -31.4], [-4.8, 1.0, -33.0],
		[11.3, 4.0, -15.6], [16.2, 0.2, -10.2], [27.6, 3.4, -24.2],
	];
	const chips: THREE.Sprite[] = [];
	chipSpots.forEach((p, i) => {
		const { tex } = screenTexture('chip:' + (i % CHIPS.length), PROOF, false);
		const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.92 }));
		s.position.set(p[0], p[1], p[2]);
		s.scale.set(0.95, 0.266, 1);
		s.userData.bob = i * 1.7;
		floating.push(s);
		chips.push(s);
		scene.add(s);
	});

	progress(0.75);

	/* camera shots ------------------------------------------------------------ */
	/**
	 * A keyframe. shift moves the subject across the frame (a lens shift, in
	 * screen units) so it sits clear of the words: + is right, then up.
	 */
	interface Shot { p: number; pos: V3; at: V3; fov: number; up?: V3; shift?: [number, number]; reach?: V3 }
	const P = (x: number, y: number, z: number, base: V3): V3 => [base[0] + x, base[1] + y, base[2] + z];
	const towardProof = new THREE.Vector3(PROOF[0] - 6.5, 0, PROOF[2] + 22.5).normalize();
	/** Inside the ring, between its centre and screen i, looking out at the screen; da swings the camera round. */
	const throughRing = ringPoint(DIAG, 1.5, RING_FLOOR);
	const focus = (i: number, da: number): Pick<Shot, 'pos' | 'at' | 'reach'> => {
		const s = RING_SCREENS[i];
		return { pos: ringPoint(s.angle + da, 2.45, 2.4), at: ringPoint(s.angle, RING_RADIUS, s.y - 0.05), reach: throughRing };
	};
	const L: [number, number] = [0.27, 0]; // words on the left: subject to the right
	const R: [number, number] = [-0.27, 0];

	const shots: Shot[] = [
		// the spark, and the idea
		{ p: 0.0, pos: [-26.0, 0.8, 5.2], at: [-25.0, 0.25, -1], fov: 36, shift: [0.22, 0.04] },
		{ p: 0.055, pos: [-25.4, 0.65, 2.4], at: [-23.9, 0.3, -6], fov: 42, shift: [0.2, 0] },
		{ p: 0.11, pos: [-22.3, 1.5, -3.8], at: [-24.2, 0.5, -13], fov: 46, shift: [0.18, 0] },
		// design
		{ p: 0.165, pos: [-29.5, 2.4, -14.5], at: [-20.5, 1.8, -21.5], fov: 44, shift: L },
		{ p: 0.225, pos: [-27.2, 3.4, -23.8], at: [-19.6, 1.9, -20.6], fov: 42, shift: [0.34, 0.02] },
		{ p: 0.27, pos: [-25.8, 1.6, -25.4], at: [-20.8, 0.4, -27.6], fov: 44, shift: [0.2, 0] },
		// build
		{ p: 0.31, pos: [-24.8, 0.8, -30], at: [-24, 1.4, -41], fov: 46, shift: [-0.18, 0] },
		{ p: 0.355, pos: [-21.8, -1.5, -37.4], at: [-24, 2.7, -47.6], fov: 56, shift: [-0.2, 0.04] },
		{ p: 0.405, pos: [-17.8, 1.2, -40.8], at: [-24.6, 1.9, -46.8], fov: 46, shift: [-0.22, 0] },
		{ p: 0.45, pos: [-28.5, 3.2, -53.5], at: [-21, 0.7, -61.5], fov: 50 },
		// run: the ring seen whole, then each screen close up
		{ p: 0.495, pos: ringPoint(DIAG + 180, 13.5, 5.4), at: ringPoint(DIAG, 1, 0.9), fov: 46, shift: [0.14, 0], reach: throughRing },
		{ p: 0.52, ...focus(0, 18), fov: 48, shift: L },
		{ p: 0.536, ...focus(0, -4), fov: 46, shift: L },
		{ p: 0.551, ...focus(1, 12), fov: 47, shift: L },
		{ p: 0.564, ...focus(1, -6), fov: 46, shift: L },
		{ p: 0.577, ...focus(2, 12), fov: 47, shift: L },
		{ p: 0.588, ...focus(2, -10), fov: 48, shift: [0.1, 0] },
		// decide: a look down the thread, then the other side
		{ p: 0.6, pos: ringPoint(DIAG + 150, 1.3, 4.1), at: ringPoint(DIAG - 62, 6, 1.4), fov: 54, shift: [-0.16, 0], reach: ringPoint(DIAG, 8, 0.5) },
		{ p: 0.613, ...focus(3, 14), fov: 48, shift: R },
		{ p: 0.627, ...focus(3, -4), fov: 46, shift: R },
		{ p: 0.64, ...focus(4, 12), fov: 47, shift: R },
		{ p: 0.652, ...focus(4, -6), fov: 46, shift: R },
		{ p: 0.664, ...focus(5, 12), fov: 47, shift: R },
		{ p: 0.674, ...focus(5, -8), fov: 48, shift: R },
		{ p: 0.686, pos: P(0.3, 13.5, 0.6, RING), at: P(0, RING_FLOOR - RING[1], 0, RING), fov: 52, up: [towardProof.x, 0, towardProof.z] },
		// proof
		{ p: 0.715, pos: [6.5, 4.2, -22.5], at: PROOF, fov: 48, shift: [0.2, 0] },
		{ p: 0.752, pos: P(-3.2, 1.0, -3.4, PROOF), at: P(2.5, -0.3, 4.5, PROOF), fov: 58, shift: L },
		{ p: 0.79, pos: P(5.5, 3.8, 4.8, PROOF), at: PROOF, fov: 46, shift: L },
		// print
		{ p: 0.82, pos: [29.5, 2.6, 6.5], at: [23.6, 0.4, -7], fov: 46, shift: R },
		{ p: 0.855, pos: [16.4, 2.7, -24.4], at: [21.6, -0.9, -30.9], fov: 44, shift: R, reach: PRINT },
		{ p: 0.89, pos: [19.9, 6.1, -28.1], at: [21.2, -1.25, -31.0], fov: 46, shift: R, reach: P(0, 0, -6, PRINT) },
		// the end of the thread, then up to see the letter it wrote
		{ p: 0.925, pos: [16.9, 3.6, -44.6], at: END, fov: 36, shift: [0.3, 0] },
		{ p: 0.96, pos: [8, 42, -14], at: [0, 0, -27], fov: 42, up: [0, 0.45, -0.9], shift: [0.34, 0] },
		{ p: 1.0, pos: [0, 110, -27.99], at: [0, 0, -28], fov: 40, up: [0, 0, -1], shift: [0.36, 0] },
	];
	const last = shots[shots.length - 1];

	/** Tangent of half the vertical field of view: wider on tall screens, so a phone still sees the set. */
	const lensTan = (fov: number, aspect: number) =>
		Math.tan(THREE.MathUtils.degToRad(fov / 2)) * Math.min(2.1, Math.max(1, 0.98 / aspect));
	/** On tall screens the words sit at the bottom, so subjects move up instead of sideways. */
	const PORTRAIT_SHIFT = 0.26;

	// how much of the thread each shot has drawn: just past what it looks at
	const draws: number[] = [];
	shots.forEach((s, i) => {
		if (i === 0) return draws.push(0);
		if (s.p >= 0.96) return draws.push(1);
		const u = nearestU(v3(s.reach ?? s.at), Math.max(0, draws[i - 1] - 0.08));
		draws.push(Math.min(1, Math.max(draws[i - 1], u + 0.035)));
	});

	let posCurve: THREE.CatmullRomCurve3, atCurve: THREE.CatmullRomCurve3;
	function buildCurves(aspect: number) {
		// the finale frames the whole N, whatever the screen's shape, beside or above the words
		const half = lensTan(last.fov, aspect);
		const h = aspect < 0.9
			? Math.max(34 / ((1 - PORTRAIT_SHIFT) * half), 27 / (half * aspect))
			: Math.max(40 / half, 26.5 / ((0.95 - last.shift![0]) * half * aspect));
		last.pos = [0, h, -27.99];
		shots[shots.length - 2].pos = [8, h * 0.4, -14];
		posCurve = new THREE.CatmullRomCurve3(shots.map((s) => v3(s.pos)), false, 'centripetal');
		atCurve = new THREE.CatmullRomCurve3(shots.map((s) => v3(s.at)), false, 'centripetal');
	}
	buildCurves(16 / 9);

	const upA = new THREE.Vector3(), upB = new THREE.Vector3(), upTmp = new THREE.Vector3(0, 1, 0);
	const camPos = new THREE.Vector3(), camAt = new THREE.Vector3();
	const camRight = new THREE.Vector3(), camUp = new THREE.Vector3(), fwd = new THREE.Vector3();
	const lastFwd = new THREE.Vector3(0, 0, -1), lastPos = new THREE.Vector3();
	const turn = { yaw: 0, pitch: 0 };
	let speed = 0;

	/* post-processing ---------------------------------------------------------- */
	const composer = new EffectComposer(renderer);
	composer.addPass(new RenderPass(scene, camera));
	const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), high ? 0.72 : 0.6, 0.36, 0.84);
	composer.addPass(bloom);
	composer.addPass(new OutputPass());
	const finish = new ShaderPass(FinishShader);
	composer.addPass(finish);

	let W = 1, H = 1;
	function resize(w: number, h: number) {
		W = Math.max(1, w);
		H = Math.max(1, h);
		camera.aspect = W / H;
		camera.updateProjectionMatrix();
		renderer.setPixelRatio(pixelRatio);
		renderer.setSize(W, H, false);
		composer.setPixelRatio(pixelRatio);
		composer.setSize(W, H);
		const bloomScale = high ? 0.5 : 0.35;
		bloom.resolution.set(W * bloomScale, H * bloomScale);
		finish.uniforms.uRes.value.set(W * pixelRatio, H * pixelRatio);
		buildCurves(W / H);
	}

	/* frame -------------------------------------------------------------------- */
	const tmp = new THREE.Vector3();
	let frameTimes = 0, frameCount = 0;

	function frame(p: number, t: number, dt: number, mx: number, my: number) {
		time.value = t;

		// which shot are we between?
		let i = 0;
		while (i < shots.length - 2 && p > shots[i + 1].p) i++;
		const a = shots[i], b = shots[i + 1];
		const f = clamp((p - a.p) / (b.p - a.p));
		const u = (i + f) / (shots.length - 1);
		posCurve.getPoint(u, camPos);
		atCurve.getPoint(u, camAt);
		const aspect = W / H;
		camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(lensTan(a.fov + (b.fov - a.fov) * f, aspect)));
		upA.set(...(a.up ?? [0, 1, 0])).normalize();
		upB.set(...(b.up ?? [0, 1, 0])).normalize();
		upTmp.copy(upA).lerp(upB, smooth(0, 1, f)).normalize();
		const draw = draws[i] + (draws[i + 1] - draws[i]) * f;
		const finale = smooth(0.915, 0.985, p);

		// handheld drift and mouse parallax, scaled to how close the subject is
		fwd.copy(camAt).sub(camPos);
		const reach = Math.min(1.2, fwd.length() * 0.06) * (1 - finale);
		fwd.normalize();
		camRight.crossVectors(fwd, upTmp).normalize();
		camUp.crossVectors(camRight, fwd).normalize();
		if (!opts.reduced) {
			camPos.addScaledVector(camRight, (mx * 0.55 + Math.sin(t * 0.37) * 0.06) * reach)
				.addScaledVector(camUp, (-my * 0.32 + Math.sin(t * 0.53 + 1) * 0.05) * reach);
		}
		camera.position.copy(camPos);
		camera.up.copy(upTmp);
		camera.lookAt(camAt);
		camera.updateProjectionMatrix();
		// lens shift: frame the subject clear of the words
		const fs = smooth(0, 1, f);
		const sa = a.shift ?? [0, 0], sb = b.shift ?? [0, 0];
		const sx = aspect < 0.9 ? 0 : sa[0] + (sb[0] - sa[0]) * fs;
		const sy = aspect < 0.9 ? PORTRAIT_SHIFT : sa[1] + (sb[1] - sa[1]) * fs;
		const pe = camera.projectionMatrix.elements;
		pe[8] = -sx;
		pe[9] = -sy;
		camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

		// how the camera is turning and moving, for the words and the sound
		camera.getWorldDirection(fwd);
		if (dt > 0) {
			const yaw = Math.atan2(fwd.x, -fwd.z) - Math.atan2(lastFwd.x, -lastFwd.z);
			const wrap = Math.atan2(Math.sin(yaw), Math.cos(yaw));
			const pitch = Math.asin(clamp(fwd.y, -1, 1)) - Math.asin(clamp(lastFwd.y, -1, 1));
			const k = 1 - Math.exp(-dt * 6);
			turn.yaw += (wrap / dt - turn.yaw) * k;
			turn.pitch += (pitch / dt - turn.pitch) * k;
			speed += (camPos.distanceTo(lastPos) / dt - speed) * k;
		}
		lastFwd.copy(fwd);
		lastPos.copy(camPos);

		// thread
		for (const m of threadMats) {
			m.uniforms.uDraw.value = draw;
			m.uniforms.uWiden.value = finale * (m === glowMat ? 0.55 : 0.09);
			m.uniforms.uFog.value = 0.012 * (1 - finale);
		}
		at(draw, tmp);
		headSprite.position.copy(tmp);
		streak.position.copy(tmp);
		headLight.position.copy(tmp);
		const flicker = opts.reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 23) * Math.sin(t * 7.3);
		headSprite.scale.setScalar((1.1 + Math.sin(t * 2.4) * 0.1) * flicker * (1 - finale * 0.6));
		const headDist = tmp.distanceTo(camPos);
		streak.material.opacity = (1 - finale) * clamp(draw * 30) * smooth(3, 12, headDist);
		headSprite.material.opacity = (draw < 0.999 ? 1 : 1 - finale) * smooth(0.8, 3.5, headDist);
		const introGlow = 1 - smooth(0.02, 0.09, p);
		origin.scale.setScalar(1.05 + Math.sin(t * 1.7) * 0.1 + introGlow * 0.35);
		originStreak.material.opacity = 0.3 + introGlow * 0.7;

		// packets ride the drawn part of the thread
		const pos = packetGeo.attributes.position.array as Float32Array;
		for (let k = 0; k < PACKETS; k++) {
			const s = packetSeed[k];
			const uu = ((s * 7.31 + t * (0.004 + s * 0.006)) % 1) * draw;
			at(uu, tmp);
			pos[k * 3] = tmp.x + Math.sin(s * 90 + t) * 0.05;
			pos[k * 3 + 1] = tmp.y + Math.cos(s * 70 + t) * 0.05;
			pos[k * 3 + 2] = tmp.z;
		}
		packetGeo.attributes.position.needsUpdate = true;

		// fog thins for the finale so the whole letter can be seen
		fog.density = 0.03 * (1 - finale) + 0.0015 * finale;
		dustMat.uniforms.uFog.value = 0.05 * (1 - finale) + 0.004 * finale;
		dustMat.uniforms.uAlpha.value = 0.9 - finale * 0.55;
		gridMat.uniforms.uCam.value.copy(camPos);
		gridMat.uniforms.uFinale.value = finale;
		const px = (H * pixelRatio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
		dustMat.uniforms.uPx.value = packetMat.uniforms.uPx.value = px;

		// station activity, by distance from the camera
		const near = (c: THREE.Vector3, far = 26, close = 9) => smooth(far, close, camPos.distanceTo(c));
		const ringAct = Math.max(near(ringCenter, 22, 8), finale);
		ringLight.intensity = ringAct * 26;
		flowMats.forEach((m) => (m.uniforms.uAlpha.value = ringAct));
		ringFloorMat.opacity = ringAct * 0.8;
		for (const g of ringGlows) g.material.opacity = ringAct * 0.28 * (1 - finale);
		printLight.intensity = near(v3(PRINT_TABLE), 18, 6) * 10;
		penMat.uniforms.uDraw.value = smooth(0.14, 0.215, p);

		// screens boot as the camera arrives; repaint the ones in play
		const repaint = high ? 1 / 30 : 1 / 15;
		for (const s of screens) {
			const target = Math.max(near(s.station, 30, 12), finale * 0.85);
			s.on += (target - s.on) * (opts.reduced ? 1 : Math.min(1, dt * 3));
			const boot = s.on < 0.9 && !opts.reduced ? 0.75 + 0.25 * Math.sin(t * 60 + s.station.x) : 1;
			let focusK = 1;
			if (s.obj) {
				const d = s.obj.position.distanceTo(camPos);
				const facing = tmp.copy(s.obj.position).sub(camPos).normalize().dot(fwd);
				focusK = 1 - smooth(9, 5, d) * (1 - smooth(0.5, 0.9, facing)) * 0.62;
			}
			s.mat.color.setScalar(s.on * boot * focusK * s.gain);
			if (s.on > 0.02 && t - s.last >= repaint) {
				s.painter.draw(opts.reduced ? 3 : t);
				s.tex.needsUpdate = true;
				s.last = t;
			}
		}

		// proof constellation grows in
		const proofAct = Math.max(near(v3(PROOF), 20, 7), finale);
		proofLinesMat.opacity = proofAct * 0.55;
		nodeHome.forEach((home, k) => {
			const stagger = clamp(proofAct * 1.6 - (k % 19) / 30);
			const sc = nodeHub[k] < 0 ? 2.6 * proofAct : stagger * (0.8 + 0.4 * Math.sin(t * 2 + k));
			nodePos.copy(home);
			if (!opts.reduced) nodePos.y += Math.sin(t * 0.8 + k) * 0.05;
			const lens = smooth(0.7, 2.8, nodePos.distanceTo(camPos)); // nothing blooms into the lens
			nodeMatrix.compose(nodePos, nodeQuat, nodeScale.setScalar(Math.max(0.0001, sc * lens)));
			nodes.setMatrixAt(k, nodeMatrix);
		});
		nodes.instanceMatrix.needsUpdate = true;

		// the print run
		const printT = opts.reduced ? 0.4 : t;
		for (const sh of sheets) {
			const k = (printT / 6 + sh.phase) % 1;
			lift.set(slotP.x - 1.4, slotP.y + 1.0, slotP.z + sh.drift);
			fall.set(stackP.x + 1.0, stackP.y + 1.8, stackP.z + sh.drift * 0.4);
			rest.set(stackP.x + sh.drift * 0.12, stackP.y + 0.16 + sh.layer * 0.04, stackP.z + sh.drift * 0.2);
			bez(slotP, lift, fall, rest, smooth(0, 1, k), sh.mesh.position);
			const settle = 1 - smooth(0.7, 1, k);
			sh.mesh.rotation.set(-Math.PI / 2 + Math.sin(k * Math.PI) * 1.1 * settle, sh.spin * k * settle, sh.spin * 0.3 + k * sh.spin * settle);
			const sc = smooth(0, 0.05, k) * (1 - smooth(0.95, 1, k)) * smooth(1.2, 3, sh.mesh.position.distanceTo(camPos));
			sh.mesh.scale.setScalar(Math.max(0.0001, sc));
		}

		// end ring pulse, beacons, floating things
		endRing.scale.setScalar(1 + (opts.reduced ? 0 : (t * 0.6) % 1) * 0.8);
		(endRing.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 0.6) % 1);
		beacons.forEach((bk, k) => {
			bk.material.opacity = 0.12 + finale * 0.7;
			bk.scale.setScalar(5 + finale * 9 + Math.sin(t * 1.3 + k) * 0.4);
		});
		for (const c of chips) c.material.opacity = 0.92 * smooth(1.6, 3.6, c.position.distanceTo(camPos));
		if (!opts.reduced) for (const o of floating) {
			const ph = o.userData.bob as number;
			o.position.y += Math.sin(t * 0.9 + ph) * 0.0016;
			o.rotation.y += Math.sin(t * 0.4 + ph) * 0.0006;
		}

		finish.uniforms.uTime.value = t;
		finish.uniforms.uAberr.value = 0.004 + Math.min(0.01, speed * 0.0009);
		composer.render(dt);

		// keep the frame rate: lower the resolution if frames run long
		frameTimes += dt;
		frameCount++;
		if (frameCount === 60) {
			const avg = frameTimes / frameCount;
			if (avg > 0.034 && pixelRatio > 0.75) {
				pixelRatio = Math.max(0.75, pixelRatio - 0.25);
				resize(W, H);
			}
			frameTimes = 0;
			frameCount = 0;
		}
	}

	const proj = new THREE.Vector3();
	function project(p: V3): Projected {
		proj.set(p[0], p[1], p[2]);
		const depth = proj.distanceTo(camera.position);
		proj.project(camera);
		return {
			x: ((proj.x + 1) / 2) * W,
			y: ((1 - proj.y) / 2) * H,
			visible: proj.z < 1 && Math.abs(proj.x) < 1.15 && Math.abs(proj.y) < 1.15,
			depth,
		};
	}

	// paint every screen once and compile shaders before the first frame is due
	for (const s of screens) s.painter.draw(2);
	progress(0.9);
	resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
	frame(0, 0, 0, 0, 0);
	await renderer.compileAsync(scene, camera).catch(() => {});
	progress(1);

	return {
		frame,
		resize,
		project,
		turn,
		get speed() { return speed; },
	};
}
