// node render.mjs <part> <parts> <outdir> : one slice of the film, near-lossless
import {open} from './page.mjs';import {spawn} from 'child_process';
const [,,k,n,out]=process.argv;const {b,p}=await open(1);const N=await p.evaluate('window.N'),a=Math.round(N*k/n),z=Math.round(N*(+k+1)/n);
const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','10','-pix_fmt','yuv420p','-threads','1',`${out}/part${k}.mkv`],{stdio:['pipe','inherit','inherit']});
const t0=Date.now();for(let f=a;f<z;f++){const u=await p.evaluate(f=>window.draw(f).toDataURL('image/jpeg',.96),f);if(!ff.stdin.write(Buffer.from(u.split(',')[1],'base64')))await new Promise(r=>ff.stdin.once('drain',r));if((f-a)%25==0)console.log(k,f-a,'/',z-a,((Date.now()-t0)/(f-a+1)/1000).toFixed(2)+'s/f')}
ff.stdin.end();await new Promise(r=>ff.on('close',r));console.log('DONE',k);await b.close();
