# yard.py: how a sound behaves, in numbers that can be laid beside a real one's
import sys,os,numpy as np
from scipy.signal import butter,sosfiltfilt
SR=48000
def load(p,sr=SR):
    # mono at sr; soundfile reads wav, ogg, flac and mp3, scipy only wav
    from math import gcd
    from scipy.signal import resample_poly
    if p.lower().endswith('.wav'):
        from scipy.io import wavfile
        r,x=wavfile.read(p)
        x=x.astype('f4')/(1 if x.dtype.kind=='f' else np.iinfo(x.dtype).max+1.0)
        x=x if x.ndim==1 else x.mean(1)
    else:
        import soundfile as sf
        x,r=sf.read(p,dtype='float32',always_2d=True); x=x.mean(1)
    if r!=sr: k=gcd(r,sr); x=resample_poly(x,sr//k,r//k).astype('f4')
    return x
def env(x,ms=2):
    h=int(SR*ms/1000); n=len(x)//h
    return np.sqrt((x[:n*h].reshape(n,h)**2).mean(1)+1e-14)
def events(x,gap=0.12,down=30,pre=0.004):
    # single events: from an onset until the next one or until it has died
    e=20*np.log10(env(x,2)); pk=e.max(); on=[]
    i=3
    while i<len(e):
        if e[i]>pk-22 and e[i]-e[max(0,i-4):i].min()>8 and (not on or (i-on[-1])*0.002>gap): on.append(i)
        i+=1
    out=[]
    for k,o in enumerate(on):
        end=on[k+1]-4 if k+1<len(on) else len(e)
        j=o+int(np.argmax(e[o:min(end,o+30)])) if end>o else o
        q=j
        while q<end and e[q:q+10].max(initial=-200)>max(e[j]-55,np.percentile(e,3)+4): q+=5
        a=max(0,int((o*0.002-pre)*SR)); b=min(len(x),int(q*0.002*SR))
        if b-a>0.012*SR: out.append(x[a:b])
    return out
BANDS=[125,250,500,1000,2000,4000,8000]
SOS={b:butter(3,[b/2**.5,min(b*2**.5,SR*.47)],'bandpass',fs=SR,output='sos') for b in BANDS}
def feats(x):
    f={}
    x=np.pad(x,(0,480)); E=(x**2).sum()+1e-12
    e=env(x,0.5); pk=int(np.argmax(e)); d=20*np.log10(e/e.max())
    a=pk
    while a>0 and d[a]>-20: a-=1
    f['attack ms']=(pk-a)*0.5
    c=np.cumsum(x**2)/E; f['t50 ms']=np.searchsorted(c,.5)/SR*1000; f['t90 ms']=np.searchsorted(c,.9)/SR*1000
    for b in BANDS:
        y=sosfiltfilt(SOS[b],x) if len(x)>200 else x
        p=(y**2); f['lev%d'%b]=10*np.log10(p.sum()/E+1e-9)
        s=np.cumsum(p[::-1])[::-1]; s=10*np.log10(s/s[0]+1e-12)
        i1=np.argmax(s<-3); i2=np.argmax(s<-23)
        f['T%d'%b]=(i2-i1)/SR*3*1000 if i2>i1 else np.nan   # ms to fall 60 dB
    X=np.abs(np.fft.rfft(x*1.0,max(len(x),8192)))**2; fr=np.fft.rfftfreq(max(len(x),8192),1/SR)
    f['centroid']=(X*fr).sum()/X.sum()
    # how much a few lines hold of each octave: 1 is a tone, near 0 is noise or a dense body
    t=[];w=[]
    for b in BANDS[1:]:
        k=(fr>b/2**.5)&(fr<b*2**.5); P=X[k]
        # 1/24-octave lumps
        g=np.floor(np.log2(fr[k]/b)*24).astype(int); L=np.array([P[g==u].sum() for u in np.unique(g)])
        t.append(np.sort(L)[-2:].sum()/L.sum()); w.append(P.sum())
    f['tonal']=float(np.average(t,weights=w)); f['tonal flat']=float(np.mean(t))
    # grain: how rough the envelope runs, 1 ms against its own trend
    g=20*np.log10(env(x,1)+1e-7); m=g>g.max()-35; tr=np.convolve(np.pad(g,(6,6),mode='edge'),np.ones(13)/13,'valid')[:len(g)]
    f['grain dB']=float(np.std((g-tr)[m])) if m.sum()>6 else np.nan
    # brightness falling: centroid early and late
    def cen(u):
        if len(u)<64: return np.nan
        U=np.abs(np.fft.rfft(u*np.hanning(len(u)),4096))**2; q=np.fft.rfftfreq(4096,1/SR); return (U*q).sum()/(U.sum()+1e-15)
    p0=int(pk*0.0005*SR); f['cen 0-10']=cen(x[max(0,p0-96):p0+480]); f['cen 20-60']=cen(x[p0+960:p0+2880]); 
    f['dc']=float(20*np.log10(abs(x.sum())/ (np.abs(x).sum()+1e-9)+1e-6))
    return f
KEYS=['attack ms','t50 ms','t90 ms','centroid','cen 0-10','cen 20-60','tonal','tonal flat','grain dB']+['lev%d'%b for b in BANDS]+['T%d'%b for b in BANDS]
LOGK={'attack ms','t50 ms','t90 ms','centroid','cen 0-10','cen 20-60'}|{'T%d'%b for b in BANDS}
def table(rows,names=None):
    print('%-26s'%''+' '.join('%7s'%k.replace(' ms','').replace('centroid','cen')[:7] for k in KEYS))
    for n,f in rows: print('%-26s'%n[:26]+' '.join(('%7.0f' if k in LOGK or k.startswith('lev') else '%7.2f')%f.get(k,np.nan) for k in KEYS))
def tolog(f): return np.array([np.log2(max(f[k],1e-3)) if k in LOGK else f[k] for k in KEYS],float)
if __name__=='__main__':
    rows=[]
    for p in sys.argv[1:]:
        ev=events(load(p))
        for i,x in enumerate(ev[:4]): rows.append(('%s#%d'%(os.path.basename(p)[:22],i),feats(x)))
    table(rows)
