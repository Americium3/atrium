# lines.py DIR [filter] : what makes a take read as a synthesiser, though its averages are right
#   line   longest time one narrow line stands 12 dB clear of what is round it, within 45 dB of the loudest moment, and where
#   block  how even the level runs in 10 ms steps while it sounds (dB from step to step; under about 3 is a block of noise)
#   haze   ms from the loudest moment until it is 40 dB down
#   later  loudest separate small thing 60 to 400 ms after the loudest moment, in dB under it (nan: nothing, only a wedge)
import sys,os,re,glob,numpy as np
from scipy.ndimage import median_filter
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import yard
SR=yard.SR
def look(x):
    n,h=2048,480; x=np.concatenate([np.zeros(n//2),x,np.zeros(n)]); w=np.hanning(n)
    S=20*np.log10(np.abs(np.fft.rfft(np.stack([x[i:i+n]*w for i in range(0,len(x)-n,h)]),axis=1))+1e-9); top=S.max()
    clear=(S-median_filter(S,(1,25))>12)&(S>top-45); clear[:,:4]=False
    near=clear.copy(); near[:,1:]|=clear[:,:-1]; near[:,:-1]|=clear[:,1:]      # a line may lean over by one bin
    run=np.zeros(near.shape[1],int); best=(0,0)
    for f in near:
        run=np.where(f,run+1,0); k=int(run.argmax())
        if run[k]>best[0]: best=(int(run[k]),k)
    e=yard.env(x,2); st=e[::max(1,len(e)*10*SR//1000//len(x))]; db=20*np.log10(st+1e-9); pk=int(db.argmax()); m=db.max()
    on=np.where(db>m-30)[0]; seg=db[on[0]:on[-1]+1]
    down=np.where(db>m-40)[0][-1]-pk
    a=db[pk+6:pk+41]; later=np.nan
    for i in range(2,len(a)-2):
        if a[i]>=a[i-1] and a[i]>=a[i+1] and a[i]-a[max(0,i-4):i].min()>3: later=np.nanmax([later,a[i]-m])
    return best[0]*10,best[1]*SR/n,np.median(np.abs(np.diff(seg))) if len(seg)>3 else np.nan,down*10,later
if __name__=='__main__':
    G={}
    for p in sorted(glob.glob(os.path.join(sys.argv[1],'*.wav'))):
        n=re.sub(r'\.\d+\.wav$','',os.path.basename(p))
        if len(sys.argv)<3 or re.search(sys.argv[2],n): G.setdefault(n,[]).append(look(yard.load(p)))
    print('%-14s %7s %7s %7s %7s %7s'%('sound','line ms','at Hz','block','haze','later'))
    for n,v in G.items():
        if n in('near','echo'): continue
        v=np.array(v); i=int(np.argsort(v[:,0])[len(v)//2]); print('%-14s %7.0f %7.0f %7.1f %7.0f %7.0f'%(n,np.median(v[:,0]),v[i,1],np.median(v[:,2]),np.median(v[:,3]),np.nanmedian(v[:,4]) if np.isfinite(v[:,4]).any() else np.nan))
