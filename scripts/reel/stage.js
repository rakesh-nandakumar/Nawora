/**
 * The stage: one fragment shader that lights every set (paper, dark room, bubble, press, hill) and
 * the red dot, with the vector layer composited on top. Each frame is the average of many moments
 * within the shutter, summed in linear light, which is what gives the real motion blur.
 */
export const W = 1080, H = 1920;

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const COMMON = `#version 300 es
precision highp float; precision highp int;
out vec4 o;
const vec2 RES = vec2(${W}., ${H}.);
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;

const SCENE = `${COMMON}
uniform sampler2D uInk, uMask;
uniform int uMode;
uniform float uT, uW, uPan;
uniform vec2 uShake;
uniform vec4 uGlow;      // x, y, strength, size of the crimson light in the dark room
uniform vec4 uBall;      // x, y, rx, ry
uniform vec4 uBallLook;  // angle, 3D shading 0..1, glow, opacity
uniform vec4 uLamp;      // x, y, half width, strength: light from a caret, a label or the logo
uniform vec4 uWave;      // x, y, radius, strength: a ring running through the halftone
uniform vec4 uBub;       // x, y, radius, opacity
uniform vec4 uDent[3];   // angle, height, width
uniform vec4 uHill;      // rest line, height, width
uniform vec4 uPress;     // coverage 0..1, cell size, plate offset, crisp 0..1
uniform float uCA;

const vec3 PAPER = vec3(.9131, .8900, .8469);
const vec3 INK = vec3(.0022, .0011, .0014);
const vec3 CRIM = vec3(.262, .0030, .0078);
const vec3 RED = vec3(.752, .0168, .0092);

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float dots(vec2 p, float cell, float v, float aaPx){ // p already in the screen's own axes
	vec2 g = fract(p / cell) - .5; float r = .62 * sqrt(clamp(v, 0., 1.3));
	return smoothstep(aaPx / cell, -aaPx / cell, length(g) - r) * smoothstep(.0, .04, v);
}
vec2 cellMid(vec2 p, float cell){ return (floor(p / cell) + .5) * cell; }

