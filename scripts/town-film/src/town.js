// The town: one street, a clock tower, and a red door at the far end.
import {T,M,box,cyl,ball,grp,glow,halo,panel,canvasTex,signTex,rng,lerp,clamp,ss,F} from './kit.js';
export const win=glow(0xffc46b,1);            // every lit window in town
export const winB=glow(0x86b4ff,0);           // windows lit by phones
export const bulb=glow(0xffd48a,2.2);
const dark=M(0x141b2e,{roughness:.25});
export function windowBox(w,h,x,y,z,m=dark,frame=0xe9e3d6){return grp(box(w+.16,h+.16,.08,frame,x,y,z),box(w,h,.1,m,x,y,z+.01),box(.05,h,.12,frame,x,y,z+.01),box(w,.05,.12,frame,x,y,z+.01))}
export function shop({x,z,side,w=6,h=5.4,d=5,wall,trim=0xf1ead9,sign,sub,signBg='#1d2a44',signFg='#fff3d6',awn=[0xc9473f,0xf3ead8],seed=1,lit=false}){
 const g=new T.Group();g.add(box(w,h,d,wall,0,h/2,-d/2),box(w+.3,.3,d+.3,trim,0,h+.1,-d/2),box(w+.02,.35,.1,trim,0,.18,.02));
 g.add(windowBox(2.4,1.7,-1.25,1.55,.03,lit?win:dark,trim));
 g.add(box(1.25,2.3,.1,trim,1.6,1.15,.02),box(1.05,2.15,.12,0x4b3326,1.6,1.08,.03),ball(.06,0xe8c04a,1.95,1.1,.14));
 const n=9;for(let i=0;i<n;i++){const a=box(w*.94/n,.07,1.15,awn[i%2],-w*.47+w*.94/n*(i+.5),2.86,.5);a.rotation.x=.42;g.add(a)}
 const s=panel(w*.86,w*.86/4,signTex(sign,signBg,signFg,sub),{lit:1});s.position.set(0,3.72,.12);g.add(box(w*.9,w*.9/4,.1,0x2a2320,0,3.72,.05),s);
 if(h>5)for(const i of [-1,1]){const k=(seed*7+i*3)%5;g.add(windowBox(1,.0+.85,i*1.5,4.9,.03,k<2?win:k<3?winB:dark,trim))}
 g.position.set(x,0,z);g.rotation.y=side<0?Math.PI/2:-Math.PI/2;return g}
