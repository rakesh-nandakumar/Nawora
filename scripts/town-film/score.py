# Original score + sound effects, built on the film's own clock (108 BPM). Nothing sampled from the meme.
#   score.py music | sfx | mix
import json,os,sys,subprocess,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,fftconvolve,resample_poly
from scipy.ndimage import maximum_filter1d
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
MJ=[[48,52,55],[55,59,62],[57,60,64],[53,57,60]]  # C G Am F  : everybody can see everybody
def music():
    dk=M['dark'];sil=M['silence'];hit=M['hit'];mon=M['h_montage'];day=M['day'];card=M['card'];bar=lambda t:int(round(t/B))//4
    box=[];pad=[];pz=[];bs=[];cel=[];strn=[];br=[];trem=[];pat=[0,2,1,2,0,2,1,3];drums=np.zeros((N,2));arp=np.zeros((N,2));cut=L['d3']['s']-.1
    def chord(t):
        k=int((t+.01)/BAR)
        return CH[k%4] if t<hit-.01 else [MJ[3],MJ[2],MJ[1]][k-bar(hit)] if t<day-.01 else MJ[(k-bar(day))%4]
    hole=lambda t:L['b5']['s']-.25<=t<L['b6']['e']+.1 or L['c3']['s']-.3<=t<M['h_near']     # the loop drops out and leaves you alone with it
    for e in range(int(D/E)):
        t=e*E;c=chord(t);q=e%8;n=(c+[c[0]+12])[pat[q]]+12
        if t<cut and not hole(t):                         # the quiet loop: music box and plucked strings
            box.append((t,.6,n+12,50+14*(e%4==0)-6*(e%2)))
            if q%4==0:pz.append((t,.3,c[0]-12,58))
            if q==6:pz.append((t,.3,c[2]-12,44))
        if L['c4']['s']<=t<cut and q%2==0:pz.append((t,.2,c[0]-12,50+q*3))                  # his turn: a pulse underneath
        if hit-.01<=t<day-.01:                            # the lights are on: the beat
            add(drums,hat(),t,.55 if q%2 else .8,.25)
            if q in(0,3,6):add(drums,kick(),t);add(drums,b808(c[0]-24,E*(3 if q<6 else 2)),t,.5)
            if q in(2,6):add(drums,clap(),t,.9)
            if q in(3,7):add(drums,hat(.03),t+E/2,.5,-.3)
            if t>=mon-.01:add(arp,cow([c[0]+12,c[2]+12,c[1]+24,c[0]+24,c[2]+12,c[1]+24,c[0]+24,c[1]+12][q]),t,.7,.2*(-1)**e)
            cel.append((t,.4,n+12,60))
        elif day-.01<=t<card-.01:                         # light and bouncy, all the way home
            if not L['g4']['s']-.1<=t<L['g5']['e']:
                add(drums,hat(),t,.35,.25)
                if q in(0,4):add(drums,kick(.75),t,.8)
                if q in(2,6):add(drums,clap(),t,.5)
            cel.append((t,.4,n+12,62 if q%2==0 else 50))
            if q in(0,3,4,7):pz.append((t,.25,c[0]-12+(12 if c[0]<50 else 0) if q in(0,4) else c[1],70))
            if q%2:pz.append((t,.2,c[1]+12,48));pz.append((t,.2,c[2]+12,48))
    for b in range(int(D/BAR)+1):
        t=b*BAR;c=chord(t)
        if t<cut:
            d=min(BAR*1.02,cut-t)
            for n in(c[0]-12,c[2]-12,c[1]):pad.append((t,d,n,50))
            bs.append((t,d,c[0]-24,58))
            if t>=L['b7']['s']-BAR:                       # tremolo strings creep in and climb
                u=(t-L['b7']['s'])/(cut-L['b7']['s']);trem.append((t,d,c[0]+12,int(26+30*max(0,u))));trem.append((t,d,c[1]+12+(12 if u>.55 else 0),int(22+30*max(0,u))))
        elif hit-.01<=t<card-.01:
            for n in c:strn.append((t,min(BAR,card-t),n+12,62 if t<day-.01 else 46))
    for n in(64,65,71):trem.append((L['d1']['s'],cut-L['d1']['s'],n,40))
    for n in(76,77):trem.append((dk+.6,sil-dk-.6,n,30))                     # inside: two notes that do not belong together
    for n in(41,48,53,57,60,65,69):br.append((hit,2.0,n,96));strn.append((hit,2.2,n+12,88))   # "we can see you" ... and the lights come on
    lit=L['h2']['s']+.6
    for n in(55,59,62,67):br.append((lit,card-lit,n,66))
    for n in(36,48,55,60,64,67,72):br.append((card,2.6,n,84));strn.append((card,D-card-.3,n+12,80))
    for i,n in enumerate((72,76,79,84,88,91)):cel.append((card+i*E/2,1.6,n,80));cel.append((hit+i*E/2,1.2,n-7,76))
    x=verb(fl(box,10,'box'),2.6,.5)*.95+verb(fl(pz,45,'pz'),1.4,.25)*.9+verb(fl(pad,91,'pad'),3,.5)*.34+fl(bs,43,'bs')*.5+verb(fl(cel,8,'cel'),1.8,.35)*.75+verb(fl(strn,48,'str'),2.4,.4)*.6+verb(fl(br,61,'br'),2.2,.35)*.55
    x+=verb(fl(trem,44,'trem'),2.8,.5)*.5
    t=np.arange(N)/SR;dr=(np.sin(2*np.pi*55*t)+.5*np.sin(2*np.pi*82.5*t+np.sin(2*np.pi*.11*t)*2)+.25*np.sin(2*np.pi*110*t))*(.55+.45*np.sin(2*np.pi*.17*t))*.05
    dg=np.interp(t,[0,.6,L['b5']['s']-.4,L['b5']['s'],L['b6']['e'],L['d1']['s'],cut,cut+.5,dk,sil-.02,sil],[.4,1,1,1.6,1.2,1.4,1.8,1.3,1.3,1.8,0]);x+=(dr*dg)[:,None]
    x+=drums*.62+verb(arp,1.2,.25)*.8
    add(x,kick(1.2),hit,.45);add(x,b808(29,1.4),hit,.28);add(x,b808(36,2.2),card,.5)
    for a,g in((hit,1),(card,.45)):                       # most people hear this on a phone, which has no bass: the hit has to live in the middle and the top
        q=T(2.2);c=hp(R.standard_normal(len(q)),3000)*(np.exp(-q*2.6)*.7+np.exp(-q*14))*np.minimum(1,q*900);add(x,c,a,.3*g);add(x,clap(),a,1.1*g)
    st=np.zeros((N,2));add(st,sum(np.tanh(2*sum(np.sin(2*np.pi*440*2**((n-69)/12)*(1+d)*q*h)/h for h in range(1,7) for d in(-.003,.003)))*.16 for n in(53,60,65,69,72))*np.exp(-q*1.3)*np.minimum(1,q*200),hit,1.5)
    x+=verb(np.stack([lp(st[:,c],4200) for c in(0,1)],1),1.8,.3)*.55
    r=int(.012*SR);i,j=int(sil*SR),int((hit-.004)*SR);x[i:j]=0;x[i-r:i]*=np.linspace(1,0,r)[:,None]      # dead silence, until they answer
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
def dissolve(d=1.0):   # somebody turning into dots: breath and a few far bells, soft enough to sit behind a voice
    o=np.zeros(int((d+1)*SR))
    for i in range(14):
        a=(i/14)**.8*d;f=R.choice([880,1047,1319,1568,1760,2093]);t=T(.6);s=np.sin(2*np.pi*f*t)*np.exp(-t*9)*np.minimum(1,t*120)*.035;k=int(a*SR);o[k:k+len(s)]+=s
    w=sweep(d+.4,400,2600,.22);o[:len(w)]+=w;return o
