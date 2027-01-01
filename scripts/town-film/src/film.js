import {T,M,box,cyl,ball,grp,glow,halo,panel,canvasTex,rng,clamp,lerp,ss,out,person,cat,F} from './kit.js';
import {town,stall,sky,win,winB,bulb,kottuBox,LAMPS,KX,KZ} from './town.js';
import {studio,phonePost,poster} from './studio.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import TL from '../.build/tl.json';
const {L,H,M:K,env,beat,dur}=TL,FPS=30,E8=beat/2;const wt=(id,i)=>L[id].w[i][1];
const W=1080,HH=1920;
export async function boot(LOGO){
 await Promise.all(['800 80px Montserrat','800 80px "Noto Sans Sinhala"','800 80px "Noto Sans Tamil"'].map((f,i)=>document.fonts.load(f,['Aa','කොත්තු','கொத்து'][i])));
 const Q=window.SCALE||1,w=W*Q,h=HH*Q;
 const r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});r.setSize(w,h,false);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.NeutralToneMapping;
 const s=new T.Scene();s.fog=new T.FogExp2(0x0c1838,.02);const cam=new T.PerspectiveCamera(40,W/HH,.08,420);
 const hemi=new T.HemisphereLight(0xffffff,0x888888,1),key=new T.DirectionalLight(0xffffff,2);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0004;key.shadow.normalBias=.03;key.shadow.radius=3.5;s.add(hemi,key,key.target);const fill=new T.DirectionalLight(0xffffff,.4);s.add(fill,fill.target);
 const PL=[...Array(6)].map(()=>{const l=new T.PointLight(0xffb060,0,13,1.7);s.add(l);return l});
 const SK=sky(s),tw=town(s),st=stall(s),sd=studio(s);
 // ---- the sign's bulbs, read from the real logo file
 const C=LOGO.circles,tri=LOGO.tri,bulbs=[],k3=2.25/100;const sx=x=>(x-50)*k3,sy=y=>.72-(y-43.2)*k3;
 for(const[cx,cy,cr]of C){const m=glow(0xffffff,0);m.color.set(0x28335c);const b=cyl(cr*k3,cr*k3,.1,m,sx(cx),sy(cy),.1,18);b.rotation.x=Math.PI/2;b.castShadow=false;tw.sign.add(b);bulbs.push(m)}
 const tsh=new T.Shape();tri.forEach(([x,y],i)=>i?tsh.lineTo(sx(x),sy(y)):tsh.moveTo(sx(x),sy(y)));const triS=new T.MeshStandardMaterial({color:0x28335c,emissive:0xe8102e,emissiveIntensity:0});const tm=new T.Mesh(new T.ExtrudeGeometry(tsh,{depth:.08,bevelSize:.02,bevelThickness:.02}),triS);tm.position.z=.07;tw.sign.add(tm);
 const wi=new Image();wi.src=LOGO.word;await wi.decode();const wtex=canvasTex(1400,490,(x,a,b)=>{x.clearRect(0,0,a,b);x.drawImage(wi,0,0,a,b)});const wm=new T.MeshStandardMaterial({color:0x28335c,map:wtex,emissive:0xffffff,emissiveMap:wtex,emissiveIntensity:0,transparent:true,alphaTest:.02});const wp=new T.Mesh(new T.PlaneGeometry(3.5,1.225),wm);wp.position.set(0,-1.2,.09);tw.sign.add(wp);
 // ---- the cast
 const hero=person({skin:0xb9815a,shirt:0x1f8a86,pants:0x2a3350,beanie:0xf5b82e,band:0xdf9418,apron:0xf7efdd,strings:0xffffff,shoe:0xf0f0f0,face:{brow:8,browc:'#3a2415'}});
 const uA={uDis:{value:0},uBase:{value:100}};
 {const {dotify}=await import('./kit.js');hero.aR.traverse(m=>{if(m.isMesh)m.material=dotify(M(m.material.color.getHex()),uA)})}
 const nimal=person({skin:0xa8714c,shirt:0x39435f,sleeve:0xe6ebf5,pants:0x2b2f3d,hair:0x3a3a40,tape:0xf2c230,face:{stache:'#2a2a30',glasses:'#2a2a30',brow:7}});
 const barber=person({skin:0xc48d66,shirt:0xf4f6fa,pants:0x30507f,hair:0x1c1714,coat:0xf4f6fa,pocket:0xd9e0ec,face:{stache:'#1c1714',brow:9}});
 const sunil=person({skin:0x9c6844,shirt:0xe0743a,pants:0x6a5a48,hair:0x1c1714,face:{brow:8}});
 const gran=person({skin:0xb27f5a,shirt:0xc0478c,skirt:0x8a3aa0,pants:0x8a3aa0,sash:0xf0b840,hair:0xdadade,bun:1,face:{glasses:'#8a5a2a',wrinkle:1,blush:1}});
 const tee=0x131c38,w1=person({skin:0xa8714c,shirt:tee,pants:0x39435f,cap:0x131c38,badge:1,face:{brow:8}}),w2=person({skin:0xc48d66,shirt:tee,pants:0x5a4a6a,hair:0x2a1712,bun:1,badge:1,face:{glasses:'#D81836'}}),w3=person({skin:0x8a5a3c,shirt:tee,pants:0x33384a,hair:0x1c1714,headset:0xd81836,badge:1,face:{brow:9}});
 const gd=[0,1].map(()=>person({skin:0xa8714c,shirt:0x14161f,pants:0x14161f,hair:0x111111,face:{shades:1}}));
 const SC=[0xd9534a,0x4a7fd0,0x53a86a,0xe0a23c,0x8a5ac0,0xe07a9a,0xf0ede4,0x3aa0a0,0xc86a3a,0x5a6a8a],SN=[0xb9815a,0xa8714c,0xc48d66,0x8a5a3c,0xd9a67c],PN=[0x2a3350,0x4a3a30,0x39435f,0x6a5a48,0x22252f];
 const crowd=[...Array(40)].map((_,i)=>person({skin:SN[i*3%5],shirt:SC[i*7%10],pants:PN[i*2%5],...(i%5==1?{cap:SC[(i+3)%10]}:{hair:[0x1c1714,0x2a1712,0x3a2a20,0x111111][i%4]}),...(i%7==3?{skirt:SC[(i+5)%10],sash:SC[(i+1)%10],bun:1}:{}),face:{brow:i%2?7:0,stache:i%6==2?'#1c1714':0,glasses:i%8==4?'#222':0}}));
 const all=[hero,nimal,barber,sunil,gran,w1,w2,w3,...gd,...crowd];all.forEach(c=>{s.add(c.g);c.g.visible=false});
 const kit=cat();s.add(kit.g);const ped=grp(cyl(.62,.7,.9,0xd8d2c4,0,.45,0),box(1.1,.2,1.1,0xb3122c,0,1,0,.08));for(const[a,b]of[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]])ped.add(ball(.07,0xf2c230,a,1,b));s.add(ped);
 // props
 const blade=()=>grp(box(.05,.16,.05,0x6b4630,0,-.06,0),box(.26,.03,.34,M(0xc9d0da,{metalness:.8,roughness:.25}),0,-.15,-.14));const bl=[blade(),blade()];hero.hold.L.add(bl[0]);hero.hold.R.add(bl[1]);
 const sc=grp(box(.04,.3,.03,M(0xc9d0da,{metalness:.8,roughness:.25}),.05,-.24,0),box(.04,.3,.03,M(0xc9d0da,{metalness:.8,roughness:.25}),-.05,-.24,0),box(.16,.1,.04,0xd23a3a,0,-.06,0));barber.hold.R.add(sc);
 const phone=(big)=>{const t=canvasTex(540,960,(x,a,b)=>phonePost(x,a,b,0));const p=panel(.5,.889,t,{i:1.05});p.position.z=.031;const g=grp(box(.56,.96,.055,0x0c0d13,0,0,0,.025),p);g.userData.t=t;return g};const big=phone();s.add(big);
 const small=()=>{const g=grp(box(.2,.36,.035,0x0c0d13,0,0,0,.012));const q=panel(.17,.32,poT,{i:1.1});q.position.z=.019;g.add(q);return g};const poT=canvasTex(270,480,(x,a,b)=>phonePost(x,a,b,9400));
 const gp=small(),cp=small(),p3=small();s.add(gp,cp,p3);const kb=kottuBox();s.add(kb);
 const bag=grp(box(.36,.42,.2,0xd9a45a,0,-.24,0,.02),box(.2,.12,.03,0xb5843f,0,0,0));gran.hold.L.add(bag);
 const hearts=[...Array(9)].map(()=>{const sh=new T.Shape();sh.moveTo(0,-.1);sh.bezierCurveTo(-.2,.04,-.1,.17,0,.07);sh.bezierCurveTo(.1,.17,.2,.04,0,-.1);const m=new T.Mesh(new T.ShapeGeometry(sh),new T.MeshBasicMaterial({color:0xff3150,transparent:true}));s.add(m);return m});
 // dots that float off when someone disappears
 const dg=new T.CircleGeometry(.05,14),dots=[...Array(90)].map((_,i)=>{const m=new T.Mesh(dg,new T.MeshBasicMaterial({color:i%9?0xe8eeff:0xff3150,transparent:true}));m.userData={a:rng()*6.28,r:rng(),h:rng(),v:.6+rng(),d:rng()};s.add(m);return m});
 const burst=(x,y,z,u,rev)=>{dots.forEach(m=>{const d=m.userData,v=rev?1-u:u,q=clamp((v*1.5-d.h*.35));m.visible=q>.01&&q<1;const sp=.3+q*1.1*d.r;m.position.set(x+Math.cos(d.a+q*1.6)*sp*.9,y+d.h*1.9+q*1.5*d.v,z+Math.sin(d.a+q*1.6)*sp*.9);m.scale.setScalar((1-q)*1.3*(rev?1:Math.min(1,q*9)));m.quaternion.copy(cam.quaternion)})};
 // bedroom corner for the montage
 const bed=new T.Group();bed.position.set(-200,0,0);bed.add(box(8,.1,8,0x5a4238,0,-.05,0),box(8,5,.2,0x36406e,0,2.5,-1.4),box(2.6,.5,3.4,0x6b4630,0,.35,.4,.04),box(2.4,.35,3.2,0xf0ede4,0,.68,.4,.1),box(2.5,.3,2,0x9a4aa8,0,.84,1.1,.12),box(1.3,.24,.6,0xffffff,0,.95,-.85,.1),box(2.7,1.4,.16,0x6b4630,0,1,-1.25,.05));const pic=panel(.9,.7,canvasTex(180,140,x=>{x.fillStyle='#f3ead8';x.fillRect(0,0,180,140);x.fillStyle='#e3a23c';x.beginPath();x.arc(90,70,40,0,7);x.fill()}),{lit:1});pic.position.set(1.3,2.9,-1.28);bed.add(pic);s.add(bed);
 // ---- post
 const rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:4}),co=new EffectComposer(r,rt);co.setPixelRatio(1);co.setSize(w,h);co.addPass(new RenderPass(s,cam));
 const ao=new GTAOPass(s,cam,w,h);ao.updateGtaoMaterial({radius:.55,distanceExponent:1.4,thickness:1,scale:1.15,samples:10});ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:6,radiusExponent:1,rings:2,samples:8});ao.blendIntensity=.85;co.addPass(ao);ao.setSize(w/2,h/2);
 const noAO=[];s.traverse(o=>{if(o.isSprite||o.isPoints)noAO.push(o)});noAO.push(SK.s,SK.clouds,SK.mg,...dots,...hearts);const ar=ao.render.bind(ao);ao.render=(...a)=>{const hid=[];for(const o of[...noAO,...all.filter(c=>c.uni.uDis.value>.5).map(c=>c.g)])if(o.visible){o.visible=false;hid.push(o)}ar(...a);hid.forEach(o=>o.visible=true)};
 const bloom=new UnrealBloomPass(new T.Vector2(w/2,h/2),.42,.5,1.25);co.addPass(bloom);co.addPass(new OutputPass());
 const gr=new ShaderPass({uniforms:{tDiffuse:{value:null},vig:{value:.35},sat:{value:1.08},lift:{value:new T.Color(0,0,0)},t:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D tDiffuse;uniform float vig,sat,t;uniform vec3 lift;varying vec2 v;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c+=lift*(1.-l);vec2 q=(v-.5)*vec2(.85,1.);c*=1.-vig*smoothstep(.28,.78,length(q));float n=fract(sin(dot(v*vec2(1080.,1920.)+t*37.,vec2(12.9898,78.233)))*43758.5453);c+=(n-.5)*.018;gl_FragColor=vec4(c,1.);}'});co.addPass(gr);
 // ---- helpers
 let T0=0;const V=(x,y,z)=>new T.Vector3(x,y,z),_a=V(),_b=V();
 const see=(u,p0,l0,p1=p0,l1=l0,f0=40,f1=f0)=>{const t=T0;cam.position.set(lerp(p0[0],p1[0],u),lerp(p0[1],p1[1],u),lerp(p0[2],p1[2],u));_b.set(lerp(l0[0],l1[0],u),lerp(l0[1],l1[1],u),lerp(l0[2],l1[2],u));const a=.012;cam.position.x+=Math.sin(t*1.9)*a+Math.sin(t*3.7)*a*.4;cam.position.y+=Math.sin(t*2.3+1)*a;cam.up.set(0,1,0);cam.lookAt(_b);cam.fov=lerp(f0,f1,u)*(f0<=34?1.26:1.04);cam.updateProjectionMatrix()};
 const S=(x,y,z)=>{const v=st.g.localToWorld(V(x,y,z));return[v.x,v.y,v.z]},D=(x,y,z)=>[200+x,y,z];
 const inS=(c,x,z,ry=0)=>{const p=S(x,.1,z);return c.at(p[0],p[2],-Math.PI/2+ry,p[1])},inD=(c,x,z,ry=0)=>c.at(200+x,z,ry);
 const lamp=(i,x,y,z,c,I,d=13)=>{PL[i].position.set(x,y,z);PL[i].color.set(c);PL[i].intensity=I;PL[i].distance=d};
 const mth=t=>{const e=env[Math.round(t*FPS)]||0;return e>.52?'t2':e>.16?'t1':'flat'};
 const hussAt=t=>{let v=0;for(const q of H){const d=t-q.t;if(d>=-.03&&d<.3)v=Math.max(v,d<0?.5:1-d/.3)}return v};
 const ph=t=>Math.PI*t/beat+Math.PI/2;const col=(c,x)=>c.set(x);
 const NIGHT={hemi:[0x5f86e8,0x26305a,1.05],key:[0xa9c2ff,1.55,-14,24,12],fog:[0x101f4a,.0185],top:0x050a20,mid:0x0f2050,hor:0x25468e,sun:0,win:1.25,winB:.5,bulb:2.4,st:1,moon:1,cl:0,lamp:26,bloom:.5,exp:1.12,vig:.42,sat:1.06,halo:1,fill:.5};
 const DAWN={hemi:[0xffcfa8,0x7a6a80,1.25],key:[0xffb878,2.7,16,11,-14],fog:[0xffc39a,.0085],top:0x4f79c4,mid:0xa9b4dc,hor:0xffb784,sun:1,win:.7,winB:0,bulb:.9,st:0,moon:0,cl:1,lamp:0,bloom:.38,exp:1.12,vig:.25,sat:1.08,halo:.15,fill:.95};
 const DAY={hemi:[0xcfe6ff,0x9aa884,1.45],key:[0xfff0d4,2.7,-13,22,12],fog:[0xcfe6ff,.005],top:0x2f7fe0,mid:0x7fbcf5,hor:0xd6eefe,sun:0,win:.12,winB:0,bulb:.5,st:0,moon:0,cl:1,lamp:0,bloom:.22,exp:1.12,vig:.2,sat:1.08,halo:0,fill:.85};
 const IN={...NIGHT,hemi:[0xffe6d0,0x4a4468,1.15],key:[0xfff0dc,1.5,-3,9,7],fog:[0x17203f,.001],lamp:0,bloom:.42,exp:1.1,vig:.32,fill:.7};
 const mood=m=>{hemi.color.set(m.hemi[0]);hemi.groundColor.set(m.hemi[1]);hemi.intensity=m.hemi[2];key.color.set(m.key[0]);key.intensity=m.key[1];s.userData.k=m.key;s.fog.color.set(m.fog[0]);s.fog.density=m.fog[1];const u=SK.u;u.top.value.set(m.top);u.mid.value.set(m.mid);u.hor.value.set(m.hor);u.sk.value=m.sun;u.sun.value.set(0xffc890);u.dir.value.set(m.key[2],m.key[3]*.55,m.key[4]*2.2);win.emissiveIntensity=m.win;winB.emissiveIntensity=m.winB;bulb.emissiveIntensity=m.bulb;SK.stars.material.opacity=m.st;SK.stars.visible=m.st>0;SK.mg.visible=m.moon>0;SK.clouds.visible=m.cl>0;bloom.strength=m.bloom;fill.intensity=m.fill;r.toneMappingExposure=m.exp;gr.uniforms.vig.value=m.vig;gr.uniforms.sat.value=m.sat;const hl=m.halo;tw.lampG.forEach(x=>x.material.opacity=.34*hl);tw.fest.forEach(x=>x.material.opacity=.3*hl);st.bulbH.material.opacity=.35*hl;tw.rh.visible=hl>.5;tw.fogs.forEach((f,i)=>{f.visible=hl>.5&&f.position.distanceTo(cam.position)>8;f.position.x=f.userData.x+Math.sin(T0*.25+i)*1.2});
  if(m.lamp){const z=cam.position.z;LAMPS.map(l=>[Math.abs(l[1]-z+6),l]).sort((a,b)=>a[0]-b[0]).slice(0,4).forEach(([,l],i)=>lamp(i,l[0]-Math.sign(l[0])*.7,3.2,l[1],0xffb25e,m.lamp))}};
 const doorGlow=v=>{tw.red.emissiveIntensity=.16+v*.6;tw.triM.emissiveIntensity=.9+v*.9;tw.rh.material.opacity=.2+v*.3;tw.rh.scale.setScalar(6+v*5);lamp(5,0,2.3,-30.2,0xff2040,6+v*26,16)};
 const door=o=>{tw.hinge.rotation.y=-o*1.9;tw.inside.material.emissiveIntensity=o>0?1.3+o*2.4:0;if(o>0)lamp(5,0,2,-31.2,0xffe6d0,o*45,18)};
 const signOn=(k,tri=1,word=1,show=1,indoors=0)=>{triS.visible=wm.visible=!!show;bulbs.forEach((m,i)=>{m.visible=!!show;const on=clamp(k*bulbs.length-i);m.emissiveIntensity=on*.6;m.color.set(on>.5?0xffffff:0x28335c)});triS.emissiveIntensity=tri*.9*(k>0);triS.color.set(tri&&k?0x4a000c:0x28335c);wm.emissiveIntensity=word*.62*(k>0);wm.color.set(word&&k?0xffffff:0x28335c);if(k>0&&!indoors)lamp(4,0,4.2,-27.4,0xdfe6ff,k*9,14)};
 const wallSign=()=>{sd.g.add(tw.sign);tw.sign.position.set(.3,3.6,-2.4);tw.sign.scale.setScalar(.68)},streetSign=()=>{tw.R.add(tw.sign);tw.sign.position.set(0,5.95,.16);tw.sign.scale.setScalar(1)};   // the same sign hangs in the studio and over the door
 const sdm=[];sd.g.traverse(o=>{const m=o.material;if(!m||o===sd.cam.children[3])return;if(o.isSprite)sdm.push([m,'opacity',m.opacity]);else if(m.emissive&&m.emissive.getHex()&&m.emissiveIntensity)sdm.push([m,'emissiveIntensity',m.emissiveIntensity])});const sdLight=k=>sdm.forEach(([m,q,v])=>m[q]=v*k);
 const pit=new T.MeshBasicMaterial({color:0x010104,fog:false}),warm=tw.inside.material;const doorDark=o=>{tw.hinge.rotation.y=-o*1.75;tw.inside.material=pit;tw.rh.material.opacity*=1-o*.8};   // behind the door there is nothing at all
 const shine=new T.Group();for(const x of[-.0756,.0756]){const m=new T.Mesh(new T.TorusGeometry(.058,.0085,8,28),glow(0xff2444,3.2));m.position.set(x,.301,.252);shine.add(m)}shine.visible=false;w2.head.add(shine);
 const chop=(t,k=1,p={})=>{const a=Math.sin(t*Math.PI/E8)*.34*k;hero.pose({aL:[-1.12+a,-.16],aR:[-1.12-a,-.16],lean:.07,y:Math.abs(a)*.03,...p});bl[0].visible=bl[1].visible=true};
 const hold=(c,obj,x=0,y=-.1,z=0,rx=0)=>{c.updateWorldMatrix(true,false);_a.set(x,y,z);c.localToWorld(_a);obj.position.copy(_a);obj.visible=true};
 const huskFace=(c,t,base='open')=>{const v=hussAt(t);c.face(base,v>.35?'huss':'flat');return v};
 // ---- the story
 const shots=[];const at=(t,f)=>shots.push({t,f});let FX={};
 // 1. the rule
 const catScene=(t)=>{mood({...NIGHT,key:[0xa9c2ff,.9,-14,24,12]});doorGlow(.1);ped.visible=true;ped.position.set(0,0,-19);kit.g.visible=true;kit.g.position.set(0,1.1,-19);kit.tail.rotation.z=Math.sin(t*4)*.3;gd[0].at(-1.5,-19.4,.25).pose({aL:[-.1,.05],aR:[-.1,.05]});gd[1].at(1.5,-19.4,-.25).pose();gd.forEach(g=>g.face('open','flat'));lamp(4,0,4.9,-15.9,0xfff0d0,24,11)};
 const stallLight=(k=1)=>{const a=S(-.7,3,1.3),b=S(-.6,1.5,1.3);lamp(4,a[0],a[1],a[2],0xffcb90,7.5*k,9);lamp(5,b[0],b[1],b[2],0xffa860,1*k,5)};
 at(0,(t,u)=>{mood(NIGHT);tw.clock(11.93);doorGlow(.25+.1*Math.sin(t*3));crowd.slice(0,5).forEach((c,i)=>{c.at([-1.5,1.2,-3.9,3.9,.4][i],[-4,2,-9,-12,-17][i]+(i%2?-1:1)*t*1.2,i%2?Math.PI:0).walk(ph(t)+i);c.face('open','flat')});see(ss(0,1,u*.9),[-3.4,12.5,23],[0,4.5,-18],[-1.6,9.2,14.5],[0,4.6,-20],46)});
 at(wt('a1',5)-.04,(t,u)=>{mood(NIGHT);doorGlow(.55);[[-1.12,-6],[0,-5.5],[1.12,-6],[-.58,-7.6],[.58,-7.6],[-1.75,-7.9],[1.75,-7.9]].forEach(([x,z],i)=>{crowd[[2,0,4,3,6,7,9][i]].at(x,z,0).pose({hx:.06});crowd[[2,0,4,3,6,7,9][i]].face('wide','flat')});see(u,[.1,1.5,2.4],[0,1.62,-7],[.05,1.5,.7],[0,1.66,-7],34)});
 at(L.a2.s-.1,(t,u)=>{mood(NIGHT);doorGlow(.5+.4*Math.sin(t*9));see(out(u),[.9,2.2,-13],[0,2,-33],[.3,1.75,-24],[0,1.9,-33],36)});
 at(wt('a2',3)-.05,(t,u)=>{mood(NIGHT);doorGlow(.75+.25*Math.sin(t*23));see(u,[.55,1.35,-29.6],[.3,1.55,-33],[.5,1.4,-30.2],[.32,1.58,-33],34)});
 at(L.a3.s-.1,(t,u,lt)=>{mood(NIGHT);doorGlow(.2);const z=-7+lt*1.65;hero.at(.35,z,0).walk(ph(t),1,{hy:-.12});hero.face('open',mth(t));see(0,[.95,1.75,z+4.1],[.3,1.5,z],undefined,undefined,36)});
 at(wt('a3',3)-.05,(t,u,lt)=>{mood(NIGHT);tw.clock(lt<.16?11.985:12);see(ss(0,1,u),[1.2,11.5,-31.5],[0,14.9,-45],[.7,12.6,-35],[0,15,-45],34)});
 at(wt('a3',5)-.05,(t,u,lt)=>{mood(NIGHT);hero.at(.35,-4,0).pose({hy:lerp(-.1,-.95,ss(.25,.6,lt)),twist:-.15*ss(.25,.6,lt)});hero.face(lt>.5?'left':'open',mth(t));lamp(5,1.5,2,-9,0xff3050,12);see(u,[.75,1.8,-.9],[.35,1.62,-4],[.65,1.8,-1.3],[.35,1.64,-4],30)});
 at(K.h_far-.08,(t,u)=>{mood(NIGHT);const v=hussAt(t);doorGlow(v*.9);hero.at(.75,-7,Math.PI+.1).pose({hx:-.03});see(u,[1.5,2.15,-2.9],[-.05,1.9,-20],[1.35,2.1,-3.9],[-.05,2,-20],30,25)});
 at(L.a4.s-.14,(t,u,lt)=>{mood(DAWN);tw.clock(6.1);const v=ss(0,.75,t-wt('a4',6)+.1);[[2,-3.1],[0,-1.56],[3,1.56],[4,3.1]].forEach(([c,x])=>{crowd[c].at(x,-7,0).pose();crowd[c].face('open','smile')});sunil.at(0,-7,0).pose({aL:[-.5*ss(0,.2,v),.04],aR:[-.5*ss(0,.2,v),.04]});sunil.face(v>.02?'wide':'open',v>.02?'scared':'smile');sunil.dis(v);burst(0,0,-7,ss(0,1.1,t-wt('a4',6)+.1));see(u,[.2,1.75,2.9],[0,1.4,-7],[.1,1.7,1.9],[0,1.42,-7],42)});
 // 2. Nimal, the barber, and the cat who knows
 at(L.b1.s-.12,(t,u)=>{mood(NIGHT);lamp(4,-1.9,2.5,-1.4,0xffe0b0,6,8);nimal.at(-3.5,-2.3,1.35).pose({aL:[-.9+Math.sin(t*5)*.1,.1],aR:[-.9-Math.sin(t*5)*.1,.1],hy:.1});nimal.face('open','smile');see(u,[1.5,1.9,-.8],[-3.6,2.15,-2.7],[.7,1.85,-1.1],[-3.6,2,-2.6],42)});
 at(L.b2.s-.08,(t,u)=>{mood(NIGHT);nimal.at(-3.4,-3.2,1.57).pose({aR:[-2.7+Math.sin(t*12)*.25,.15],aL:[-.1,.05]});nimal.face('happy','grin');see(u,[.9,1.7,-3.05],[-3.4,1.5,-3.2],[.5,1.65,-3.1],[-3.4,1.45,-3.2],38)});
 at(L.b3.s-.05,(t,u,lt)=>{mood(NIGHT);const a=wt('b3',2)-.05,v=ss(0,.6,t-a);nimal.at(-3.4,-3.2,1.57).pose({hx:.1,aL:[-.5,.4],aR:[-.5,.4]});nimal.face('wide','scared');nimal.dis(v);burst(-3.4,0,-3.2,ss(0,1,t-a));see(u,[.5,1.65,-3.1],[-3.4,1.45,-3.2],[.1,1.65,-3.1],[-3.4,1.4,-3.2],38)});
 at(L.b4.s-.1,(t,u)=>{mood(NIGHT);tw.ptx.offset.y=-t*.6;lamp(4,-1.8,2.6,-10.2,0xffe0b0,7,8);barber.at(-3.5,-11.6,1.5).pose({aR:[-1.5+Math.sin(t*22)*.12,.1],aL:[-.2,.1]});sc.children[0].rotation.z=.3+Math.sin(t*22)*.25;sc.children[1].rotation.z=-.3-Math.sin(t*22)*.25;barber.face('happy','smile');see(u,[.6,1.9,-10],[-3.7,1.9,-11.8],[.2,1.85,-10.2],[-3.7,1.85,-11.8],40)});
 at(wt('b4',3)-.12,(t,u,lt)=>{mood(NIGHT);tw.ptx.offset.y=-t*.6;const v=ss(.3,.95,lt);barber.at(-3.5,-11.6,1.5).pose({aR:[-1.5,.1],aL:[-.9,.3]});barber.face('wide','scared');barber.dis(v);burst(-3.5,0,-11.6,ss(.3,1.4,lt));see(u,[-.2,1.75,-11],[-3.5,1.5,-11.6],[-.5,1.75,-11.1],[-3.5,1.5,-11.6],38)});
 at(L.b5.s-.12,(t,u)=>{mood(NIGHT);doorGlow(.3);hero.at(.35,-4,0).pose({hx:.05,hy:.1*Math.sin(t*2),lean:.1,aR:[-.1,.05]});hero.face('wide',mth(t));lamp(5,1.5,2,-9,0xff3050,12);see(u,[.6,1.72,-1.3],[.35,1.64,-4],[.5,1.72,-1.75],[.35,1.66,-4],30)});
 at(L.b6.s-.1,(t,u,lt)=>{mood(NIGHT);tw.ptx.offset.y=-t*.6;lamp(4,-1.8,2.6,-10.2,0xffe0b0,7,8);for(let i=0;i<6;i++){const d=i%2?-1:1,c=crowd[i+8];c.at(-2.9+i*.2,-11.6+d*(lt*1.5-1.9+(i>>1)*1.05),d>0?0:Math.PI).walk(ph(t)+i);c.face('happy','smile')}burst(-3.5,0,-11.6,.5+.3*u);see(u,[3.3,2.1,-9.3],[-3.2,1.5,-11.8],[2.9,2,-9.6],[-3.2,1.5,-11.8],42)});
 at(L.b7.s-.12,(t,u)=>{catScene(t);doorGlow(.5+.3*Math.sin(t*3));kit.aR.rotation.x=kit.aL.rotation.x=0;kit.head.rotation.set(0,Math.sin(t*1.7)*.12,0);see(out(u*1.1),[.9,2.6,-11.4],[0,1.5,-19],[.35,2,-14.4],[0,1.62,-19],38,34)});
 at(L.b8.s-.06,(t,u,lt)=>{catScene(t);doorGlow(.6);kit.aR.rotation.x=kit.aL.rotation.x=0;kit.head.rotation.set(.05,lerp(0,.62,ss(.35,.8,lt)),0);see(u,[.2,1.95,-16.3],[0,1.84,-19],[.16,1.95,-16.8],[0,1.86,-19],32)});
 // 3. his turn
 const H3=(x,y,z)=>[.35+x,y-.1,-3.4+z];
 at(L.c1.s-.14,(t,u,lt)=>{mood(NIGHT);doorGlow(.35);const w=t>wt('c1',3)-.12;hero.at(-.66,-7,1.0).pose({aR:[w?-2.7+Math.sin(t*12)*.28:-.1,.15],aL:[-.1,.05],y:w?Math.abs(Math.sin(t*6))*.04:0});hero.face('happy','smile');gran.at(lerp(2.1,.62,u),-7,-1.1).walk(ph(t),.7);gran.face('open','smile');see(u,[.05,1.95,.7],[0,1.4,-9],[.05,1.9,0],[0,1.4,-9],42)});
 at(L.c2.s-.12,(t,u,lt)=>{mood(NIGHT);doorGlow(.35);const z=-7.1+lt*1.95,q=Math.exp(-Math.pow((z+5.3)*1.5,2));hero.at(0,-5.3,Math.PI).pose({aR:[-.3,.1],hy:-.25*ss(.9,1.3,lt)});hero.dis(.05+.36*q);uA.uDis.value=.05+.36*q;gran.at(.04,z,0).walk(ph(t),.7);gran.face('open','smile');if(z>-5.9)burst(0,0,-5.3,ss(-5.9,-3.4,z));see(u,[1.35,2.05,-2],[0,1.6,-6],[1.15,2.05,-2.1],[0,1.55,-5.6],38)});
 at(L.c3.s-.12,(t,u,lt)=>{mood({...NIGHT,hemi:[0x5f86e8,0x26305a,.8]});doorGlow(.3);hero.at(.35,-4,0);const k=ss(.1,.65,lt);hero.pose({aR:[-2.05*k,-.28*k],aL:[-.1,.05],hx:-.03,hy:-.16*k});uA.uDis.value=.03+.15*ss(.5,1.5,lt)+.02*Math.sin(t*9);hero.face('wide',mth(t));lamp(5,-.2,2.2,-2.2,0xbcd0ff,2.4,6);see(u,H3(-.5,2.1,2.5),H3(-.26,1.78,-.5),H3(-.42,2.08,2.1),H3(-.28,1.8,-.5),34)});
 at(K.h_near-.06,(t,u)=>{mood(NIGHT);doorGlow(hussAt(t));see(u,[.6,1.7,-21],[0,2.3,-33],[.4,1.7,-22.5],[0,2.3,-33],30)});
 at(K.h_near+E8*3.85,(t,u)=>{mood(NIGHT);const v=hussAt(t);hero.at(1.2,-5,Math.PI).pose({hx:-.02});uA.uDis.value=.16;lamp(5,.7,2,-8.2,0xff2848,3+v*12,9);hero.face('wide','flat');see(u,[.75,1.85,-8.2],[1.2,1.68,-5],[.8,1.85,-7.9],[1.2,1.7,-5],32)});
 at(L.c4.s-.12,(t,u,lt)=>{mood(NIGHT);const z=-4;hero.at(.35,z,0).pose({hx:-.04,hz:.03*Math.sin(t*14),aR:[-.1,.05]});hero.dis(.06+.05*Math.sin(t*11));uA.uDis.value=.22;hero.face('wide',mth(t)==='flat'?'scared':mth(t));lamp(5,1.5,2,-7,0xff3050,9);see(u,[.8,1.8,-1.2],[.35,1.6,z],[.62,1.78,-1.75],[.35,1.66,z],30)});
 at(L.d1.s-.1,(t,u,lt)=>{mood({...NIGHT,hor:0x6a4a72});tw.clock(3.2+lt*1.1);see(u,[1.2,11.5,-31.5],[0,14.9,-45],[.8,12.3,-34],[0,15,-45],34)});
 at(L.d2.s-.14,(t,u,lt)=>{mood(NIGHT);doorGlow(.35+.15*Math.sin(t*4));const z=-13-lt*1.75;hero.at(.1,z,Math.PI).walk(ph(t));uA.uDis.value=.16;see(0,[.75,1.35+lt*.12,z+4.5],[-.05,1.95,z-5],undefined,undefined,38)});
 at(wt('d2',6)-.06,(t,u)=>{mood(NIGHT);doorGlow(.55+.25*Math.sin(t*5));hero.at(.1,-28.6,Math.PI).pose({hx:-.28});uA.uDis.value=.16;see(u,[1,.55,-24],[-.05,3.1,-33],[.8,.5,-24.9],[-.05,3.2,-33],46)});
 at(L.d3.s-.1,(t,u,lt)=>{mood(NIGHT);const o=ss(.5,1.5,lt),k=ss(.9,2.2,lt);doorGlow(.3*(1-o));doorDark(o);hero.at(1.02,-31.1,Math.PI+.42).pose({aL:[-1.35*ss(0,.35,lt)*(1-ss(.9,1.5,lt)),.05],aR:[-.1,.05],lean:.04-.1*o,hy:.15});uA.uDis.value=.16;FX.flash=ss(1.9,2.3,lt);FX.fc='3,3,8';see(0,[lerp(.25,.05,k),1.85,lerp(-27.4,-30.6,k*k)],[lerp(.15,0,k),1.75,-33],undefined,undefined,40)});
 // 4. inside, in the dark
 const work=t=>{const v=hussAt(t),b=Math.sin(t*Math.PI/E8)*.5+.5;
  inD(w1,-2.35,.15,Math.PI+.2).pose({aL:[-1.35,-.12],aR:[-1.35,-.12],lean:.06+v*.1,y:v*.05});w1.face('open',v>.35?'huss':'flat');
  inD(w2,.55,-2.15,Math.PI).pose({aL:[-1.15-b*.16,-.1],aR:[-1.3+b*.16,-.1],lean:.05+v*.08,y:v*.05});w2.face('open',v>.35?'huss':'flat');
  inD(w3,3.75,-2.45,Math.PI).pose({aL:[-1.1-b*.3,0],aR:[-1.1-(1-b)*.3,0],lean:.05+v*.1,y:v*.05});w3.face('open',v>.35?'huss':'flat');sd.plate.rotation.y=t*1.2;return v};
 const crew=t=>{mood(IN);key.position.set(0,0,0);lamp(0,197,3.2,-1.6,0xfff0dc,30,8);lamp(1,200.6,3.4,-1.8,0xffd9c0,22,8);lamp(2,203.8,3.2,-2.6,0xa9c4ff,20,8);lamp(3,200,2.6,3.4,0xffc0a8,16,11);return work(t)};
 const DARK={...IN,hemi:[0x3a4680,0x06060f,.3],key:[0xa9c2ff,0,-3,9,7],fog:[0x04050c,.03],bloom:.55,exp:1.4,vig:.5,fill:0};
 const dark=(t,k=1)=>{sdLight(0);mood(DARK);key.position.set(0,0,0);const v=Math.pow(t<K.silence?hussAt(t):0,.55);[w1,w2,w3].forEach((c,i)=>{const b=Math.sin(t*Math.PI/E8+i*.5)*.5+.5;inD(c,[-1.02,.3,1.62][i],[-2.05,-1.85,-2.05][i],Math.PI).pose({aL:[-1.2-v*.3,-.1],aR:[-1.2-v*.3+b*.1,-.1],lean:.07+v*.13,y:v*.06,hx:.1});c.face('open','flat');c.badge.visible=false});sd.cam.visible=false;
  lamp(0,200.3,3.1,-3.9,0xff1c3c,(3+v*17)*k,14);lamp(1,199.4,1,-4.1,0xff1c3c,(.6+v*9)*k,9);lamp(2,201.4,1,-4.1,0xff1c3c,(.6+v*9)*k,9);return v};
 at(K.dark,(t,u,lt)=>{dark(t,0);const z=5-Math.min(1.5,lt*.85);inD(hero,2.05,z,Math.PI).walk(ph(t),.45);uA.uDis.value=.16;hero.face('wide',mth(t));lamp(3,202.1,2.2,5.6,0xff2848,16,7);lamp(4,200.9,2.3,1.2,0x8fa4ff,7.5,7);FX.flash=1-ss(.05,.5,lt);FX.fc='3,3,8';see(u,D(1.15,1.6,-.4),D(1.95,1.5,4.6),D(1.25,1.65,.3),D(1.98,1.55,4.2),36)});
 at(K.h_dark-.06,(t,u)=>{dark(t);inD(hero,-.85,3.2,Math.PI).pose({hy:.12,lean:-.04});uA.uDis.value=.16;see(u,D(.45,1.95,5.7),D(.3,1.7,-3),D(.4,1.95,4.9),D(.3,1.7,-3),46)});
 at(L.e2.s-.08,(t,u)=>{dark(t,1);[0,1,2].forEach(i=>PL[i].intensity=18+4*Math.sin(t*5));see(u,D(-.7,1.6,3.6),D(.3,1.6,-2.4),D(1.1,1.6,3.2),D(.3,1.6,-2.4),48)});
 at(K.h_dark2+E8*0-.05,(t,u)=>{const v=dark(t);see(0,D(-.55,1.3,.45),D(-1.02,1.62,-2.05),undefined,undefined,34-v*3)});
 at(K.h_dark2+E8*1-.05,(t,u)=>{const v=dark(t);see(0,D(.1,1.3,.55),D(.3,1.62,-1.85),undefined,undefined,34-v*3)});
 at(K.h_dark2+E8*2-.05,(t,u)=>{const v=dark(t);see(0,D(1.15,1.3,.45),D(1.62,1.62,-2.05),undefined,undefined,34-v*3)});
 at(K.h_dark2+E8*3.7,(t,u)=>{dark(t,1);inD(hero,-.75,2.4,Math.PI).pose({lean:-.05,aR:[-.1,.05]});uA.uDis.value=.18;see(u,D(.4,1.9,4.7),D(.3,1.65,-2.5),D(.35,1.9,4.1),D(.3,1.65,-2.5),44)});
 at(K.silence,(t,u)=>{dark(t,.0);lamp(0,200.3,3.1,-3.9,0xff1c3c,11,14);[w1,w2,w3].forEach(c=>c.pose({aL:[-.1,.04],aR:[-.1,.04]}));see(u,D(.3,1.9,4),D(.3,1.65,-2.5),D(.3,1.9,3.85),D(.3,1.65,-2.5),44)});
 at(L.e3.s-.1,(t,u,lt)=>{dark(t,0);inD(hero,.6,2.6,Math.PI).pose({aR:[-.1,.05],hy:.3*Math.sin(t*2.2)});uA.uDis.value=.18;hero.face(lt>.9?(Math.sin(t*5)>0?'left':'right'):'wide',mth(t));lamp(3,200.2,2.3,.3,0x7f9cff,3.2,6);lamp(4,201.9,2.1,4.6,0xff2848,7,6);see(u,D(.35,1.72,-.1),D(.6,1.64,2.6),D(.4,1.72,.25),D(.6,1.66,2.6),30)});
 const turn=(t,k)=>{dark(t,0);lamp(0,200.3,2.9,-3.9,0xff1c3c,9,13);lamp(3,199.7,2.5,.2,0x6f8cff,1.6+k*1.4,6);inD(w2,.3,-1.85,Math.PI*(1-k)).pose({aL:[-.06,.04],aR:[-.06,.04],hx:.06,hy:.35*Math.sin(k*Math.PI)});w2.g.rotation.y=Math.PI*(1-k);w2.face('open','flat');shine.visible=k>.5};
 at(L.e4.s-.15,(t,u,lt)=>{turn(t,ss(-.05,.75,t-wt('e4',3)));see(u,D(.1,1.75,1.9),D(.3,1.62,-1.85),D(.2,1.75,.8),D(.3,1.64,-1.85),36)});
 at(L.e5.s-.3,(t,u,lt)=>{turn(t,1);w2.pose({hx:.1,lean:.06});w2.face('open',mth(t));see(u,D(.25,1.72,.15),D(.3,1.66,-1.85),D(.29,1.7,-.5),D(.3,1.68,-1.85),30);if(t>K.hit-.24){FX.flash=1;FX.fc='0,0,0'}});
 // 5. the lights come on
 const signRoom=t=>{crew(t);mood({...IN,hemi:[0xffe9da,0x5a5080,1.2],bloom:.2});key.position.set(0,0,0);lamp(0,197.4,2.4,1.6,0xffc79a,13,8);lamp(1,203.2,2.4,1.6,0xff9fb0,12,8);lamp(2,200.3,1.6,3.4,0xfff0e2,7,6);lamp(3,196,2.2,-3.6,0xff2e4c,14,7);lamp(5,204.6,2.2,-3.6,0xff2e4c,14,7);sd.graph(1);sd.poster(1);sd.cam.visible=false;wallSign();signOn(1,1,1,1,1)};
 const team=(t,wave)=>{signRoom(t);[[w1,-.72,-.95,.16],[w2,.3,-.45,0],[w3,1.32,-.95,-.16]].forEach(([c,X,z,r],i)=>{const k=wave*ss(0,.3,t-K.hit-.25-i*.09);inD(c,X,z,r).pose({aL:[-2.75*k+Math.sin(t*9+i)*.16*k,.22],aR:[i==1?-2.75*k+Math.sin(t*9+1)*.16*k:-.1,.22],y:Math.abs(Math.sin(t*Math.PI/beat+i*.4))*.07*k});c.face(k>.3?'happy':'open','grin')})};
 at(K.hit,(t,u,lt)=>{team(t,1);FX.flash=Math.max(0,.95-lt*3.6);FX.fc='255,246,238';burst(200.3,.2,-.2,ss(0,2.1,lt+.15));see(out(u*1.5),D(.3,1.85,2.6),D(.3,1.95,-1),D(.3,1.95,5.6),D(.3,1.78,-1),44,50)});
 at(L.f1.s-.08,(t,u)=>{signRoom(t);inD(hero,.3,2.9,Math.PI).pose({lean:-.05,hx:-.12,aL:[-.35,.35],aR:[-.35,.35]});hero.face('wide',mth(t)==='flat'?'t1':mth(t));see(u,D(.15,1.6,.2),D(.3,1.68,2.9),D(.2,1.6,.45),D(.3,1.7,2.9),30)});
 at(wt('f1',2)-.06,(t,u)=>{team(t,1);see(u,D(-.3,1.7,4.8),D(.3,2.02,-1.2),D(.8,1.7,4.3),D(.3,2.1,-1.2),50)});
 // everything changes: one night of work
 const m0=K.h_montage,mt=(i)=>m0+i*beat-.04;const pulse=t=>1-clamp(((t-m0)/beat%1)*2.2);
 at(mt(0),(t,u)=>{mood(NIGHT);stallLight();inS(hero,0,-.62);chop(t,1.25);hero.face('happy',hussAt(t)>.35?'huss':'grin');st.toss(t*1.2,1.4);see(u,S(.9,1.75,1.9),S(0,1.42,-.1),S(.6,1.7,1.6),S(0,1.42,-.1),40)});
 at(mt(1),(t,u)=>{const v=crew(t);see(u,D(-3.9,1.9,-3.1),D(-2.5,1.6,-.4),D(-3.4,1.75,-3.5),D(-2.5,1.6,-.4),40)});
 at(mt(2),(t,u,lt)=>{crew(t);w2.g.visible=false;sd.poster(clamp(lt/.42));see(u,D(.55,2.3,.5),D(.55,2.1,-3.3),D(.55,2.28,-.1),D(.55,2.14,-3.3),42)});
 const bigPhone=(t,likes)=>{mood(NIGHT);big.visible=true;big.position.set(0,14,20);big.rotation.set(0,Math.sin(t*2)*.16,Math.sin(t*3)*.03);big.userData.t.redraw((x,a,b)=>phonePost(x,a,b,likes,pulse(t)));hearts.forEach((h,i)=>{const q=((t*1.5+i*.37)%1);h.visible=true;h.position.set((i%2?1:-1)*(.3+.06*(i%3)),13.7+q*.9,20.1);h.scale.setScalar(.75*(1-q*.5));h.material.opacity=1-q*q});lamp(4,.5,14.4,21,0xffffff,3,4)};
 at(mt(3),(t,u,lt)=>{bigPhone(t,7+Math.pow(lt/.55,2.6)*940);see(u,[0,14,21.9],[0,14,20],[0,14,21.55],[0,14,20],38)});
 at(mt(4),(t,u,lt)=>{mood({...NIGHT,winB:3.4*clamp(lt*3),win:1.1});doorGlow(.6);tw.clock(3.3);see(u,[5.5,10.5,16],[-1,2.5,-14],[4.2,10,14],[-1,2.6,-14],46)});
 at(mt(5),(t,u,lt)=>{kit.face('shock');catScene(t);kit.head.rotation.set(.12,.1,0);kit.aR.rotation.set(-1.35,0,.3);kit.aL.rotation.set(-1.35,0,-.3);cp.visible=true;cp.position.set(0,1.62,-18.28);cp.rotation.set(-.35,Math.PI,0);see(u,[.75,2.15,-16.4],[0,1.74,-19],[.55,2.1,-16.9],[0,1.76,-19],32)});
 at(mt(6),(t,u)=>{mood({...NIGHT,hemi:[0x5f86e8,0x26305a,.55],key:[0xa9c2ff,.5,-14,24,12]});gran.at(-200,-.35,0,.72).pose({aL:[-1.3,-.3],aR:[-1.3,-.3],hx:.1});bag.visible=false;gran.g.position.y=.35;gran.face('wide',u>.4?'t2':'t1');gp.visible=true;gp.position.set(-200,1.62,.5);gp.rotation.set(-.3,Math.PI,0);lamp(4,-200,1.8,1.1,0xbcd4ff,3,5);see(u,[-199.3,2.25,3.1],[-200,1.55,-.3],[-199.5,2.2,2.6],[-200,1.6,-.3],38)});
 at(mt(7),(t,u,lt)=>{const v=crew(t);sd.graph(lerp(.55,1,ss(0,.4,lt)));see(u,D(3,2.6,1.9),D(3.75,1.9,-4.72),D(3.2,2.6,1.1),D(3.75,1.95,-4.72),46)});
 // 6. sunrise
 at(L.g1.s-.2,(t,u)=>{mood(DAWN);tw.clock(6);key.userData.w=1;see(u,[-3.2,7,17],[.6,5.6,-20],[-2.4,7.8,15],[.6,6.4,-20],46)});
 at(wt('g1',2)-.1,(t,u,lt)=>{mood({...DAWN,exp:1.1});stallLight(.6);inS(hero,0,-.62);hero.pose({aL:[-.05,.05],aR:[-.05,.05],hy:.12*ss(.1,.3,lt)});hero.dis(.36*(1-ss(.1,.7,lt)));uA.uDis.value=.28*(1-ss(.1,.65,lt));hero.face(lt<.15?'closed':lt<.4?'wink':'wide',lt>.7?'grin':'flat');see(u,S(.12,1.95,1.95),S(0,1.72,-.6),S(.1,1.95,1.7),S(0,1.74,-.6),32)});
 const q0=(i)=>{const p=S(-.15,0,1.75);return i<9?[p[0]-i*.95,p[2]+Math.sin(i)*.1,Math.PI/2]:[-3.6+Math.sin(i*1.7)*.12,p[2]+(i-8.4)*.98,Math.PI]};
 const queue=(t,n,hop=1)=>{for(let i=0;i<n;i++){const[x,z,ry]=q0(i);crowd[i].at(x,z,ry).pose({y:Math.abs(Math.sin(t*6+i*1.3))*.07*hop,aL:[i%3==0?-2.7+Math.sin(t*9+i)*.25:-.1,.1],aR:[i%4==1?-1.4:-.08,.05]});crowd[i].face(i%3?'open':'happy',i%2?'grin':'smile')}};
 at(L.g2.s-.1,(t,u,lt)=>{mood(DAY);const w=t>wt('g2',3);hero.at(-.78,-7,1.05).pose({aR:[-2.7+Math.sin(t*12)*.28,.15],aL:[-.1,.05],y:Math.abs(Math.sin(t*6))*.05});hero.face('happy','grin');gran.at(.8,-7,-1.0).pose({aR:[-.1,.05],aL:[w?-2.7+Math.sin(t*11)*.28:-.1,.15],y:w?Math.abs(Math.sin(t*6+1))*.05:0});gran.face('happy',mth(t)==='flat'?'grin':'grin');[2,3,4,5,6,7].forEach((i,j)=>{const c=crowd[i];c.at([-2,2.1,-1.3,1.5,.1,2.7][j],[-10,-10.4,-12,-12.4,-11.2,-12.6][j],[.3,-.3,.2,-.2,0,-.3][j]).pose({y:Math.abs(Math.sin(t*6+i))*.08,aL:[i%2?-2.7:-.1,.1],aR:[i%3?-.1:-2.7,.1]});c.face('happy','grin')});see(u,[.05,1.95,-.1],[0,1.4,-9],[.05,1.9,-.9],[0,1.4,-9],42)});
 at(L.g3.s-.12,(t,u,lt)=>{mood(DAY);const T1=[wt('g3',1),wt('g3',3)-.02,wt('g3',4)+.1];[[sunil,0,-1.1,-9.4,.15],[nimal,1,.05,-9,0],[barber,2,1.15,-9.4,-.15]].forEach(([c,i,x,z,r])=>{const k=ss(0,.42,t-T1[i]);c.at(x,z,r).pose({y:.18*Math.sin(clamp((t-T1[i]-.3)*3)*Math.PI),aL:[-2.6*ss(.3,.5,t-T1[i]),.25],aR:[-2.6*ss(.3,.5,t-T1[i]),.25]});c.face(k>.6?'happy':'wide','grin');c.dis(1-k);if(t>=T1[i]-.05&&t<T1[i]+.5)burst(x,0,z,ss(0,.5,t-T1[i]),true)});see(u,[.3,1.9,-3.6],[0,1.45,-9.2],[.15,1.85,-4.1],[0,1.5,-9.2],40)});
 at(L.g4.s-.12,(t,u)=>{mood(DAY);tw.clock(9.1);inS(hero,0,-.62);chop(t,1);st.toss(t,1);queue(t,40);see(ss(0,1,u),[-.6,8.2,2.5],[.5,.6,-4.5],[1.4,14.5,19],[-.9,.6,2],50)});
 at(L.g5.s-.1,(t,u)=>{signRoom(t);[[w1,-.62,-.9,gp],[w2,.3,-.35,cp],[w3,1.22,-.9,p3]].forEach(([c,X,z,p],i)=>{const b=Math.sin(t*Math.PI/E8+i*2)*.5+.5;inD(c,X,z,0).pose({aL:[-1.2-b*.12,-.28],aR:[-1.32+b*.12,-.28],hx:.14,y:b*.03});c.face('open',b>.5?'huss':'flat');p.visible=true;p.position.set(200+X,1.33,z+.72);p.rotation.set(.35,Math.PI,0)});see(ss(0,1,u),D(.3,2.15,5.3),D(.3,1.45,-.6),D(.3,2.05,4.1),D(.3,1.5,-.6),40)});
 at(L.h1.s-.16,(t,u,lt)=>{mood({...NIGHT,fog:[0x152a60,.011]});doorGlow(.45);const z=-22.5+lt*1.35;hero.at(.35,z,0).walk(ph(t),.8,{hy:-.1});hero.face('open',mth(t));see(0,[.95,1.72,z+3.9],[.25,1.6,z],undefined,undefined,36)});
 at(L.h2.s-.1,(t,u,lt)=>{mood({...NIGHT,fog:[0x152a60,.007],bloom:.17});doorGlow(.5);hero.at(0,-28.8,Math.PI).pose({hx:-.45});const k=clamp((lt-.28)/.42);signOn(k,lt>.7?1+.6*Math.exp(-(lt-.7)*5):0,ss(.72,.84,lt));[[gran,-1.5,-28.3],[nimal,1.35,-28.3],[barber,2.2,-27.4],[sunil,-2.4,-27.5]].forEach(([c,x,z],i)=>{if(lt>.02){c.at(x,z,Math.PI-x*.12).pose({hx:-.42,aL:[lt>.75?-2.6:-.1,.2],aR:[lt>.75?-2.6:-.1,.2],y:lt>.75?Math.abs(Math.sin(t*7+i))*.08:0})}});bag.visible=false;FX.flash=Math.max(0,lt>.7?.45-(lt-.7)*3:0);see(out(u),[.5,1.25,-21.6],[0,4.1,-33],[.1,3.6,-23.9],[0,5.2,-33],46,42)});
 const card=K.card;
 shots.sort((a,b)=>a.t-b.t);
 // ---- captions and the closing card
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d');
 const say=[];for(const i in L){const q=L[i].w;q.forEach((a,n)=>{const nx=n+1<q.length?q[n+1][1]:Math.min(L[i].e+.22,L[i].e+.22);say.push({hot:i==='e5',t:a[1],e:nx,s:a[0].replace(/[.,]+$/,'').replace(/\.\.\.$/,'')})})}
 H.forEach(q=>say.push({t:q.t,e:q.t+(q.g==='far'?.42:.25),s:'HUSS!',g:q.g,k:q.k}));
 const HOT=/^(missing|red|next|dark|nawora|media|seen)$/i;
 function caption(t){if(t>=card||window.NOCAP)return;const q=say.filter(c=>t>=c.t-.02&&t<c.e).pop();if(!q)return;const a=t-q.t+.02,z=q.g?{far:.72,near:1,dark:1.2,studio:1.25,montage:1.35,end:1.2}[q.g]:1;const big=!!q.g;const pop=lerp(.72,1,out(a/.09))*(1+(big?.1*Math.exp(-a*14):0));x.save();x.translate(w/2,h*.635);if(big)x.rotate((q.k%2?1:-1)*.055);x.scale(pop*Q,pop*Q);const px=(big?150:104)*z;x.font=`800 ${px}px ${F}`;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=px*.24;x.strokeStyle='#05070f';x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=18;x.shadowOffsetY=6;x.globalAlpha=q.g==='far'?.85:1;const s=big?q.s:q.s.toLowerCase();x.strokeText(s,0,0);x.shadowColor='transparent';x.fillStyle=!big&&(q.hot||HOT.test(s))?'#ff4560':'#fff';x.fillText(s,0,0);x.restore()}
 const cd=C.map((c,i)=>({c,a:rng()*6.28,r:700+rng()*700,d:rng()*.16}));
 function closing(t){const lt=t-card;if(lt<0)return;x.save();x.scale(Q,Q);const g=x.createRadialGradient(540,760,60,540,900,1250);g.addColorStop(0,'#16245a');g.addColorStop(.55,'#0B1431');g.addColorStop(1,'#060b1c');x.fillStyle=g;x.fillRect(0,0,1080,1920);
  const v=hussAt(t),k=5.1,ox=540-50*k,oy=470;x.fillStyle='#fff';x.globalAlpha=.05;for(let j=0;j<13;j++)for(let i=0;i<8;i++){const rr=30*(1-j/15)*(1+v*.35);x.beginPath();x.arc(40+i*143,1920-j*62,Math.max(1,rr*(.5+.5*Math.sin(i+j+t))),0,7);x.fill()}x.globalAlpha=1;
  for(const q of cd){const u=out((lt-q.d)/.42),[cx,cy,cr]=q.c;const tx=ox+cx*k,ty=oy+cy*k;const X=lerp(540+Math.cos(q.a)*q.r,tx,u),Y=lerp(760+Math.sin(q.a)*q.r*1.3,ty,u);x.beginPath();x.arc(X,Y,cr*k*lerp(.35,1,u),0,7);x.fill()}
  const tu=clamp((lt-.5)/.22),ts=tu<=0?0:1+.35*Math.sin(tu*Math.PI)*(1-tu*.5)+v*.2;if(ts>0){const mx=49,my=49.7;x.save();x.translate(ox+mx*k,oy+my*k);x.scale(ts*k,ts*k);x.fillStyle='#D81836';x.shadowColor='#ff2444';x.shadowBlur=40+v*60;x.beginPath();tri.forEach(([a,b],i)=>i?x.lineTo(a-mx,b-my):x.moveTo(a-mx,b-my));x.closePath();x.lineJoin='round';x.lineWidth=3.4;x.strokeStyle='#D81836';x.stroke();x.fill();x.restore()}
  const wu=ss(.35,.65,lt);x.globalAlpha=wu;x.drawImage(wi,540-350,1010+(1-wu)*30,700,245);x.globalAlpha=1;
  x.textAlign='center';x.textBaseline='middle';x.font=`800 92px ${F}`;const A="Don't",B='disappear.';const a=ss(.72,.84,lt),b=ss(1,1.12,lt);const wa=x.measureText(A).width,wb=x.measureText(B).width,sp=26,x0=540-(wa+wb+sp)/2;x.fillStyle='#fff';x.textAlign='left';x.globalAlpha=a;x.fillText(A,x0,1390);x.globalAlpha=b;x.fillStyle='#ff4560';x.fillText(B,x0+wa+sp,1390);x.globalAlpha=1;
  const nu=ss(1.45,1.7,lt);if(nu>0){x.globalAlpha=nu;x.font=`800 54px ${F}`;x.textAlign='center';const s='nawora.lk',pw=x.measureText(s).width+96;x.fillStyle='#fff';x.beginPath();x.roundRect(540-pw/2,1480+(1-nu)*20,pw,104,52);x.fill();x.fillStyle='#0B1431';x.fillText(s,540,1534+(1-nu)*20);x.globalAlpha=1}
  x.restore()}
 const KT=V();
 window.draw=(f)=>{const t=Math.min(f/FPS,dur-.01);T0=t;let i=shots.length-1;while(i&&t<shots[i].t)i--;const q=shots[i],e=i+1<shots.length?shots[i+1].t:dur;
  all.forEach(c=>{if(c.g.visible||c.g.userData.dis){c.g.visible=false;c.dis(0)}});uA.uDis.value=0;PL.forEach(l=>l.intensity=0);kit.g.visible=ped.visible=big.visible=gp.visible=cp.visible=p3.visible=kb.visible=false;kit.face('cool');hearts.forEach(m=>m.visible=false);dots.forEach(m=>m.visible=false);bl[0].visible=bl[1].visible=false;sd.cam.visible=true;sd.cam.rotation.y=Math.PI+.2;bag.visible=true;tw.clock(12);FX={flash:0,fc:'255,255,255'};
  s.userData.k=null;if(t<card){for(let n=0;n<2;n++){doorGlow(0);door(0);signOn(0,1,1,0);streetSign();sdLight(1);tw.inside.material=warm;w1.badge.visible=w2.badge.visible=w3.badge.visible=true;shine.visible=false;tw.triM.visible=t>=K.hit;st.cb.visible=false;st.toss(0,0);PL.forEach(l=>l.intensity=0);q.f(t,clamp((t-q.t)/(e-q.t)),t-q.t)} // twice: lamps follow the camera
   const d=V();cam.getWorldDirection(d);const far=cam.position.y>6?22:9;KT.copy(cam.position).addScaledVector(d,far*.8);KT.y=0;const k=s.userData.k;key.target.position.copy(KT);key.position.set(KT.x+k[2],k[3],KT.z+k[4]);fill.position.copy(cam.position);fill.target.position.copy(cam.position).add(d);const R=cam.position.y>6?24:11;const c=key.shadow.camera;c.left=c.bottom=-R;c.right=c.top=R;c.near=1;c.far=80;c.updateProjectionMatrix();gr.uniforms.t.value=(f%97)/97;
   co.render();x.drawImage(r.domElement,0,0,w,h);if(FX.flash>0){x.fillStyle=`rgba(${FX.fc},${clamp(FX.flash)})`;x.fillRect(0,0,w,h)}}
  caption(t);closing(t);return cv};
 window.N=Math.round(dur*FPS);window.shotTimes=shots.map(a=>a.t).concat([card]);window.ready=1;
}
