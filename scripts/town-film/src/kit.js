// Building blocks: materials, the halftone dissolve, signs, and the block people.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export {T};
export const rng=(s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296})(7);
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,u)=>a+(b-a)*u,ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},out=x=>1-Math.pow(1-clamp(x),3);
const mats=new Map();
export function M(c,o={}){const k=c+JSON.stringify(o);if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color:c,roughness:.72,metalness:0,...o}));return mats.get(k)}
export const glow=(c,i=1)=>new T.MeshStandardMaterial({color:0x000000,emissive:c,emissiveIntensity:i,roughness:.6});
const geo=new Map();
export function box(w,h,d,m,x=0,y=0,z=0,r=0){const k=[w,h,d,r].join();if(!geo.has(k))geo.set(k,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d));const e=new T.Mesh(geo.get(k),typeof m==='number'?M(m):m);e.position.set(x,y,z);e.castShadow=e.receiveShadow=true;return e}
export function cyl(r1,r2,h,m,x=0,y=0,z=0,n=20){const e=new T.Mesh(new T.CylinderGeometry(r1,r2,h,n),typeof m==='number'?M(m):m);e.position.set(x,y,z);e.castShadow=e.receiveShadow=true;return e}
export function ball(r,m,x=0,y=0,z=0){const e=new T.Mesh(new T.SphereGeometry(r,16,12),typeof m==='number'?M(m):m);e.position.set(x,y,z);e.castShadow=true;return e}
export const grp=(...c)=>{const g=new T.Group();c.forEach(x=>x&&g.add(x));return g};
export function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');draw(x,w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.redraw=(f=draw)=>{f(x,w,h);t.needsUpdate=true};return t}
export function panel(w,h,tex,o={}){const m=o.lit?new T.MeshStandardMaterial({map:tex,roughness:.7}):new T.MeshStandardMaterial({color:0,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:o.i??1,roughness:.5,transparent:!!o.alpha,...(o.alpha?{alphaMap:null}:{})});const e=new T.Mesh(new T.PlaneGeometry(w,h),m);e.receiveShadow=!!o.lit;return e}
export const F='Montserrat, "Noto Sans Sinhala", "Noto Sans Tamil"';
export function signTex(txt,bg,fg,sub){return canvasTex(1024,256,(x,w,h)=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.strokeStyle=fg;x.globalAlpha=.55;x.lineWidth=8;x.strokeRect(16,16,w-32,h-32);x.globalAlpha=1;x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';let s=sub?120:140;x.font=`800 ${s}px ${F}`;while(x.measureText(txt).width>w-110){s-=4;x.font=`800 ${s}px ${F}`}x.fillText(txt,w/2,sub?100:h/2+6);if(sub){x.font=`800 58px ${F}`;x.fillText(sub,w/2,200)}})}
// soft round glow
const gt=()=>canvasTex(128,128,(x)=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)});
let _g;export function halo(c,s,o=.5){_g??=gt();const e=new T.Sprite(new T.SpriteMaterial({map:_g,color:c,transparent:true,opacity:o,blending:T.AdditiveBlending,depthWrite:false,fog:false}));e.scale.setScalar(s);return e}
// ---- halftone dissolve: the picture breaks into print dots that shrink to nothing
export function dotify(mat,uni){const m=mat.clone();m.onBeforeCompile=s=>{s.uniforms.uDis=uni.uDis;s.uniforms.uBase=uni.uBase;
 s.vertexShader='varying float vWY;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvWY=(modelMatrix*vec4(transformed,1.)).y;');
 s.fragmentShader='varying float vWY;uniform float uDis;uniform float uBase;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n float dd=1.;if(uDis>.001){float hh=clamp((vWY-uBase)/2.1,0.,1.);dd=clamp(uDis*2.-hh,0.,1.);vec2 q=mat2(.9,.436,-.436,.9)*gl_FragCoord.xy/22.;vec2 f=fract(q)-.5;if(length(f)>.74*(1.-dd))discard;}')
 .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n if(uDis>.001)totalEmissiveRadiance+=vec3(.75,.85,1.)*smoothstep(.02,.5,dd)*.3;')};m.customProgramCacheKey=()=>'dot';return m}