float roomLight(vec2 p){
	vec2 q = (p - uGlow.xy) * vec2(1., .82);
	float L = uGlow.z * exp(-pow(length(q) / uGlow.w, 1.35));
	L += .035 * uGlow.z * exp(-length((p - vec2(120., 1980.)) * vec2(1., .8)) / 420.);
	float d = length(p - uWave.xy) - uWave.z;
	L += uWave.w * exp(-d * d / 9000.);
	vec2 m = vec2(max(abs(p.x - uLamp.x) - uLamp.z, 0.), p.y - uLamp.y);
	L += uLamp.w * exp(-length(m) / 150.);
	return L;
}
vec3 room(vec2 p){
	float L = roomLight(p);
	vec3 c = INK + CRIM * L * mix(.22, .66, smoothstep(0., .75, L));
	mat2 R = rot(.7854); float cell = 21.;
	vec2 q = R * p, m = cellMid(q, cell) * R; // back to the page: transpose == inverse
	float v = roomLight(m);
	c += (CRIM * 1.0 + vec3(.05, .004, .004)) * dots(q, cell, v * .34, .8) * (.12 + .88 * smoothstep(.05, .7, v)) * .42;
	return c;
}
vec3 paper(vec2 p){
	vec3 c = PAPER * (1.015 - .07 * smoothstep(300., 1900., length(p - vec2(330., 420.))));
	mat2 R = rot(.7854); float cell = 24.;
	vec2 q = R * p, m = cellMid(q, cell) * R;
	float v = smoothstep(900., 0., length(m - vec2(1120., 1990.))) * .42 + smoothstep(620., 0., length(m - vec2(-60., -60.))) * .30;
	return c * (1. - .085 * dots(q, cell, v, .8));
}
float blob(vec2 p){ return .5 + .5 * sin(p.x * .0061 + uT * 5. + 1.7 * sin(p.y * .0043 - uT * 4.)) * cos(p.y * .0052 - uT * 3. + 1.3 * sin(p.x * .0037)); }
float plate(vec2 p, float ang, vec2 off, float seed){
	float cell = uPress.y; mat2 R = rot(ang);
	vec2 q = R * p; vec2 m = cellMid(q, cell) * R;
	vec2 u = (m - off) / RES;
	float t = textureLod(uMask, u, max(0., log2(cell * .5))).r;
	float reach = smoothstep(-.12, .12, uPress.x * 1.35 - .12 - length((m - vec2(540., 740.)) / RES) * .75);
	float full = .16 + .80 * blob(m * 1. + seed * 977.);
	float cov = mix(full, t * 1.35, reach);
	float d = dots(q, cell, cov, .9);
	float crisp = texture(uMask, (p - off) / RES).r;
	return mix(d, crisp, uPress.w);
}
vec3 press(vec2 p){
	vec3 c = paper(p); float k = uPress.z;
	float C = plate(p, .2618, vec2(-1., -.35) * k, 1.), M = plate(p, 1.309, vec2(.95, -.45) * k, 2.), Y = plate(p, 0., vec2(.1, 1.) * k, 3.), K = plate(p, .7854, vec2(0.), 4.);
	c *= mix(vec3(1.), vec3(.0, .36, .78), C * .97);
	c *= mix(vec3(1.), vec3(.80, .006, .20), M * .97);
	c *= mix(vec3(1.), vec3(1., .76, .008), Y * .97);
	return mix(c, vec3(.004, .003, .003), K * smoothstep(.35, .75, uPress.x));
}
float hillY(float x){ return uHill.x - uHill.y * exp(-pow(abs(x - 540.) / uHill.z, 2.25)); }
vec3 hill(vec2 p){
	float s = hillY(p.x), e = (hillY(p.x + 1.) - hillY(p.x - 1.)) * .5, k = 1. / sqrt(1. + e * e), d = (p.y - s) * k;
	// the sky: dark at the top, crimson at the horizon, printed as a halftone that grows towards it
	float h = clamp(p.y / uHill.x, 0., 1.);
	float L = pow(h, 2.1);
	vec2 m2 = vec2(max(abs(p.x - uLamp.x) - uLamp.z, 0.), p.y - uLamp.y);
	float lamp = uLamp.w * exp(-length(m2) / 95.);
	float back = .8 * exp(-length((p - vec2(540., uHill.x - uHill.y)) * vec2(.8, 1.)) / 230.);
	vec3 sky = INK + CRIM * (L * 1.05 + lamp * 1.6 + back * .8);
	mat2 R = rot(.7854); vec2 q = R * p; float cell = 27.; vec2 m = cellMid(q, cell) * R;
	sky += CRIM * .85 * dots(q, cell, pow(clamp(m.y / uHill.x, 0., 1.), 3.) * .42 + lamp * .1, .8);
	// the sheet of paper: rosy where the red light falls on it, clean further down
	float dn = max(d, 0.);
	vec3 rosy = vec3(.80, .43, .42);
	vec3 pap = mix(rosy, PAPER, smoothstep(0., 560., p.y - uHill.x + 230.));
	vec2 n = vec2(-e, -1.) * k; // facing up and away from the slope
	pap *= 1. + .20 * dot(n, normalize(vec2(-.6, -.8))) * exp(-dn / 130.) - .02;
	pap += vec3(.30, .13, .12) * exp(-dn / 5.) * .8; // lit edge of the sheet
	vec2 b = (p - uBall.xy) / uBall.zw;
	float bd = length(b);
	pap *= 1. - .62 * exp(-pow(length((p - uBall.xy - vec2(8., 40.)) / (uBall.zw * vec2(1.02, 1.0))), 3.4) * 1.05); // contact shadow
	pap = mix(pap, pap * vec3(1.05, .46, .44), .55 * exp(-max(bd - 1., 0.) * 1.9)); // red light bounced off the ball
	return mix(sky, pap, smoothstep(-.8, .8, d));
}
vec3 bubble(vec2 p){
	vec2 r = p - uBub.xy; float a = atan(r.y, r.x), len = length(r), R = uBub.z, dR = 0.;
	for (int i = 0; i < 3; i++) {
		float da = mod(a - uDent[i].x + 3.14159265, 6.2831853) - 3.14159265, w = uDent[i].z;
		float g = uDent[i].y * exp(-da * da / (2. * w * w)); R += g; dR += -g * da / (w * w);
	}
	float slope = dR / max(R, 1.), d = (len - R) / sqrt(1. + slope * slope);
	float rho = clamp(len / R, 0., 1.), nz = sqrt(max(1. - rho * rho, 0.)); vec2 dir = r / max(len, .001);
	vec3 n = vec3(dir * rho, nz);
	float in_ = smoothstep(1., -1., d);
	// what is behind, bent by the skin
	vec3 bg = room(p - in_ * n.xy * pow(1. - nz, 1.4) * 190.);
	float toBall = length(p - uBall.xy);
	float near_ = exp(-toBall * toBall / 26000.);
	float fres = pow(1. - nz, 2.4);
	vec3 c = bg * mix(1., .82, in_);
	c += in_ * RED * (fres * .34 + near_ * (.05 + fres * .75));
	c += in_ * vec3(1., .30, .26) * pow(1. - nz, 9.) * .35;
	// studio lights in the skin: a long window top left, a small answer bottom right
	vec2 s = n.xy * rot(-.62); float win = smoothstep(.055, .0, abs(length(s) - .83)) * smoothstep(.62, .30, abs(atan(s.y, s.x) + 2.22));
	c += in_ * vec3(1., .62, .58) * win * .30;
	vec2 s2 = n.xy; float w2 = smoothstep(.035, .0, abs(length(s2) - .88)) * smoothstep(.34, .1, abs(atan(s2.y, s2.x) - .72));
	c += in_ * vec3(1., .5, .46) * w2 * .22;
	float line = smoothstep(2.6, .4, abs(d));
	c += (RED * 1.05 + vec3(.10, .07, .07)) * line * (.42 + near_ * 1.3);
	c += RED * exp(-abs(d) / 16.) * (.10 + near_ * .35) + RED * exp(-abs(d) / 60.) * .05;
	return mix(room(p), c, uBub.w);
}
vec4 ball(vec2 p, inout vec3 c){
	vec2 q = rot(uBallLook.x) * (p - uBall.xy); vec2 u = q / uBall.zw; float len = length(u), r = min(uBall.z, uBall.w);
	float d = (len - 1.) * r;
	float g = uBallLook.z;
	if (g > 0.) { float od = max(d, 0.); c += RED * g * (.17 * exp(-od / (r * .5)) + .13 * exp(-od / (r * 1.7)) + .05 * exp(-od / (r * 6.))) * smoothstep(-1., 1., d); }
	float cov = smoothstep(.9, -.9, d) * uBallLook.w;
	if (cov <= 0.) return vec4(0.);
	vec2 nn = (p - uBall.xy) / r * min(1., 1.); nn = u * rot(uBallLook.x); float z = sqrt(max(1. - dot(nn, nn), 0.)); vec3 n = vec3(nn, z);
	vec3 l = normalize(vec3(-.42, -.70, .62)); float dif = max(dot(n, l), 0.);
	vec3 s = RED * (.30 + .92 * smoothstep(-.1, 1., dot(n, l))) + CRIM * .10;
	s = mix(s, vec3(.20, .003, .008), .55 * smoothstep(.45, -.75, dot(n, l)));
	vec3 rf = reflect(vec3(0., 0., -1.), n);
	vec2 bx = (rf.xy - vec2(-.52, -.74)) * rot(.62); float soft = smoothstep(.46, .05, length(bx * vec2(.8, 1.25))) * step(0., rf.z + .6);
	s += vec3(1., .74, .70) * soft * .55;
	s += vec3(1., .22, .18) * pow(1. - z, 3.2) * .55 * smoothstep(-.4, .8, n.y + .3);
	s += RED * g * .4;
	return vec4(mix(RED * (1. + .22 * clamp(g - .45, 0., 1.4)) + vec3(.0, .030, .018) * clamp(g - .45, 0., 1.4), s, uBallLook.y), cov);
}
void main(){
	vec2 p = vec2(gl_FragCoord.x, RES.y - gl_FragCoord.y) + uShake;
	vec2 w = p + vec2(0., uPan);
	vec3 c = uMode == 0 ? paper(p) : uMode == 1 ? room(p) : uMode == 2 ? bubble(p) : uMode == 3 ? press(p) : hill(w);
	vec4 b = ball(uMode == 4 ? w : p, c); c = mix(c, b.rgb, b.a);
	vec2 uv = p / RES; vec4 k = texture(uInk, uv);
	if (uCA > 0.) {
		vec2 dv = (uv - .5) * uCA * .012; vec4 r = texture(uInk, uv + dv), bb = texture(uInk, uv - dv);
		vec3 al = vec3(r.a, k.a, bb.a), pr = vec3(r.r, k.g, bb.b);
		c = c * (1. - al) + lin(pr / max(al, .001)) * al;
	} else if (k.a > 0.) c = c * (1. - k.a) + lin(k.rgb / k.a) * k.a;
	o = vec4(c, 1.) * uW;
}`;

const BLUR = `${COMMON}
uniform sampler2D uTex; uniform vec2 uDir; uniform float uKeep;
void main(){ vec2 px = 1. / vec2(textureSize(uTex, 0)); vec2 uv = gl_FragCoord.xy / (RES / 6.); vec3 s = vec3(0.); float w = 0.;
	for (int i = -10; i <= 10; i++) { float k = exp(-float(i * i) / 42.); vec3 t = textureLod(uTex, uv + uDir * float(i) * px, uKeep).rgb; s += min(t, 4.) * k; w += k; }
	o = vec4(s / w, 1.); }`;

const FINAL = `${COMMON}
uniform sampler2D uTex, uBloom; uniform float uBloomAmt, uFrame, uVig;
void main(){ vec2 uv = gl_FragCoord.xy / RES; vec3 c = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0).rgb;
	c += texture(uBloom, uv).rgb * uBloomAmt;
	vec2 v = (uv - .5) * vec2(.85, 1.); c *= 1. - uVig * smoothstep(.12, .62, dot(v, v) * 1.7);
	c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
	float n = hash(gl_FragCoord.xy + uFrame * 17.13) + hash(gl_FragCoord.yx * 1.7 + uFrame * 5.71) - 1.;
	c += n * 2.1 / 255.; o = vec4(c, 1.); }`;

export function createStage(canvas) {
	canvas.width = W; canvas.height = H;
	const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
	if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('float targets are missing');
	gl.getExtension('OES_texture_float_linear');
	const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
	const program = (frag) => {
		const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, frag)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
		if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
		const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
		return { p, u };
	};
	const scene = program(SCENE), blur = program(BLUR), final = program(FINAL);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	const tex = (filter, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
	const target = (w, h, mip) => { const t = tex(gl.LINEAR, mip); gl.texStorage2D(gl.TEXTURE_2D, mip ? 4 : 1, gl.RGBA16F, w, h); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
	const acc = target(W, H, true), b1 = target(W / 6, H / 6), b2 = target(W / 6, H / 6);
	const ink = tex(gl.LINEAR), mask = tex(gl.LINEAR, true);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
	gl.bindTexture(gl.TEXTURE_2D, mask); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
	const bind = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
	const draw = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
	return {
		setMask(source) { gl.bindTexture(gl.TEXTURE_2D, mask); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D); },
		begin() { gl.bindFramebuffer(gl.FRAMEBUFFER, acc.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); },
		/** Adds one moment of the shutter. s: the scene's numbers, inkCanvas: the vector layer. */
		add(s, inkCanvas, weight) {
			const { u } = scene; gl.useProgram(scene.p);
			gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ink); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, inkCanvas); gl.uniform1i(u.uInk, 0); bind(1, mask, u.uMask);
			gl.uniform1i(u.uMode, s.mode); gl.uniform1f(u.uT, s.t); gl.uniform1f(u.uW, weight); gl.uniform1f(u.uPan, s.pan); gl.uniform1f(u.uCA, s.ca); gl.uniform2fv(u.uShake, s.shake);
			for (const [n, v] of [['uGlow', s.glow], ['uBall', s.ball], ['uBallLook', s.look], ['uLamp', s.lamp], ['uWave', s.wave], ['uBub', s.bub], ['uHill', s.hill], ['uPress', s.press], ['uDent', s.dent]]) gl.uniform4fv(u[n], v);
			draw();
		},
		finish(frame, bloom, vig) {
			gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, acc.t); gl.generateMipmap(gl.TEXTURE_2D);
			gl.useProgram(blur.p);
			for (const [src, dst, dir, lod] of [[acc, b1, [6, 0], 2.6], [b1, b2, [0, 1], 0]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); bind(0, src.t, blur.u.uTex); gl.uniform2fv(blur.u.uDir, dir); gl.uniform1f(blur.u.uKeep, lod); draw(); }
			gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(final.p);
			bind(0, acc.t, final.u.uTex); bind(1, b2.t, final.u.uBloom); gl.uniform1f(final.u.uBloomAmt, bloom); gl.uniform1f(final.u.uFrame, frame % 997); gl.uniform1f(final.u.uVig, vig); draw();
		},
		pixels() { const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; },
	};
}
