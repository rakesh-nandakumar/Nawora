// node cover.mjs <out.png> : the cover picture for the feed (one caption-free frame plus a title). NOCAP hides the spoken captions.
import {open} from './page.mjs';import fs from 'fs';
const AT=33.5,TITLE=[['in this town,'],['nobody opens'],['the ',['red door']]];
const {b,p}=await open(1);
const u=await p.evaluate(([at,rows])=>{window.NOCAP=1;const k=document.createElement('canvas');k.width=1080;k.height=1920;const x=k.getContext('2d');x.drawImage(window.draw(Math.round(at*30)),0,0,1080,1920);
 x.font='800 104px Montserrat';x.lineJoin='round';x.textBaseline='alphabetic';
 for(const pass of['stroke','fill'])rows.forEach((r,i)=>{const s=r.map(q=>Array.isArray(q)?q[0]:q);let w=540-s.reduce((a,q)=>a+x.measureText(q).width,0)/2;const y=420+i*116;
  s.forEach((q,j)=>{if(pass=='stroke'){x.lineWidth=24;x.strokeStyle='#05060f';x.strokeText(q,w,y)}else{x.fillStyle=Array.isArray(r[j])?'#ff4560':'#fff';x.fillText(q,w,y)}w+=x.measureText(q).width})});
 return k.toDataURL('image/png')},[AT,TITLE]);
fs.writeFileSync(process.argv[2],Buffer.from(u.split(',')[1],'base64'));await b.close();
