# The narrator: speaks every line of script.json, then speeds it up tape-style (pitch and pace rise together).
import json,re,os,numpy as np,soundfile as sf,librosa
from kokoro_onnx import Kokoro
from scipy.signal import resample_poly, butter, sosfilt
here=os.path.dirname(os.path.abspath(__file__)); out=os.path.join(here,'.build/vo')
S=json.load(open(os.path.join(here,'script.json')))
k=Kokoro(os.path.join(here,'.build/model/kokoro-v1.0.onnx'),os.path.join(here,'.build/model/voices-v1.0.bin'))
def phon(t):
    # phonemise around the house words
    pat=r'\b(Nimal|kottu|Nawora)\b'; segs=re.split(pat,t); ph=''
    for s in segs:
        key={'Nimal':'nimal','kottu':'kotu','Nawora':'nawora'}.get(s)
        if key: ph+=' '+S['say'][key]+' '
        elif s.strip():
            p=k.tokenizer.phonemize(s,'en-us').strip(); tail=re.match(r'^[,.?! ]+$',s)
            ph+=(s.strip() if tail else p)
    return re.sub(r'\s+([,.?!])',r'\1',re.sub(r'\s+',' ',ph)).strip()
P=S['pitch']
def speed_up(a):  # tape-style: pitch rises with the speed
    return resample_poly(a,100,int(round(P*100)))
def trim(a,sr):
    nz=np.where(np.abs(a)>0.006)[0]; return a[max(0,nz[0]-int(.015*sr)):nz[-1]+int(.05*sr)]
for i,t,s in S['lines']:
    if os.environ.get('ONLY') and i!=os.environ['ONLY']: continue   # ONLY=h3 python vo.py : one line
    ph=phon(t)
    a,sr=k.create(ph,voice=S['voice'],speed=s,lang='en-us',is_phonemes=True); a=trim(np.asarray(a,np.float32),sr); a=trim(speed_up(a),sr)
    a=a/np.sqrt(np.mean(a**2))*0.1
    sf.write(f'{out}/{i}.wav',a,sr); print(i,'%.2fs'%(len(a)/sr),ph,flush=True)
