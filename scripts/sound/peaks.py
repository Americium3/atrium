# peaks.py FILE...: the partials of a ringing thing: ratio to the lowest, (dB, seconds to -60 dB)
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import yard,numpy as np
from scipy.signal import find_peaks
def partials(x,n=16,win=0.09):
    k=int(np.argmax(np.abs(x))); x=x[k:]
    N=min(len(x),48000); X=np.abs(np.fft.rfft(x[:N]*np.hanning(2*N)[N:],1<<17)); f=np.fft.rfftfreq(1<<17,1/48000)
    db=20*np.log10(X/X.max()+1e-9); pk,_=find_peaks(db,height=-50,prominence=8,distance=12)
    pk=pk[np.argsort(-db[pk])][:n]; pk=np.sort(pk); out=[]
    for p in pk:
        # decay of a narrow band about it
        w=2*np.pi*f[p]/48000; z=x*np.exp(-1j*w*np.arange(len(x))); h=int(480); m=len(z)//h
        a=np.abs(z[:m*h].reshape(m,h).mean(1)); a=np.convolve(a,np.ones(3)/3,'same'); d=20*np.log10(a+1e-9); j=int(np.argmax(d)); e=j
        while e<m-1 and d[e]>max(d[j]-30,-95): e+=1
        t=np.arange(j,e)*0.01; T=-60/np.polyfit(t,d[j:e],1)[0] if e-j>4 else np.nan
        out.append((f[p],db[p],T))
    return out
for p in sys.argv[1:]:
    P=partials(yard.load(p)); r=P[int(np.argmax([q[1] for q in P]))][0]; b=min(q[0] for q in P if q[1]>-25)
    print(p.split('/')[-1],'base %.0f'%b); print('   '+' '.join('%.2f(%.0f,%.1fs)'%(q[0]/b,q[1],q[2]) for q in P))
