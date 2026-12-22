# ear.py FILE... : what each sound resembles (YAMNet), and its embedding for distances
# Needs yamnet.tflite and yamnet_class_map.csv in the folder named by SOUND_EAR (see NOTES.md).
import sys,os,csv,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import yard
D=os.environ.get('SOUND_EAR','.')
from ai_edge_litert.interpreter import Interpreter
_i=Interpreter(os.path.join(D,'yamnet.tflite'),experimental_preserve_all_tensors=True,num_threads=2); _i.allocate_tensors()
_in=_i.get_input_details()[0]['index']; _out=_i.get_output_details()[0]['index']
N=[r[2] for r in csv.reader(open(os.path.join(D,'yamnet_class_map.csv')))][1:]
_emb=None
for d in _i.get_tensor_details():
    s=tuple(int(k) for k in d['shape'])
    if s in((1,1024),(1,1,1,1024)): _emb=d['index']
def load(p): return yard.load(p,16000)
def hear(x,lufs=True):
    # each sound is heard at one level, from its onset, so level is not what tells them apart
    k=np.abs(x)>np.abs(x).max()*0.02
    if k.any(): x=x[max(0,np.argmax(k)-800):]
    x=x/ (np.abs(x).max()+1e-9)*0.6
    w=15600; h=7800; n=max(1,int(np.ceil((len(x)-w)/h))+1)
    x=np.pad(x,(0,max(0,(n-1)*h+w-len(x)))); S=[];E=[];W=[]
    for i in range(n):
        s=x[i*h:i*h+w]; e=float((s**2).mean())
        if i and e<1e-6: continue
        _i.set_tensor(_in,s.astype('f4')); _i.invoke(); S.append(_i.get_tensor(_out)[0].copy()); W.append(e**.5)
        if _emb is not None: E.append(_i.get_tensor(_emb).reshape(-1).copy())
    W=np.array(W)/sum(W)
    return (np.array(S)*W[:,None]).sum(0),(np.array(E)*W[:,None]).sum(0) if E else None
def top(s,k=6): return ', '.join(f'{N[j]} {s[j]:.2f}' for j in np.argsort(-s)[:k])
if __name__=='__main__':
    for p in sys.argv[1:]: print(os.path.basename(p)[:30].ljust(31),top(hear(load(p))[0]))