// ---- faces
const faces=new Map();
function drawFace(x,eyes,mouth,f){x.clearRect(0,0,256,256);x.fillStyle=x.strokeStyle='#16161c';x.lineCap='round';x.lineJoin='round';const ex=[84,172],ey=104;
 for(const [i,cx] of ex.entries()){const e=eyes==='wink'?(i?'closed':'open'):eyes;
  if(e==='closed'||e==='happy'){x.lineWidth=10;x.beginPath();if(e==='happy')x.arc(cx,ey+12,18,Math.PI*1.1,Math.PI*1.9);else x.arc(cx,ey-8,18,Math.PI*.15,Math.PI*.85);x.stroke()}
  else{const ry=e==='wide'?29:e==='half'?13:23,rx=e==='wide'?19:15,dx=e==='left'?-9:e==='right'?9:0;x.beginPath();x.ellipse(cx+dx,ey,rx,ry,0,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.ellipse(cx+dx+5,ey-ry*.42,5.5,Math.min(7,ry*.5),0,0,7);x.fill();x.fillStyle='#16161c'}
  if(f.brow){x.lineWidth=f.brow;x.strokeStyle=f.browc||'#16161c';x.beginPath();const s=i?1:-1,a=eyes==='wide'||mouth==='sad'||mouth==='scared'?9:0;x.moveTo(cx-22*s*-1*-1,ey-42+(a>0?-a:0)*0);x.moveTo(cx-20,ey-42+(s<0?a:-a));x.lineTo(cx+20,ey-42+(s<0?-a:a));x.stroke();x.strokeStyle='#16161c'}}
 const my=178;x.lineWidth=9;const mo=(rx,ry,t)=>{x.beginPath();x.ellipse(128,my,rx,ry,0,0,7);x.fill();if(t){x.save();x.clip();x.fillStyle='#d9485a';x.beginPath();x.ellipse(128,my+ry*.8,rx*.7,ry*.55,0,0,7);x.fill();x.restore();x.fillStyle='#16161c'}};
 if(mouth==='smile'){x.beginPath();x.arc(128,my-26,38,Math.PI*.2,Math.PI*.8);x.stroke()}else if(mouth==='flat'){x.beginPath();x.moveTo(106,my);x.lineTo(150,my);x.stroke()}else if(mouth==='sad'){x.beginPath();x.arc(128,my+28,32,Math.PI*1.22,Math.PI*1.78);x.stroke()}
 else if(mouth==='t1')mo(20,9);else if(mouth==='t2')mo(25,19,1);else if(mouth==='huss'){mo(17,21)}else if(mouth==='grin'){x.beginPath();x.arc(128,my-14,36,0,Math.PI);x.closePath();x.fill();x.save();x.clip();x.fillStyle='#fff';x.fillRect(90,my-14,80,11);x.restore();x.fillStyle='#16161c'}
 else if(mouth==='scared'){x.beginPath();x.moveTo(98,my);for(let i=1;i<7;i++)x.lineTo(98+i*10,my+(i%2?-7:7));x.stroke()}
 if(f.stache){x.fillStyle=f.stache;x.beginPath();x.ellipse(106,my-20,28,11,.25,0,7);x.ellipse(150,my-20,28,11,-.25,0,7);x.fill()}
 if(f.glasses){x.lineWidth=7;x.strokeStyle=f.glasses;for(const cx of ex){x.beginPath();x.arc(cx,ey,34,0,7);x.stroke()}x.beginPath();x.moveTo(118,ey);x.lineTo(138,ey);x.stroke()}
 if(f.shades){x.fillStyle='#0b0c12';x.beginPath();x.roundRect(44,ey-26,78,46,12);x.roundRect(134,ey-26,78,46,12);x.fill();x.fillRect(110,ey-18,36,10);x.fillStyle='rgba(255,255,255,.35)';x.fillRect(58,ey-18,22,7);x.fillRect(148,ey-18,22,7)}
 if(f.blush){x.fillStyle='rgba(240,90,90,.35)';for(const cx of [56,200]){x.beginPath();x.ellipse(cx,146,18,11,0,0,7);x.fill()}}
 if(f.wrinkle){x.strokeStyle='rgba(60,30,20,.45)';x.lineWidth=4;for(const s of [-1,1]){x.beginPath();x.arc(128+s*96,118,16,s>0?2.4:-.7,s>0?3.9:.7);x.stroke()}}}
function faceTex(id,eyes,mouth,f){const k=id+eyes+mouth;if(!faces.has(k))faces.set(k,canvasTex(256,256,x=>drawFace(x,eyes,mouth,f)));return faces.get(k)}
// ---- block people, two units tall, straight limbs
let cid=0;const S=.38;
export function person(o){const id='c'+cid++,uni={uDis:{value:0},uBase:{value:0}};const mk=new Map(),mm=c=>{const b=typeof c==='number'?M(c):c;if(!mk.has(b))mk.set(b,dotify(b,uni));return mk.get(b)};
 const B=(w,h,d,c,x,y,z,r=.03)=>box(w,h,d,mm(c),x,y,z,r);
 const g=new T.Group(),body=new T.Group();g.add(body);const P=(x,y,z=0)=>{const p=new T.Group();p.position.set(x,y,z);return p};
 const torso=P(0,.76);torso.add(B(.76,.76,.38,o.shirt,0,.38,0));body.add(torso);
 const head=P(0,.76);torso.add(head);head.add(B(.5,.48,.48,o.skin,0,.26,0,.1));
 const fm=dotify(new T.MeshStandardMaterial({transparent:true,roughness:.7,alphaTest:.05}),uni);fm.map=faceTex(id,'open','smile',o.face||{});const fp=new T.Mesh(new T.PlaneGeometry(.44,.44),fm);fp.position.set(0,.26,.2455);head.add(fp);
 const arm=s=>{const p=P(s*.575,.68);p.add(B(.36,.56,.36,o.sleeve??o.shirt,0,-.2,0),B(.34,.24,.34,o.glove??o.skin,0,-.57,0,.05));torso.add(p);return p};
 const leg=s=>{const p=P(s*.19,.76);p.add(B(.37,.64,.37,o.pants,0,-.32,0),B(.38,.14,.44,o.shoe??0x22222a,0,-.69,.03,.04));body.add(p);return p};
 const aL=arm(1),aR=arm(-1),lL=leg(1),lR=leg(-1);
 const c={id,g,body,torso,head,aL,aR,lL,lR,uni,B,mm,o,hold:{L:P(0,-.66),R:P(0,-.66)}};aL.add(c.hold.L);aR.add(c.hold.R);
 if(o.hair!=null){head.add(B(.54,.16,.52,o.hair,0,.47,-.01,.05),B(.54,.36,.12,o.hair,0,.33,-.215,.04));if(o.sides!==false)head.add(B(.05,.22,.3,o.hair,.262,.36,-.06,.02),B(.05,.22,.3,o.hair,-.262,.36,-.06,.02))}
 if(o.bun&&o.hair!=null)head.add((()=>{const b=ball(.13,mm(o.hair),0,.5,-.27);return b})());
 if(o.beanie!=null){head.add(B(.56,.2,.54,o.beanie,0,.5,0,.09),B(.58,.12,.56,o.band??o.beanie,0,.39,0,.04));const b=ball(.085,mm(o.band??o.beanie),0,.64,0);head.add(b)}
 if(o.cap!=null){head.add(B(.54,.17,.52,o.cap,0,.48,0,.07),B(.5,.04,.26,o.cap,0,.41,.33,.02))}
 if(o.apron!=null){torso.add(B(.6,.62,.03,o.apron,0,.3,.2,.01));body.add(B(.64,.34,.03,o.apron,0,.6,.215,.01));torso.add(B(.05,.2,.03,o.apron,.2,.68,.195,.01),B(.05,.2,.03,o.apron,-.2,.68,.195,.01))}
 if(o.coat!=null){body.add(B(.8,.34,.42,o.coat,0,.62,0,.02))}
 if(o.skirt!=null){body.add(B(.82,.66,.46,o.skirt,0,.43,0,.04));lL.visible=lR.visible=false;body.add(B(.28,.1,.44,0x5a3a2a,.18,.05,.02),B(.28,.1,.44,0x5a3a2a,-.18,.05,.02));if(o.sash!=null){const s=B(.2,.98,.42,o.sash,.05,.4,0,.02);s.rotation.z=-.62;torso.add(s)}}
 if(o.tape!=null){torso.add(B(.07,.5,.02,o.tape,.16,.52,.2,.005),B(.07,.42,.02,o.tape,-.16,.56,.2,.005),B(.4,.05,.42,o.tape,0,.77,0,.01))}
 if(o.headset!=null){head.add(B(.06,.16,.14,o.headset,.28,.26,0,.03),B(.06,.16,.14,o.headset,-.28,.26,0,.03),B(.6,.05,.08,o.headset,0,.53,0,.02))}
 if(o.badge){const t=canvasTex(128,128,x=>{x.clearRect(0,0,128,128);x.fillStyle='#D81836';x.beginPath();x.moveTo(36,24);x.lineTo(104,64);x.lineTo(36,104);x.closePath();x.lineJoin='round';x.lineWidth=16;x.strokeStyle='#D81836';x.stroke();x.fill()});const m=dotify(new T.MeshStandardMaterial({map:t,transparent:true,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.5}),uni);const p=new T.Mesh(new T.PlaneGeometry(.26,.26),m);p.position.set(0,.44,.197);torso.add(p);c.badge=p}
 if(o.pocket!=null)torso.add(B(.42,.2,.03,o.pocket,0,.16,.195,.01));
 if(o.strings!=null)torso.add(B(.03,.2,.02,o.strings,.07,.58,.2,.005),B(.03,.2,.02,o.strings,-.07,.58,.2,.005));
 c.face=(eyes,mouth)=>{fm.map=faceTex(id,eyes,mouth,o.face||{})};
 c.dis=v=>{uni.uDis.value=v;const on=v<.995;g.traverse(m=>{if(m.isMesh)m.castShadow=v<.45});g.userData.dis=v>.001;body.visible=on};
 c.at=(x,z,ry=0,y=0)=>{g.position.set(x,y,z);g.rotation.set(0,ry,0);uni.uBase.value=y;g.visible=true;return c};
 c.pose=(p={})=>{const a=p.aL??[0,0],b=p.aR??[0,0];aL.rotation.set(a[0],0,a[1]??0);aR.rotation.set(b[0],0,-(b[1]??0));lL.rotation.x=p.lL??0;lR.rotation.x=p.lR??0;torso.rotation.set(p.lean??0,p.twist??0,p.tilt??0);head.rotation.set(p.hx??0,p.hy??0,p.hz??0);body.position.y=p.y??0;return c};
 // the walk: stiff limbs swinging about hip and shoulder, one footfall per beat
 c.walk=(ph,k=1,p={})=>{const s=Math.sin(ph)*.78*k;return c.pose({aL:[s,.03],aR:[-s,.03],lL:-s*.95,lR:s*.95,y:Math.abs(Math.cos(ph))*.045*k,twist:Math.sin(ph)*.05*k,...p})};
 c.dis(0);c.pose();return c}
export function cat(){const o=new T.Group(),W=0xf4ead8,G=0xe08a35;const b=(...a)=>{const e=box(...a);return e};
 const body=grp(b(.5,.46,.44,W,0,.3,0,.08),b(.52,.12,.46,G,0,.42,0,.05));const head=new T.Group();head.position.set(0,.56,.06);head.add(b(.54,.44,.44,W,0,.2,0,.1),b(.56,.14,.3,G,0,.38,-.06,.05));
 for(const s of [-1,1]){const e=new T.Mesh(new T.ConeGeometry(.11,.2,4),M(G));e.position.set(s*.18,.49,0);e.rotation.y=.78;e.castShadow=true;head.add(e)}
 const ts={};for(const k of ['cool','shock'])ts[k]=canvasTex(256,220,x=>{x.clearRect(0,0,256,220);x.fillStyle='#16161c';if(k==='cool'){x.beginPath();x.roundRect(30,52,90,52,14);x.roundRect(136,52,90,52,14);x.fill();x.fillRect(112,60,32,11);x.fillStyle='rgba(255,255,255,.4)';x.fillRect(46,62,26,8);x.fillRect(152,62,26,8)}else for(const c of [78,178]){x.fillStyle='#fff';x.beginPath();x.arc(c,78,36,0,7);x.fill();x.fillStyle='#16161c';x.beginPath();x.arc(c,78,18,0,7);x.fill()}
  x.fillStyle='#e0637a';x.beginPath();x.ellipse(128,122,13,9,0,0,7);x.fill();x.strokeStyle='#16161c';x.lineWidth=7;x.lineCap='round';if(k==='cool'){x.beginPath();x.arc(112,136,17,.2,2.9);x.stroke();x.beginPath();x.arc(144,136,17,.2,2.9);x.stroke()}else{x.fillStyle='#16161c';x.beginPath();x.ellipse(128,162,15,20,0,0,7);x.fill()}x.lineWidth=4;for(const s of [-1,1])for(const d of [0,14]){x.beginPath();x.moveTo(128+s*66,126+d);x.lineTo(128+s*112,120+d*1.6);x.stroke()}});
 const fm=new T.MeshStandardMaterial({map:ts.cool,transparent:true,alphaTest:.05});const f=new T.Mesh(new T.PlaneGeometry(.5,.43),fm);f.position.set(0,.19,.222);head.add(f);
 const aL=new T.Group(),aR=new T.Group();aL.position.set(.22,.44,.16);aR.position.set(-.22,.44,.16);for(const a of [aL,aR])a.add(b(.14,.34,.14,W,0,-.14,0,.05));
 const tail=grp(b(.1,.5,.1,G,0,.25,0,.04));tail.position.set(0,.2,-.26);tail.rotation.x=-.5;const crown=grp(cyl(.15,.13,.09,M(0xf2c230,{metalness:.5,roughness:.3}),0,.5,0));for(let i=0;i<5;i++){const k=new T.Mesh(new T.ConeGeometry(.045,.12,4),M(0xf2c230,{metalness:.5,roughness:.3}));k.position.set(Math.cos(i*1.257)*.12,.59,Math.sin(i*1.257)*.12);crown.add(k)}head.add(crown);
 o.add(body,head,aL,aR,tail);return{g:o,head,aL,aR,tail,face:k=>{fm.map=ts[k]}}}
