# sheet.py OUT.png FILE... : spectrograms side by side, 60 Hz to 20 kHz (log), 70 dB, one second = 420 px at most 1.2 s each
import sys,os,numpy as np
from PIL import Image,ImageDraw
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import yard
def pic(p,secs=1.2,H=220,px=420):
    x=yard.load(p)[:int(secs*yard.SR)]; hop=yard.SR//px; W=max(40,len(x)//hop); out=np.full((H,W),-200.)
    fy=60*(20000/60)**(np.arange(H)/(H-1))
    for n,lo,hi in((4096,0,500),(1024,500,3000),(320,3000,1e5)):
        y=np.pad(x,(n//2,n)); w=np.hanning(n); q=np.fft.rfftfreq(4096,1/yard.SR); S=[]
        for i in range(W): S.append(np.abs(np.fft.rfft(y[i*hop:i*hop+n]*w,4096))**2/(w**2).sum())
        S=10*np.log10(np.array(S).T+1e-14); k=(fy>=lo)&(fy<hi); out[k]=S[np.searchsorted(q,fy[k]).clip(0,len(q)-1)]
    out=out+3*np.log2(fy/1000)[:,None]; v=np.clip((out-out.max()+70)/70,0,1)[::-1]
    c=np.stack([np.clip(v*2.2-.1,0,1),np.clip(v*2-.7,0,1),np.clip(np.sin(v*3.1)*.55+np.clip(v*4-3,0,1),0,1)],-1)
    return Image.fromarray((c*255).astype('u1'))
def sheet(out,files,cols=5):
    ims=[(os.path.basename(f)[:-4],pic(f)) for f in files]; cw=max(i.width for _,i in ims)+8; ch=ims[0][1].height+20; rows=-(-len(ims)//cols)
    s=Image.new('RGB',(cw*min(cols,len(ims)),ch*rows),(20,20,20)); d=ImageDraw.Draw(s)
    for k,(n,i) in enumerate(ims):
        x,y=(k%cols)*cw,(k//cols)*ch; s.paste(i,(x,y+16)); d.text((x+3,y+2),n,fill=(230,230,230))
        for f in (100,1000,10000): yy=y+16+i.height-1-int(np.log(f/60)/np.log(20000/60)*(i.height-1)); d.line((x,yy,x+5,yy),fill=(255,255,255))
    s.save(out)
if __name__=='__main__': sheet(sys.argv[1],sys.argv[2:])
