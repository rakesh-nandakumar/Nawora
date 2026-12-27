// The three worlds (ink, red, paper) as one shader, and the halftone wipe between them.
const FS = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 R; uniform float T, P, arc, arcY, energy; uniform int A, B, mode; uniform vec2 C;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h(vec2(i,7.)),h(vec2(i+1.,7.)),f); }
float beams(vec2 u, float t){
  float x=u.x+u.y*.32, s=0.;
  s+=pow(n1(x*5.+t*.10+3.),3.)*1.1; s+=pow(n1(x*11.-t*.13+9.),4.)*.8; s+=pow(n1(x*23.+t*.07),5.)*.35;
  return s;
}
float silk(vec2 u, float y, float a, float f, float ph, float w){ float d=u.y-(y+a*sin(u.x*f+ph)+a*.45*sin(u.x*f*2.3-ph*1.4)); return exp(-abs(d)/w); }
vec3 ink(vec2 u, float t){
  vec3 c=mix(vec3(.012,.020,.050),vec3(.030,.050,.115),smoothstep(-.1,1.5,u.y));
  float b=beams(u,t), top=smoothstep(.25,1.9,u.y);
  c+=vec3(.70,.075,.17)*b*top*.55*(.8+energy); c+=vec3(.10,.15,.42)*beams(u+3.7,t*.8)*smoothstep(.0,1.5,u.y)*.42;
  c+=vec3(.55,.05,.14)*exp(-length((u-vec2(.5,1.86))*vec2(1.,1.5))*2.6)*(.45+energy*.5);
  float fl=smoothstep(.62,.0,u.y);
  c+=vec3(.16,.028,.075)*fl*.5;
  for(int i=0;i<4;i++){ float k=float(i); float y=.13+.075*k; float l=silk(u,y,.016+.006*k,3.1+k*.6,t*.35+k*1.7,.0016+.0006*k); float g=silk(u,y,.016+.006*k,3.1+k*.6,t*.35+k*1.7,.022);
    float e=.35+.65*exp(-pow((u.x-.5-.35*sin(t*.3+k*1.9))*2.4,2.)); c+=vec3(1.,.30,.36)*l*e*(.34-.05*k)+vec3(.65,.08,.20)*g*e*.13; }
  return c;
}
vec3 red(vec2 u, float t){
  vec3 c=mix(vec3(.50,.020,.085),vec3(.86,.085,.205),smoothstep(-.1,1.35,u.y));
  c=mix(c,vec3(.96,.16,.27),exp(-length((u-vec2(.52,1.05))*vec2(1.1,.8))*1.9)*.55);
  c+=vec3(.55,.16,.18)*beams(u+1.3,t)*smoothstep(.2,1.9,u.y)*.30;
  c-=vec3(.22,.02,.05)*beams(u+8.,t*.7)*smoothstep(1.4,.2,u.y)*.45;
  for(int i=0;i<4;i++){ float k=float(i); float y=.10+.07*k; float l=silk(u,y,.018,2.7+k*.5,t*.33+k*2.1,.0018); float g=silk(u,y,.018,2.7+k*.5,t*.33+k*2.1,.03);
    float e=.35+.65*exp(-pow((u.x-.5-.35*sin(t*.27+k*2.3))*2.2,2.)); c+=vec3(1.,.62,.58)*l*e*.30+vec3(.5,.12,.12)*g*e*.13; }
  return c;
}
vec3 paper(vec2 u, float t){
  vec3 c=mix(vec3(.945,.925,.915),vec3(.992,.984,.976),smoothstep(-.1,1.2,u.y));
  c=mix(c,vec3(.985,.80,.80),exp(-length((u-vec2(.96+.05*sin(t*.4),.62))*vec2(1.2,.9))*2.6)*.75);
  c=mix(c,vec3(1.,.87,.83),exp(-length((u-vec2(.02,1.45+.05*cos(t*.33)))*vec2(1.2,1.))*2.6)*.6);
  c=mix(c,vec3(1.),beams(u*.7+5.,t*.6)*.30);
  c*=1.-.07*smoothstep(.72,1.05,u.x)*smoothstep(1.7,.6,u.y);
  return c;
}
vec3 world(int w, vec2 u, float t){
  vec3 c = w==0?ink(u,t):w==1?red(u,t):paper(u,t);
  if(arc>0. && w<2){ vec2 q=u-vec2(.5,arcY-1.25); float r=length(q)-1.25; float e=exp(-pow(q.x*2.1,2.)); vec3 lc=w==0?vec3(1.,.34,.42):vec3(1.,.80,.78);
    c+=arc*(lc*exp(-abs(r)/.0016)*(.25+.9*e)+lc*exp(-abs(r)/.018)*.32*e+lc*vec3(.8,.5,.6)*exp(-abs(r)/.09)*.20*e*step(0.,r)); c-=arc*vec3(.03)*smoothstep(0.,-.5,r); }
  return c;
}
float dotsMask(vec2 px){ float cell=60.; vec2 g=(floor(px/cell)+.5)*cell; float d=length((g-C)/R.y); float p=clamp(P*1.72-d*1.05,0.,1.); p=p*p*(3.-2.*p); float r=p*cell*.76; return 1.-smoothstep(r-1.2,r+1.2,length(px-g)); }
void main(){
  vec2 px=gl_FragCoord.xy, u=px/R.x; float dn=(h(px+fract(T)*91.)-.5)/160.;
  if(mode==1){ float m=P<=0.?0.:dotsMask(px); if(m<=0.){ o=vec4(0.); return; } o=vec4((world(B,u,T)+dn)*m,m); return; }
  vec3 c=world(A,u,T);
  if(mode==2){ float m=dotsMask(px); if(m>0.) c=mix(c,world(B,u,T),m); }
  o=vec4(c+dn,1.);
}`;
export const ID = { ink: 0, red: 1, paper: 2 };
export function layer(canvas) {
	const g = canvas.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: true, antialias: false });
	const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
	const p = g.createProgram();
	g.attachShader(p, sh(g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(v,0.,1.);}'));
	g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); g.useProgram(p);
	const U = {}; for (const k of ['R', 'T', 'P', 'arc', 'arcY', 'energy', 'A', 'B', 'mode', 'C']) U[k] = g.getUniformLocation(p, k);
	return (v) => {
		g.viewport(0, 0, canvas.width, canvas.height);
		g.uniform2f(U.R, canvas.width, canvas.height); g.uniform1f(U.T, v.T); g.uniform1f(U.P, v.P ?? 0);
		g.uniform1f(U.arc, v.arc ?? 0); g.uniform1f(U.arcY, (1920 - (v.arcY ?? 900)) / 1080); g.uniform1f(U.energy, v.energy ?? 0);
		g.uniform1i(U.A, v.A ?? 0); g.uniform1i(U.B, v.B ?? 0); g.uniform1i(U.mode, v.mode ?? 0);
		const c = v.C ?? [540, 960]; g.uniform2f(U.C, c[0], canvas.height - c[1]);
		g.drawArrays(g.TRIANGLES, 0, 3);
	};
}