def ding(f=1568):t=T(1.1);return sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*k) for r,a,k in((1,.6,4),(2.76,.25,8),(5.4,.1,16)))*.32
def pop(f=900):t=T(.09);return np.sin(2*np.pi*(f*t+f*1.1*t*t*6))*np.exp(-t*38)*.3
def snap():t=T(.09);return hp(R.standard_normal(len(t)),2500)*(np.exp(-t*130)+.5*np.exp(-np.maximum(0,t-.035)*150)*(t>.035))*.4
def crowd(d,at=0):   # crowd.py, heard across a street
    a,f=sf.read(V+'crowd.wav');a=np.roll(a,-int(at*f),0)[:int(d*f)+1];a=np.stack([bp(resample_poly(a[:,c],147,80),220,2600) for c in(0,1)],1);r=int(min(.5,d/3)*SR);a[:r]*=np.linspace(0,1,r)[:,None]**2;a[-r:]*=np.linspace(1,0,r)[:,None]**2;return a
def thud(f=55,g=1):t=T(.7);return(np.sin(2*np.pi*(f*t+f*.5*(1-np.exp(-t*25))/25))*np.exp(-t*7)+lp(R.standard_normal(len(t)),300)*np.exp(-t*16)*1.2)*.6*g
def heart(x,t,g=1):
    for d,a in((0,1),(.2,.7)):s=T(.2);add(x,np.sin(2*np.pi*(46*s+8*(1-np.exp(-s*30))/30*4))*np.exp(-s*16)*np.minimum(1,s*300)*.75,t+d,g*a)
