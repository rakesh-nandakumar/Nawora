// opens the film in headless Chromium
import {createRequire} from 'module';import fs from 'fs';import path from 'path';const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const here=path.dirname(new URL(import.meta.url).pathname),B=path.join(here,'../../public/brand');
const nm=f=>fs.readFileSync(path.join(here,'node_modules/@fontsource',f)).toString('base64');
export async function open(scale=1){
 const sym=fs.readFileSync(B+'/nawora-media-symbol-on-dark.svg','utf8'),stk=fs.readFileSync(B+'/nawora-media-stacked-on-dark.svg','utf8');
 const circles=[...sym.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map(m=>m.slice(1).map(Number));circles.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
 const word=stk.replace(/<g transform="translate\(121[\s\S]*?<\/g>/,'').replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/,'viewBox="-0.8 -100.4 407.97 142.79" width="1400" height="490"');
 const LOGO={circles,tri:[[38.47,37.2],[59.6,48.77],[38.47,60.4]],word:'data:image/svg+xml;base64,'+Buffer.from(word).toString('base64')};
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();
 p.on('console',m=>{const s=m.text();if(!/GPU stall|PCFSoft/.test(s))console.log('[page]',s)});p.on('pageerror',e=>console.log('[err]',e.message));
 await p.setContent(`<style>@font-face{font-family:Montserrat;font-weight:800;src:url(data:font/woff2;base64,${nm('montserrat/files/montserrat-latin-800-normal.woff2')})}@font-face{font-family:"Noto Sans Sinhala";font-weight:800;src:url(data:font/woff2;base64,${nm('noto-sans-sinhala/files/noto-sans-sinhala-sinhala-800-normal.woff2')})}@font-face{font-family:"Noto Sans Tamil";font-weight:800;src:url(data:font/woff2;base64,${nm('noto-sans-tamil/files/noto-sans-tamil-tamil-800-normal.woff2')})}</style>`);
 await p.evaluate(([L,S])=>{window.LOGO=L;window.SCALE=S},[LOGO,scale]);await p.addScriptTag({path:path.join(here,'.build/film.bundle.js')});await p.waitForFunction('window.ready',null,{timeout:60000});return{b,p}}
