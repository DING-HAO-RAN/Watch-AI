import numpy as np
import subprocess as sp
import wave

sr = 48000
music = np.zeros((55*sr,2))
rng = np.random.default_rng(31)
def add(at,length,pan,make):
    n=int(sr*at)
    segment=music[n:n+int(sr*length)]
    t=np.arange(len(segment))/sr
    segment[:] += make(t)[:,None]*np.sqrt([1-pan,1+pan])
def tone(at,key,length,vol,pan=0,attack=.011):
    w=2*np.pi*440*2**((key-69)/12)
    add(at,length,pan,lambda t:vol*(np.sin(w*t)+.27*np.sin(2.003*w*t)+.11*np.sin(3*w*t))*np.minimum(t/attack,1)*np.exp(-4*t/length)*np.minimum(1,(length-t)*10))
for j in range(28):
    chord=[[38,57,61,64,66],[33,56,59,61,64],[37,56,59,64,68],[35,54,57,61,66]][j%4]
    if j>=25: chord=[38,57,61,64,66]
    for k,key in enumerate(chord):
        tone(j*2,key,4,.105 if k==0 else .044,(-1)**k*.52 if k else 0,.24 if k else .025)
    if j>=25:continue
    for k,idx in enumerate([2,4,3,1,4,2,1,3]):
        if k%2 and j%4!=3:continue
        tone(j*2+k*.25,chord[idx]+12,1.1,.039,.55*np.sin(k+j))
    if j<2:continue
    for b in [0,1,1.75] if j%2 else [0,.75,1.5]:
        add(j*2+b,.34,0,lambda t:.17*np.sin(2*np.pi*(48*t-2.7*np.exp(-42*t)))*np.exp(-16*t))
    for b in [.25,.75,1.25,1.75]:
        add(j*2+b,.13,.24,lambda t:.023*np.diff(rng.normal(size=len(t)+1))*np.exp(-58*t))
starts=[0,5,11,15,21.5,27.5,34,39,44.5,50]
voice=np.zeros(len(music))
for i,s in enumerate(starts):
    if i:
        add(s-.55,.88,-.32,lambda t:.052*np.sin(2*np.pi*(140*t+370*t*t))*np.exp(-((t-.52)/.15)**2))
    data=sp.check_output(['ffmpeg','-v','error','-i',f'.build/v{i}.mp3','-ar',str(sr),'-ac','1','-f','f32le','-'])
    v=np.frombuffer(data,dtype='f')
    offset=int((s+.18)*sr)
    voice[offset:offset+len(v)]=v*.106/np.sqrt(np.mean(v*v))
mix=np.tanh(voice[:,None]*1.45+music*.55)*np.clip((55-np.arange(len(music))/sr)/1.65,0,1)[:,None]
with wave.open('.build/mix.wav','wb') as out:
    out.setparams((2,2,sr,0,'NONE','NONE'))
    out.writeframes((mix*31500).astype('<i2').tobytes())