def sfx():
    x=np.zeros((N,2));far=np.zeros((N,2));wt=lambda i,n:L[i]['w'][n][1];we=lambda i,n:L[i]['w'][n][2];dk=M['dark'];sil=M['silence'];hit=M['hit'];mon=M['h_montage'];day=M['day'];card=M['card']
    t=np.arange(N)/SR;wind=bp(R.standard_normal(N),180,620)*(.5+.3*np.sin(t*.8)+.2*np.sin(t*1.9+1));out=[0,dk-.9,dk-.3,L['h1']['s']-.3,L['h1']['s'],card-.3,card]
    x+=(wind*np.interp(t,out,[1,1,0,0,.6,.6,0])*.05)[:,None]
    cr=np.zeros(N)                                        # crickets, never quite regular
    for k in np.cumsum(R.uniform(.5,1.1,140)):
        f=R.uniform(3900,4400)
        for j in range(R.integers(2,5)):
            s=T(.03);i=int((k+j*.045)*SR);y=np.sin(2*np.pi*f*s)*np.sin(np.pi*s/.03)*R.uniform(.004,.011)
            if i+len(y)<N:cr[i:i+len(y)]+=y
    cr*=np.interp(t,out,[1,1,0,0,.7,.7,0]);x+=np.stack([cr*.5,cr],1)
    add(far,bell(),0,.34);add(far,bell(),we('a3',4)+.02,.27)
    def walk(a,b,g=.55):
        k=int(np.ceil(a/B));
        while k*B<b:add(x,step(),k*B,g*(1 if k%2 else .85),.12*(-1)**k);k+=1
    walk(0.,wt('a1',5),.2);walk(L['a3']['s']-.1,wt('a3',3),.5);walk(L['c1']['s'],L['c2']['e'],.28);walk(L['d2']['s']-.1,L['d3']['s']-.1,.7);walk(L['h1']['s']-.1,L['h2']['s']-.1,.6)
    # people vanish AFTER the word that says so, never on top of it
    for a,d in((we('a4',6),.9),(we('b3',4)-.05,.8),(we('b4',4)-.05,.8)):add(far,dissolve(d),a,.9)
    add(far,dissolve(.9),we('c3',6)-.1,.8);add(x,sweep(.8,250,1400,.5),we('c2',3)-.1,.5)
    add(x,crowd(L['b6']['e']-L['b6']['s']+.9),L['b6']['s']-.35,.5)
    for a in np.arange(L['c3']['s']-.2,M['h_near']-.3,B*2):heart(x,a,.5)
    for a in np.arange(np.ceil(L['c4']['s']/(2*B))*2*B,L['d3']['s'],2*B):heart(x,a,.45)
    k=int(np.ceil(L['d1']['s']/E))
    while k*E<L['d2']['s']:y=T(.05);add(x,bp(R.standard_normal(len(y)),1500 if k%2 else 1100,3600)*np.exp(-y*120)*.5,k*E,.35);k+=1     # the clock
    for q in H:
        if q['g'] in('near','far','dark'):s=T(.5);add(far,np.sin(2*np.pi*(50*s+12*(1-np.exp(-s*20))/20*6))*np.exp(-s*8)*.6,q['t'],{'near':.7,'far':.45,'dark':.9}[q['g']])   # the door breathes
    d=we('d3',4);add(x,snap(),d+.02,.5);add(far,thud(70),d+.06,.6);add(x,sweep(dk-d-.1,120,900,.9),d+.1,.55);add(far,thud(48),dk+.02,1.1)     # latch, the dark breathing out, the door shutting behind him
    for k in(1,2,3):add(far,step(),dk+.02+k*B,.5)
    i=T(hit-sil);add(x,bp(R.standard_normal(len(i)),90,260)*.010*np.interp(i,[0,.3,4,len(i)/SR],[.4,.6,1.6,1.6]),sil)   # the silence: a room, and his heart getting quicker
    for a in(sil+.12,we('e3',4)+.05,we('e4',6)-.02):heart(x,a,.75)
    add(x,thud(60),hit,.8);add(x,sweep(.5,900,6000,.5),hit,.35)
    for k in range(6):add(x,pop(560+k*80),hit+.25+k*.06,.28,.3*(-1)**k)
    for k in range(16):add(x,clank([1,1.19,1.06,1.33][k%4],1),mon+k*E,.3 if k<2 or k>13 else .16,.25*(-1)**k)
    for k in range(1,9):add(x,pop(620+k*70),mon+3*B+k*.065,.35,.3*(-1)**k)
    for k in range(7):add(x,ding([1568,1760,2093][k%3]),mon+4*B+k*.08,.12,.5*(-1)**k)
    add(x,sweep(B,300,5000,.7),mon+15*E,.35)
    a=we('g1',1)+.05;add(x,ding(1318),a,.55);add(x,ding(1661),a+.13,.45)
    add(x,crowd(L['g4']['s']-L['g2']['s']+.3,3),L['g2']['s']-.1,.5)
    for n in(1,3,4):add(x,pop(560+n*60),wt('g3',n)+.28,.35)
    add(x,sweep(.7,300,2400,.4),we('g5',4)+.02,.3)
    lit=L['h2']['s']
    for k in range(9):add(x,pop(700+k*80),lit+.18+k*.047,.2)
    add(x,ding(1318),lit+.6,.3);add(x,crowd(card-lit-.3,7),lit+.5,.45)
    add(x,sweep(.6,700,6000,.9),card-.15,.3)
    add(x,pop(420),card+.72,.7);add(x,pop(620),card+1,.7);add(x,pop(820),card+1.45,.5)
    x+=verb(far,4.2,.75,120,3500);sf.write(V+'_sfx.wav',x,SR,subtype='FLOAT');print('sfx peak %.2f'%abs(x).max())
