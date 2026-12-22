# house.py DRY OUT [WET] : dry takes (render.js) heard in the hall, each with the wet that sound.js gives it, or all with WET
import sys,os,re,glob,numpy as np
from scipy.signal import fftconvolve
from scipy.io import wavfile
H=os.path.dirname(os.path.abspath(__file__)); d,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True)
T=re.findall(r"'([\w.]+)': \{ (?:of: bell\('\w+'\), )?wet: ([\d.]+)(, far)?",open(os.path.join(H,'..','..','static','js','sound.js'),encoding='utf-8').read())
W={k:float(w) for k,w,_ in T}; far={k for k,_,f in T if f}|{'room.far'}
W['card.tick']=W['ledger.stamp']; W['room.tick']=.2
read=lambda p:(lambda x:x if x.ndim>1 else np.stack([x,x],1)*np.sqrt(.5))(wavfile.read(p)[1].astype(np.float64))
E={k:wavfile.read(os.path.join(d,k+'.0.wav'))[1].astype(np.float64) for k in('near','echo')}
for p in sorted(glob.glob(os.path.join(d,'*.wav'))):
    n=os.path.basename(p); k=re.split(r'@|\.\d+\.wav',n)[0]
    if k in('near','echo','room.air','room.hum'): continue
    echo=E['echo' if k in far else 'near']
    x=read(p); w=float(sys.argv[3]) if len(sys.argv)>3 else W.get(k,0); y=np.zeros((len(x)+len(echo),2)); y[:len(x)]=0 if k=='room.far' else x
    for c in(0,1): y[:len(x)+len(echo)-1,c]+=(1 if k=='room.far' else w)*fftconvolve(x[:,c],echo[:,c])
    wavfile.write(os.path.join(out,n),48000,y.astype(np.float32))
