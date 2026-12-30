// A small offline renderer for the launch film. Everything on screen is made of spheres
// (ray-cast impostors, so they are perfectly round at any size), solids cut from an outline, flat panels and full-screen
// shaders. Each frame is the average of several sub-frames, each at its own instant, lens point,
// sub-pixel offset and light position: that one trick gives real motion blur, depth of field,
// soft shadows and anti-aliasing together.
export const MAX = 70000;
const V = `#version 300 es
precision highp float;precision highp int;`;
const QUAD = `${V} out vec2 uv;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

const SPH_V = `${V}
layout(location=0) in vec4 aPos;layout(location=1) in vec4 aCol;
uniform mat4 uView,uProj;uniform float uOrtho;
flat out vec3 vC;flat out float vR;flat out vec4 vCol;out vec3 vP;
void main(){
 vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
 vec3 c=(uView*vec4(aPos.xyz,1.)).xyz;float r=aPos.w;vC=c;vR=r;vCol=aCol;
 float d2=dot(c,c);
 if(r<=0.||(uOrtho<.5&&(c.z>-r*.2-.02||d2<=r*r*1.02))){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec3 p;
 if(uOrtho>.5)p=c+vec3(q*r,0.);
 else{float d=sqrt(d2);vec3 w=c/d;vec3 u=normalize(cross(w,vec3(0.,1.,0.0001)));vec3 v=cross(u,w);p=c+(u*q.x+v*q.y)*r*d/sqrt(d2-r*r);}
 vP=p;gl_Position=uProj*vec4(p,1.);
}`;
const SPH_F = `${V}
flat in vec3 vC;flat in float vR;flat in vec4 vCol;in vec3 vP;uniform mat4 uProj;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){
 vec3 d=normalize(vP);float b=dot(d,vC);float q=dot(vC,vC)-vR*vR;float h=b*b-q;if(h<0.)discard;
 float t=b-sqrt(h);vec3 p=d*t;if(p.z>-.02)discard;
 vec4 cp=uProj*vec4(p,1.);gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,1.);
 o0=vCol;o1=vec4((p-vC)/vR,-p.z);
}`;
const SPH_SF = `${V}
flat in vec3 vC;flat in float vR;in vec3 vP;uniform mat4 uProj;out vec4 o;
void main(){vec2 e=(vP.xy-vC.xy)/vR;float h=1.-dot(e,e);if(h<0.)discard;
 vec4 cp=uProj*vec4(vP.xy,vC.z+sqrt(h)*vR,1.);gl_FragDepth=clamp(cp.z*.5+.5,0.,1.);o=vec4(1.);}`;

// A solid cut from an outline. While it is being printed it stops at uCut, and what shows through the opening is the fresh top layer.
const SOL_V = `${V} layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;uniform mat4 uModel,uView,uProj;out vec3 vP;out vec3 vN;out float vY;
void main(){vec4 v=uView*uModel*vec4(aP,1.);vP=v.xyz;vN=(uView*uModel*vec4(aN,0.)).xyz;vY=aP.y;gl_Position=uProj*v;}`;
const SOL_F = `${V} in vec3 vP;in vec3 vN;in float vY;uniform vec3 uCol;uniform vec4 uCap,uCapC;uniform float uCut;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){if(vY>uCut)discard;vec3 p=vP,n=normalize(vN);o0=vec4(sqrt(uCol),0.);
 if(!gl_FrontFacing){p=vP*(uCap.w/dot(uCap.xyz,vP));n=uCap.xyz;o0=vec4(sqrt(uCapC.rgb),.5+uCapC.a/16.);} // an inside wall: only seen through the opening
 o1=vec4(n,-p.z);}`;
const SOL_SF = `${V} in float vY;uniform float uCut;out vec4 o;void main(){if(vY>uCut)discard;o=vec4(1.);}`;

const PAN_V = `${V} uniform mat4 uModel,uView,uProj;uniform vec4 uUV;out vec2 uv;out vec2 st;out vec3 vP;out vec3 vN;
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);st=p;uv=mix(uUV.xy,uUV.zw,vec2(p.x,1.-p.y));
 vec4 v=uView*uModel*vec4(p-.5,0.,1.);vP=v.xyz;vN=normalize((uView*uModel*vec4(0.,0.,1.,0.)).xyz);gl_Position=uProj*v;}`;
const PAN_F = `${V} in vec2 uv;in vec2 st;in vec3 vP;in vec3 vN;uniform sampler2D uTex;uniform vec4 uCol;uniform float uMode,uAspect,uRound,uGain,uDots;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){
 vec4 t=texture(uTex,uv);vec3 c;
 if(uMode<.5){if(t.a<.5)discard;c=uCol.rgb;}
 else{vec2 q=abs(st-.5)*vec2(uAspect,1.);vec2 b=vec2(uAspect,1.)*.5-uRound;vec2 e=max(q-b,0.);if(length(e)>uRound)discard;c=pow(t.rgb,vec3(2.2))*uCol.rgb;}
 o0=vec4(sqrt(c),uGain<0.?-uGain*.5:.5+clamp(uGain,0.,8.)/16.);o1=vec4(0.,0.,0.,-vP.z);
}`;

const LIT_F = `${V} in vec2 uv;out vec4 o;
uniform sampler2D uG0,uG1;uniform highp sampler2DShadow uSh;
uniform mat4 uProj,uInvView,uShM;uniform vec2 uRes;uniform vec3 uBgA,uBgB,uEnvLo,uEnvHi,uKeyC,uRimC,uKeyDir,uDotC;uniform vec4 uDot,uProjI;
uniform float uFog,uAoR,uSeed,uKeyI,uGloss,uHasSh,uGlow,uAoI,uSpec;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float box(vec2 p,vec2 c,vec2 s,float e){vec2 d=abs(p-c)-s;return (1.-smoothstep(-e,e,d.x))*(1.-smoothstep(-e,e,d.y));}
vec3 env(vec3 d){
 vec3 c=mix(uEnvLo,uEnvHi,smoothstep(-.6,1.,d.y));
 if(d.y>.08)c+=uKeyC*uSpec*box(d.xz/d.y,vec2(-.35,.25),vec2(.75,.5),.07);
 if(d.x>.05)c+=uRimC*uSpec*box(d.zy/d.x,vec2(-.15,.25),vec2(.13,1.),.05);
 if(d.x<-.05)c+=uRimC*uSpec*.8*box(d.zy/-d.x,vec2(-.4,.1),vec2(.1,.9),.05);
 return c;}
