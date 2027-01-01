# One clock for picture, captions, voice and music -> tl.json, voice.wav
import json,os,numpy as np,soundfile as sf
here=os.path.dirname(os.path.abspath(__file__));W=json.load(open(here+'/.build/words.json'));SR=24000
BEAT=60/108; E8=BEAT/2
# 'l' a line + the pause after it | 'h' a chant on the beat: scene, eighth notes, length | 'm' a mark | 'p' a pause | 'snap' to the next half beat
SEQ=[('at',.25),('l','a1',.16),('l','a2',.42),('l','a3',.10),
 ('h','far',[0,2,4],6),('l','a4',.50),
 ('l','b1',.14),('l','b2',.10),('l','b3',.55),('l','b4',.55),('l','b5',.14),('l','b6',.45),('l','b7',.20),('l','b8',.50),
 ('l','c1',.22),('l','c2',.40),('l','c3',.30),
 ('h','near',[0,1,2,4,5,6],8),
 ('l','c4',.45),('l','d1',.30),('l','d2',.20),('l','d3',1.15),
 ('m','dark'),('l','e1',.10),('h','dark',[0,1,2],4),('l','e2',.06),('h','dark',[0,1,2,4,5],5),
 ('m','silence'),('p',.55),('l','e3',.45),('l','e4',.60),('l','e5',.20),('snap',2),('m','hit'),('p',.72),('l','f1',.14),
 ('h','montage',[0,1,2,4,5,6,8,9,10,12,13,14],16),
 ('m','day'),('l','g1',.18),('l','g2',.24),('l','g3',.35),('l','g4',.14),('l','g5',.35),
 ('l','h1',.16),('l','h2',.35),('snap',2),('m','card'),('h','end',[0,1,2],4),('p',2.3)]
t=0;L={};H=[];M={};n=0
snap=lambda t,g:np.ceil(t/g-1e-6)*g
for s in SEQ:
    if s[0]=='at':t=s[1]
    elif s[0]=='p':t+=s[1]
    elif s[0]=='m':M[s[1]]=round(t,3)
    elif s[0]=='snap':t=snap(t,BEAT*s[1]/2)
    elif s[0]=='l':
        w=W[s[1]];L[s[1]]={'s':round(t,3),'e':round(t+w['len'],3),'w':[[a,round(t+b,3),round(t+c,3)] for a,b,c in w['words']]};t+=w['len']+s[2]
    else:
        t=snap(t,BEAT);t0=t
        for k in s[2]:H.append({'t':round(t0+k*E8,3),'g':s[1],'k':k,'s':n%6+1});n+=1
        M.setdefault('h_'+s[1]+('2' if 'h_'+s[1] in M else ''),round(t0,3)) ; t=t0+s[3]*E8
dur=round(t,3);N=int(dur*SR)+SR;v=np.zeros(N,np.float32);hs=np.zeros(N,np.float32)
def put(buf,a,t,g=1):
    i=int(t*SR);buf[i:i+len(a)]+=a*g
for i,x in L.items():put(v,sf.read(f'{here}/.build/vo/{i}.wav',dtype='float32')[0],x['s'])
for h in H:
    a=sf.read(f"{here}/.build/vo/huss{h['s']}.wav",dtype='float32')[0];put(hs,a,h['t'])
env=[float(np.sqrt(np.mean((v)[int(f/30*SR):int((f+1)/30*SR)]**2))) for f in range(int(dur*30)+2)]
mx=np.percentile(env,97);env=[round(min(1,e/mx),2) for e in env]
sf.write(here+'/.build/vo/_voice.wav',v,SR)
json.dump({'dur':dur,'beat':BEAT,'L':L,'H':H,'M':M,'env':env},open(here+'/.build/tl.json','w'))
words=sum(len(x['w']) for x in L.values());print('dur',dur,'words',words,'+',len(H),'huss | wps %.2f'%((words+len(H))/dur));print(M)
for i,x in L.items():print(i,x['s'],x['e'],end=' ; ')
