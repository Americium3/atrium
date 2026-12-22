# vary.py DIR : how unlike each other the takes of one sound are (render at least 6). Two takes that match are a machine's.
import sys,os,re,glob,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import yard
G={}
for p in sorted(glob.glob(os.path.join(sys.argv[1],'*.wav'))): G.setdefault(re.sub(r'\.\d+\.wav$','',os.path.basename(p)),[]).append(yard.load(p))
print('%-14s %8s %9s %9s %8s %7s'%('sound','level dB','octave dB','bright %','t90 %','alike'))
for n,X in G.items():
    if n.startswith(('echo','room.air','room.hum')): continue
    F=[yard.feats(x) for x in X]; lv=[10*np.log10((x**2).sum()) for x in X]
    o=np.median([np.std([f['lev%d'%b] for f in F]) for b in yard.BANDS if np.median([f['lev%d'%b] for f in F])>-25])
    al=[]
    for i in range(len(X)):
        for j in range(i):
            m=min(len(X[i]),len(X[j]),24000); a,b=X[i][:m],X[j][:m]; k=2*m
            c=np.fft.irfft(np.fft.rfft(a,k)*np.conj(np.fft.rfft(b,k))); al.append(np.abs(c).max()/np.sqrt((a**2).sum()*(b**2).sum()))
    cv=lambda k:100*np.std(np.log([max(f[k],1) for f in F]))
    print('%-14s %8.1f %9.1f %9.0f %8.0f %7.2f'%(n,np.std(lv),o,cv('centroid'),cv('t90 ms'),np.median(al)))