function tree(x,z,s=1){const g=grp(box(.35,1.6,.35,0x6b4630,0,.8,0),box(1.9,1,1.9,0x2f7d3c,0,2,0,.06),box(1.4,.9,1.4,0x3a9148,.12,2.8,.05,.06),box(.8,.6,.8,0x4aa858,-.05,3.45,0,.06));g.position.set(x,0,z);g.scale.setScalar(s);return g}
function palm(x,z,s=1,l=.2){const g=new T.Group();let px=0;for(let i=0;i<7;i++){px+=l*.16*i*.5;g.add(box(.3-.015*i,.72,.3-.015*i,i%2?0x8a6a48:0x7c5d3e,px,.35+i*.68,0))}for(let i=0;i<8;i++){const a=i*.785,p=new T.Group();p.position.set(px,5,0);p.rotation.y=a;const q=box(.34,.07,1.5,0x3a9148,0,.05,.75),r=box(.28,.06,1.1,0x2f7d3c,0,-.28,1.85);q.rotation.x=.12;r.rotation.x=.62;p.add(q,r);g.add(p)}for(let i=0;i<3;i++)g.add(ball(.16,0xd98a2b,px+Math.cos(i*2)*.25,4.78,Math.sin(i*2)*.25));g.position.set(x,0,z);g.scale.setScalar(s);return g}
export function tuk(c=0x2f8f5b){const g=grp(box(1.3,.5,2.3,c,0,.62,0,.06),box(1.3,.1,2,0x1f2228,0,1.85,-.15,.04),box(1.24,.9,.1,c,0,1.3,-1.1,.03),box(1.2,.35,.7,0x3a2a24,0,.95,-.65,.05),box(1.1,.55,.06,M(0x9fc6e8,{roughness:.1,transparent:true,opacity:.5}),0,1.45,.85),box(.9,.5,.3,c,0,.75,1.15,.08),box(.07,.95,.07,0x1f2228,.58,1.35,.8),box(.07,.95,.07,0x1f2228,-.58,1.35,.8));for(const[a,b]of[[0,1.2],[.6,-.75],[-.6,-.75]]){const w=cyl(.3,.3,.18,0x16171c,a,.3,b);w.rotation.z=Math.PI/2;g.add(w)}g.add(ball(.1,bulb,.3,.85,1.3),ball(.1,bulb,-.3,.85,1.3));return g}
export const LAMPS=[[-3.7,7],[3.7,1],[-3.7,-7.2],[3.7,-15],[-3.7,-23],[3.7,-28]];
export const KX=5.2,KZ=-5;
export function town(scene){
 const W=new T.Group();scene.add(W);
 const ground=box(160,.2,160,0x3f7d45,0,-.13,-20);W.add(ground,box(6,.06,64,0x474c5c,0,-.01,-2),box(2.4,.14,62,0x9a9a9f,-4.1,.03,-2),box(2.4,.14,62,0x9a9a9f,4.1,.03,-2),box(.16,.18,62,0xc9c9cc,-2.95,.04,-2),box(.16,.18,62,0xc9c9cc,2.95,.04,-2),box(18,.1,9,0x7d7f88,0,.01,-31));
 for(let z=26;z>-26;z-=3)W.add(box(.16,.02,1.5,0xe8e2c8,0,.03,z));
 for(let i=0;i<6;i++)for(let j=0;j<3;j++)if((i+j)%2)W.add(box(3,.02,3,0x8b8d97,-7.5+i*3,.065,-34.1+j*3));
 const tailor=shop({x:-5.2,z:-3,side:-1,wall:0x6c86b8,sign:'NIMAL TAILORS',signBg:'#23345c',awn:[0x3b5ea8,0xf3ead8],seed:1,lit:true});
 const barber=shop({x:-5.2,z:-11,side:-1,wall:0xc98f6a,sign:'SALON',signBg:'#7b2f2a',awn:[0xd9dbe0,0x3f6fb5],seed:2,lit:true});
 W.add(tailor,barber,shop({x:-5.2,z:-19,side:-1,wall:0x8d79a8,sign:'BOOKS',signBg:'#3c2d57',awn:[0x7a58a8,0xf3ead8],seed:3}),shop({x:-5.2,z:5,side:-1,wall:0xb9a06a,sign:'PHARMACY',signBg:'#1f5a3c',awn:[0x3a9d68,0xf3ead8],seed:4}),
  shop({x:5.2,z:-13,side:1,wall:0xc77f86,sign:'BAKERY',signBg:'#6b3a1f',awn:[0xe3a23c,0xf3ead8],seed:5}),shop({x:5.2,z:-21,side:1,wall:0x6fa39a,sign:'FLOWERS',signBg:'#24594f',awn:[0xe07a9a,0xf3ead8],seed:6}),shop({x:5.2,z:4,side:1,wall:0x8fa0b5,sign:'GROCERY',signBg:'#2b3b52',awn:[0x4b8f4f,0xf3ead8],seed:8}),shop({x:-5.2,z:13,side:-1,wall:0xa97a6a,sign:'HARDWARE',signBg:'#333',awn:[0x777777,0xf3ead8],seed:7}),shop({x:5.2,z:12,side:1,wall:0x7f8fb0,sign:'TOYS',signBg:'#40316b',awn:[0xf0b23c,0x5a7fd0],seed:9}));
 // barber pole, tailor's dummies
 const pole=grp(cyl(.14,.14,1.2,M(0xf4f4f4),0,0,0),ball(.17,0xe8c04a,0,.68,0),cyl(.17,.17,.1,0xe8c04a,0,-.62,0));const ptx=canvasTex(128,256,x=>{x.fillStyle='#fff';x.fillRect(0,0,128,256);for(let i=-3;i<8;i++){x.fillStyle=i%2?'#d23a3a':'#2c58b8';x.beginPath();x.moveTo(0,i*48);x.lineTo(128,i*48-64);x.lineTo(128,i*48-40);x.lineTo(0,i*48+24);x.fill()}});ptx.wrapT=ptx.wrapS=T.RepeatWrapping;pole.children[0].material=new T.MeshStandardMaterial({map:ptx,emissive:0xffffff,emissiveMap:ptx,emissiveIntensity:.35});pole.position.set(2.7,2,.35);barber.add(pole);
 const dummy=(x,c,t)=>{const d=grp(cyl(.05,.05,.8,0x6b4630,0,.4,0),cyl(.28,.28,.06,0x6b4630,0,.03,0),box(.74,.8,.38,c,0,1.2,0,.05),box(.2,.5,.02,0xf5f5f5,0,1.33,.2),box(.08,.42,.03,t,0,1.3,.21),box(.2,.72,.34,c,.47,1.2,0,.05),box(.2,.72,.34,c,-.47,1.2,0,.05),cyl(.07,.07,.14,0xd9b48a,0,1.66,0));d.position.set(x,.1,.95);return d};
 tailor.add(dummy(-2.3,0x22283c,0xc0392b),dummy(-.9,0x6a4a7a,0xe8c04a));
 // lamps
 const lampG=[];for(const[x,z]of LAMPS){const h=halo(0xffc070,3.4,.34);h.position.set(x-Math.sign(x)*.7,3.35,z);lampG.push(h);W.add(grp(cyl(.07,.1,3.6,0x23262e,x,1.8,z),box(.9,.08,.1,0x23262e,x-Math.sign(x)*.4,3.6,z),cyl(.1,.22,.2,0x23262e,x-Math.sign(x)*.7,3.52,z),ball(.14,bulb,x-Math.sign(x)*.7,3.38,z)),h)}
 // festoon lights across the street
 const fest=[];for(const z of[-1,-9,-17]){for(let i=0;i<=14;i++){const u=i/14,x=lerp(-5,5,u),y=5-Math.sin(u*Math.PI)*.9;W.add(ball(.07,bulb,x,y,z+u*2));if(i%2){const h=halo(0xffc070,.7,.3);h.position.set(x,y,z+u*2);fest.push(h);W.add(h)}}}
 W.add(tree(-8.5,-27,1.1),tree(9,-27,1.2),tree(11,-36,1.3),tree(-11,-35,1.2),palm(-3.9,-27.2,1,.3),palm(4,-25.2,.95,-.3),palm(-4.1,1,.9,.15),palm(4.2,8.2,.95,-.2));
 const tk=tuk();tk.position.set(-2.1,0,-15);W.add(tk);const t2=tuk(0x2d63b8);t2.position.set(2.1,0,8.5);t2.rotation.y=Math.PI;W.add(t2);
 // hills with sleeping houses
 for(const[x,z,r]of[[-34,-62,24],[30,-66,27],[-4,-84,32],[-60,-30,26],[62,-34,28]]){const h=new T.Mesh(new T.SphereGeometry(r,28,18),M(0x2f6b3a));h.scale.y=.42;h.position.set(x,-1.5,z);h.receiveShadow=true;W.add(h)}
 for(let i=0;i<22;i++){const a=rng()*6.28,x=(i%2?1:-1)*(13+rng()*20),z=-34-rng()*18,y=clamp((-z-36)*.25,0,5);const H=grp(box(2.6,2,2.4,[0xb58a6a,0x8ea0b8,0xa9b58a,0xb5897f][i%4],0,1,0),box(3,.25,2.8,0x6b3b30,0,2.1,0),box(2,.5,1.8,0x7a463a,0,2.45,0),box(.5,.6,.06,i%3?win:winB,-.6,1.1,1.22),box(.5,.6,.06,i%4?dark:win,.6,1.1,1.22));H.position.set(x,y,z);H.rotation.y=-x*.02;W.add(H)}
 // clock tower behind the door
 const tower=new T.Group();tower.add(box(3.6,13,3.6,0xa98f76,0,6.5,0),box(4.1,.5,4.1,0x7b6450,0,13,0),box(3.4,3.6,3.4,0xb59b81,0,15,0),box(4,.4,4,0x7b6450,0,16.9,0));const roof=new T.Mesh(new T.ConeGeometry(2.9,3.4,4),M(0x2d4a6b));roof.position.y=18.7;roof.rotation.y=Math.PI/4;roof.castShadow=true;tower.add(roof);
 const ct=canvasTex(512,512,()=>{}),clock=h=>ct.redraw(x=>{x.fillStyle='#fff3d2';x.beginPath();x.arc(256,256,250,0,7);x.fill();x.lineWidth=18;x.strokeStyle='#4a3a2c';x.beginPath();x.arc(256,256,240,0,7);x.stroke();x.fillStyle='#2b2520';for(let i=0;i<12;i++){x.save();x.translate(256,256);x.rotate(i*Math.PI/6);x.fillRect(-7,-214,14,i%3?24:44);x.restore()}x.lineCap='round';for(const[a,l,w]of[[h/12,120,20],[h%1,178,13]]){x.lineWidth=w;x.strokeStyle='#2b2520';x.beginPath();x.moveTo(256,256);x.lineTo(256+Math.sin(a*6.2832)*l,256-Math.cos(a*6.2832)*l);x.stroke()}x.beginPath();x.arc(256,256,17,0,7);x.fill()});
 const face=new T.Mesh(new T.CircleGeometry(1.35,40),new T.MeshStandardMaterial({color:0,emissive:0xffffff,emissiveMap:ct,emissiveIntensity:.95}));face.position.set(0,15,1.72);tower.add(face);tower.position.set(0,0,-45);W.add(tower);
 // THE RED DOOR
 const R=new T.Group();R.position.set(0,0,-33);R.add(box(7,8.2,5,0x252b3d,0,4.1,-2.55),box(7.3,.35,5.3,0x171c2b,0,8.3,-2.55),box(7.1,.5,.12,0x171c2b,0,.25,0));for(let j=0;j<16;j++)for(let i=0;i<9;i++)if(rng()<.3)R.add(box(.62,.3,.05,[0x2d344a,0x20263a,0x31384f][i%3],-3.1+i*.78+(j%2)*.2,.7+j*.5,0));
 R.add(box(2.5,.16,1.4,0x50566a,0,.1,.7),box(2,.16,.9,0x5d6479,0,.24,.5),box(1.9,3.15,.16,0x11141f,0,1.85,.02));
 const hinge=new T.Group();hinge.position.set(-.75,.32,.1);const red=new T.MeshStandardMaterial({color:0xb00d22,roughness:.45,emissive:0xc00018,emissiveIntensity:.16});const door=box(1.5,2.85,.12,red,.75,1.43,0,.02);hinge.add(door,box(1.1,.95,.05,red,.75,2.15,.07,.02),box(1.1,1.1,.05,red,.75,.75,.07,.02),ball(.08,M(0xe8c04a,{metalness:.6,roughness:.3}),1.32,1.35,.15));
 const tri=new T.Shape();tri.moveTo(-.16,.22);tri.lineTo(.24,0);tri.lineTo(-.16,-.22);tri.closePath();const triM=glow(0xffc4cc,1.1),triMesh=new T.Mesh(new T.ShapeGeometry(tri),triM);triMesh.position.set(.75,2.18,.105);hinge.add(triMesh);R.add(hinge);
 const inside=new T.Mesh(new T.PlaneGeometry(1.5,2.85),glow(0xfff0e0,0));inside.position.set(0,1.75,.108);R.add(inside);
 const rh=halo(0xff2444,7,.35);rh.position.set(0,2,.8);R.add(rh);
 // the sign above it: the Nawora Media mark as light bulbs, dark until the end
 const sign=new T.Group();sign.position.set(0,5.95,.16);sign.add(box(6,3.9,.16,0x0b1431,0,0,-.02,.03),box(6.2,.1,.24,0x171c2b,0,2,0),box(6.2,.1,.24,0x171c2b,0,-2,0));R.add(sign);W.add(R);
 const fogs=[];for(let i=0;i<16;i++){const s=halo(0x7f9ce0,9+rng()*6,.05);s.material.blending=T.NormalBlending;s.position.set(-6+rng()*12,.5+rng()*.9,6-i*2.7);s.userData.x=s.position.x;fogs.push(s);W.add(s)}
 return{W,tailor,barber,pole,ptx,lampG,fest,clock,tower,R,hinge,red,triM,inside,rh,sign,fogs,tk}}
