# Original score + sound effects, built on the film's own clock (108 BPM). Nothing sampled from the meme.
#   score.py music | sfx | mix
import json,os,sys,subprocess,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,fftconvolve,resample_poly
here=os.path.dirname(os.path.abspath(__file__));TL=json.load(open(here+'/.build/tl.json'));SR=44100
B=TL['beat'];E=B/2;BAR=4*B;L=TL['L'];M=TL['M'];H=TL['H'];D=TL['dur'];N=int((D+.5)*SR);R=np.random.default_rng(3);V=here+'/.build/vo/'
T=lambda d:np.arange(int(d*SR))/SR
def bp(x,lo,hi,o=2):return sosfilt(butter(o,[lo,hi],'band',fs=SR,output='sos'),x)
def lp(x,f,o=2):return sosfilt(butter(o,f,'low',fs=SR,output='sos'),x)
def hp(x,f,o=2):return sosfilt(butter(o,f,'high',fs=SR,output='sos'),x)
def add(buf,x,t,g=1,pan=0):
    i=int(t*SR);
    if i<0:x=x[-i:];i=0
    x=x[:max(0,N-i)]
    if x.ndim==1:x=np.stack([x*np.cos((pan+1)*np.pi/4)*1.414,x*np.sin((pan+1)*np.pi/4)*1.414],1)
    buf[i:i+len(x)]+=x*g
def verb(x,sec=2.2,wet=.3,lo=250,hi=6000,seed=5):
    r=np.random.default_rng(seed);n=int(sec*SR);e=np.exp(-np.arange(n)/SR*6.9/sec);out=[]
    for c in range(2):
        ir=bp(r.standard_normal(n),lo,hi)*e;ir/=np.sqrt((ir**2).sum());out.append(fftconvolve(x[:,c],ir)[:len(x)])
    return x+wet*np.stack(out,1)