HP={int(a):b for a,b in json.load(open(f"{V}huss.json")).items()}
def huss(h,r=1.0):   # the chant (husses.py); HP = seconds before its vowel, so the vowel lands on the beat; r = pitch of a second worker
    a,_=sf.read(f"{V}huss{h['s']}.wav");n=int(len(a)*147/80/r);y=hp(np.interp(np.linspace(0,len(a)-1,n),np.arange(len(a)),a),110);o=HP[h['s']]/r
    return (y+hp(y,3800)*.35)*np.interp(np.arange(n)/SR,[0,o-.012,o+.012],[1.35,1.35,1]),o   # lift the breath and the hiss a little
def limit(x,db,look=.005,rel=.12):   # turns the peaks down before they arrive. (Pedalboard's Limiter chops them flat, which is heard as crackle on loud words.)
    top=10**(db/20);n=int(look*SR);g=np.minimum(1,top/np.maximum(maximum_filter1d(np.abs(x).max(1),2*n+1),1e-9));k=np.exp(-1/(rel*SR));o=g.tolist();y=1.
    for i,q in enumerate(o):y=q if q<y else q+(y-q)*k;o[i]=y
    w=np.hanning(2*n+1);return x*np.minimum(1,np.convolve(np.pad(np.array(o),n,'edge'),w/w.sum(),'valid'))[:,None]
