# What a listener hears: transcribes the finished mix. Every story line should come back; the chant comes back as "huzz", "hush" or "husk".
import os,soundfile as sf;from scipy.signal import resample_poly;from faster_whisper import WhisperModel
here=os.path.dirname(os.path.abspath(__file__))
a,sr=sf.read(here+'/.build/vo/_mix.wav',dtype='float32');a=resample_poly(a.mean(1),160,441)
m=WhisperModel(here+'/.build/model/whisper',device='cpu',compute_type='int8',cpu_threads=4);s,_=m.transcribe(a,beam_size=2,condition_on_previous_text=False);print(' '.join(x.text.strip() for x in s))