def fl(notes,prog,name,gain=.6):  # notes: (t,dur,midi,vel) through the FluidR3 soundfont
    import mido;mid=mido.MidiFile(ticks_per_beat=960);tr=mido.MidiTrack();mid.tracks.append(tr);tr.append(mido.MetaMessage('set_tempo',tempo=500000));tr.append(mido.Message('program_change',program=prog))
    ev=[]
    for t,d,n,v in notes:ev+= [(t,1,n,v),(t+d,0,n,0)]
    ev.sort();p=0
    for t,on,n,v in ev:
        k=int(round(t*1920));tr.append(mido.Message('note_on' if on else 'note_off',note=int(n),velocity=int(v),time=max(0,k-p)));p=max(p,k)
    f=f'{V}_{name}';mid.save(f+'.mid');subprocess.run(['fluidsynth','-ni','-q','-g',str(gain),'-r',str(SR),'-R','0','-C','0','-F',f+'.wav','/usr/share/sounds/sf2/FluidR3_GM.sf2',f+'.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    x,_=sf.read(f+'.wav');y=np.zeros((N,2));m=min(N,len(x));y[:m]=x[:m];return y
def kick(g=1):t=T(.34);return np.tanh(np.sin(2*np.pi*(46*t+62*(1-np.exp(-t*34))/34*3.1))*np.exp(-t*9)*2.2)*.8*g
def clap():t=T(.2);x=bp(R.standard_normal(len(t)),900,5200);e=sum(np.exp(-np.maximum(0,t-d)*(70 if d<.02 else 22))*(t>=d) for d in(0,.011,.022));return x*e*.5
def hat(d=.05):t=T(d+.05);return hp(R.standard_normal(len(t)),7500)*np.exp(-t/d*3)*.3
def b808(n,d,g=1):t=T(d);f=440*2**((n-69)/12);return np.tanh(np.sin(2*np.pi*(f*t+f*.9*(1-np.exp(-t*40))/40))*2.1)*np.exp(-t*1.6)*np.minimum(1,(d-t)*40)*.5*g
def cow(n,d=.16):t=T(d);f=440*2**((n-69)/12);return lp(bp(np.sign(np.sin(2*np.pi*f*t))+np.sign(np.sin(2*np.pi*f*1.504*t)),500,6500),5200)*np.exp(-t*15)*.2
CH=[[57,60,64],[53,57,60],[50,53,57],[52,56,59]]  # Am F Dm E : uneasy, unresolved
MJ=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]]  # Am F C G  : the town wakes up
def music():
    st=np.zeros((N,2));sil=M['silence'];day=M['ding'];rev=M['h_studio'];mon=M['h_montage'];hit=M['hit'];bars=int(D/BAR)+1
    box=[];pad=[];pz=[];bs=[];cel=[];strn=[];br=[]
    pat=[0,2,1,2,0,2,1,3]
    drums=np.zeros((N,2));arp=np.zeros((N,2))
    nb=int(D/B)
    def chord(t):
        k=int(t/BAR);return (MJ if t>=day-.1 and t<L['h1']['s']-.2 else CH)[k%4]
    for e in range(int(D/E)):
        t=e*E;c=chord(t);k=pat[e%8];n=(c+[c[0]+12])[k]+12
        if t>=sil-.02 and t<day:continue
        if t<rev-.9 or (L['h1']['s']-.3<=t<hit-.4):   # music box and plucked strings: the quiet loop
            box.append((t,.6,n+12,50+14*(e%4==0)-6*(e%2)))
            if e%4==0:pz.append((t,.3,c[0]-12,58))
            if e%8==6:pz.append((t,.3,c[2]-12,44))
        elif rev-.05<=t<M['silence']-3.7:               # inside: the beat
            q=e%8;add(drums,hat(),t,.55 if q%2 else .8,.25)
            if q in(0,3,6):add(drums,kick(),t)
            if q in(2,6):add(drums,clap(),t,.9)
            if q in(3,7):add(drums,hat(.03),t+E/2,.5,-.3)
            if q in(0,3,6):add(drums,b808(c[0]-24,E*(3 if q<6 else 2)),t,.85)
            if t>=mon-.05 or q in(0,2,3,5,6):add(arp,cow([c[0]+12,c[2]+12,c[1]+24,c[0]+24,c[2]+12,c[1]+24,c[0]+24,c[1]+12][q]),t,.8 if t>=mon else .5,.2*(-1)**e)
        elif day+.3<=t<L['h1']['s']-.3:                 # day seven: light and bouncy
            q=e%8
            if t>=L['g2']['s']-.05 and not(L['g8']['s']-.1<=t<L['g8']['e']):
                add(drums,hat(),t,.35,.25)
                if q in(0,4):add(drums,kick(.75),t,.8)
                if q in(2,6):add(drums,clap(),t,.55)
            cel.append((t,.4,n+12,62 if e%2==0 else 50));
            if q in(0,3,4,7):pz.append((t,.25,c[0]-12 if q in(0,4) else c[1],70))
            if q%2:pz.append((t,.2,c[1]+12,48));pz.append((t,.2,c[2]+12,48))
    for b in range(bars):
        t=b*BAR;c=chord(t+.01)
        if t<rev-BAR or L['h1']['s']-1<=t<hit-.3:
            d=min(BAR*1.02,(rev-.7-t) if t<rev else hit-.35-t)
            for n in(c[0]-12,c[2]-12,c[1]):pad.append((t,d,n,50))
            bs.append((t,d,c[0]-24,58))
        elif day<=t<L['h1']['s']-.5:
            for n in c:strn.append((t,min(BAR,L['h1']['s']-.3-t),n+12,46))
    f=L['f1']['s']-.3
    for n in(45,52,57,60,64):strn.append((f,sil-f-.02,n+12,52))         # sunrise swell, cut dead at the silence
    for i,n in enumerate((57,64,69,72,76)):cel.append((f+i*E,1.2,n+12,58))
    for n in(41,48,53,57,60,65,69):br.append((hit,1.9,n,92));strn.append((hit,2.1,n+12,84))  # the sign lights: F, then home to A major
    h2=hit+2.25
    for n in(45,52,57,61,64,69,73):br.append((h2,2.6,n,84));strn.append((h2,D-h2-.3,n+12,80))
    for i,n in enumerate((69,73,76,81,85,88)):cel.append((h2+i*E/2,1.6,n+12,80))
    x=verb(fl(box,10,'box'),2.6,.5)*.95+verb(fl(pz,45,'pz'),1.4,.25)*.9+verb(fl(pad,91,'pad'),3,.5)*.34+fl(bs,43,'bs')*.5+verb(fl(cel,8,'cel'),1.8,.35)*.75+verb(fl(strn,48,'str'),2.4,.4)*.6+verb(fl(br,61,'br'),2.2,.35)*.55
    t=np.arange(N)/SR;dr=(np.sin(2*np.pi*55*t)+.5*np.sin(2*np.pi*82.5*t+np.sin(2*np.pi*.11*t)*2))*(.55+.45*np.sin(2*np.pi*.17*t))*.05;dg=np.interp(t,[0,.6,rev-1.2,rev-.9,L['h1']['s']-.6,L['h1']['s'],hit-.5,hit-.3],[.4,1,1.5,0,0,1,1.3,0]);x+=(dr*dg)[:,None]
    x+=drums*.62+verb(arp,1.2,.25)*.8
    add(x,kick(1.2),hit,1.1);add(x,b808(29,1.9,1.1),hit,.9);add(x,b808(33,2.2),h2,.8)
    r=int(.012*SR);i,j=int(sil*SR),int(day*SR);x[i:j]*=0;x[i-r:i]*=np.linspace(1,0,r)[:,None]
    x[int((D-.9)*SR):]*=np.linspace(1,0,N-int((D-.9)*SR))[:,None]**1.5
    sf.write(V+'_music.wav',x,SR,subtype='FLOAT');print('music peak %.2f'%abs(x).max())