// the kottu stall, open to the street; the cook stands behind it at z=-.75
export function stall(scene){const g=new T.Group(),w=5.6;g.add(box(w,.2,4.6,0x6e5a4a,0,0,-1.6),box(w,4.4,.2,0xd8a24e,0,2.2,-3.8),box(.2,4.4,4.4,0xc78f3e,-w/2,2.2,-1.6),box(.2,4.4,4.4,0xc78f3e,w/2,2.2,-1.6),box(w+.3,.25,4.8,0x5b3b2a,0,4.45,-1.6),box(w,.9,.55,0x8c4a2b,0,.55,.35),box(w+.1,.09,.95,0xe2c79a,0,1.05,.3));
 for(let i=0;i<8;i++)g.add(box(.58,.78,.02,i%2?0xf3ead8:0xe3a23c,-2.35+i*.67,.55,.635));
 const plate=M(0x3a3d46,{metalness:.7,roughness:.35});g.add(box(1.7,.1,.8,plate,0,1.14,.28,.02),box(1.5,.06,.3,M(0xff7a2a,{emissive:0xff5a1a,emissiveIntensity:1.4}),0,1.02,.77));
 const n=9;for(let i=0;i<n;i++){const a=box(w/n,.07,1.3,i%2?0xf3ead8:0xe3a23c,-w/2+w/n*(i+.5),3.25,.95);a.rotation.x=.4;g.add(a)}
 const s=panel(5,1.25,signTex('KOTTU','#3a1d12','#ffd27a','කොත්තු  ·  கொத்து'),{lit:1});s.material.emissive=new T.Color(0xffffff);s.material.emissiveMap=s.material.map;s.material.emissiveIntensity=.35;s.position.set(0,4.05,.86);g.add(box(5.2,1.4,.12,0x2a1710,0,4.05,.78),s);
 for(let j=0;j<2;j++){g.add(box(4.6,.08,.4,0x6b4630,0,2.1+j*.75,-3.5));for(let i=0;i<9;i++)g.add((i+j)%3?cyl(.11,.11,.34,[0xd9473a,0xe3a23c,0x3a9148,0xf1ead9][(i*3+j)%4],-2.1+i*.52,2.32+j*.75,-3.5,10):box(.28,.3,.26,[0x8a5a3a,0xb9c4d0][i%2],-2.1+i*.52,2.3+j*.75,-3.5))}
 const b=ball(.13,bulb,0,3.05,-.5);g.add(cyl(.012,.012,1.2,0x111111,0,3.7,-.5),b);const h=halo(0xffc070,3,.35);h.position.copy(b.position);g.add(h);
 for(const x of[-1.7,0,1.7])g.add(cyl(.26,.26,.08,0xc9473f,x,.72,1.5),cyl(.04,.04,.7,0x555a66,x,.36,1.5),cyl(.2,.22,.05,0x555a66,x,.03,1.5));
 // wall calendar for the count of days
 const ct=canvasTex(256,300,()=>{}),cal=panel(.74,.87,ct,{lit:1});cal.position.set(.66,2.3,-.02);cal.material.emissive=new T.Color(0xffffff);cal.material.emissiveMap=ct;cal.material.emissiveIntensity=0;cal.material.color.set(0xb9b4ac);const cb=grp(box(.81,.94,.05,0x3a1d12,.66,2.3,-.06),cal,cyl(.012,.012,1.6,0x111111,.42,3.55,-.05),cyl(.012,.012,1.6,0x111111,.9,3.55,-.05));g.add(cb);
 const day=n=>ct.redraw(x=>{x.fillStyle='#fffaf0';x.fillRect(0,0,256,300);x.fillStyle='#D81836';x.fillRect(0,0,256,84);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font=`800 54px ${F}`;x.fillText('DAY',128,46);x.fillStyle='#16161c';x.font=`800 180px ${F}`;x.fillText(n,128,196)});day(5);
 const pile=[];const cols=[0xf0cf7a,0xe9bd5a,0xf5dc98,0x5aa84a,0xe8792e,0xc9372c,0xf0cf7a,0xe3b04e];for(let i=0;i<70;i++){const m=box(.05+rng()*.1,.035+rng()*.03,.05+rng()*.05,cols[i%8],0,0,0);const a=rng()*6.28,r=Math.sqrt(rng())*.42;m.userData={x:Math.cos(a)*r,z:.28+Math.sin(a)*r*.55,y:1.21+(.42-r)*.5*rng(),r:rng()*6,v:.5+rng(),p:rng()};pile.push(m);g.add(m)}
 const toss=(t,k)=>pile.forEach(m=>{const d=m.userData,u=((t*d.v*1.7+d.p)%1);const j=k*(d.p<.55?4*u*(1-u)*(.25+.55*d.v*.5):0);m.position.set(d.x+Math.sin(t*9+d.r)*.03*k,d.y+j,d.z);m.rotation.set(d.r+t*6*k*d.v,d.r,d.r*.5+t*4*k)});toss(0,0);
 g.position.set(KX,.1,KZ);g.rotation.y=-Math.PI/2;scene.add(g);return{g,day,toss,bulbH:h,cb}}
