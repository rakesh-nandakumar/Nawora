# Word timings for the captions: whisper hears each line, our own script gives the spelling.
import json,re,os,sys,soundfile as sf,numpy as np
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
here=os.path.dirname(os.path.abspath(__file__));S=json.load(open(here+'/script.json'))
m=WhisperModel(here+'/.build/model/whisper',device='cpu',compute_type='int8',cpu_threads=4)
out={}
for i,t,_ in S['lines']:
    a,sr=sf.read(f'{here}/.build/vo/{i}.wav',dtype='float32');L=len(a)/sr
    seg,_=m.transcribe(resample_poly(a,2,3),word_timestamps=True,beam_size=2,initial_prompt='Nimal. kottu. Nawora Media.')
    W=[w for s in seg for w in s.words]; words=re.findall(r"[\w']+[.,?!]*",t)
    nrm=lambda q:re.sub(r'\W','',q).lower().replace('taylor','tailor').replace('7','seven').replace('6','six').replace('5','five').replace('10','ten')
    if [nrm(x.word) for x in W[:len(words)]]==[nrm(x) for x in words]: tm=[[w,round(max(0,x.start),2),round(min(L,x.end),2)] for w,x in zip(words,W)];ok=''
    else:
        c=np.cumsum([0]+[len(re.sub(r'\W','',w))+1.5+(2 if w[-1] in '.,?' else 0) for w in words]);c=c/c[-1]*L
        tm=[[w,round(c[n],2),round(c[n+1],2)] for n,w in enumerate(words)];ok='~'
    out[i]={'len':round(L,3),'words':tm}; print(i,ok,'|',''.join(w.word for w in W),flush=True)
json.dump(out,open(here+'/.build/words.json','w'),indent=0)