def bell(f=196,d=4.5,g=1):
    t=T(d);return sum(a*np.sin(2*np.pi*f*r*t+p)*np.exp(-t*k) for r,a,k,p in((.5,.5,.55,0),(1,.8,.8,1),(1.19,.55,1.1,2),(1.5,.3,1.4,0),(2,.55,1.7,1),(2.74,.3,2.6,0),(3.76,.18,3.6,2),(5.4,.1,6,0)))*np.minimum(1,t*400)*.22*g
def clank(p=1,g=1):
    t=T(.22);x=sum(a*np.sin(2*np.pi*f*p*t)*np.exp(-t*k) for f,a,k in((1320,.5,26),(2290,.45,30),(3470,.35,38),(5120,.25,48),(6890,.15,60)));return(x+bp(R.standard_normal(len(t)),2200,8000)*np.exp(-t*90)*.8)*.28*g
def step(g=1):t=T(.13);return(lp(R.standard_normal(len(t)),900)*np.exp(-t*42)*1.3+np.sin(2*np.pi*88*t)*np.exp(-t*38)*.5+bp(R.standard_normal(len(t)),1800,4200)*np.exp(-t*85)*.18)*.5*g
def whoosh(d=.5,lo=300,hi=4000,rev=False):t=T(d);x=R.standard_normal(len(t));y=np.zeros(len(t));k=24
def sweep(d,f0,f1,g=1):
    t=T(d);x=R.standard_normal(len(t));o=np.zeros(len(t));n=len(t);h=1024;w=np.hanning(h*2)
    for i in range(0,n-h*2,h):
        f=f0*(f1/f0)**(i/n);o[i:i+h*2]+=bp(x[i:i+h*2],f*.7,min(f*1.5,20000))*w
    return o*np.sin(np.pi*np.clip(t/d,0,1))**.8*g
def dissolve(d=1.0):
    o=np.zeros(int((d+.6)*SR));
    for i in range(46):
        a=R.random()**.8*d;f=R.choice([1760,2093,2349,2637,3136,3520,4186])*(1+a*.25);t=T(.12);s=np.sin(2*np.pi*f*t)*np.exp(-t*38)*.1;k=int(a*SR);o[k:k+len(s)]+=s
    w=sweep(d+.3,500,6500,.35);o[:len(w)]+=w;return o
