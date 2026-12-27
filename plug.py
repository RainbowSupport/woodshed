from drive import *
import glob,ctypes
def rclass(p):
  r=subprocess.run([H,'--scan',p],capture_output=True);o=r.stdout.splitlines()
  j=json.loads(o[-1]) if o else {'error':'no answer, exit %s %s'%(r.returncode,r.stderr[-300:])}
  if 'error' in j:print('scan',p,j)
  return j.get('classes',[])
h=Host();L=ctypes.CDLL(None,use_errno=True);L.sem_open.restype=ctypes.c_void_p;r=h.cmd('pid',0);print('pid',r);r0=r['pid'];sm=ctypes.c_void_p(L.sem_open(f"/wdshd{r['pid']}-0".encode(),0));import drive;ob=drive.block
def block(s,L_=None,R=None,ev=(),**k):
  t=threading.Thread(target=lambda:[time.sleep(.00005),L.sem_post(sm)]);t.start();r=ob(s,L_,R,ev,**k);t.join();return r
s=-1;win=[]
for f in sorted(glob.glob('plug/*.vst3')+glob.glob('df/**/*.vst3',recursive=True)):
  for c in rclass(f)[:30]:
    s+=1;r=h.cmd('load',s,f,c['uid'],48000,0,'','');o=[]
    if 'error' in r or 'timeout' in r:print(c['name'],r);continue
    for k in range(60):
      y=block(s,[.4*math.sin((k*128+i)*.05) for i in range(128)],ev=[(1,5,60,.8)] if k==1 and r['instrument'] else [])
      if not y:print('NO ANSWER');break
      o+=y[0]
    g=h.cmd('get',s);print(c['name'],len(r['params']),round(rms(o),3) if o else '-',len(g.get('state','')),end=' | ')
    if 'Dragonfly' in c['name']:win.append((s,c['name']))
print()
for s,n in win[:2]:
  t=time.time();print('show',n,h.cmd('show',s,0,n+' - Track'),round(time.time()-t,2));time.sleep(1)
  if s==win[0][0]:os.system(f"sample {r0} 2 -file out/s.txt >/dev/null 2>&1; screencapture -x out/first.png; sed -n '/Call graph/,/Total number/p' out/s.txt | head -90 | cut -c1-170")
time.sleep(4);os.system('screencapture -x out/plug.png');print(h.ev[-4:])
for s,n in win[:2]:print('hide',h.cmd('hide',s))
if win:print('again',h.cmd('show',win[0][0],0,'again'))
for s,n in win:print('unload',h.cmd('unload',s))
h.p.stdin.close();print('exit',h.p.wait(8))