export function kottuBox(){const g=grp(box(.5,.24,.42,0xf3ead8,0,.12,0,.02),box(.52,.07,.44,0xd81836,0,.07,0,.02));const c=[0xf0cf7a,0xe9bd5a,0x5aa84a,0xe8792e];for(let i=0;i<26;i++){const m=box(.1,.05,.06,c[i%4],-.17+rng()*.34,.26+rng()*.09,-.13+rng()*.26);m.rotation.set(rng()*6,rng()*6,rng()*6);g.add(m)}return g}
// ---- sky
export function sky(scene){const u={top:{value:new T.Color()},mid:{value:new T.Color()},hor:{value:new T.Color()},sun:{value:new T.Color()},dir:{value:new T.Vector3(0,1,0)},sk:{value:0}};
 const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:u,vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;uniform vec3 top,mid,hor,sun,dir;uniform float sk;void main(){vec3 n=normalize(p);float h=max(n.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.22,h));c=mix(c,top,smoothstep(.15,.75,h));float d=max(dot(n,normalize(dir)),0.);c+=sun*(pow(d,7.)*.35+pow(d,420.)*2.5)*sk;gl_FragColor=vec4(c,1.);}'});
 const s=new T.Mesh(new T.SphereGeometry(190,32,20),m);s.userData.ao=false;scene.add(s);
 const pos=[];for(let i=0;i<520;i++){const a=rng()*6.283,y=.08+rng()*.9,r=Math.sqrt(1-Math.min(.98,y*y));pos.push(Math.cos(a)*r*180,y*180,Math.sin(a)*r*180)}const bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute(pos,3));const stars=new T.Points(bg,new T.PointsMaterial({color:0xdfe8ff,size:2.4,sizeAttenuation:false,transparent:true,fog:false,depthWrite:false}));scene.add(stars);
 const moon=new T.Mesh(new T.CircleGeometry(6.5,40),new T.MeshBasicMaterial({color:0xf6f1dc,fog:false}));const mh=halo(0xbcd0ff,46,.4);const mg=grp(moon,mh);mg.position.set(15,52,-130);moon.lookAt(0,-20,130);scene.add(mg);
 const clouds=new T.Group();for(let i=0;i<9;i++){const c=new T.Group();for(let j=0;j<5;j++)c.add(box(5+rng()*6,2+rng()*2,4,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,fog:false}),j*4-8,rng()*2,0));c.position.set(-80+i*20,34+rng()*22,-120-rng()*20);c.traverse(x=>{x.castShadow=x.receiveShadow=false});clouds.add(c)}scene.add(clouds);
 return{u,stars,mg,clouds,s}}