def ding(f=1568):t=T(1.1);return sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*k) for r,a,k in((1,.6,4),(2.76,.25,8),(5.4,.1,16)))*.32
def pop(f=900):t=T(.09);return np.sin(2*np.pi*(f*t+f*1.1*t*t*6))*np.exp(-t*38)*.3
def snap():t=T(.09);return hp(R.standard_normal(len(t)),2500)*(np.exp(-t*130)+.5*np.exp(-np.maximum(0,t-.035)*150)*(t>.035))*.4
def creak(d=1.0):
    t=T(d);f=70+55*np.sin(t*3.1)+30*t/d;ph=np.cumsum(f)/SR;x=(ph%1<.07).astype(float)-.07;y=bp(x,380,900)*1.4+bp(x,1100,2100)*.9;return y*np.sin(np.pi*t/d)**.6*.9
def sfx():
    x=np.zeros((N,2));far=np.zeros((N,2));wt=lambda i,n:L[i]['w'][n][1]
    t=np.arange(N)/SR;day=M['ding'];wind=bp(R.standard_normal(N),180,620)*(.5+.3*np.sin(t*.8)+.2*np.sin(t*1.9+1))
    nt=np.interp(t,[0,.5,M['h_studio']-.6,M['h_studio'],L['h1']['s']-.3,L['h1']['s'],M['hit'],M['hit']+.5],[1,1,1,0,0,1,1,0]);x+=(wind*nt*.05)[:,None]
    cr=np.zeros(N)
    for k in np.arange(0,D,.62):
        for j in range(4):
            s=T(.03);i=int((k+j*.045)*SR);y=np.sin(2*np.pi*4300*s)*np.sin(np.pi*s/.03)*.02
            if i+len(y)<N:cr[i:i+len(y)]+=y
    cr*=np.interp(t,[0,M['h_studio']-.6,M['h_studio']-.5,L['h1']['s']-.2,L['h1']['s'],M['hit']-.2,M['hit']],[1,1,0,0,1,1,0]);cr+=cr*((t>L['c2']['s'])&(t<L['c3']['s']))*2.2;x+=np.stack([cr*.5,cr],1)
    add(far,bell(),0,.34);add(far,bell(),wt('a3',3)+.1,.5)
    def walk(a,b,g=.55):
        k=int(np.ceil(a/B));
        while k*B<b:add(x,step(),k*B,g*(1 if k%2 else .85),.12*(-1)**k);k+=1
    walk(L['a3']['s']-.1,wt('a3',3)-.1);walk(L['d1']['s']-.1,L['d2']['s']-.1,.75);walk(L['h1']['s']-.1,L['h2']['s']-.1,.7);walk(L['c4']['s'],L['c4']['e']+.3,.3);walk(0.,wt('a1',7),.22)
    add(x,dissolve(1.2),L['a2']['s']+.2,1);add(x,dissolve(.7),L['b3']['s']-.05,1);add(x,dissolve(.7),L['b5']['s']-.03,1)
    for k in range(5):add(x,snap(),L['b4']['s']+.12+k*.15,.35,-.3)
    for n in(2,3,5):
        c=wt('b7',n);add(x,snap(),c,1.1);add(x,ding(2093),c+.06,.22);add(x,pop(700+n*90),c+.12,.5,.3)
    a=wt('c1',1);k=int(np.ceil(a/E))
    while k*E<L['c1']['e']+.15:add(x,clank([1,1.12][k%2]),k*E,.5,.2*(-1)**k);k+=1
    add(x,pop(300),L['c3']['s'],.7);add(x,pop(330),L['c4']['s'],.7);add(x,pop(390),L['f1']['s'],.6)
    add(x,dissolve(1.3),L['c5']['s']+.35,.45)
    for q in H:
        if q['g'] in('near','far'):
            s=T(.5);add(far,np.sin(2*np.pi*(50*s+12*(1-np.exp(-s*20))/20*6))*np.exp(-s*8)*.6,q['t'],.8 if q['g']=='near' else .5)   # the door breathes
    add(x,creak(1.05),L['d3']['s']+.35,.9,.1);add(x,sweep(1.5,200,7000,.9),M['h_studio']-1.45,.7);add(x,kick(),M['h_studio'],.6)
    for k in range(16):add(x,clank([1,1.19,1.06,1.33][k%4],1),M['h_montage']+k*E,.62 if k<2 or k>13 else .34,.25*(-1)**k)
    for k in range(1,9):add(x,pop(620+k*70),M['h_montage']+3*B+k*.065,.45,.3*(-1)**k)
    for k in range(7):add(x,ding([1568,1760,2093][k%3]),M['h_montage']+4*B+k*.08,.16,.5*(-1)**k)
    add(x,sweep(B,300,5000,.7),M['h_montage']+15*E,.45)
    i=T(M['ding']-M['silence']);add(x,bp(R.standard_normal(len(i)),200,500)*.006,M['silence'])   # the silence: almost nothing
    for k in range(2):s=T(.16);add(x,np.sin(2*np.pi*52*s)*np.exp(-s*20)*.7,M['silence']+.38+k*.19,.55)   # one heartbeat
    add(x,ding(1318),day,1.1);add(x,ding(1661),day+.13,.9);add(x,pop(500),day+.18,.5)
    def murmur(a,b,g):
        n=int((b-a)*SR);y=np.zeros(n)
        for v in range(14):
            f=R.uniform(110,240);s=np.arange(n)/SR;car=np.sign(np.sin(2*np.pi*f*s+np.sin(s*R.uniform(2,6))*1.5));am=np.clip(np.sin(s*R.uniform(8,16)+R.random()*6)+np.sin(s*R.uniform(3,7)),0,2);y+=bp(car*am,300+80*v,900+150*v)*.05
        y*=np.minimum(1,np.minimum(np.arange(n),n-np.arange(n))/(.25*SR));add(x,y,a,g)
    murmur(L['g2']['s'],L['g5']['s'],.55);murmur(L['g3']['s']-.1,L['g5']['s'],.6);murmur(L['g5']['s'],L['g7']['s'],.22)
    k=int(np.ceil(L['g2']['s']/E))
    while k*E<L['g4']['s']:add(x,clank([1,1.12][k%2]),k*E,.22,.3);k+=1
    for n in(1,3,4):add(x,dissolve(.35)[::-1],wt('g5',n)-.35,.6);add(x,pop(560+n*60),wt('g5',n)+.3,.9)
    for k in range(3):s=T(.05);add(x,hp(np.sign(np.sin(2*np.pi*100*s))*R.standard_normal(len(s)),1500)*.12,M['hit']-.33+k*.1,.8)
    for k in range(9):add(x,pop(700+k*80),M['hit']+k*.047,.4)
    add(x,ding(1318),M['hit']+.43,.5);murmur(M['hit']+.4,L['h4']['s']-.2,.5)
    c=L['h4']['s']-.28;add(x,sweep(.6,700,6000,.9),c-.1,.5)
    for k in range(12):add(x,pop(900+k*60),c+.12+k*.025,.16,.4*(-1)**k)
    add(x,pop(420),c+.5,1);add(x,pop(620),M['h_end'],.5)
    x+=verb(far,4.2,.75,120,3500);sf.write(V+'_sfx.wav',x,SR,subtype='FLOAT');print('sfx peak %.2f'%abs(x).max())
