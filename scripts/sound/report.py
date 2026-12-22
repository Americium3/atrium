# report.py DIR [filter] [-v] : every take in DIR beside the range measured on real things of its kind (real.json)
# prints what lies outside the 10th to 90th percentile, and by how much of that range's width
import sys,os,re,json,glob,numpy as np
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H)
import yard
REAL=json.load(open(os.path.join(H,'real.json')))
# sound: (kind, seconds from which to which, or None for all of it)
K={'cloth':'cloth stir and sweep (whole file)','rings':'rings, belts, hangers on a rail (whole file)','ring1':'rings on a rail (single contact)',
   'heavy':'heavy switch, metal in a frame','small':'small switch, toggle','rotary':'rotary knob detent','key':'push key','latch':'latch, catch, clip',
   'wood':'wood knock, door settling','drawer':'drawer (whole file)','card':'card, paper','bell':'small bell','gong':'gong, chime','glass':'glass',
   'clock':'clock tick','ratchet':'ratchet, fine clicks','air':'air, whoosh (whole file)'}
MAP=[('gate.enter','cloth',None),('gate.press','wood',(0,.1)),('gate.open','rings',(0,.3)),('gate.open','cloth',(.36,.95)),('gate.close','rings',(.1,.6)),('gate.close','cloth',(.6,1.1)),('gate.dark','card',(0,.26)),
 ('gate.up','small',(0,.045)),('gate.down','small',(0,.045)),('throw.pull','heavy',(0,.3)),('throw.break','heavy',(.028,.4)),('throw.make','heavy',(0,.068)),
 ('throw.seat','heavy',(0,.4)),('throw.releaf','drawer',None),('throw.landed','wood',(0,.5)),('ledger.open','drawer',(0,.4)),('ledger.open','air',(.4,1.2)),
 ('ledger.close','drawer',(0,.5)),('ledger.drop','heavy',(.25,.57)),('ledger.dwell','ratchet',(0,.1)),('ledger.read','latch',(0,.019)),('ledger.read','glass',(.02,.6)),
 ('ledger.stamp','wood',(.05,.38)),('card.tick@0','small',None),('card.tick@1','card',None),('ledger.chip','key',(0,.05)),('prefs.open','latch',(0,.02)),('prefs.open','wood',(.165,.6)),
 ('prefs.close','wood',(.18,.58)),('set.theme','rotary',(.1,.25)),('set.motion','small',(.02,.1)),('set.sound','rotary',(.08,.2)),('set.lang','heavy',(.04,.2)),
 ('set.ui','key',(0,.07)),('set.same','rotary',None),('theme.onyx','small',(0,.05)),('theme.ivory','cloth',None),('plate.open','ring1',(0,.6)),('plate.close','latch',(0,.034)),
 ('bell.enter','bell',(0,1)),('bell.ring','bell',(0,.28)),('bell.answer','bell',(0,.6)),('hour','gong',None),('live','wood',(0,.5)),('hover','key',None),
 ('room.tick','clock',None),('room.far@0','wood',None),('room.far@1','wood',(0,.4))]
FEW=['t50 ms','t90 ms','centroid','cen 0-10','cen 20-60','tonal','tonal flat','grain dB']+['lev%d'%b for b in yard.BANDS]+['T%d'%b for b in yard.BANDS]
WHOLE={'cloth','rings','drawer','air'}
def off(k,v,r):
    lo,mid,hi=r
    if v!=v or lo is None: return 0.
    if k in yard.LOGK: v,lo,hi=(np.log2(max(q,1)) for q in (v,lo,hi)); w=max(hi-lo,.6)
    else: w=max(hi-lo,.08 if k.startswith('ton') else 1 if k=='grain dB' else 6)
    return (v-hi)/w if v>hi else (v-lo)/w if v<lo else 0.
if __name__=='__main__':
    a=[x for x in sys.argv[1:] if x!='-v']; d=a[0]; flt=a[1] if len(a)>1 else ''; tot=[]
    for name,kind,cut in MAP:
        if not re.search(flt,name): continue
        ps=sorted(p for p in glob.glob(os.path.join(d,name+'*.wav')) if re.match(re.escape(name)+r'(@\d+)?\.\d+\.wav$',os.path.basename(p)))
        if not ps: continue
        fs=[]
        for p in ps:
            x=yard.load(p)
            if cut:
                x=x[int(cut[0]*yard.SR):int(cut[1]*yard.SR)]
                e=yard.env(x,1); x=x[max(0,int(np.argmax(e>e.max()*10**(-24/20)))-3)*48:]   # from its onset, as the real ones are cut
            fs.append(yard.feats(x))
        R=REAL[K[kind]]; out=[]; s=0
        for k in FEW:
            if k not in R or (k[0]=='T' and kind in WHOLE): continue
            if cut and cut[1]-cut[0]<.06 and k in('cen 20-60','grain dB'): continue   # nothing to compare in so short a cut
            v=float(np.nanmedian([f.get(k,np.nan) for f in fs])); o=off(k,v,R[k]); s+=min(abs(o),2)
            # a band that holds next to nothing in the real thing is not judged for its decay
            if k[0]=='T' and R['lev'+k[1:]][1]<-25: s-=min(abs(o),2); continue
            if abs(o)>.15: out.append('%s %.4g (%s)'%(k.replace(' ms',''),v,'..'.join('%g'%q for q in (R[k][0],R[k][2]))))
        tot.append(s); print('%-13s %-7s %5.1f  %s'%(name,kind,s,'; '.join(out)))
    print('total %.1f over %d'%(sum(tot),len(tot)))
