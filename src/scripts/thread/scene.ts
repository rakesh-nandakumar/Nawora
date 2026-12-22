/**
 * The home hero's 3D film. The site no longer runs it live: scripts/hero-video
 * renders it frame by frame into the hero's video (public/video/hero), with
 * the `capture` option below. Change the film here, then render it again.
 *
 * It opens on the Nawora mark: a spark stitches it out of the dark, dot by
 * dot, in the order the thread will later run, and ignites the red dot. As
 * the visitor scrolls, the dots slide back along the stitch into the red dot,
 * which becomes a glowing thread.
 * The thread runs through six stations (design, build, grow, run, proof and
 * print). Scroll progress p (0..1) drives a camera along a hand-placed shot
 * list, and the thread draws itself just ahead of the camera. At the end the
 * camera rises to show that the thread wrote the Nawora "N", and the mark
 * condenses on the floor beneath it, dot by dot, in the order the thread ran.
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
	INDUSTRIES, industryHub, LOGO_CELL, logoCell, FINALE_CELL, finaleCell,
	PORTAL, PORTAL_RADIUS, GROW, CAMPAIGN, CREATOR, SEARCH,
} from './world';
import { LOGO_RADII, LOGO_THREAD_ORDER, LOGO_RED_INDEX, LOGO_DOT_FILL, LOGO_GHOST } from './logo';
import { painter, CHIPS, type Painter } from './screens';

export type Cue = 'ignite' | 'portal' | 'formed' | 'unformed';

export interface SceneOptions {
	tier: 'high' | 'low';
	reduced: boolean;
	onProgress?: (k: number) => void;
	/** Moments the sound can follow: the red dot igniting, the ring light passed, the mark formed. */
	onCue?: (cue: Cue) => void;
	/**
	 * Offline rendering for the video (scripts/hero-video): a fixed pixel ratio (rendered large, then
	 * scaled down, for clean edges), every screen repainted on every frame from sharper canvases, the
	 * glow sized as at `bloomRatio` on a live page, and grain at `grain` (0.045 live).
	 */
	capture?: { pixelRatio: number; bloomRatio: number; grain: number; texScale: number };
}

export interface Projected { x: number; y: number; visible: boolean; depth: number }

export interface SceneApi {
	/** Renders progress p at time t (seconds); mouse in -1..1. */
	frame(p: number, t: number, dt: number, mx: number, my: number): void;
	resize(w: number, h: number): void;
	project(at: V3): Projected;
	/** Starts the opening: the mark assembles and its red dot ignites. */
	start(): void;
	/** Plays the opening again from the start (the story's replay). */
	restart(): void;
	/** Shows the ending as already landed, with no drop: for the still last frame. */
	land(): void;
	/** Musical time in beats, set by the conductor; the red dot's heartbeat follows it. */
	beat: number;
	/** Camera turn rate (radians per second), smoothed, for the text's parallax. */
	turn: { yaw: number; pitch: number };
	/** Camera speed in world units per second, smoothed, for the sound. */
	speed: number;
	/** Capture only: steps the story (its state moves on) without drawing it, to reach a frame quickly. */
	dry: boolean;
}

const v3 = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
	const k = clamp((v - a) / (b - a));
	return k * k * (3 - 2 * k);
};
/** Ease out with a little overshoot. */
const back = (k: number) => {
	if (k <= 0) return 0;
	if (k >= 1) return 1;
	const x = k - 1;
	return 1 + 2.70158 * x * x * x + 1.70158 * x * x;
};
/** A heartbeat over two beats: lub on the beat, dub a quarter-beat later. */
const heartbeat = (beat: number) => {
	const f = ((beat / 2) % 1 + 1) % 1;
	const pulse = (c: number) => Math.exp(-Math.pow((f - c) * 18, 2));
	return pulse(0) + pulse(1) + 0.62 * pulse(0.125);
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

/** A beam of light standing up from the floor: brightest at its foot and where it is seen edge on. */
const PILLAR_VERT = /* glsl */ `
	varying float vH;
	varying float vF;
	void main() {
		vH = uv.y;
		vec4 mv = modelViewMatrix * vec4(position, 1.0);
		vF = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
		gl_Position = projectionMatrix * mv;
	}
`;

const PILLAR_FRAG = /* glsl */ `
	uniform vec3 uColor;
	uniform float uAlpha;
	varying float vH;
	varying float vF;
	void main() {
		float a = uAlpha * pow(1.0 - vH, 2.2) * pow(vF, 1.6);
		gl_FragColor = vec4(uColor * a, a);
	}
`;

/** The spark's stitch through the mark: bright at the spark, fading behind it, nothing ahead. */
const STITCH_FRAG = /* glsl */ `
	uniform float uHead;
	uniform float uTail;
	uniform float uAlpha;
	uniform vec3 uColor;
	varying float vU;
	varying vec3 vN;
	varying vec3 vV;
	void main() {
		float behind = uHead - vU;
		if (behind < 0.0) discard;
		float facing = abs(dot(normalize(vN), normalize(vV)));
		float a = exp(-behind / uTail) * uAlpha * (0.35 + 0.65 * facing);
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

/** Textured points with their own alpha: hearts rising from the posts, leads flying to the thread. */
const SPRITE_VERT = /* glsl */ `
	attribute float aSize;
	attribute float aAlpha;
	attribute float aSeed;
	uniform float uPx;
	varying float vA;
	varying float vSeed;
	void main() {
		vec4 mv = modelViewMatrix * vec4(position, 1.0);
		float d = -mv.z;
		gl_PointSize = aSize * uPx / max(d, 0.1);
		vA = aAlpha * smoothstep(0.6, 2.4, d);
		vSeed = aSeed;
		gl_Position = projectionMatrix * mv;
	}
`;

const SPRITE_FRAG = /* glsl */ `
	uniform sampler2D uMap;
	uniform vec3 uColor;
	uniform vec3 uColor2;
	uniform float uAlpha;
	varying float vA;
	varying float vSeed;
	void main() {
		float m = texture2D(uMap, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)).a;
		float a = m * vA * uAlpha;
		if (a < 0.003) discard;
		vec3 col = mix(uColor, uColor2, step(0.64, vSeed));
		gl_FragColor = vec4(col * a, a);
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
	uniform vec2 uWaveC;
	uniform float uWave;
	uniform float uWaveA;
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
		// the shockwave when the mark forms: a red ring racing across the floor
		float ring = exp(-pow((distance(vW.xz, uWaveC) - uWave) * 0.3, 2.0)) * uWaveA;
		vec3 col = vec3(0.95, 0.9, 0.86) * a + vec3(1.8, 0.32, 0.2) * ring * (0.15 + minor * 0.5 + major);
		gl_FragColor = vec4(col, max(a, ring * 0.7));
	}
`;

/** Speed blur, a touch of chromatic aberration, vignette, flash and film grain, after tone mapping. */
const FinishShader = {
	defines: { TAPS: 1 },
	uniforms: {
		tDiffuse: { value: null },
		uTime: { value: 0 },
		uAberr: { value: 0.006 },
		uBlur: { value: 0 },
		uFlash: { value: 0 },
		uGrain: { value: 0.045 },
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
		uniform float uBlur;
		uniform float uFlash;
		uniform float uGrain;
		uniform vec2 uRes;
		varying vec2 vUv;
		float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
		vec3 tap(vec2 uv, vec2 off) {
			return vec3(texture2D(tDiffuse, uv + off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - off).b);
		}
		void main() {
			vec2 c = vUv - 0.5;
			float d = dot(c, c);
			vec2 off = c * uAberr * (0.4 + d * 3.0);
			vec3 col = tap(vUv, off);
			#if TAPS > 1
			if (uBlur > 0.0015) {
				// zoom blur toward the centre, stronger at the edges, as the camera rushes
				float tw = 1.0;
				for (int i = 1; i < TAPS; i++) {
					float k = float(i) / float(TAPS - 1);
					float w = 1.0 - k * 0.55;
					col += tap(vUv - c * uBlur * k, off) * w;
					tw += w;
				}
				col /= tw;
			}
			#endif
			col *= 1.0 - smoothstep(0.12, 0.62, d) * 0.7;
			col += uFlash * vec3(1.0, 0.9, 0.84) * (1.0 - d * 1.6);
			col += (hash(vUv * uRes + fract(uTime) * 91.0) - 0.5) * uGrain;
			gl_FragColor = vec4(col, 1.0);
		}
	`,
};

/* textures -------------------------------------------------------------------- */

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
	const c = document.createElement('canvas');
	c.width = c.height = size;
	draw(c.getContext('2d')!, size);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

const glowTexture = () => canvasTexture(256, (g) => {
	const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
	r.addColorStop(0, 'rgba(255,255,255,1)');
	r.addColorStop(0.08, 'rgba(255,236,226,0.9)');
	r.addColorStop(0.22, 'rgba(255,110,80,0.35)');
	r.addColorStop(0.5, 'rgba(255,58,38,0.08)');
	r.addColorStop(1, 'rgba(255,40,20,0)');
	g.fillStyle = r;
	g.fillRect(0, 0, 256, 256);
});

/** A thin bright ring, for shockwaves. */
const ringTexture = () => canvasTexture(256, (g) => {
	const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
	r.addColorStop(0, 'rgba(255,255,255,0)');
	r.addColorStop(0.7, 'rgba(255,255,255,0)');
	r.addColorStop(0.86, 'rgba(255,255,255,0.9)');
	r.addColorStop(0.9, 'rgba(255,255,255,1)');
	r.addColorStop(1, 'rgba(255,255,255,0)');
	g.fillStyle = r;
	g.fillRect(0, 0, 256, 256);
});