def mix(stems=False):
    import pyloudnorm as pyl;from pedalboard import Pedalboard,Compressor,HighpassFilter,PeakFilter,HighShelfFilter
    v,_=sf.read(V+'_voice.wav',dtype='float32');v=resample_poly(v,147,80).astype(np.float32);v=np.pad(v,(0,max(0,N-len(v))))[:N]
    v=Pedalboard([HighpassFilter(85),PeakFilter(260,-1.5,.9),PeakFilter(3200,1.5,.8),HighShelfFilter(8500,1.0),Compressor(-20,2.2,8,140)])(v,SR)
    meter=pyl.Meter(SR);v=v*10**((-15.5-meter.integrated_loudness(v))/20);voc=verb(np.stack([v,v],1).astype(float),1.1,.05)
    room=np.stack([v,v],1)*((np.arange(N)/SR>M['silence'])&(np.arange(N)/SR<M['hit']-.02))[:,None];voc+=(verb(room,1.6,.16,250,5000)-room)*(np.arange(N)/SR<M['hit']-.02)[:,None]     # the dark room answers back
    hs=np.zeros((N,2));hf=np.zeros((N,2));G={'far':1.25,'near':1.7,'dark':1.9,'montage':2.0,'end':2.0}
    for h in H:
        y,o=huss(h);add(hf if h['g'] in('far','near') else hs,y,h['t']-o,G[h['g']],.0)
        if h['g'] in('dark','montage'):
            for r,pan in((1.05,.6),(.95,-.6)):y,o=huss(h,r);add(hs,y,h['t']-o+.004,G[h['g']]*.3,pan)   # three workers, consonants together
    far=np.stack([lp(hf[:,c],3400) for c in(0,1)],1);hf=verb(far*.95,2.6,.38,250,3600);hs=verb(hs,.9,.1)
    m,_=sf.read(V+'_music.wav');s,_=sf.read(V+'_sfx.wav');mid=hp(m.mean(1),300);rms=lambda a,b:np.sqrt((mid[int(a*SR):int(b*SR)]**2).mean());night=np.arange(N)/SR<M['hit']-.004   # music levels are set by what a phone speaker plays
    gn,gr,gd=0.020/rms(0,L['d3']['s']),.050/rms(M['h_montage'],M['day']),.032/rms(M['day'],M['card']-.1);t=np.arange(N)/SR
    print('music: night x%.2f reveal x%.2f day x%.2f'%(gn,gr,gd));m*=np.where(night,gn,np.interp(t,[M['day']-.1,M['day'],M['card']-.05,M['card']],[gr,gd,gd,gr*.9]))[:,None]
    f=L['f1'];m*=np.interp(t,[M['hit']-.01,M['hit'],f['s']-.15,f['s']+.02,f['e'],f['e']+.12],[1,1.45,1.45,.62,.62,1])[:,None]   # slam, then get out of the way of the name
    e=np.abs(v);k=int(.25*SR);e=np.sqrt(fftconvolve(e**2,np.ones(k)/k,'same').clip(0));e=np.clip(e/.07,0,1);e=lp(np.pad(e,(0,0)),2.5).clip(0,1);duck=1-.5*e;ds=1-.55*e    # slow enough that the bed never pumps
    c=np.zeros(N)
    for h in H:i=int((h['t']-.07)*SR);c[i:i+int(.27*SR)]=1
    w=np.hanning(int(.12*SR));c=np.clip(fftconvolve(c,w/w.sum(),'same'),0,1)[:,None];m=m*(1-.45*c);s=s*(1-.45*c)   # the bed steps back for every huss
    bed=limit(m*duck[:,None]*1.35,4.5);fx=s*.8*ds[:,None]
    if stems:return dict(voc=voc,hf=hf,hs=hs*.95,m=bed,s=fx)
    out=voc+hf+hs*.95+bed+fx
    out=out*10**((-14.5-meter.integrated_loudness(out))/20);dry=Pedalboard([Compressor(-10,1.6,15,180)])(out.astype(np.float32).T,SR).T;g=0
    for _ in range(4):out=limit(dry*10**(g/20),-1.6);l=meter.integrated_loudness(out);g+=-14-l
    print('LUFS %.1f peak %.2f dBFS, limiter at most %.1f dB'%(l,20*np.log10(abs(out).max()),20*np.log10((np.abs(dry).max(1)*10**((g+14+l)/20)+1e-9).max())+1.6))
    q=lambda a,b,x:20*np.log10(np.sqrt((x[int(a*SR):int(b*SR)]**2).mean())+1e-9);worst=[]
    for i,n in L.items():
        vo,mu,ef=(q(n['s'],n['e'],z) for z in(voc,bed,fx));print(f'{i} voice {vo:.1f} music {mu-vo:+.1f} effects {ef-vo:+.1f}',end=' | ')
        for w,a,b in n['w']:
            if b-a>.08:worst.append((q(a,b,fx)-q(a,b,voc),i,w))
    print('\nloudest effect under any word:',[(round(a,1),i,w) for a,i,w in sorted(worst)[::-1][:6]])
    sf.write(V+'_mix.wav',out[:int(D*SR)],SR,subtype='PCM_24')
if __name__=='__main__':{'music':music,'sfx':sfx,'mix':mix}[sys.argv[1]]()
