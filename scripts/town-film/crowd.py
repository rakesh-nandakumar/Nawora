# A real crowd for the street scenes: a dozen different voices chatting over each other, far enough away that no single word stands out.
import os,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
here=os.path.dirname(os.path.abspath(__file__));SR=24000;k=Kokoro(here+'/.build/model/kokoro-v1.0.onnx',here+'/.build/model/voices-v1.0.bin');R=np.random.default_rng(11)
TALK=['Oh, good morning, how are you? I was just telling them about it.','Yes yes, two more please, and one for my brother.','No, really? I did not know that. When did it happen?','Come, come, sit down, there is plenty of room over here.',
 'It is so good to see you again, it has been such a long time.','Wait, is that him? I think that is him over there.','We should go together tomorrow, the whole family.','That smells amazing, what is it?','I told you, I told you, this is the best place in town.',
 'Hello hello, look who is here, everybody look.','Mm hm, and then what did she say?','Alright, see you later, take care of yourself.']
WHO=['af_bella','am_michael','bf_emma','am_fenrir','af_nova','bm_george','af_sarah','am_puck','bf_lily','am_eric','af_kore','bm_lewis']
N=11*SR;o=np.zeros((N,2))
for i,(t,w) in enumerate(zip(TALK,WHO)):
    a,_=k.create(t,voice=w,speed=float(R.uniform(.95,1.15)),lang='en-us');a=np.asarray(a)/np.sqrt((a**2).mean());p=R.uniform(-.9,.9);g=R.uniform(.5,1)
    for j in range(2):   # everybody speaks twice, wrapped round so the loop has no seam
        x=(int(R.uniform(0,N))+np.arange(len(a)))%N;np.add.at(o,(x,0),a*g*np.cos((p+1)*np.pi/4));np.add.at(o,(x,1),a*g*np.sin((p+1)*np.pi/4))
sf.write(here+'/.build/vo/crowd.wav',o/np.sqrt((o**2).mean())*.1,SR);print('crowd',N/SR,'s, peak %.2f'%abs(o/np.sqrt((o**2).mean())*.1).max())
