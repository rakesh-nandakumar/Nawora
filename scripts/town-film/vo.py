# The narrator. Each paragraph of script.json is spoken in ONE go and cut into lines only at its real silences: a short line spoken alone
# ("Gone.") comes out strained. Then it is sped up tape-style, so pitch and pace rise together. Writes .build/vo/<line>.wav and word times.
#   vo.py            speak script.json, each line at its own take ("takes": how fast the paragraph was read; default "speed")
#   vo.py audition   speak every paragraph at several paces, for choosing takes -> .build/vo/take/<line>_<pace>.wav
import json,re,os,sys,difflib,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
from faster_whisper import WhisperModel
from scipy.signal import resample_poly
here=os.path.dirname(os.path.abspath(__file__));V=here+'/.build/vo/';S=json.load(open(here+'/script.json'));SR=24000
k=Kokoro(here+'/.build/model/kokoro-v1.0.onnx',here+'/.build/model/voices-v1.0.bin');m=WhisperModel(here+'/.build/model/whisper',device='cpu',compute_type='int8',cpu_threads=2)
LEAD='This is the story.'   # spoken first and thrown away: the model swallows the first sound of every take
norm=lambda q:re.sub(r"[^\w']",'',q).lower()
def phon(t):   # the house pronunciations ("say"), everything else by the book
    for w in S['say']:t=t.replace(w,f'\0{w}\0')
    return re.sub(r'\s+([,.?!:])',r'\1',' '.join(S['say'].get(q) or k.tokenizer.phonemize(q,'en-us').strip() for q in t.split('\0') if q.strip()))
def speak(lines,pace,pitch):
    a,_=k.create(phon(LEAD+' '+' '.join(t for _,t in lines)),voice=S['voice'],speed=pace,lang='en-us',is_phonemes=True,trim=False)
    a=resample_poly(np.asarray(a,np.float32),100,int(round(pitch*100)));words=[w for g in m.transcribe(resample_poly(a,2,3),word_timestamps=True,beam_size=3,initial_prompt=LEAD+' '+' '.join(t for _,t in lines),condition_on_previous_text=False)[0] for w in g.words]
    want=[norm(w) for w in LEAD.split()]+[norm(w) for _,t in lines for w in t.split()];heard=[norm(w.word) for w in words];at=[None]*len(want)   # line up what was heard with what was written
    for x,y,n in difflib.SequenceMatcher(None,want,heard,False).get_matching_blocks():
        for q in range(n):at[x+q]=(words[y+q].start,words[y+q].end)
    NL=len(LEAD.split());bad=[want[n] for n,x in enumerate(at) if x is None and n>=NL]
    if len(bad)>2:raise SystemExit(f'misheard at pace {pace}: {bad}')
    at[0]=at[0] or (0,.3)
    for n in range(1,len(at)):
        if at[n] is None:nx=next((x for x in at[n+1:] if x),(len(a)/SR,0));at[n]=(at[n-1][1],nx[0])
    e=np.sqrt(np.convolve(a**2,np.ones(240)/240,'same'));quiet=e<.035*np.percentile(e,95);cut=[0]
    def silence(x,y):   # middle of the longest quiet stretch between two words
        i,j=int(max(0,x)*SR),int(y*SR);best=(0,i);s=None
        for n in range(i,j+1):
            if n<j and quiet[n]:s=n if s is None else s
            elif s is not None:best=max(best,(n-s,s));s=None
        return best
    out={};n=NL;edge=[]
    for i,t in lines:q=t.split();g=at[n:n+len(q)];p=at[n-1];edge.append((i,q,g,silence((p[0]+p[1])/2,g[0][1]+.1)));n+=len(q)
    for x,(i,q,g,L) in enumerate(edge):
        s=L[1]+max(L[0]//2,L[0]-int(.04*SR));R=edge[x+1][3] if x+1<len(edge) else (0,len(a));z=R[1]+min(R[0]//2,int(.06*SR))
        if x+1==len(edge):
            z=int(g[-1][0]*SR)+int(.1*SR);r=0
            while x+1==len(edge) and z<len(a)-1 and r<.07*SR:r=r+1 if quiet[z] else 0;z+=1   # follow the last word until it has really ended
        y=a[max(0,s):z].copy();f=int(.006*SR);y[:f]*=np.linspace(0,1,f);y[-3*f:]*=np.linspace(1,0,3*f);y*=.1/np.sqrt(np.mean(y**2));o=s/SR;D=len(y)/SR
        out[i]=(y,[[w,round(float(np.clip(p[0]-o,0,D)),2),round(float(np.clip(p[1]-o,0,D)),2)] for w,p in zip(q,g)],L[0]/SR,bad)
    return out
if __name__=='__main__':
    os.makedirs(V+'take',exist_ok=True);P=S['paragraphs'];T=S.get('takes',{})
    if sys.argv[1:2]==['audition']:
        for p in P[int(sys.argv[2])::int(sys.argv[3])] if len(sys.argv)>3 else P:
            for pace in(.78,.82,.86,.9,.94):
                try:r=speak(p,pace,S['pitch'])
                except SystemExit as x:print(x);continue
                for i,(y,w,gap,bad) in r.items():sf.write(f'{V}take/{i}_{pace}.wav',y,SR);print(i,pace,'%.2fs gap %.2f'%(len(y)/SR,gap),bad or '',flush=True)
    else:
        W={}
        for p in P:
            need={T.get(i,S['speed']) for i,_ in p};R={c:speak(p,c,S['pitch']) for c in sorted(need)}
            for i,_ in p:y,w,_g,_b=R[T.get(i,S['speed'])][i];sf.write(f'{V}{i}.wav',y,SR);W[i]={'len':round(len(y)/SR,3),'words':w};print(i,'%.2fs'%(len(y)/SR),' '.join(f'{a}@{b}' for a,b,_ in w),flush=True)
        for i,(y,w,_g,_b) in speak(S['deep'],S['deep_speed'],S['deep_pitch']).items():sf.write(f'{V}{i}.wav',y,SR);W[i]={'len':round(len(y)/SR,3),'words':w};print(i,'%.2fs'%(len(y)/SR),w)
        json.dump(W,open(here+'/.build/words.json','w'))