const heartTexture = () => canvasTexture(128, (g, s) => {
	const x = s / 2, y = s * 0.54, w = s * 0.74, h = w * 0.9;
	g.beginPath();
	g.moveTo(x, y + h * 0.42);
	g.bezierCurveTo(x - w * 0.08, y + h * 0.3, x - w * 0.5, y + h * 0.08, x - w * 0.5, y - h * 0.17);
	g.bezierCurveTo(x - w * 0.5, y - h * 0.42, x - w * 0.22, y - h * 0.5, x, y - h * 0.26);
	g.bezierCurveTo(x + w * 0.22, y - h * 0.5, x + w * 0.5, y - h * 0.42, x + w * 0.5, y - h * 0.17);
	g.bezierCurveTo(x + w * 0.5, y + h * 0.08, x + w * 0.08, y + h * 0.3, x, y + h * 0.42);
	g.closePath();
	g.shadowColor = '#fff';
	g.shadowBlur = s * 0.08;
	g.fillStyle = '#fff';
	g.fill();
});

/**
 * Lets each instance of a lit, instanced material glow on its own. Heat 0..1
 * runs it up to red-hot; past 1 it goes white-hot. Returns the per-instance
 * heat values (set them, then flag needsUpdate).
 */
function addHeat(mat: THREE.MeshStandardMaterial, geo: THREE.BufferGeometry, count: number) {
	const heat = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
	heat.setUsage(THREE.DynamicDrawUsage);
	geo.setAttribute('aHeat', heat);
	mat.onBeforeCompile = (sh) => {
		sh.vertexShader = sh.vertexShader
			.replace('#include <common>', '#include <common>\nattribute float aHeat;\nvarying float vHeat;')
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = aHeat;');
		sh.fragmentShader = sh.fragmentShader
			.replace('#include <common>', '#include <common>\nvarying float vHeat;')
			.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.75 * clamp(vHeat, 0.0, 1.0);')
			.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3.0, 0.4, 0.24) * min(vHeat, 1.0) + vec3(2.2, 2.0, 1.85) * max(vHeat - 1.0, 0.0);');
	};
	return heat;
}

/* the scene ------------------------------------------------------------------- */

