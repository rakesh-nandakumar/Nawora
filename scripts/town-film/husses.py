# The chant. Five in a row are spoken as ONE phrase (the model swallows the first H of any phrase), then cut only at the quietest
# point between an S and the next H, so every take keeps its whole breath and its whole S. huss.json = where the vowel is in each.
import json,os,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfilt
from kokoro_onnx import Kokoro
here=os.path.dirname(os.path.abspath(__file__));V=here+'/.build/vo/'
S=json.load(open(here+'/script.json'));k=Kokoro(here+'/.build/model/kokoro-v1.0.onnx',here+'/.build/model/voices-v1.0.bin');SR=24000;ms=lambda x:int(x*SR/1000)
def env(a,w=10):return np.sqrt(np.convolve(a**2,np.ones(ms(w))/ms(w),'same'))
def split(a):
    lo=env(sosfilt(butter(4,[120,1100],'band',fs=SR,output='sos'),a),12);t=lo>.25*lo.max();on=[]
    for i in range(1,len(a)):
        if t[i] and not t[i-1] and (not on or i-on[-1]>ms(150)):on.append(i)
    e=env(a,14);S=[]
    hi=env(sosfilt(butter(4,4200,'high',fs=SR,output='sos'),a),14)
    for n,o in enumerate(on):
        nx=on[n+1] if n+1<len(on) else len(a)
        s=o+ms(60)+int(np.argmax(hi[o+ms(60):max(o+ms(70),nx-ms(50))]))          # S peak
        S.append((o,s,nx))
    cut=[]
    for (o,s,nx) in S: cut.append(s+int(np.argmin(e[s:max(s+1,nx-ms(25))])))          # quietest point between S and the next H
    return [(a[cut[i-1]:cut[i]],S[i][0]-cut[i-1]) for i in range(1,len(S))]
pre={}
a,_=k.create(', '.join(['hˈʌs']*5)+'!',voice=S['voice'],speed=.72,lang='en-us',is_phonemes=True,trim=False)
for n,(y,o) in enumerate(split(resample_poly(np.asarray(a,np.float32),100,int(round(S['pitch']*100))))[:3]):
    f=ms(8);y=y.copy();y[:f]*=np.linspace(0,1,f);y[-f:]*=np.linspace(1,0,f);y*=.1/np.sqrt((y**2).mean())
    for j in(n+1,n+4):sf.write(f'{V}huss{j}.wav',y,SR);pre[j]=o/SR
json.dump(pre,open(V+'huss.json','w'));print(pre)