HP={int(a):b for a,b in json.load(open(f"{V}huss.json")).items()}
def huss(h,r=1.0):   # the chant (film/husses.py); HP = seconds before its vowel, so the vowel lands on the beat; r = pitch of a second worker
    a,_=sf.read(f"{V}huss{h['s']}.wav");n=int(len(a)*147/80/r);y=hp(np.interp(np.linspace(0,len(a)-1,n),np.arange(len(a)),a),110);o=HP[h['s']]/r
    y=(y+hp(y,3800)*.8)*np.interp(np.arange(n)/SR,[0,o-.012,o+.012],[1.7,1.7,1]);return np.tanh(y*1.3)*.75,o   # lift breath and hiss
def mix(stems=False):
    import pyloudnorm as pyl;from pedalboard import Pedalboard,Compressor,HighpassFilter,PeakFilter,HighShelfFilter,Limiter
    v,_=sf.read(V+'_voice.wav',dtype='float32');v=resample_poly(v,147,80).astype(np.float32);v=np.pad(v,(0,max(0,N-len(v))))[:N]
    v=Pedalboard([HighpassFilter(95),PeakFilter(260,-2.0,.9),PeakFilter(3200,3.0,.8),HighShelfFilter(8500,2.0),Compressor(-22,3.2,3,90)])(v,SR)
    meter=pyl.Meter(SR);v=v*10**((-15.5-meter.integrated_loudness(v))/20);voc=np.stack([v,v],1).astype(float);sp=np.zeros((N,2));sp[:,0]=sp[:,1]=v;voc=verb(voc,1.1,.05)
    hs=np.zeros((N,2));hf=np.zeros((N,2));G={'far':1.25,'near':1.7,'studio':2.3,'montage':2.3,'end':2.1}
    for h in H:
        y,o=huss(h);add(hf if h['g'] in('far','near') else hs,y,h['t']-o,G[h['g']],.0)
        if h['g'] in('studio','montage'):
            for r,pan in((1.07,.6),(.94,-.6)):y,o=huss(h,r);add(hs,y,h['t']-o+.004,G[h['g']]*.38,pan)   # three workers, consonants together
    far=np.stack([lp(hf[:,c],3400) for c in(0,1)],1);hf=verb(far*.95,2.6,.38,250,3600);hs=verb(hs,.8,.07)
    m,_=sf.read(V+'_music.wav');s,_=sf.read(V+'_sfx.wav');m=m/np.sqrt((m[int(38*SR):int(50*SR)]**2).mean())*.11
    e=np.abs(v);k=int(.16*SR);e=np.sqrt(fftconvolve(e**2,np.ones(k)/k,'same').clip(0));duck=1-.55*np.clip(e/.09,0,1);duck=lp(duck,6)
    c=np.zeros(N)
    for h in H:i=int((h['t']-.07)*SR);c[i:i+int(.27*SR)]=1
    c=np.clip(fftconvolve(c,np.hanning(int(.05*SR))/np.hanning(int(.05*SR)).sum(),'same'),0,1)[:,None];m=m*(1-.62*c);s=s*(1-.68*c)   # the bed steps back for every huss
    if stems:return dict(hf=hf,hs=hs,m=m*1.35,s=s*.8)
    out=voc+hf*1.0+hs*.95+m*duck[:,None]*1.35+s*.8*(1-.3*np.clip(e/.09,0,1))[:,None]
    out=out*10**((-14.5-meter.integrated_loudness(out))/20);out=Pedalboard([Compressor(-12,2,8,140),Limiter(-1.6,90)])(out.astype(np.float32).T,SR).T
    g=-14-meter.integrated_loudness(out);out=out*10**(min(g,0)/20);print('LUFS %.1f peak %.2f dBFS'%(meter.integrated_loudness(out),20*np.log10(abs(out).max())))
    q=lambda a,b,x:20*np.log10(np.sqrt((x[int(a*SR):int(b*SR)]**2).mean())+1e-9)
    for n in('a1','c1','d1','e1','g3','h3'):print(n,'voice %.1f  bed %.1f dB'%(q(L[n]['s'],L[n]['e'],voc),q(L[n]['s'],L[n]['e'],out*0+m*duck[:,None]+s*.8)))
    sf.write(V+'_mix.wav',out[:int(D*SR)],SR,subtype='PCM_24')
{'music':music,'sfx':sfx,'mix':mix}[sys.argv[1]]()