export async function createScene(canvas: HTMLCanvasElement, opts: SceneOptions): Promise<SceneApi> {
	const high = opts.tier === 'high';
	const progress = opts.onProgress ?? (() => {});
	const cue = (c: Cue) => { if (!prerolling) opts.onCue?.(c); };

	const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
	renderer.setClearColor(0x000000, 1);
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.toneMappingExposure = 1.05;
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	// sharp on every screen: phones and tablets have few CSS pixels, so they can afford their density
	// (up to 2x); big desktop screens stop at 1.5x. If frames run long it steps down, but a small
	// screen never drops below 1x, where it would turn soft and blocky.
	const capture = opts.capture;
	const smallScreen = window.innerWidth * window.innerHeight < 1_000_000;
	const maxRatio = capture ? capture.pixelRatio : Math.min(window.devicePixelRatio || 1, smallScreen ? 2 : high ? 1.5 : 1.25);
	const minRatio = capture ? maxRatio : smallScreen ? Math.min(1, maxRatio) : 0.6;
	let pixelRatio = maxRatio;
	renderer.setPixelRatio(pixelRatio);

	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0x000000);
	const fog = new THREE.FogExp2(0x000000, 0.03);
	scene.fog = fog;

	const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 600);
	/** Objects that bob gently in place. */
	const floating: THREE.Object3D[] = [];
	const anisotropy = Math.min(capture ? 16 : 8, renderer.capabilities.getMaxAnisotropy());
	const glow = glowTexture();
	const ringTex = ringTexture();
	const time = { value: 0 };
	// scratch values for the per-frame work
	const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), qId = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
	const Z_AXIS = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);

	/* lights */
	const hemi = new THREE.HemisphereLight(0x8a96ff, 0x140806, 0.5);
	scene.add(hemi);
	const headLight = new THREE.PointLight(0xff5236, 24, 14, 1.6);
	scene.add(headLight);
	const ringLight = new THREE.PointLight(0xff4a30, 0, 16, 1.4);
	ringLight.position.set(RING[0], RING[1] + 0.4, RING[2]);
	scene.add(ringLight);
	const printLight = new THREE.PointLight(0xfff0e0, 0, 12, 1.4);
	printLight.position.set(PRINT_TABLE[0] - 0.5, 3.2, PRINT_TABLE[2] + 1);
	scene.add(printLight);
	// two lights that travel with the story: key and rim on the mark, the ring lights at the grow station, the sky over the finale
	const keyLight = new THREE.PointLight(0xfff4ea, 0, 18, 1.4);
	const rimLight = new THREE.PointLight(0xffe6dc, 0, 14, 1.4);
	scene.add(keyLight, rimLight);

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

	progress(0.3);

	/* the head of the thread: a spark with a light and an anamorphic streak */
	const headSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1.8, 1.3, 1.1), ...additive }));
	headSprite.scale.setScalar(1.6);
	const streak = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(0.9, 0.28, 0.2), ...additive }));
	streak.scale.set(7, 0.14, 1);
	scene.add(headSprite, streak);

	// the glow round the red dot, where the story begins
	const sparkV = v3(SPARK);
	const origin = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1.5, 1.0, 0.85), ...additive }));
	origin.position.copy(sparkV);
	origin.scale.setScalar(1.6);
	const originStreak = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(0.8, 0.22, 0.15), ...additive }));
	originStreak.position.copy(sparkV);
	originStreak.scale.set(12, 0.16, 1);
	scene.add(origin, originStreak);

	/*
	 * The cold open: the Nawora mark, built of real spheres. Out of a faint 7 x 7
	 * grid, a spark stitches the N dot by dot, in the order the thread will run
	 * later, faster and faster, and ignites the red dot. A shockwave runs back
	 * through the letter. Scrolling reels the dots back along the stitch into
	 * the red dot, which swells, and becomes the thread.
	 */
	const markOrder = LOGO_THREAD_ORDER.filter((i) => i !== LOGO_RED_INDEX);
	const markN = markOrder.length;
	const dotR = LOGO_CELL * LOGO_DOT_FILL;
	const markHome = markOrder.map((i) => v3(logoCell(i)));
	/** Distance of each dot from the red dot, in cells: shockwaves and heartbeats ripple outward by it. */
	const markRipple = markOrder.map((i) => Math.hypot(Math.floor(i / 7), 6 - (i % 7)));
	const markGeo = new THREE.SphereGeometry(1, 40, 26);
	const markMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.3, metalness: 0.12, emissive: 0xfaf8f5, emissiveIntensity: 0.015 });
	const markHeat = addHeat(markMat, markGeo, markN);
	const markDots = new THREE.InstancedMesh(markGeo, markMat, markN);
	markDots.frustumCulled = false;
	scene.add(markDots);
	// the faint grid the N is picked out of: every cell starts as a ghost dot
	const ghostMat = new THREE.MeshBasicMaterial({ color: 0xfaf8f5, transparent: true, opacity: 0, depthWrite: false });
	const ghostDots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), ghostMat, LOGO_RADII.length);
	ghostDots.frustumCulled = false;
	LOGO_RADII.forEach((_, cell) => ghostDots.setMatrixAt(cell, m4.compose(v3(logoCell(cell)), qId, s3.setScalar(dotR * LOGO_GHOST * 1.6))));
	scene.add(ghostDots);
	const redDotMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 0.32, 0.2), toneMapped: false });
	const redDot = new THREE.Mesh(new THREE.SphereGeometry(dotR, 48, 32), redDotMat);
	redDot.position.copy(sparkV);
	scene.add(redDot);
	const shock = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, color: new THREE.Color(2.4, 0.7, 0.5), ...additive, opacity: 0 }));
	shock.position.copy(sparkV);
	scene.add(shock);

	/** The stitch: through every dot in thread order, ending at the red dot. */
	const stitch = new THREE.CatmullRomCurve3([...markHome, sparkV.clone()], false, 'centripetal');
	const stitchLens = stitch.getLengths(markN * 24);
	/** How far along the stitch (by length, 0..1) each stop is. */
	const stopU = Array.from({ length: markN + 1 }, (_, k) => stitchLens[k * 24] / stitchLens[markN * 24]);
	/** Dot size at each stop, the red dot last. */
	const stopR = [...markOrder.map((i) => LOGO_RADII[i]), 1];
	const stitchMat = new THREE.ShaderMaterial({
		vertexShader: THREAD_VERT, fragmentShader: STITCH_FRAG,
		uniforms: { uWiden: { value: 0 }, uHead: { value: 0 }, uTail: { value: 0.09 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(2.6, 0.38, 0.22) } },
		...additive,
	});
	const stitchLine = new THREE.Mesh(new THREE.TubeGeometry(stitch, markN * 16, 0.017, 6, false), stitchMat);
	stitchLine.frustumCulled = false;
	const seeker = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(2.3, 1.5, 1.3), ...additive, opacity: 0 }));
	const seekerStreak = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(0.9, 0.24, 0.16), ...additive, opacity: 0 }));
	scene.add(stitchLine, seeker, seekerStreak);
	const STITCH_AT = 0.8; // seconds after the start: the spark sets off from the foot of the N
	const STITCH_T = 1.75; // and reaches the red dot this much later, gathering speed
	const STITCH_EASE = 1.75;
	const IGNITE = STITCH_AT + STITCH_T;
	/** Where the spark is along the stitch at a time, in stops (0..markN). */
	const stitchHead = (s: number) => markN * Math.pow(clamp((s - STITCH_AT) / STITCH_T), STITCH_EASE);
	/** When the spark reaches stop j. */
	const popAt = markOrder.map((_, j) => STITCH_AT + STITCH_T * Math.pow(j / markN, 1 / STITCH_EASE));
	const stopToU = (h: number) => {
		const k = Math.min(markN - 1, Math.max(0, Math.floor(h)));
		return stopU[k] + (stopU[k + 1] - stopU[k]) * clamp(h - k);
	};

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
	const gridMat = new THREE.ShaderMaterial({
		vertexShader: GRID_VERT, fragmentShader: GRID_FRAG,
		uniforms: { uCam: { value: new THREE.Vector3() }, uFinale: { value: 0 }, uWaveC: { value: new THREE.Vector2() }, uWave: { value: 0 }, uWaveA: { value: 0 } },
		...additive,
	});
	const grid = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), gridMat);
	grid.rotation.x = -Math.PI / 2;
	grid.position.set(0, -3.4, -30);
	scene.add(grid);

	progress(0.42);

	/** Everything from here to the end ring belongs to the stations: it folds away for the finale. */
	const propsFrom = scene.children.length;

	/* screens ----------------------------------------------------------------- */
	/** obj, when set, is the screen's frame: screens the camera is close to but not facing dim a little. */
	interface Screen { painter: Painter; tex: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial; station: THREE.Vector3; on: number; last: number; gain: number; obj?: THREE.Object3D; world: THREE.Vector3 }
	/** Light screens are held down a little so their whites don't bloom. */
	const GAIN: Record<string, number> = { brand: 0.72, wire: 0.8, web: 0.76, pos: 0.9, phone: 0.88, post0: 0.86, post1: 0.9, post2: 0.86, post3: 0.84, post4: 0.88, post5: 0.88, creator: 0.84 };
	const screens: Screen[] = [];
	const texScale = capture ? capture.texScale : high ? 1 : 0.85;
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
		if (p.live && live) screens.push({ painter: p, tex, mat, station: v3(station), on: 0, last: -1, gain: GAIN[kind] ?? 0.96, world: v3(station) });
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
	/** A thin rod between two points, for stands and tripods. */
	const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
	function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, parent: THREE.Object3D) {
		const m = new THREE.Mesh(rodGeo, bezelMat);
		m.position.copy(a).add(b).multiplyScalar(0.5);
		m.quaternion.setFromUnitVectors(UP, p3.copy(b).sub(a).normalize());
		m.scale.set(r, a.distanceTo(b), r);
		parent.add(m);
		return m;
	}

	// design station: the brand artboard, a wireframe screen, a pen curve and the brand's colours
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

		// Nawora red, paper, gold and ink, as spheres
		const swatches: Array<[number, number]> = [[0xe1251b, 0.35], [0xfaf8f5, 0.12], [0xc9a227, 0.2], [0x1a2a4a, 0.5]];
		swatches.forEach(([col, glowK], i) => {
			const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 20), new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.1, emissive: col, emissiveIntensity: glowK }));
			m.position.set(ARTBOARD[0] - 0.7 - i * 0.12, ARTBOARD[1] + 2.35 + (i % 2) * 0.25, ARTBOARD[2] + 2.6 - i * 0.62);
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
	const penMat = new THREE.ShaderMaterial({ vertexShader: THREAD_VERT, fragmentShader: THREAD_FRAG, uniforms: threadUniforms({ color: new THREE.Color(2.2, 2.1, 2.0), core: 0.5, head: 1, flow: 40, near: 3.5 }), ...additive });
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

	progress(0.5);

	/* grow: a ring light on the thread, haloed by a feed of posts; a creator's
	   rig, the campaign's dashboard and a search screen around it */
	const growV = v3(GROW);
	const portalU = nearestU(v3(PORTAL));
	const portalPos = at(portalU, new THREE.Vector3());
	const portalTan = curve.getTangentAt(portalU).normalize();
	/** Screen right and up for a camera looking along the thread through the ring. */
	const portalRight = new THREE.Vector3().crossVectors(portalTan, UP).normalize();
	const portalUp = new THREE.Vector3().crossVectors(portalRight, portalTan).normalize();
	const portalLight = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 2.2, 2.1), toneMapped: false });
	const portalHaze = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.27, 0.25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
	{
		const g = new THREE.Group();
		g.position.copy(portalPos);
		g.lookAt(p3.copy(portalPos).add(portalTan));
		g.add(new THREE.Mesh(new THREE.TorusGeometry(PORTAL_RADIUS, 0.05, 12, 220), portalLight));
		const housing = new THREE.Mesh(new THREE.TorusGeometry(PORTAL_RADIUS + 0.03, 0.11, 12, 160), bezelMat);
		housing.position.z = 0.1;
		g.add(housing);
		const haze = new THREE.Mesh(new THREE.TorusGeometry(PORTAL_RADIUS, 0.32, 8, 140), portalHaze);
		g.add(haze);
		scene.add(g);
		// a stand down to the floor
		rod(p3.copy(portalPos).addScaledVector(portalUp, -PORTAL_RADIUS - 0.1).clone(), new THREE.Vector3(portalPos.x, -3.4, portalPos.z), 0.035, scene);
	}
	const approach = portalPos.clone().addScaledVector(portalTan, -7).addScaledVector(UP, 0.8);
	const feedPhones = [-114, -64, -18, 28, 74, 122].map((deg, k) => {
		const a = THREE.MathUtils.degToRad(deg);
		const ph = monitor('post' + k, 0.74, 1.5, GROW, true);
		ph.position.copy(portalPos)
			.addScaledVector(portalRight, Math.sin(a) * 3.55)
			.addScaledVector(portalUp, Math.cos(a) * 3.55)
			.addScaledVector(portalTan, -0.5 - Math.abs(Math.sin(a)) * 0.4);
		ph.lookAt(approach);
		ph.userData.bob = 11 + k * 1.3;
		floating.push(ph);
		return ph;
	});
	{
		const camp = monitor('campaign', SCREEN_W * 1.15, SCREEN_H * 1.15, GROW);
		camp.position.copy(v3(CAMPAIGN.pos));
		camp.lookAt(v3(CAMPAIGN.face));
		const srch = monitor('search', SCREEN_W, SCREEN_H, GROW);
		srch.position.copy(v3(SEARCH.pos));
		srch.lookAt(v3(SEARCH.face));
	}
	// the creator's rig: phone, a small ring light round it, a tripod
	const rig = new THREE.Group();
	rig.position.copy(v3(CREATOR.pos));
	rig.lookAt(v3(CREATOR.face));
	scene.add(rig);
	{
		rig.add(monitor('creator', 0.62, 1.3, GROW, true));
		const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.026, 10, 140), portalLight);
		ring.position.z = -0.04;
		const housing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.06, 10, 120), bezelMat);
		housing.position.z = -0.1;
		rig.add(ring, housing);
		const floorY = -3.4 - CREATOR.pos[1];
		const head = new THREE.Vector3(0, -0.72, -0.12);
		rod(new THREE.Vector3(0, -0.98, -0.1), head, 0.02, rig);
		rod(head, new THREE.Vector3(0, -1.6, -0.12), 0.03, rig);
		for (let k = 0; k < 3; k++) {
			const a = (k / 3) * Math.PI * 2 + 0.5;
			rod(new THREE.Vector3(0, -1.6, -0.12), new THREE.Vector3(Math.sin(a) * 0.95, floorY, -0.12 + Math.cos(a) * 0.95), 0.022, rig);
		}
	}
	// hearts rising off the posts, and leads flying from them into the thread
	const heartTex = heartTexture();
	const spriteMat = (map: THREE.Texture, a: THREE.Color, b: THREE.Color) => new THREE.ShaderMaterial({
		vertexShader: SPRITE_VERT, fragmentShader: SPRITE_FRAG,
		uniforms: { uMap: { value: map }, uPx: { value: 500 }, uColor: { value: a }, uColor2: { value: b }, uAlpha: { value: 0 } },
		...additive,
	});
	function spritePoints(n: number, size: () => number, mat: THREE.ShaderMaterial) {
		const geo = new THREE.BufferGeometry();
		const pos = new Float32Array(n * 3), alpha = new Float32Array(n), seed = Float32Array.from({ length: n }, () => rand());
		geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
		geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
		geo.setAttribute('aSize', new THREE.BufferAttribute(Float32Array.from({ length: n }, size), 1));
		const pts = new THREE.Points(geo, mat);
		pts.frustumCulled = false;
		scene.add(pts);
		return { geo, pos, alpha, seed, mat };
	}
	const hearts = spritePoints(high ? 96 : 48, () => 0.2 + rand() * 0.22, spriteMat(heartTex, new THREE.Color(2.4, 0.34, 0.26), new THREE.Color(2.2, 1.5, 1.6)));
	const leads = spritePoints(high ? 36 : 20, () => 0.16 + rand() * 0.1, spriteMat(glow, new THREE.Color(2.6, 1.9, 1.3), new THREE.Color(1.4, 2.4, 1.6)));
	const leadA = new THREE.Vector3(), leadB = new THREE.Vector3();
	let portalSide = -1, portalHit = -99;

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

	/* the stations sink into the floor as the camera rises for the finale */
	const stage = new THREE.Group();
	for (const o of scene.children.slice(propsFrom)) if (!(o as THREE.Light).isLight) stage.add(o);
	scene.add(stage);
	// a black floor under the grid: what sinks below it is gone, and the mark rises out of it
	const underFloor = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshBasicMaterial({ color: 0x000000 }));
	underFloor.rotation.x = -Math.PI / 2;
	underFloor.position.set(0, -3.8, -30);
	underFloor.visible = false;
	scene.add(underFloor);

	/* the end of the thread: a pulsing ring */
	const endRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.02, 8, 80), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.5, 0.35), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending }));
	endRing.position.copy(v3(END));
	endRing.lookAt(END[0], END[1], END[2] + 10);
	scene.add(endRing);

	/*
	 * The finale: the mark, laid out on the floor under the letter. Its dots rise
	 * as pearl domes, white-hot, in the order the thread ran; then the red dot
	 * drops out of the sky and lands with a shockwave that runs through them all,
	 * and a beam of red light stands up from it.
	 */
	const FLOOR = -3.15;
	const bigOrder = LOGO_THREAD_ORDER.filter((i) => i !== LOGO_RED_INDEX);
	const discR = FINALE_CELL * LOGO_DOT_FILL;
	const DOME = 0.36; // dome height, as a share of its radius
	const dome = () => new THREE.SphereGeometry(1, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2);
	const discGeo = dome();
	const discMat = new THREE.MeshStandardMaterial({ color: 0xe6e2db, roughness: 0.36, metalness: 0.08 });
	const discHeat = addHeat(discMat, discGeo, bigOrder.length);
	const discs = new THREE.InstancedMesh(discGeo, discMat, bigOrder.length);
	discs.frustumCulled = false;
	scene.add(discs);
	const redCell = v3(finaleCell(LOGO_RED_INDEX));
	/** Each dot's distance from the red dot, for the shockwave and the heartbeat. */
	const bigDist = bigOrder.map((i) => { const c = finaleCell(i); return Math.hypot(c[0] - redCell.x, c[2] - redCell.z); });
	const redMat = new THREE.MeshStandardMaterial({ color: 0xc81a12, roughness: 0.28, metalness: 0.1, emissive: 0xe1251b, emissiveIntensity: 0.7 });
	const redDisc = new THREE.Mesh(dome(), redMat);
	redDisc.visible = false;
	scene.add(redDisc);
	const redGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(2.2, 0.35, 0.22), ...additive, opacity: 0 }));
	scene.add(redGlow);
	const ghostCells = LOGO_RADII.map((r, i) => (r > 0 ? -1 : i)).filter((i) => i >= 0);
	const ghostDiscs = new THREE.InstancedMesh(dome(), new THREE.MeshBasicMaterial({ color: 0xfaf8f5, transparent: true, opacity: 0, depthWrite: false }), ghostCells.length);
	ghostDiscs.frustumCulled = false;
	ghostCells.forEach((cell, k) => {
		const c = finaleCell(cell);
		const r = discR * LOGO_GHOST;
		ghostDiscs.setMatrixAt(k, m4.compose(p3.set(c[0], FLOOR - 0.25, c[2]), qId, s3.set(r, r * DOME, r)));
	});
	scene.add(ghostDiscs);
	const floorRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.5, 0.34), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
	floorRing.rotation.x = -Math.PI / 2;
	floorRing.position.set(redCell.x, FLOOR + 0.25, redCell.z);
	scene.add(floorRing);
	// the beam: a bright core in a soft sheath, fading as it climbs
	const pillarGeo = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0);
	const pillarMat = (color: THREE.Color) => new THREE.ShaderMaterial({ vertexShader: PILLAR_VERT, fragmentShader: PILLAR_FRAG, uniforms: { uColor: { value: color }, uAlpha: { value: 0 } }, ...additive, side: THREE.DoubleSide });
	const pillarCore = new THREE.Mesh(pillarGeo, pillarMat(new THREE.Color(3.2, 1.1, 0.8)));
	const pillarSheath = new THREE.Mesh(pillarGeo, pillarMat(new THREE.Color(1.4, 0.16, 0.08)));
	pillarCore.position.set(redCell.x, FLOOR, redCell.z);
	pillarSheath.position.copy(pillarCore.position);
	pillarCore.scale.set(1.0, 90, 1.0);
	pillarSheath.scale.set(4.4, 70, 4.4);
	pillarCore.frustumCulled = pillarSheath.frustumCulled = false;
	scene.add(pillarCore, pillarSheath);
	const DROP = 0.42; // seconds the red dot takes to fall
	const dropFrom = new THREE.Vector3();
	const WAVE = 62; // the shockwave's speed across the floor, units a second
	let formedAt = -1, impacted = false, landed = false;

	/* beacons over each station, bright in the finale */
	const beacons = [SPARK, DESIGN, BUILD, GROW, RING, PROOF, PRINT, END].map((p) => {
		const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(2, 0.6, 0.45), ...additive, opacity: 0 }));
		s.position.set(p[0], p[1] + 0.2, p[2]);
		s.scale.setScalar(7);
		scene.add(s);
		return s;
	});

	/* small figures floating near the stations (the last six are the marketing ones) */
	const chipSpots: V3[] = [
		[-21.6, 3.8, -16.5], [-22.2, -0.4, -26.2],
		[-26.3, 4.4, -43.5], [-21.2, 4.3, -44.5], [-22.4, -0.2, -40.5],
		[-3.2, 3.9, -29.5], [3.4, 0.3, -27.2], [1.8, 4.2, -33.6], [-2.6, -0.2, -24.8], [4.6, 3.4, -31.4], [-4.8, 1.0, -33.0],
		[11.3, 4.0, -15.6], [16.2, 0.2, -10.2], [27.6, 3.4, -24.2],
		[-19.2, 5.0, -57.6], [-23.2, 4.3, -60.4], [-14.0, 3.6, -52.4], [-10.6, 4.2, -48.0], [-29.0, 3.4, -60.2], [-12.4, -0.5, -50.8],
	];
	const chips: THREE.Sprite[] = [];
	chipSpots.forEach((p, i) => {
		const { tex } = screenTexture('chip:' + (i % CHIPS.length), PROOF, false);
		const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.92 }));
		s.position.set(p[0], p[1], p[2]);
		const img = tex.image as HTMLCanvasElement;
		s.scale.set(0.266 * (img.width / img.height), 0.266, 1);
		s.userData.bob = i * 1.7;
		floating.push(s);
		chips.push(s);
		stage.add(s);
	});

	progress(0.75);

	/* camera shots ------------------------------------------------------------ */
	/**
	 * A keyframe. shift moves the subject across the frame (a lens shift, in
	 * screen units) so it sits clear of the words: + is right, then up.
	 * reach overrides how far the thread is drawn; draw sets it outright.
	 */
	interface Shot { p: number; pos: V3; at: V3; fov: number; up?: V3; shift?: [number, number]; reach?: V3; draw?: number }
	const P = (x: number, y: number, z: number, base: V3): V3 => [base[0] + x, base[1] + y, base[2] + z];
	const towardProof = new THREE.Vector3(PROOF[0] - 6.5, 0, PROOF[2] + 22.5).normalize();
	/** Inside the ring, between its centre and screen i, looking out at the screen; da swings the camera round. */
	const throughRing = ringPoint(DIAG, 1.5, RING_FLOOR);
	const focus = (i: number, da: number): Pick<Shot, 'pos' | 'at' | 'reach'> => {
		const s = RING_SCREENS[i];
		return { pos: ringPoint(s.angle + da, 2.45, 2.4), at: ringPoint(s.angle, RING_RADIUS, s.y - 0.05), reach: throughRing };
	};
	/** A point near the ring light: along the thread, up, and to the right of the way through. */
	const nearPortal = (along: number, up: number, right = 0): V3 => {
		const v = portalPos.clone().addScaledVector(portalTan, along).addScaledVector(UP, up).addScaledVector(portalRight, right);
		return [v.x, v.y, v.z];
	};
	const creatorFace = v3(CREATOR.face).sub(v3(CREATOR.pos)).normalize();
	const creatorEye: V3 = [CREATOR.pos[0] + creatorFace.x * 3.4, CREATOR.pos[1] + 0.3, CREATOR.pos[2] + creatorFace.z * 3.4];
	const L: [number, number] = [0.27, 0]; // words on the left: subject to the right
	const R: [number, number] = [-0.27, 0];
	const FIN = [0, FLOOR, -30] as V3;

	const shots: Shot[] = [
		// the mark; it stays in view, clear of the words, while its dots are reeled into the red dot; then in close
		{ p: 0.0, pos: [-25.1, -0.9, 9.9], at: [-25.38, -1.38, 0], fov: 34, shift: [0.34, -0.1], draw: 0 },
		{ p: 0.026, pos: [-24.7, -0.45, 7.6], at: [-24.75, -0.75, 0], fov: 34, shift: [0.32, -0.04], draw: 0 },
		{ p: 0.042, pos: [-24.3, -0.05, 4.0], at: [-24.02, -0.05, -0.5], fov: 40, shift: [0.22, 0.02], draw: 0 },
		// the spark becomes the thread: the idea
		{ p: 0.058, pos: [-24.9, 0.75, 1.0], at: [-23.9, 0.3, -6], fov: 42, shift: [0.2, 0] },
		{ p: 0.1, pos: [-22.3, 1.5, -3.8], at: [-24.2, 0.5, -13], fov: 46, shift: [0.18, 0] },
		// design
		{ p: 0.128, pos: [-29.5, 2.4, -14.5], at: [-20.5, 1.8, -21.5], fov: 44, shift: L },
		{ p: 0.174, pos: [-27.2, 3.4, -23.8], at: [-19.6, 1.9, -20.6], fov: 42, shift: [0.34, 0.02] },
		{ p: 0.209, pos: [-25.8, 1.6, -25.4], at: [-20.8, 0.4, -27.6], fov: 44, shift: [0.2, 0] },
		// build
		{ p: 0.237, pos: [-24.8, 0.8, -30], at: [-24, 1.4, -41], fov: 46, shift: [-0.18, 0] },
		{ p: 0.271, pos: [-21.8, -1.5, -37.4], at: [-24, 2.7, -47.6], fov: 56, shift: [-0.2, 0.04] },
		{ p: 0.308, pos: [-17.8, 1.2, -40.8], at: [-24.6, 1.9, -46.8], fov: 46, shift: [-0.22, 0] },
		// grow: under the monitors to the creator's rig, the campaign, through the ring light, search
		{ p: 0.338, pos: [-22.6, 0.5, -42.6], at: [-21.2, 1.2, -58.0], fov: 54, shift: [0.18, 0.02] },
		{ p: 0.351, pos: [-23.4, 0.3, -48.4], at: [-25.6, 1.3, -57.0], fov: 52, shift: [0.2, 0] },
		{ p: 0.367, pos: creatorEye, at: [CREATOR.pos[0], CREATOR.pos[1] - 0.05, CREATOR.pos[2]], fov: 44, shift: L },
		{ p: 0.385, pos: [-24.3, 2.0, -56.5], at: [CAMPAIGN.pos[0] + 0.1, CAMPAIGN.pos[1] - 0.05, CAMPAIGN.pos[2]], fov: 46, shift: L },
		{ p: 0.403, pos: nearPortal(-7.4, 1.15, -0.5), at: nearPortal(0.5, 0.35), fov: 50, shift: [0.16, 0] },
		{ p: 0.419, pos: nearPortal(1.4, 0.45), at: nearPortal(9, 0.15), fov: 62, shift: [0.1, 0] },
		{ p: 0.437, pos: [-13.6, 1.75, -51.4], at: [SEARCH.pos[0] - 0.1, SEARCH.pos[1] - 0.05, SEARCH.pos[2]], fov: 46, shift: L },
		{ p: 0.455, pos: [-9.5, 2.6, -45.0], at: [-1, 0, -31], fov: 50, shift: [0.14, 0] },
		// run: the ring seen whole, then each screen close up
		{ p: 0.488, pos: ringPoint(DIAG + 180, 13.5, 5.4), at: ringPoint(DIAG, 1, 0.9), fov: 46, shift: [0.14, 0], reach: throughRing },
		{ p: 0.511, ...focus(0, 18), fov: 48, shift: L },
		{ p: 0.525, ...focus(0, -4), fov: 46, shift: L },
		{ p: 0.539, ...focus(1, 12), fov: 47, shift: L },
		{ p: 0.551, ...focus(1, -6), fov: 46, shift: L },
		{ p: 0.563, ...focus(2, 12), fov: 47, shift: L },
		{ p: 0.573, ...focus(2, -10), fov: 48, shift: [0.1, 0] },
		// decide: a look down the thread, then the other side
		{ p: 0.585, pos: ringPoint(DIAG + 150, 1.3, 4.1), at: ringPoint(DIAG - 62, 6, 1.4), fov: 54, shift: [-0.16, 0], reach: ringPoint(DIAG, 8, 0.5) },
		{ p: 0.598, ...focus(3, 14), fov: 48, shift: R },
		{ p: 0.612, ...focus(3, -4), fov: 46, shift: R },
		{ p: 0.625, ...focus(4, 12), fov: 47, shift: R },
		{ p: 0.637, ...focus(4, -6), fov: 46, shift: R },
		{ p: 0.649, ...focus(5, 12), fov: 47, shift: R },
		{ p: 0.659, ...focus(5, -8), fov: 48, shift: R },
		{ p: 0.671, pos: P(0.3, 13.5, 0.6, RING), at: P(0, RING_FLOOR - RING[1], 0, RING), fov: 52, up: [towardProof.x, 0, towardProof.z] },
		// proof
		{ p: 0.696, pos: [6.5, 4.2, -22.5], at: PROOF, fov: 48, shift: [0.2, 0] },
		{ p: 0.728, pos: P(-3.2, 1.0, -3.4, PROOF), at: P(2.5, -0.3, 4.5, PROOF), fov: 58, shift: L },
		{ p: 0.76, pos: P(5.5, 3.8, 4.8, PROOF), at: PROOF, fov: 46, shift: L },
		// print
		{ p: 0.788, pos: [29.5, 2.6, 6.5], at: [23.6, 0.4, -7], fov: 46, shift: R },
		{ p: 0.82, pos: [16.4, 2.7, -24.4], at: [21.6, -0.9, -30.9], fov: 44, shift: R, reach: PRINT },
		{ p: 0.851, pos: [19.9, 6.1, -28.1], at: [21.2, -1.25, -31.0], fov: 46, shift: R, reach: P(0, 0, -6, PRINT) },
		// the end of the thread; up to see the letter it wrote; the mark forms beneath it; a last tilt
		{ p: 0.885, pos: [16.9, 3.6, -44.6], at: END, fov: 36, shift: [0.3, 0] },
		{ p: 0.9, pos: [11, 15, -35], at: [21, -1, -50], fov: 46, shift: [0.32, 0] },
		{ p: 0.915, pos: [8, 40, -14], at: [0, 0, -27], fov: 42, up: [0, 0.45, -0.9], shift: [0.34, 0] },
		{ p: 0.95, pos: [0, 100, -29.99], at: FIN, fov: 40, up: [0, 0, -1], shift: [0.36, 0] },
		{ p: 0.975, pos: [0, 96, -29.99], at: FIN, fov: 40, up: [0, 0, -1], shift: [0.36, 0] },
		{ p: 1.0, pos: [-8, 80, 24], at: FIN, fov: 40, shift: [0.33, 0.02] },
	];
	const nShots = shots.length;

	/**
	 * Tangent of half the vertical field of view: a little wider on tall screens, so a phone keeps
	 * the context, but not so wide that the subject turns small and far away. On a phone the words
	 * sit below the subject rather than beside it, so it can fill the width.
	 */
	const lensTan = (fov: number, aspect: number) =>
		Math.tan(THREE.MathUtils.degToRad(fov / 2)) * Math.min(1.75, Math.max(1, 0.74 / aspect));
	/** On tall screens the words sit at the bottom, so subjects move up instead of sideways. */
	const PORTRAIT_SHIFT = 0.26;

	// how much of the thread each shot has drawn: just past what it looks at
	const draws: number[] = [];
	shots.forEach((s, i) => {
		if (s.draw !== undefined) return draws.push(s.draw);
		if (s.p >= 0.915) return draws.push(1);
		const prev = i ? draws[i - 1] : 0;
		const u = nearestU(v3(s.reach ?? s.at), Math.max(0, prev - 0.08));
		draws.push(Math.min(1, Math.max(prev, u + 0.035)));
	});

	let posCurve: THREE.CatmullRomCurve3, atCurve: THREE.CatmullRomCurve3;
	function buildCurves(aspect: number) {
		// the finale frames the whole mark, whatever the screen's shape, beside or above the words
		const top = shots[nShots - 3];
		const half = lensTan(top.fov, aspect);
		const h = aspect < 0.9
			? Math.max(37 / ((1 - PORTRAIT_SHIFT) * half), 36 / (0.84 * half * aspect))
			: Math.max(38 / half, 35 / ((0.95 - top.shift![0]) * half * aspect));
		top.pos = [0, h, FIN[2] + 0.01];
		shots[nShots - 2].pos = [0, h * 0.95, FIN[2] + 0.01];
		shots[nShots - 4].pos = [8, h * 0.4, -14];
		// the last tilt: the same distance, from low on the near side
		const el = THREE.MathUtils.degToRad(54), az = THREE.MathUtils.degToRad(-14), d = h * 1.1;
		shots[nShots - 1].pos = [FIN[0] + Math.sin(az) * Math.cos(el) * d, FIN[1] + Math.sin(el) * d, FIN[2] + Math.cos(az) * Math.cos(el) * d];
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
	let beat = 0;
	let startAt = Infinity, ignited = false;
	/** Seconds into the opening; -99 until start(). */
	let openT = -99;
	let shakeAmp = 0, shakeT = -99;
	const kick = (a: number) => {
		if (opts.reduced) return;
		shakeAmp = Math.max(shakeAmp * Math.exp(-(time.value - shakeT) * 5), a);
		shakeT = time.value;
	};
	const frustum = new THREE.Frustum(), projView = new THREE.Matrix4(), bounds = new THREE.Sphere();

	/* post-processing ---------------------------------------------------------- */
	const composer = new EffectComposer(renderer);
	composer.addPass(new RenderPass(scene, camera));
	const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), high ? 0.72 : 0.6, 0.36, 0.84);
	composer.addPass(bloom);
	composer.addPass(new OutputPass());
	const finish = new ShaderPass({ ...FinishShader, defines: { TAPS: high ? 6 : 1 } });
	if (capture) finish.uniforms.uGrain.value = capture.grain;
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
		const bloomScale = high ? 0.5 : 0.4;
		bloom.resolution.set(W * bloomScale, H * bloomScale);
		// the glow's blur is a fixed number of pixels per level: rendered large, it is sized as on a live page
		if (capture) bloom.setSize(Math.round(W * capture.bloomRatio), Math.round(H * capture.bloomRatio));
		finish.uniforms.uRes.value.set(W * pixelRatio, H * pixelRatio);
		buildCurves(W / H);
	}

	// where each screen is in the world, for focus and for skipping repaints off camera
	scene.updateMatrixWorld(true);
	for (const s of screens) s.obj?.getWorldPosition(s.world);

	/* frame -------------------------------------------------------------------- */
	const tmp = new THREE.Vector3();
	let frameTimes = 0, frameCount = 0, fastRuns = 0;
	/** True while the story is being run through unseen at load. */
	let prerolling = false;
	/** Capture only: the story moves on but nothing is drawn or painted (see SceneApi.dry). */
	let dry = false;

	function frame(p: number, t: number, dt: number, mx: number, my: number) {
		time.value = t;

		// which shot are we between?
		let i = 0;
		while (i < nShots - 2 && p > shots[i + 1].p) i++;
		const a = shots[i], b = shots[i + 1];
		const f = clamp((p - a.p) / (b.p - a.p));
		const u = (i + f) / (nShots - 1);
		posCurve.getPoint(u, camPos);
		atCurve.getPoint(u, camAt);
		const aspect = W / H;
		camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(lensTan(a.fov + (b.fov - a.fov) * f, aspect)));
		upA.set(...(a.up ?? [0, 1, 0])).normalize();
		upB.set(...(b.up ?? [0, 1, 0])).normalize();
		upTmp.copy(upA).lerp(upB, smooth(0, 1, f)).normalize();
		const draw = draws[i] + (draws[i + 1] - draws[i]) * f;
		const finale = smooth(0.895, 0.95, p);
		const settle = smooth(0.975, 1, p); // the last tilt: the mark seen as a thing on the floor

		if (aspect < 0.9) {
			// on a phone the mark and its stitch are small things: come closer for the opening
			const k = 1 + (H < 640 ? 0.2 : 0.06) * (1 - smooth(0.03, 0.058, p)); // short phones see the whole mark above the words
			if (k < 1) camPos.sub(camAt).multiplyScalar(k).add(camAt);
		}

		// the opening's clock: it runs from start(), and hurries if the visitor scrolls before the red dot ignites
		if (Number.isFinite(startAt)) {
			if (openT < -50) openT = t - startAt;
			else openT += dt * (p > 0.002 && openT < IGNITE + 0.8 ? 5 : 1);
		}
		const since = Number.isFinite(startAt) ? openT : p > 0.06 ? 99 : -99;

		// the opening's slow orbit and push in, a handheld drift and mouse parallax, scaled to how close the subject is
		fwd.copy(camAt).sub(camPos);
		const dist = fwd.length();
		const reach = Math.min(1.2, dist * 0.06) * (1 - finale);
		if (!opts.reduced) {
			const opening = 1 - smooth(0, 0.03, p);
			const pushIn = (1 - smooth(0, IGNITE + 0.5, since)) * opening;
			const orbit = (Math.sin(t * 0.21) * 0.13 - pushIn * 0.2) * opening;
			if (orbit) camPos.sub(camAt).applyAxisAngle(UP, orbit).add(camAt);
			if (pushIn > 0) camPos.addScaledVector(fwd, -pushIn * 0.28);
		}
		fwd.copy(camAt).sub(camPos).normalize();
		camRight.crossVectors(fwd, upTmp).normalize();
		camUp.crossVectors(camRight, fwd).normalize();
		if (!opts.reduced) {
			camPos.addScaledVector(camRight, (mx * 0.55 + Math.sin(t * 0.37) * 0.06) * reach)
				.addScaledVector(camUp, (-my * 0.32 + Math.sin(t * 0.53 + 1) * 0.05) * reach);
			// a hit shakes the camera, in proportion to how far it stands
			const sk = shakeAmp * Math.exp(-(t - shakeT) * 5) * dist;
			if (sk > 0.0004) {
				camPos.addScaledVector(camRight, Math.sin(t * 61) * Math.sin(t * 17.3) * sk)
					.addScaledVector(camUp, Math.sin(t * 47 + 2) * Math.sin(t * 23.1) * sk);
			}
		}
		camera.position.copy(camPos);
		camera.up.copy(upTmp);
		camera.lookAt(camAt);
		camera.updateProjectionMatrix();
		// lens shift: frame the subject clear of the words
		const fs = smooth(0, 1, f);
		const sa = a.shift ?? [0, 0], sb = b.shift ?? [0, 0];
		const sx = aspect < 0.9 ? 0 : sa[0] + (sb[0] - sa[0]) * fs;
		// on a phone the words sit at the bottom: subjects ride high, the opening's mark a little less
		const sy = aspect < 0.9 ? PORTRAIT_SHIFT * (0.4 + 0.6 * smooth(0.03, 0.058, p)) : sa[1] + (sb[1] - sa[1]) * fs;
		const pe = camera.projectionMatrix.elements;
		pe[8] = -sx;
		pe[9] = -sy;
		camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
		camera.updateMatrixWorld();
		projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
		frustum.setFromProjectionMatrix(projView);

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

		/* the cold open ------------------------------------------------------- */
		const ig = smooth(IGNITE, IGNITE + 0.08, since);
		const igK = since >= IGNITE ? Math.exp(-(since - IGNITE) * 3.2) : 0;
		if (!ignited && since >= IGNITE) {
			ignited = true;
			if (since < IGNITE + 0.6 && p < 0.02) { cue('ignite'); kick(0.008); }
		}
		const hb = opts.reduced ? 0 : heartbeat(beat);
		const pc = smooth(0.003, 0.034, p); // scrolling reels the dots back along the stitch into the red dot
		const head = stitchHead(since); // the spark, in stops along the stitch
		let absorbed = 0;
		const showMark = p < 0.075 && since > 0;
		markDots.visible = ghostDots.visible = showMark;
		if (showMark) {
			for (let j = 0; j < markN; j++) {
				const cell = markOrder[j];
				const pj = since - popAt[j]; // seconds since the spark reached this dot
				const pk = opts.reduced ? 1 : clamp(pj / 0.5);
				const swell = back(pk);
				const wave = opts.reduced ? 0 : Math.sin(t * 2.1 - ((cell % 7) - Math.floor(cell / 7)) * 0.8) * pk;
				const ripple = opts.reduced ? 0 : heartbeat(beat - markRipple[j] * 0.045) * 0.1 * pk;
				// the shockwave from the red dot as it ignites: a push back, a flush of heat
				const sx = since - IGNITE - markRipple[j] * 0.032;
				const bump = sx > 0 && !opts.reduced ? Math.sin(Math.min(1, sx / 0.2) * Math.PI) * Math.exp(-sx * 2.5) : 0;
				let r = LOGO_RADII[cell] * swell;
				let heat = pj > 0 && !opts.reduced ? 1.55 * Math.exp(-pj * 5.5) : 0;
				heat += bump * 0.9;
				if (pc > 0) {
					// slide along the stitch toward the red dot, taking the size of each place passed
					const s = j + pc * (markN + 1.4);
					if (s >= markN) {
						r = 0;
						absorbed++;
					} else {
						stitch.getPoint(s / markN, p3);
						const k = Math.floor(s), fr = s - k;
						r = (stopR[k] + (stopR[k + 1] - stopR[k]) * fr) * (1 - smooth(markN - 1.3, markN, s));
						heat += smooth(markN - 14, markN, s) * 0.95;
						absorbed += smooth(markN - 1.3, markN, s);
					}
				}
				if (pc <= 0) p3.copy(markHome[j]);
				p3.z += wave * 0.05 - bump * 0.34;
				const sc = dotR * r * (1 + 0.06 * wave + ripple + 0.16 * bump);
				markDots.setMatrixAt(j, m4.compose(p3, qId, s3.setScalar(Math.max(1e-4, sc))));
				markHeat.array[j] = heat;
			}
			markDots.instanceMatrix.needsUpdate = true;
			markHeat.needsUpdate = true;
			ghostMat.opacity = 0.2 * smooth(0.1, 0.9, since) * (1 - pc);
		}
		const charge = absorbed / markN;
		const sparkDist = sparkV.distanceTo(camPos);
		redDot.visible = since > 0;
		redDot.scale.setScalar(Math.max(1e-4, ig * (1 + igK * 0.9 + hb * 0.16 + charge * 0.5)));
		redDotMat.color.setRGB(3.2 + hb * 1.6 + igK * 4 + charge * 1.5, 0.3 + igK * 0.6, 0.18 + igK * 0.4);
		shock.material.opacity = igK * 0.85 * smooth(0.5, 2, sparkDist);
		shock.scale.setScalar(0.4 + (1 - igK) * 7.5);
		const introGlow = 1 - smooth(0.02, 0.09, p);
		origin.scale.setScalar(1.05 + Math.sin(t * 1.7) * 0.1 + introGlow * 0.35 + igK * 3 + hb * 0.45 + charge * 0.8);
		origin.material.opacity = ig * smooth(0.5, 2.2, sparkDist);
		originStreak.material.opacity = (0.3 + introGlow * 0.7 + igK * 1.4) * ig * smooth(0.5, 2.2, sparkDist);
		originStreak.scale.set(12 + igK * 26, 0.16 + igK * 0.2, 1);

		// the spark that stitches the mark, and the stitch glowing behind it
		const stitching = showMark && since > STITCH_AT - 0.45 && since < IGNITE + 0.6 && !opts.reduced;
		seeker.visible = seekerStreak.visible = stitchLine.visible = stitching;
		if (stitching) {
			const hu = stopToU(head);
			stitch.getPointAt(hu, seeker.position);
			seekerStreak.position.copy(seeker.position);
			const arrive = smooth(STITCH_AT - 0.45, STITCH_AT, since); // an ember waits at the foot of the N
			const gone = 1 - smooth(IGNITE, IGNITE + 0.12, since);
			const pace = Math.pow(clamp((since - STITCH_AT) / STITCH_T), STITCH_EASE - 1);
			seeker.material.opacity = arrive * gone;
			seeker.scale.setScalar((0.36 + 0.2 * pace + (since < STITCH_AT ? 0.08 * Math.sin(t * 9) : 0)) * (1 + igK));
			seekerStreak.material.opacity = arrive * gone * (0.35 + 0.65 * pace);
			seekerStreak.scale.set(1.6 + 3.4 * pace, 0.07, 1);
			stitchMat.uniforms.uHead.value = hu;
			stitchMat.uniforms.uTail.value = 0.05 + 0.1 * pace;
			stitchMat.uniforms.uAlpha.value = arrive * (1 - smooth(IGNITE, IGNITE + 0.6, since));
		}

		// thread
		for (const m of threadMats) {
			m.uniforms.uDraw.value = draw;
			m.uniforms.uWiden.value = finale * (m === glowMat ? 0.3 : 0.09);
			m.uniforms.uFog.value = 0.012 * (1 - finale);
		}
		at(draw, tmp);
		headSprite.position.copy(tmp);
		streak.position.copy(tmp);
		// over the mark the spark's light only tints its neighbours; later it lights the way
		if (stitching && since < IGNITE) {
			// the stitching spark lights the dots it passes
			headLight.position.copy(seeker.position).setZ(seeker.position.z + 0.5);
			headLight.distance = 3.2;
			headLight.intensity = 10 * seeker.material.opacity;
		} else {
			headLight.position.copy(tmp);
			headLight.distance = 14;
			headLight.intensity = 24 * ig * (1 + hb * 0.6 + igK * 2) * (1 - 0.82 * (1 - smooth(0.03, 0.07, p)));
		}
		const flicker = opts.reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 23) * Math.sin(t * 7.3);
		headSprite.scale.setScalar((1.1 + Math.sin(t * 2.4) * 0.1) * flicker * (1 - finale * 0.6));
		const headDist = tmp.distanceTo(camPos);
		streak.material.opacity = (1 - finale) * clamp(draw * 30) * smooth(3, 12, headDist);
		headSprite.material.opacity = (draw < 0.999 ? 1 : 1 - finale) * smooth(0.8, 3.5, headDist) * ig;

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
		packetMat.uniforms.uAlpha.value = clamp(draw * 40); // none until the thread is drawn

		// fog thins for the finale so the whole letter can be seen
		fog.density = 0.03 * (1 - finale) + 0.0015 * finale;
		dustMat.uniforms.uFog.value = 0.05 * (1 - finale) + 0.004 * finale;
		dustMat.uniforms.uAlpha.value = 0.9 - finale * 0.55;
		gridMat.uniforms.uCam.value.copy(camPos);
		gridMat.uniforms.uFinale.value = finale;
		const px = (H * pixelRatio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
		dustMat.uniforms.uPx.value = packetMat.uniforms.uPx.value = px;
		hearts.mat.uniforms.uPx.value = leads.mat.uniforms.uPx.value = px;

		// station activity, by distance from the camera
		const near = (c: THREE.Vector3, far = 26, close = 9) => smooth(far, close, camPos.distanceTo(c));
		const ringAct = Math.max(near(ringCenter, 22, 8), finale);
		ringLight.intensity = ringAct * 26;
		flowMats.forEach((m) => (m.uniforms.uAlpha.value = ringAct));
		ringFloorMat.opacity = ringAct * 0.8;
		for (const g of ringGlows) g.material.opacity = ringAct * 0.28 * (1 - finale);
		printLight.intensity = near(v3(PRINT_TABLE), 18, 6) * 10;
		penMat.uniforms.uDraw.value = smooth(0.12, 0.2, p);
		penMat.uniforms.uHead.value = 1 - smooth(0.18, 0.2, p); // the pen's bright tip goes out once the curve is drawn

		// the travelling lights
		const introLit = 1 - smooth(0.05, 0.1, p);
		hemi.intensity = 0.5 - 0.32 * introLit - 0.3 * finale; // the cold sky light would turn the pearls lilac
		const growAct = near(growV, 26, 9) * (1 - finale);
		if (introLit > 0) {
			keyLight.position.set(-28.4, 2.0, 4.8);
			keyLight.color.setRGB(1, 0.96, 0.92);
			keyLight.distance = 18;
			keyLight.decay = 1.4;
			// dim while the spark stitches, so its own light shows; full as the red dot ignites
			const lit = (0.22 * smooth(0.2, 1.2, since) + 0.78 * smooth(STITCH_AT + 0.3, IGNITE, since)) * (1 + igK * 0.6);
			keyLight.intensity = 19 * introLit * lit;
			rimLight.position.set(-21.4, -2.8, -2.6);
			rimLight.intensity = 9 * introLit * lit;
		} else if (p > 0.86) {
			keyLight.position.set(-30, 90, 30);
			keyLight.distance = 0;
			keyLight.decay = 0;
			keyLight.intensity = 2.2 * finale;
			rimLight.intensity = 0;
		} else {
			keyLight.position.copy(portalPos);
			keyLight.distance = 14;
			keyLight.decay = 1.4;
			keyLight.intensity = 18 * growAct;
			rimLight.position.copy(rig.position);
			rimLight.intensity = 9 * growAct;
		}

		// the grow station: hearts off the posts, leads into the thread, a flash through the ring light
		const pSide = tmp.copy(camPos).sub(portalPos).dot(portalTan);
		if (portalSide < 0 && pSide >= 0 && camPos.distanceTo(portalPos) < PORTAL_RADIUS * 1.8) {
			portalHit = t;
			cue('portal');
			kick(0.004);
		}
		portalSide = pSide;
		const portalFlash = Math.exp(-(t - portalHit) * 6);
		// the ring dims as the camera goes through it, so it frames the view rather than whiting it out
		const portalNear = smooth(1.6, 6.5, camPos.distanceTo(portalPos));
		portalLight.color.setRGB(2.3, 2.2, 2.1).multiplyScalar((0.35 + 0.65 * growAct) * (0.15 + 0.85 * portalNear) + portalFlash * 0.45);
		portalHaze.color.setRGB(0.32, 0.27, 0.25).multiplyScalar(0.08 + 0.92 * portalNear);
		hearts.mat.uniforms.uAlpha.value = leads.mat.uniforms.uAlpha.value = growAct;
		if (growAct > 0.004) {
			for (let k = 0; k < hearts.seed.length; k++) {
				const s = hearts.seed[k];
				const from = feedPhones[k % feedPhones.length].position;
				const fk = (t * (0.16 + s * 0.12) + s * 7) % 1;
				hearts.pos[k * 3] = from.x + Math.sin(s * 40 + fk * 3) * 0.5 - portalTan.x * fk * 1.2;
				hearts.pos[k * 3 + 1] = from.y - 0.4 + fk * 3.4;
				hearts.pos[k * 3 + 2] = from.z + Math.cos(s * 30 + fk * 3) * 0.5 - portalTan.z * fk * 1.2;
				hearts.alpha[k] = Math.sin(fk * Math.PI) * (0.6 + s * 0.4);
			}
			for (let k = 0; k < leads.seed.length; k++) {
				const s = leads.seed[k];
				const from = feedPhones[k % feedPhones.length].position;
				const fk = (t * 0.3 + s) % 1;
				if (fk < 0.6) {
					const e = fk / 0.6;
					leadA.copy(from).addScaledVector(portalTan, -1.2);
					leadB.copy(portalPos).addScaledVector(portalTan, -1.5);
					bez(from, leadA, leadB, portalPos, e * e, tmp);
				} else at(portalU + ((fk - 0.6) / 0.4) * 0.06, tmp);
				leads.pos[k * 3] = tmp.x;
				leads.pos[k * 3 + 1] = tmp.y;
				leads.pos[k * 3 + 2] = tmp.z;
				leads.alpha[k] = smooth(0, 0.1, fk) * (1 - smooth(0.85, 1, fk));
			}
			hearts.geo.attributes.position.needsUpdate = hearts.geo.attributes.aAlpha.needsUpdate = true;
			leads.geo.attributes.position.needsUpdate = leads.geo.attributes.aAlpha.needsUpdate = true;
		}

		// screens boot as the camera arrives; repaint the ones in view, the far ones less often, and
		// only a few a frame (each repaint is a texture upload), the longest-waiting first
		const repaint = capture ? 0 : high ? 1 / 24 : 1 / 12;
		let budget = capture ? Infinity : high ? 2 : 1;
		screens.sort((a, b) => a.last - b.last);
		for (const s of screens) {
			const target = Math.max(near(s.station, 30, 12), finale * 0.85);
			s.on += (target - s.on) * (opts.reduced ? 1 : Math.min(1, dt * 3));
			const boot = s.on < 0.9 && !opts.reduced ? 0.75 + 0.25 * Math.sin(t * 60 + s.station.x) : 1;
			let focusK = 1;
			const d = s.world.distanceTo(camPos);
			if (s.obj) {
				const facing = tmp.copy(s.world).sub(camPos).normalize().dot(fwd);
				focusK = 1 - smooth(9, 5, d) * (1 - smooth(0.5, 0.9, facing)) * 0.62;
			}
			s.mat.color.setScalar(s.on * boot * focusK * s.gain);
			const every = capture ? 0 : d > 40 ? 0.25 : d > 20 ? Math.max(repaint, 1 / 15) : repaint;
			if (!dry && budget > 0 && s.on > 0.02 && t - s.last >= every && frustum.intersectsSphere(bounds.set(s.world, 2.6))) {
				budget--;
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
			p3.copy(home);
			if (!opts.reduced) p3.y += Math.sin(t * 0.8 + k) * 0.05;
			const lens = smooth(0.7, 2.8, p3.distanceTo(camPos)); // nothing blooms into the lens
			nodes.setMatrixAt(k, m4.compose(p3, qId, s3.setScalar(Math.max(0.0001, sc * lens))));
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
			const settleK = 1 - smooth(0.7, 1, k);
			sh.mesh.rotation.set(-Math.PI / 2 + Math.sin(k * Math.PI) * 1.1 * settleK, sh.spin * k * settleK, sh.spin * 0.3 + k * sh.spin * settleK);
			const sc = smooth(0, 0.05, k) * (1 - smooth(0.95, 1, k)) * smooth(1.2, 3, sh.mesh.position.distanceTo(camPos));
			sh.mesh.scale.setScalar(Math.max(0.0001, sc));
		}

		/* the finale: the stations sink, the mark rises, the red dot lands ------- */
		const fold = smooth(0.9, 0.935, p);
		stage.position.y = -16 * fold * fold;
		stage.visible = fold < 1;
		underFloor.visible = p > 0.86;
		const formK = (p - 0.918) / 0.051;
		if (formK >= 1.02 && formedAt < 0) {
			formedAt = landed ? t - 60 : t;
			if (landed) impacted = true;
			// the red dot falls along the line of sight: it slams down from near the lens into its place
			dropFrom.copy(redCell).setY(FLOOR - 0.25).lerp(camPos, 0.42);
		}
		else if (formK < 0.8 && formedAt >= 0) {
			if (impacted) cue('unformed');
			formedAt = -1;
			impacted = false;
		}
		const sinceDrop = formedAt < 0 ? -1 : opts.reduced ? 99 : t - formedAt;
		const sinceHit = sinceDrop < 0 ? -99 : sinceDrop - DROP;
		if (sinceHit >= 0 && !impacted) {
			impacted = true;
			cue('formed');
			kick(0.009);
		}
		const showDiscs = formK > 0;
		discs.visible = showDiscs;
		// the empty grid is laid out first, as the stations sink: the stage waits for the mark
		const ghostK = smooth(0.895, 0.925, p);
		ghostDiscs.visible = ghostK > 0;
		(ghostDiscs.material as THREE.MeshBasicMaterial).opacity = 0.16 * ghostK;
		if (showDiscs) {
			const n = bigOrder.length;
			for (let j = 0; j < n; j++) {
				const cell = bigOrder[j];
				const k = opts.reduced ? 1 : clamp((formK - (0.75 * j) / (n - 1)) / 0.25);
				const e = back(k);
				const c = finaleCell(cell);
				// the landing's shockwave: a bounce and a flush of heat, racing out from the red dot
				const wx = sinceHit - bigDist[j] / WAVE;
				const bounce = wx > 0 && !opts.reduced ? Math.sin(wx * 19) * Math.exp(-wx * 4.2) * (1 - bigDist[j] / 120) : 0;
				const beatK = impacted && !opts.reduced ? 0.028 * heartbeat(beat - bigDist[j] * 0.012) : 0;
				const r = discR * LOGO_RADII[cell] * Math.max(1e-4, e) * (1 + beatK);
				const y = FLOOR - 0.25 - (1 - Math.min(1, e)) * 2.4 + bounce * 1.15;
				discs.setMatrixAt(j, m4.compose(p3.set(c[0], y, c[2]), qId, s3.set(r, r * DOME * (1 + bounce * 0.25), r)));
				discHeat.array[j] = (k > 0 && k < 1 && !opts.reduced ? 1.4 * (1 - k) : 0) + (wx > 0 ? 0.85 * Math.exp(-wx * 4) : 0);
			}
			discs.instanceMatrix.needsUpdate = true;
			discHeat.needsUpdate = true;
		}
		// the red dot falls out of the sky, faster and faster, and lands
		redDisc.visible = redGlow.visible = sinceDrop >= 0;
		const land = sinceHit >= 0 ? Math.exp(-sinceHit * 5) : 0;
		if (sinceDrop >= 0) {
			const fk = clamp(sinceDrop / DROP);
			const rr = discR * (1 + 0.2 * land + hb * 0.035);
			redDisc.position.copy(dropFrom).lerp(tmp.copy(redCell).setY(FLOOR - 0.25), fk * fk);
			redDisc.scale.set(rr, rr * DOME * (sinceHit < 0 ? 1.5 : 1 - 0.4 * land * Math.cos(sinceHit * 26)), rr);
			redMat.emissiveIntensity = 0.62 + hb * 0.22 + land * 2.4; // held under the tone curve's knee, so it stays red
			redGlow.position.copy(redDisc.position).setY(redDisc.position.y + 1.2);
			redGlow.scale.setScalar(discR * (3.2 + land * 5 + hb * 0.4));
			redGlow.material.opacity = sinceHit < 0 ? 0.8 : 0.42 + land * 0.6;
		}
		const beam = sinceHit >= 0 ? 0.42 + 0.9 * Math.exp(-sinceHit * 1.6) + hb * 0.12 : 0;
		pillarCore.visible = pillarSheath.visible = beam > 0;
		pillarCore.material.uniforms.uAlpha.value = beam * 0.8;
		pillarSheath.material.uniforms.uAlpha.value = beam * 0.32;
		const wave = sinceHit < 0 ? 99 : sinceHit;
		floorRing.scale.setScalar(Math.max(0.01, wave * WAVE));
		(floorRing.material as THREE.MeshBasicMaterial).opacity = wave < 4 ? Math.exp(-wave * 1.1) : 0;
		gridMat.uniforms.uWaveC.value.set(redCell.x, redCell.z);
		gridMat.uniforms.uWave.value = wave * WAVE;
		gridMat.uniforms.uWaveA.value = wave < 4 ? Math.exp(-wave * 1.2) : 0;

		// end ring pulse, beacons, floating things
		endRing.scale.setScalar(1 + (opts.reduced ? 0 : (t * 0.6) % 1) * 0.8);
		(endRing.material as THREE.MeshBasicMaterial).opacity = (1 - ((t * 0.6) % 1)) * (1 - settle);
		const beaconFlash = wave < 3 ? Math.exp(-wave * 2) : 0;
		beacons.forEach((bk, k) => {
			// the first beacon stands on the red dot: it waits for the finale
			bk.material.opacity = (0.12 + finale * 0.16 + beaconFlash * 0.4) * (k === 0 ? Math.max(finale, smooth(0.06, 0.12, p)) : 1);
			bk.scale.setScalar(5 + finale * 3 + Math.sin(t * 1.3 + k) * 0.4 + beaconFlash * 6);
		});
		for (const c of chips) c.material.opacity = 0.92 * smooth(1.6, 3.6, c.position.distanceTo(camPos));
		if (!opts.reduced) for (const o of floating) {
			const ph = o.userData.bob as number;
			o.position.y += Math.sin(t * 0.9 + ph) * 0.0016;
			o.rotation.y += Math.sin(t * 0.4 + ph) * 0.0006;
		}

		finish.uniforms.uTime.value = t;
		finish.uniforms.uAberr.value = 0.004 + Math.min(0.006, speed * 0.0006) + igK * 0.01;
		finish.uniforms.uBlur.value = opts.reduced ? 0 : Math.min(0.07, Math.max(0, speed - 7) * 0.0026) * (1 - finale);
		finish.uniforms.uFlash.value = opts.reduced ? 0 : igK * 0.16 + portalFlash * 0.15 + (wave < 2 ? Math.exp(-wave * 7) * 0.24 : 0);
		if (!prerolling && !dry) composer.render(dt);

		// keep the frame rate: lower the resolution as soon as frames run long, and raise it again
		// when there is room. The first second is skipped: shaders and textures are still warming up.
		if (!capture && t > 1.2 && dt > 0) {
			frameTimes += dt;
			frameCount++;
			if (frameCount === 40) {
				const avg = frameTimes / frameCount;
				if (avg > 0.021 && pixelRatio > minRatio) {
					pixelRatio = Math.max(minRatio, pixelRatio - (avg > 0.03 ? 0.25 : 0.15));
					resize(W, H);
					fastRuns = 0;
				} else if (avg < 0.0135 && pixelRatio < maxRatio && ++fastRuns >= 4) {
					pixelRatio = Math.min(maxRatio, pixelRatio + 0.1);
					resize(W, H);
					fastRuns = 0;
				}
				frameTimes = 0;
				frameCount = 0;
			}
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

	// Warm everything up now, behind the loader, so nothing stalls the first time it comes into view.
	// The scene is drawn into the composer's buffer, not straight to the screen, and three builds a
	// different shader for each (tone mapping and colour space are added only on the screen), so the
	// shaders are compiled for that buffer: the ones the frames will really use.
	progress(0.9);
	resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
	frame(0, 0, 0, 0, 0);
	const target = composer.readBuffer;
	const hidden: THREE.Object3D[] = [];
	scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
	renderer.setRenderTarget(target);
	await renderer.compileAsync(scene, camera).catch(() => {});
	renderer.setRenderTarget(null);
	for (const o of hidden) o.visible = false;
	// upload every texture to the GPU (every screen was painted once as it was made)
	const uploaded = new Set<THREE.Texture>();
	scene.traverse((o) => {
		const mats = (o as THREE.Mesh).material;
		for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
			for (const v of Object.values(m)) if (v instanceof THREE.Texture && !uploaded.has(v)) { uploaded.add(v); renderer.initTexture(v); }
			const u = (m as THREE.ShaderMaterial).uniforms;
			if (u) for (const k in u) { const v = u[k]?.value; if (v instanceof THREE.Texture && !uploaded.has(v)) { uploaded.add(v); renderer.initTexture(v); } }
		}
	});
	// then run through the story once, unseen: each station is drawn as it will be met, so its
	// geometry is on the GPU and any shader the compile could not foresee is built now, not mid-scroll
	// (clipped to a few pixels: what is wanted is the upload and the compile, not the picture)
	prerolling = true;
	target.scissor.set(0, 0, 4, 4);
	target.scissorTest = true;
	const stops = 16;
	for (let k = 0; k <= stops; k++) {
		frame(k / stops, 0, 0, 0, 0);
		renderer.setRenderTarget(target);
		renderer.render(scene, camera);
		renderer.setRenderTarget(null);
		if (k % 4 === 3) {
			progress(0.9 + (0.08 * k) / stops);
			await new Promise((r) => setTimeout(r, 0)); // let the loader breathe
		}
	}
	prerolling = false;
	target.scissorTest = false;
	// back to the very start, with nothing the run-through set off still pending
	formedAt = -1;
	impacted = false;
	ignited = false;
	portalSide = -1;
	portalHit = -99;
	shakeAmp = 0;
	for (const s of screens) s.on = 0;
	frame(0, 0, 0, 0, 0);
	progress(1);

	return {
		frame,
		resize,
		project,
		start() {
			if (startAt === Infinity) startAt = opts.reduced ? -100 : time.value + 0.05;
		},
		restart() {
			startAt = opts.reduced ? -100 : time.value + 0.05;
			openT = -99;
			ignited = false;
			landed = false;
		},
		land() {
			landed = true;
		},
		get beat() { return beat; },
		set beat(v: number) { beat = v; },
		turn,
		get speed() { return speed; },
		get dry() { return dry; },
		set dry(v: boolean) { dry = v && !!capture; },
		...(import.meta.env.DEV ? { debug: { camera, renderer, composer, shots, replay(t0: number) { startAt = t0; openT = -99; ignited = false; } } } : {}),
	};
}
