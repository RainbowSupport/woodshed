import subprocess,mmap,json,struct,time,sys,math,threading,queue,os
H=sys.argv[1]
F='/tmp/vstmap.bin';open(F,'wb').write(b'\0'*(64*2048*4));f=open(F,'r+b');m=mmap.mmap(f.fileno(),0)
class Host:
  def __init__(s):
    s.p=subprocess.Popen([H,'--serve',F],stdin=subprocess.PIPE,stdout=subprocess.PIPE);s.q=queue.Queue();s.ev=[];s.n=0;threading.Thread(target=s.rd,daemon=True).start()
  def rd(s):
    for l in s.p.stdout:
      j=json.loads(l);(s.ev.append(j) if 'ev' in j else s.q.put(j))
  def cmd(s,*a,t=15):
    s.n+=1;s.p.stdin.write(('\t'.join([str(s.n)]+[str(x) for x in a])+'\n').encode());s.p.stdin.flush()
    try:return s.q.get(timeout=t)
    except queue.Empty:return {'timeout':1,'rc':s.p.poll()}
seq={}
def block(slot,L=None,R=None,ev=(),n=128,wait=2.0,tempo=120.,ppq=0.):
  b=slot*8192;L=L or [0.]*n;R=R or L;seq[slot]=seq.get(slot,0)+1
  struct.pack_into('<5i',m,b+12,n,len(ev),1,4,4);struct.pack_into('<d',m,b+32,ppq);struct.pack_into('<f',m,b+40,tempo)
  for i,(t,o,a,v) in enumerate(ev):struct.pack_into('<iiif',m,b+128+i*16,t,o,a,v)
  struct.pack_into('<128f',m,b+4096,*L);struct.pack_into('<128f',m,b+4096+512,*R);struct.pack_into('<i',m,b,seq[slot]);t0=time.time()
  while struct.unpack_from('<i',m,b+4)[0]!=seq[slot]:
    if time.time()-t0>wait:return None
  return struct.unpack_from('<128f',m,b+5120),struct.unpack_from('<128f',m,b+5632),(time.time()-t0)*1e6
rms=lambda x:math.sqrt(sum(v*v for v in x)/len(x))