vec3 vpos(vec2 u,float z){return vec3((u*2.-1.+uProjI.zw)*uProjI.xy*z,-z);}
void main(){
 vec4 g1=texture(uG1,uv);vec4 g0=texture(uG0,uv);
 vec3 bg=mix(uBgA,uBgB,uv.y);
 vec3 ray=vpos(uv,1.);
 vec3 dv=uDot.xyz;float tca=max(dot(normalize(ray),dv),0.);float dm=length(dv-normalize(ray)*tca);
 float gq=(uDot.w*uDot.w)/(dm*dm+uDot.w*uDot.w*.6);vec3 glow=uDotC*uGlow*pow(gq,1.35);
 if(g1.w<=0.){o=vec4(bg+glow,1.);return;}
 vec3 alb=g0.rgb*g0.rgb;float z=g1.w;bool flatp=dot(g1.xyz,g1.xyz)<.1;vec3 n=flatp?vec3(0.,0.,1.):normalize(g1.xyz);vec3 p=vpos(uv,z);vec3 vd=normalize(p);
 vec3 c;
 float fog=1.-exp(-z*z*uFog*uFog);
 float occl=smoothstep(0.,uDot.w*4.+1.,z-tca);
 if(g0.a>.501){float gn=(g0.a-.5)*16.;c=alb*gn;
  if(!flatp){float nv=max(dot(-vd,n),0.);vec3 wr=mat3(uInvView)*reflect(vd,n);c=alb*gn*mix(.34,1.12,pow(nv,1.4))+vec3(.03,.012,.01)*gn*pow(nv,6.)+env(wr)*(.05+.5*pow(1.-nv,4.))*step(gn,3.6)*uGloss;}}
 else{
  float metal=g0.a*2.;
  // occlusion from the picture itself, a new spiral every sub-frame
  float a0=hash(gl_FragCoord.xy+uSeed*17.13)*6.283;float ao=0.;vec2 pr=vec2(uProj[0][0],uProj[1][1])*.5*uAoR/z;pr=min(pr,vec2(.12));
  for(int i=0;i<6;i++){float f=(float(i)+hash(gl_FragCoord.yx+uSeed*3.7))/6.;float a=a0+float(i)*2.4;vec2 u2=uv+vec2(cos(a),sin(a))*f*pr;
   float z2=texture(uG1,u2).w;if(z2<=0.)continue;vec3 d=vpos(u2,z2)-p;float l=length(d)+1e-4;ao+=max(dot(n,d)/l-.08,0.)*(1.-smoothstep(uAoR*.7,uAoR*2.,l));}
  ao=clamp(1.-ao/6.*uAoI,0.,1.);
  vec3 wn=mat3(uInvView)*n;vec3 wr=mat3(uInvView)*reflect(vd,n);
  float sh=1.;vec3 wp=(uInvView*vec4(p,1.)).xyz;
  if(uHasSh>.5){vec4 s=uShM*vec4(wp+wn*uAoR*.04,1.);vec3 q=s.xyz*.5+.5;if(all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.))))sh=texture(uSh,vec3(q.xy,q.z-.0015));}
  float kd=max(dot(wn,uKeyDir),0.)*sh;
  vec3 irr=mix(uEnvLo,uEnvHi,wn.y*.5+.5)*1.1*ao+uKeyC*uKeyI*kd*mix(.6,1.,ao);
  vec3 dl=uDot.xyz-p;float dd=length(dl);vec3 dn=dl/dd;
  irr+=uDotC*max(dot(n,dn)*.8+.2,0.)*uDot.w*uDot.w*7./(dd*dd+uDot.w)*ao;
  float fr=mix(.045,1.,pow(1.-max(dot(-vd,n),0.),5.));fr*=uGloss;
  vec3 rr=reflect(vd,n);float tc=dot(dl,rr);float md=length(dl-rr*max(tc,0.));
  vec3 sp=env(wr)*mix(.35,1.,sh)+uDotC*4.*(tc>0.?1.-smoothstep(uDot.w*.9,uDot.w*1.25,md):0.);
  float so=clamp(ao*1.6-.45,0.,1.);
  c=mix(alb*irr,alb*sp*1.4,metal)*(1.-fr*.5)+sp*fr*so*(1.-metal)*1.25;
 }
 c=mix(c,bg,fog)+glow*occl;
 o=vec4(min(c,vec3(24.)),1.);
}`;
const COPY = `${V} in vec2 uv;out vec4 o;uniform sampler2D uT;uniform float uK;void main(){o=texture(uT,uv)*uK;}`;
const DOWN = `${V} in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uThr;
void main(){vec3 s=vec3(0.);for(int y=0;y<2;y++)for(int x=0;x<2;x++)s+=texture(uT,uv+(vec2(x,y)*2.-1.)*uPx).rgb;s*=.25;s+=texture(uT,uv).rgb;s*=.5;
 if(uThr>0.){float l=max(s.r,max(s.g,s.b));s*=smoothstep(uThr,uThr*2.2,l);}o=vec4(s,1.);}`;
const BLUR = `${V} in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uD;void main(){vec3 s=texture(uT,uv).rgb*.227;
 s+=(texture(uT,uv+uD*1.385).rgb+texture(uT,uv-uD*1.385).rgb)*.316;s+=(texture(uT,uv+uD*3.231).rgb+texture(uT,uv-uD*3.231).rgb)*.0703;o=vec4(s,1.);}`;
const POST = `${V} in vec2 uv;out vec4 o;uniform sampler2D uT,uB0,uB1,uB2,uB3,uOv;uniform vec2 uRes;
uniform float uBloom,uCA,uGrain,uVig,uTime,uExp,uFlash,uWipe,uWipeN,uOvOn,uZoom,uGlitch,uInvert,uCon;uniform vec3 uWipeC,uFlashC;uniform vec2 uWipeP,uShake;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 tm(vec3 c){c*=uExp;return mix(c,.8+.2*(1.-exp(-(c-.8)/.35)),step(.8,c));}
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){
 vec2 u=uv+uShake;
 if(uGlitch>0.){float r=floor(uv.y*28.+hash(vec2(floor(uTime*30.),2.))*9.);float h=hash(vec2(r,floor(uTime*30.)));if(h<uGlitch)u.x+=(hash(vec2(r,7.+floor(uTime*30.)))-.5)*.22*uGlitch*2.;}
 vec2 e=u-.5;e/=1.+uZoom;
 float r2=dot(e,e);vec3 c=vec3(0.);
 if(uCA>0.||uZoom>0.){float w=0.;for(int i=0;i<7;i++){float k=float(i)/6.-.5;vec3 m=vec3(max(0.,-k*2.),1.-abs(k*2.),max(0.,k*2.));m+=.001;vec2 q=e*(1.+k*(uCA*r2*2.+uZoom*.35))+.5;vec3 s=texture(uT,q).rgb;c+=s*m;}c/=vec3(2.007,3.007,2.007);}
 else c=texture(uT,e+.5).rgb;
 vec2 q=e+.5;
 c+=uBloom*(texture(uB0,q).rgb*.35+texture(uB1,q).rgb*.3+texture(uB2,q).rgb*.3+texture(uB3,q).rgb*.35);
 c*=1.-uVig*smoothstep(.12,.62,r2);
 c=enc(clamp(tm(c),0.,1.));c=mix(c,c*c*(3.-2.*c),uCon);
 if(uOvOn>.5){vec4 ov=texture(uOv,vec2(uv.x,1.-uv.y));c=c*(1.-ov.a)+ov.rgb;}
 if(uInvert>.5)c=1.-c;
 // the halftone wipe: a sheet of dots that grow until they close
 if(uWipe>0.){float a=.38;vec2 g=(uv-.5)*vec2(uRes.x/uRes.y,1.)*uWipeN;g=mat2(cos(a),-sin(a),sin(a),cos(a))*g;vec2 cell=floor(g)+.5;vec2 cp=mat2(cos(a),sin(a),-sin(a),cos(a))*cell/uWipeN;
  float d=length(cp-uWipeP);float R=clamp(uWipe*2.6-d*.95,0.,1.)*.75;float s=length(g-cell)-R;float w=uWipeN/uRes.y;c=mix(c,uWipeC,(1.-smoothstep(-w,w,s))*step(.001,R));}
 c=mix(c,uFlashC,uFlash);
 float gr=hash(gl_FragCoord.xy+fract(uTime*7.31)*913.)+hash(gl_FragCoord.xy*1.3+fract(uTime*3.17)*517.)-1.;c+=gr*uGrain;
 o=vec4(c,1.);}`;

// --- matrices (column-major) ---
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), norm = (a) => mul(a, 1 / (len(a) || 1));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lookAt = (eye, at, up) => { const z = norm(sub(eye, at)), x = norm(cross(up, z)), y = cross(z, x); return { m: [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1], inv: [...x, 0, ...y, 0, ...z, 0, ...eye, 1], x, y, z }; };
const mm = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[i * 4 + j] += a[k * 4 + j] * b[i * 4 + k]; return o; };
export const model = (pos, [rx = 0, ry = 0, rz = 0] = [], [w, h]) => { const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
	const X = [cy * cz, sx * sy * cz + cx * sz, -cx * sy * cz + sx * sz], Y = [-cy * sz, -sx * sy * sz + cx * cz, cx * sy * sz + sx * cz], Z = [sy, -sx * cy, cx * cy];
	return [...mul(X, w), 0, ...mul(Y, h), 0, ...Z, 0, ...pos, 1]; };
export const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class Engine {
	constructor(canvas) {
		const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, depth: false });
		gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
		this.W = canvas.width; this.H = canvas.height;
		this.pos = new Float32Array(MAX * 4); this.col = new Uint8Array(MAX * 4); this.n = 0;
		this.progs = {};
		this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
		this.bp = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.bp); gl.bufferData(gl.ARRAY_BUFFER, this.pos.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1);
		this.bc = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.bc); gl.bufferData(gl.ARRAY_BUFFER, this.col.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0); gl.vertexAttribDivisor(1, 1);
		this.empty = gl.createVertexArray();
		const { W, H } = this;
		this.g0 = this.tex(W, H, gl.RGBA8, gl.NEAREST); this.g1 = this.tex(W, H, gl.RGBA16F, gl.NEAREST);
		this.gd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.gd); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
		this.gf = this.fbo([this.g0, this.g1], this.gd);
		this.at = this.tex(W, H, gl.RGBA16F, gl.LINEAR); this.af = this.fbo([this.at]);
		this.bl = [0, 1, 2, 3].map((i) => { const w = Math.max(2, W >> (i + 1 + (i > 1 ? 1 : 0))), h = Math.max(2, H >> (i + 1 + (i > 1 ? 1 : 0))); const a = this.tex(w, h, gl.RGBA16F, gl.LINEAR), b = this.tex(w, h, gl.RGBA16F, gl.LINEAR); return { w, h, a, b, fa: this.fbo([a]), fb: this.fbo([b]) }; });
		this.SH = 1536; this.st = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.st); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.SH, this.SH);
		for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
		this.sf = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.st, 0); gl.drawBuffers([gl.NONE]);
		this.ovc = new OffscreenCanvas(W, H); this.ov = this.ovc.getContext('2d', { willReadFrequently: true }); this.ovt = this.tex(W, H, gl.RGBA8, gl.LINEAR);
		this.white = this.tex(1, 1, gl.RGBA8, gl.NEAREST); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
	}
	tex(w, h, f, filt) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
	/** A texture with mipmaps from an image or canvas. `into` reuses one (for type that changes every frame). */
	image(src, into, premul = false) { const gl = this.gl, t = into || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
	fbo(ts, depth) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; }
	prog(name, vs, fs) { if (this.progs[name]) return this.progs[name]; const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p)); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type }; } return this.progs[name] = { p, u }; }
	use(pr, un) { const gl = this.gl; gl.useProgram(pr.p); let unit = 0; for (const k in pr.u) { const { l, t } = pr.u[k], v = un[k]; if (t === gl.SAMPLER_2D || t === gl.SAMPLER_2D_SHADOW) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v || this.white); gl.uniform1i(l, unit++); } else if (v === undefined) throw new Error('uniform missing: ' + k); else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); } }
	full(f, w, h, pr, un) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); this.use(pr, un); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

	// --- what a scene calls ---
	/** One ball. rgb are linear 0..1; mat is 0 for glossy paint, up to 1 for metal; em > 0 makes it shine by that much instead. */
	ball(x, y, z, r, c, mat = 0, em = 0) { if (this.n >= MAX || r <= 0) return; const i = this.n++ * 4, p = this.pos, k = this.col; p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = r; k[i] = Math.sqrt(Math.min(1, c[0])) * 255; k[i + 1] = Math.sqrt(Math.min(1, c[1])) * 255; k[i + 2] = Math.sqrt(Math.min(1, c[2])) * 255; k[i + 3] = em > 0 ? 129 + Math.min(7.9, em) / 16 * 254 : mat * 126; }
	panel(p) { this.panels.push(p); }
	/** A solid from flat outlines (counter-clockwise, y up; an outline's `holes` run clockwise): `depth` thick each way from the middle, every outside edge rounded by `r`. `grow` rounds outwards instead of into the shape, which suits fine detail such as type. Build once, then draw with put(). */
	solid(outlines, depth, r, grow = false) {
		const v = [], K = 7, ys = outlines.flat().map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), tri = (...q) => { for (const [p, n] of q) v.push(...p, n[0], n[1] + .26 * (p[1] * 2 - y0 - y1) / (y1 - y0) * Math.abs(n[2]), n[2]); }; // the faces are lit as if they bulged a little, so they shade from top to bottom like a ball does
		const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
		const ring = (o) => {
			const L = o.length, nrm = o.map((a, i) => { const b = o[(i + 1) % L], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), core = [], rim = [];
			o.forEach((p, i) => { // the outline shrunk by r, and around each of its corners the directions that grow it back
				const a = nrm[(i + L - 1) % L], b = nrm[i], k = 1 + a[0] * b[0] + a[1] * b[1], m = [(a[0] + b[0]) / k, (a[1] + b[1]) / k], c = grow ? p : [p[0] - m[0] * r, p[1] - m[1] * r]; core.push(c);
				if (a[0] * b[0] + a[1] * b[1] > .8) { const l = Math.hypot(...m); rim.push({ c, d: m, n: [m[0] / l, m[1] / l] }); } // part of a curve
				else if (a[0] * b[1] - a[1] * b[0] > 0) { const a0 = Math.atan2(a[1], a[0]); let da = Math.atan2(b[1], b[0]) - a0; if (da < 0) da += 2 * Math.PI; for (let j = 0; j <= K; j++) { const n = [Math.cos(a0 + da * j / K), Math.sin(a0 + da * j / K)]; rim.push({ c, d: n, n }); } }
				else rim.push({ c, d: m, n: a }, { c, d: m, n: b }); });
			const prof = []; for (let j = 0; j <= K; j++) { const q = -Math.PI / 2 * (1 - j / K); prof.push([Math.cos(q), Math.sin(q), -depth + r]); } for (let j = 0; j <= K; j++) { const q = Math.PI / 2 * j / K; prof.push([Math.cos(q), Math.sin(q), depth - r]); }
			const at = (g, [cs, sn, z]) => [[g.c[0] + g.d[0] * r * cs, g.c[1] + g.d[1] * r * cs, z + r * sn], [g.n[0] * cs, g.n[1] * cs, sn]];
			rim.forEach((g, i) => { const h = rim[(i + 1) % rim.length]; for (let j = 0; j + 1 < prof.length; j++) { const A = at(g, prof[j]), B = at(h, prof[j]), C = at(h, prof[j + 1]), D = at(g, prof[j + 1]); tri(A, B, C, A, C, D); } });
			return core; };
		const crosses = (a, b, c, d) => cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0;
		for (const o of outlines) {
			let core = ring(o);
			for (const h of (o.holes || []).map(ring)) { // join each hole to the outside by its shortest clear cut, so one line runs round both
				let best = [1e9]; const edges = [core, h].flatMap((l) => l.map((p, i) => [p, l[(i + 1) % l.length]]));
				core.forEach((p, i) => h.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best[0] && !edges.some(([a, b]) => crosses(p, q, a, b))) best = [d, i, j]; }));
				const [, i, j] = best; core = [...core.slice(0, i + 1), ...h.slice(j), ...h.slice(0, j + 1), ...core.slice(i)]; }
			const left = core.map((_, i) => i); // the two faces, by clipping ears
			while (left.length > 2) { const ear = (e) => left.findIndex((_, q) => { const [a, b, c] = [-1, 0, 1].map((w) => core[left[(q + w + left.length) % left.length]]); const k = cr(a, b, c); return Math.abs(k) < 1e-9 || (k > 0 && !left.some((w) => { const p = core[w]; return p !== a && p !== b && p !== c && cr(a, b, p) > e && cr(b, c, p) > e && cr(c, a, p) > e; })); }); let i = ear(-1e-9); if (i < 0) i = ear(1e-9);
				if (i < 0) throw new Error('outline crosses itself');
				const [a, b, c] = [-1, 0, 1].map((w) => core[left[(i + w + left.length) % left.length]]); for (const [z, q] of [[depth, [a, b, c]], [-depth, [a, c, b]]]) tri(...q.map((p) => [[p[0], p[1], z], [0, 0, Math.sign(z)]])); left.splice(i, 1); }
		}
		const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
		for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
		return { vao, n: v.length / 6 };
	}
	/** Draws a solid: m is its matrix, col linear rgb. Above height `cut` it is not printed yet; capC is [r, g, b, glow] of the fresh layer. */
	put(solid, m, col, cut = 1e3, capC = [1, 1, 1, 1]) { this.solids.push({ solid, m, col, cut, capC }); }

	/** Draws one frame: scene(t, eng) fills balls and panels and returns the look; called once per sub-frame. */
	frame(scene, t, { shutter = 0.5 / 60, samples = 8 } = {}) {
		const gl = this.gl, { W, H } = this; let look;
		gl.bindFramebuffer(gl.FRAMEBUFFER, this.af); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
		this.now = t;
		const N = samples;
		for (let s = 0; s < N; s++) {
			const ts = t + ((s + 0.5) / N) * shutter;
			this.n = 0; this.panels = []; this.solids = [];
			look = scene(ts, this, s);
			gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.BLEND);
			const jx = halton(s + 1, 2) - 0.5, jy = halton(s + 1, 3) - 0.5;
			if (look.shader) { // a flat, full-screen world
				gl.enable(gl.BLEND);
				this.full(this.af, W, H, this.prog(look.shader.name, QUAD, V + look.shader.fs), { ...look.shader.u, uRes: [W, H], uJit: [jx, jy], uW: 1 / N, uT: ts });
				gl.disable(gl.BLEND); if (!look.cam) continue;
			}
			const L = { bgA: [0, 0, 0], bgB: [0, 0, 0], envLo: [0.02, 0.02, 0.025], envHi: [0.12, 0.12, 0.13], key: [1.6, 1.6, 1.6], rim: [1.2, 1.2, 1.3], keyDir: [-0.4, 0.8, 0.45], keyI: 0.8, gloss: 1, spec: 4, fog: 0, aoR: 0.8, aoI: 1.6, dot: [0, 0, 0, 0], dotC: [0, 0, 0], glow: 0, shadow: null, ...look };
			const c = { fov: 40, up: [0, 1, 0], aperture: 0, focus: 10, ...look.cam };
			const base = lookAt(c.eye, c.at, c.up);
			const la = s * 2.39996, lr = Math.sqrt((s + 0.5) / N) * c.aperture, lx = Math.cos(la) * lr, ly = Math.sin(la) * lr;
			const eye = add(c.eye, add(mul(base.x, lx), mul(base.y, ly)));
			const view = [...base.m]; view[12] -= lx; view[13] -= ly;
			const inv = [...base.inv]; inv[12] = eye[0]; inv[13] = eye[1]; inv[14] = eye[2];
			const f = 1 / Math.tan(c.fov * Math.PI / 360), asp = W / H, near = 0.05, far = 400;
			const sx = f / asp, sy = f, ox = lx * sx / c.focus + jx * 2 / W, oy = ly * sy / c.focus + jy * 2 / H; // shear keeps the focal plane still
			const proj = [sx, 0, 0, 0, 0, sy, 0, 0, -ox, -oy, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0];
			if (this.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.bp); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pos, 0, this.n * 4); gl.bindBuffer(gl.ARRAY_BUFFER, this.bc); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.col, 0, this.n * 4); }
			const kd = norm(L.keyDir); let shM = view;
			if (L.shadow && this.n) {
				const ld = norm(add(kd, [Math.cos(la) * lr0(s, N) * 0.09, 0, Math.sin(la) * lr0(s, N) * 0.09])), R = L.shadow.r, D = R * 4;
				const lv = lookAt(add(L.shadow.at, mul(ld, D)), L.shadow.at, [0, 0.01, 1]).m, lp = [1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / D, 0, 0, 0, -1, 1];
				shM = mm(lp, lv);
				gl.bindFramebuffer(gl.FRAMEBUFFER, this.sf); gl.viewport(0, 0, this.SH, this.SH); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(this.vao);
				this.use(this.prog('shadow', SPH_V, SPH_SF), { uView: lv, uProj: lp, uOrtho: 1 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
				for (const q of this.solids) { gl.bindVertexArray(q.solid.vao); this.use(this.prog('solidShadow', SOL_V, SOL_SF), { uModel: q.m, uView: lv, uProj: lp, uCut: q.cut }); gl.drawArrays(gl.TRIANGLES, 0, q.solid.n); }
			}
			gl.bindFramebuffer(gl.FRAMEBUFFER, this.gf); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			const pan = (p) => { gl.bindVertexArray(this.empty); this.use(this.prog('panel', PAN_V, PAN_F), { uModel: p.m, uView: view, uProj: proj, uUV: p.uv || [0, 0, 1, 1], uTex: p.tex, uCol: p.col || [1, 1, 1, 1], uMode: p.type ? 0 : 1, uAspect: p.aspect || 1, uRound: p.round ?? 0.02, uGain: p.gain ?? 1, uDots: 0 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
			for (const p of this.panels) if (!p.top) pan(p);
			if (this.n) { gl.bindVertexArray(this.vao); this.use(this.prog('ball', SPH_V, SPH_F), { uView: view, uProj: proj, uOrtho: 0 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); }
			for (const q of this.solids) { const mv = mm(view, q.m), y = [mv[4], mv[5], mv[6]], n = norm(y), at = [0, 1, 2].map((i) => mv[4 + i] * q.cut + mv[12 + i]);
				gl.bindVertexArray(q.solid.vao); this.use(this.prog('solid', SOL_V, SOL_F), { uModel: q.m, uView: view, uProj: proj, uCol: q.col, uCut: q.cut, uCap: [...n, dot(n, at)], uCapC: q.capC }); gl.drawArrays(gl.TRIANGLES, 0, q.solid.n); }
			gl.depthFunc(gl.ALWAYS); for (const p of this.panels) if (p.top) pan(p); gl.depthFunc(gl.LESS);
			const dv = L.dot[3] > 0 ? [0, 1, 2].map((i) => view[i] * L.dot[0] + view[4 + i] * L.dot[1] + view[8 + i] * L.dot[2] + view[12 + i]) : [0, 0, 1e4];
			gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); gl.blendColor(0, 0, 0, 1 / N);
			this.full(this.af, W, H, this.prog('lit', QUAD, LIT_F), { uG0: this.g0, uG1: this.g1, uSh: this.st, uProj: proj, uInvView: inv, uShM: shM, uRes: [W, H], uBgA: L.bgA, uBgB: L.bgB, uEnvLo: L.envLo, uEnvHi: L.envHi, uKeyC: L.key, uRimC: L.rim, uKeyDir: kd, uDotC: L.dotC, uDot: [...dv, Math.max(L.dot[3], 1e-3)], uProjI: [1 / sx, 1 / sy, -ox, -oy], uFog: L.fog, uAoR: L.aoR, uAoI: L.aoI, uSeed: s + (Math.round(t * 60) % 64) * 0.37, uKeyI: L.keyI, uGloss: L.gloss, uHasSh: L.shadow && this.n ? 1 : 0, uGlow: L.glow, uSpec: L.spec });
			gl.disable(gl.BLEND);
		}
		const P = { bloom: 0.5, ca: 0.012, grain: 0.022, vig: 0.35, exp: 1.3, flash: 0, flashC: [1, 1, 1], wipe: 0, wipeN: 16, wipeC: [0, 0, 0], wipeP: [0, 0], shake: [0, 0], zoom: 0, glitch: 0, invert: 0, con: .55, thr: 0.9, ...look.post };
		let src = this.at, sw = W, sh = H;
		this.bl.forEach((b, i) => { this.full(b.fa, b.w, b.h, this.prog('down', QUAD, DOWN), { uT: src, uPx: [1 / sw, 1 / sh], uThr: i ? 0 : P.thr }); for (let k = 0; k < (i > 1 ? 2 : 1); k++) { this.full(b.fb, b.w, b.h, this.prog('blur', QUAD, BLUR), { uT: b.a, uD: [(k + 1) / b.w, 0] }); this.full(b.fa, b.w, b.h, this.prog('blur', QUAD, BLUR), { uT: b.b, uD: [0, (k + 1) / b.h] }); } src = b.a; sw = b.w; sh = b.h; });
		if (look.overlay) { this.ov.clearRect(0, 0, W, H); look.overlay(this.ov, W, H); gl.bindTexture(gl.TEXTURE_2D, this.ovt); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, this.ovc); }
		this.full(null, W, H, this.prog('post', QUAD, POST), { uT: this.at, uB0: this.bl[0].a, uB1: this.bl[1].a, uB2: this.bl[2].a, uB3: this.bl[3].a, uOv: this.ovt, uRes: [W, H], uBloom: P.bloom, uCA: P.ca, uGrain: P.grain, uVig: P.vig, uTime: t, uExp: P.exp, uFlash: P.flash, uFlashC: P.flashC, uWipe: P.wipe, uWipeN: P.wipeN, uWipeC: P.wipeC, uWipeP: P.wipeP, uShake: P.shake, uZoom: P.zoom, uGlitch: P.glitch, uInvert: P.invert, uCon: P.con, uOvOn: look.overlay ? 1 : 0 });
	}
	read(buf) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, this.W, this.H, gl.RGBA, gl.UNSIGNED_BYTE, buf); }
}
const lr0 = (s, N) => Math.sqrt((s + 0.5) / N);
