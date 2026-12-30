import {clamp,db2g,SCALES,rng} from './util.js';
/* Each effect: name, group, params [key,label,min,max,default,format], build(ctx,p,env) -> {in,out,set(k,v,t)} */
const set=(ap,v,t,ctx)=>{t==null?ap.setTargetAtTime(v,ctx.currentTime,.012):ap.setTargetAtTime(v,t,.012)};
const G=(c,v=1)=>new GainNode(c,{gain:v});
/** Processors made while an effect is being built, so they can be switched off with it. */
let made=null;const worklet=(...a)=>{const n=new AudioWorkletNode(...a);made?.push(n);return n};
const chain=(...n)=>{for(let i=1;i<n.length;i++)n[i-1].connect(n[i]);return{in:n[0],out:n.at(-1)}};
const pct=v=>Math.round(v*100)+'%',hz=v=>v>=1000?(v/1000).toFixed(v>=10000?0:1)+' kHz':Math.round(v)+' Hz',dB=v=>(v>0?'+':'')+v.toFixed(1)+' dB',ms=v=>v<1?Math.round(v*1000)+' ms':v.toFixed(2)+' s',num=v=>v.toFixed(1),sw=n=>Object.assign(v=>n[Math.round(v)]??n[0],{names:n});
export const FMT={pct,hz,dB,ms,num,sw};
export const BEATS=[.125,.25,1/3,.375,.5,2/3,.75,1,1.5,2];
export const beatName=v=>({'.125':'1/32','.25':'1/16','.375':'1/16.','.5':'1/8','.75':'1/8.','1':'1/4','1.5':'1/4.','2':'1/2'})[String(+v.toFixed(4)).replace(/^0/,'')]||(v<.4?'1/8T':'1/4T');
const curves={},T3=Math.tanh(.3);
function curve(kind){if(curves[kind])return curves[kind];const n=4097,c=new Float32Array(n);for(let i=0;i<n;i++){const x=(i/(n-1)*2-1)*8;let y;
  if(kind==='tanh')y=Math.tanh(x);else if(kind==='tube')y=(Math.tanh(x+.3)-T3)/(1-T3*T3);else if(kind==='crunch')y=x<0?x/(1+(-x)**2)**.5*.88:x/(1+x**3)**(1/3);else if(kind==='hard')y=x<0?x/(1+(-x)**3)**(1/3)*.9:x/(1+x**5)**.2;else if(kind==='diode')y=x/(1+Math.abs(x)**2.5)**.4;else if(kind==='fuzz')y=clamp(x*3+.35,-1,.8)-.35;else if(kind==='abs')y=Math.abs(x);else y=clamp(x,-1,1);c[i]=y}
  const m=c[(n-1)/2],k=kind==='fuzz'?.8:1;for(let i=0;i<n;i++)c[i]=(c[i]-m)*k;return curves[kind]=c}
/** Waveshaper with input spanning +-8, so preceding gain sets the drive. */
const shaper=(ctx,kind)=>{const a=G(ctx,1/8),w=worklet(ctx,'shape',{processorOptions:{curve:curve(kind)}});a.connect(w);return{in:a,out:w,pre:a.gain}};
const wetdry=(ctx,mix)=>{const i=G(ctx),o=G(ctx),d=G(ctx,1-mix*.0),w=G(ctx,mix);i.connect(d).connect(o);w.connect(o);const m=(v,t)=>{set(w.gain,v,t,ctx);set(d.gain,v<=.5?1:2-2*v,t,ctx)};d.gain.value=mix<=.5?1:2-2*mix;return{i,o,w,m}};
const lfo=(ctx,f,type='sine')=>{const o=new OscillatorNode(ctx,{frequency:f,type});o.start();return o};
const irs=new Map();
export function impulse(ctx,size,damp,pre=.01){const k=[size.toFixed(2),damp.toFixed(2),pre.toFixed(3),ctx.sampleRate].join();if(irs.has(k))return irs.get(k);
  const sr=ctx.sampleRate,n=Math.ceil(sr*(size*1.15+pre)),b=new AudioBuffer({length:n,numberOfChannels:2,sampleRate:sr}),pn=Math.floor(pre*sr);let en=0;
  for(let c=0;c<2;c++){const d=b.getChannelData(c),r=rng(77+c*13);let lp=0,lp2=0;
    for(let i=pn;i<n;i++){const t=(i-pn)/sr,x=r()*2-1;const f=Math.exp(-t*(2+damp*9)/size)*(1-damp*.55);lp+=(x-lp)*clamp(f+.04,.03,1);lp2+=(lp-lp2)*.004;const bu=1-Math.exp(-t*90);d[i]=(lp-lp2)*Math.exp(-6.9*t/size)*bu}
    for(let e=0;e<9;e++){const q=pn+Math.floor(sr*(.004+.055*Math.min(1,size/1.5)*(e+r())/9));if(q<n)d[q]+=(r()>.5?1:-1)*.55*(1-e/11)}
    for(let i=0;i<n;i++)en+=d[i]*d[i]}
  const g=1.0/Math.sqrt(en/2);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]*=g}
  if(irs.size>24)irs.delete(irs.keys().next().value);irs.set(k,b);return b}
/** Spring tank: a train of dispersed echoes, each a short downward chirp, slightly different left and right. */
function springIR(ctx,size){const k='spring'+size.toFixed(2)+ctx.sampleRate;if(irs.has(k))return irs.get(k);const sr=ctx.sampleRate,n=Math.ceil(sr*size*1.1),b=new AudioBuffer({length:n,numberOfChannels:2,sampleRate:sr});let en=0;
  for(let c=0;c<2;c++){const d=b.getChannelData(c),r=rng(31+c*7);for(const T of[.0331+c*.0011,.0413-c*.0013])for(let e=0,t0=.006;t0<size;e++,t0=.006+e*T){const L=.012+e*.0045,N=Math.min(n-1-(t0*sr|0),L*sr|0),a=Math.exp(-6.9*t0/size)*(e%2?-1:1)*(.7+r()*.6)/Math.sqrt(1+e);let ph=r()*6;for(let i=0;i<N;i++){const x=i/N;ph+=2*Math.PI*(4200*(1-x)**2+260)/sr;d[(t0*sr|0)+i]+=Math.sin(ph)*a*Math.sin(Math.PI*x)}}for(const v of d)en+=v*v}
  const g=.9/Math.sqrt(en/2);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]*=g}irs.set(k,b);return b}
const BQ=c=>(type,frequency,gain=0,Q=.7)=>new BiquadFilterNode(c,{type,frequency,gain,Q});
/* Speaker cabinets. Each is a curve of [Hz, dB] points typical of its kind, with the uneven peaks and notches of a real cone and a
   close microphone added from a fixed seed, turned into a minimum-phase impulse response. All of them are Woodshed's own, not captures. */
export const CABS=['1x12 Open Back','2x12 Open Back','4x10 Open Back','2x12 Chime','4x12 Closed','4x12 Modern','1x8 Practice','8x10 Bass','1x15 Bass','No Cabinet'];
const CAB=[
 [2.5,[50,-20,85,-5,130,1,250,0,450,-2.5,900,-.5,1600,1.5,2600,4.5,3600,4,4600,0,5600,-9,7500,-22,12000,-40]],
 [2.2,[50,-18,80,-3,120,2,250,.5,500,-3,1000,-1,1800,1.5,2800,4,4200,4.5,5400,-1,6500,-10,8500,-24,12000,-38]],
 [2.6,[50,-18,75,-3,115,2.5,240,1,420,-1.5,900,.5,1700,3,2700,4,3800,5,5000,1,6200,-8,8000,-22,12000,-38]],
 [3,[60,-20,95,-5,150,1,300,-.5,500,-3,1000,0,1900,3,3000,5.5,4400,6.5,5600,2,6800,-7,9000,-22,13000,-38]],
 [2.8,[45,-20,75,-3,115,3.5,220,1,400,-3,750,0,1300,3,2100,5,2900,5.5,3900,3,4800,-5,6000,-17,8000,-32,12000,-48]],
 [3,[40,-16,65,-1,105,5,200,1.5,420,-5,800,-3,1500,1,2400,5,3400,6.5,4600,3,5400,-6,6800,-20,9000,-36,13000,-50]],
 [4,[90,-22,150,-6,230,2,400,1.5,700,2,1200,3,2000,5,2900,4,3800,-2,4800,-12,7000,-28,11000,-42]],
 [1.8,[28,-12,42,-1,90,3,200,1,500,-2,1000,0,1800,3,2800,1,4000,-6,5500,-18,9000,-36]],
 [1.6,[24,-10,36,1,75,4,180,1,400,-3,800,-2,1500,-1,2600,-6,3800,-16,6000,-32]],null];
function fft(re,im,inv){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let L=2;L<=n;L<<=1){const a=(inv?2:-2)*Math.PI/L,h=L>>1;for(let k=0;k<h;k++){const c=Math.cos(a*k),q=Math.sin(a*k);for(let i=k;i<n;i+=L){const x=re[i+h]*c-im[i+h]*q,y=re[i+h]*q+im[i+h]*c;re[i+h]=re[i]-x;im[i+h]=im[i]-y;re[i]+=x;im[i]+=y}}}if(inv)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}}
function cabIR(ctx,i){const key='cab'+i+ctx.sampleRate;if(cabs.has(key))return cabs.get(key);const sr=ctx.sampleRate,N=8192,[rip,P]=CAB[i],re=new Float64Array(N),im=new Float64Array(N),r=rng(401+i*37),W=[];
  for(let f=500;f<7500;f*=1.045+r()*.05)W.push([f,(r()*2-1)*rip*clamp(f/1500,.35,1.25),.018+r()*.03]);
  for(let k=0;k<=N/2;k++){const f=Math.max(12,k*sr/N);let a=0;while(a<P.length-4&&P[a+2]<f)a+=2;const t=Math.log(f/P[a])/Math.log(P[a+2]/P[a]);let d=P[a+1]+(P[a+3]-P[a+1])*clamp(t,-3,1.6);for(const[w,g,q]of W){const x=Math.log(f/w)/q;if(x*x<20)d+=g*Math.exp(-x*x/2)}re[k]=Math.log(10)/20*Math.max(-75,d);if(k&&k<N/2)re[N-k]=re[k]}
  fft(re,im,true);for(let k=1;k<N/2;k++){re[k]*=2;re[N-k]=0}im.fill(0);fft(re,im);for(let k=0;k<N;k++){const m=Math.exp(re[k]),a=im[k];re[k]=m*Math.cos(a);im[k]=m*Math.sin(a)}fft(re,im,true);
  const L=Math.round(sr*.045),b=new AudioBuffer({length:L,sampleRate:sr,numberOfChannels:1}),d=b.getChannelData(0);for(let k=0;k<L;k++)d[k]=re[k]*(k>L*.6?.5+.5*Math.cos(Math.PI*(k-L*.6)/(L*.4)):1);cabs.set(key,b);return b}
const cabs=new Map();
function cabinet(c,i,mic){const B=BQ(c),m=B('highshelf',2200,(mic-.5)*12);if(!CAB[i])return{in:m,out:m,mic:m};const v=new ConvolverNode(c,{disableNormalization:true,buffer:cabIR(c,i)});v.connect(m);return{in:v,out:m,mic:m}}
export const AMPS=['Clean Combo','Tweed','Chime','Stack','High Gain','Bass Rig','Black Panel','Jazz Clean','Brit Crunch','Boutique Lead','Small Practice','Doom Wall','Acoustic Preamp','Bass Modern','Bass Tube Stack'];
/* hp: input high pass. low: bass trimmed before the drive so chords stay clear. edge: [Hz, dB] lifted before the drive, which is where the bite
   comes from. g: gain knob range. two: second preamp stage. v: fixed bass, mid, treble voicing in dB. pw: how hard the power stage works. */
/* Trim in dB per model, so switching amps keeps a similar loudness. */
const AMP_DB=[-1.7,-3.1,-5.6,-10.5,-10,-.5,-2.6,-2.3,-10.8,-8.8,-9.2,-5,-1,-1,-1.5];
const AMP=[
 {hp:60,low:-3,g:[.3,4],k:'tube',mid:500,v:[-1,-1.5,3],pw:.5,cab:0},
 {hp:75,low:-6,edge:[1100,4],g:[2,70],k:'crunch',mid:600,v:[2,2,0],pw:2,cab:2},
 {hp:110,low:-8,edge:[2600,6],g:[1.6,80],k:'crunch',mid:900,v:[-.5,0,-.5],pw:1.6,cab:3},
 {hp:100,low:-10,edge:[1500,7],g:[5,190],k:'crunch',two:2.6,mid:750,v:[3,3,0],pw:2,cab:4},
 {hp:130,low:-14,edge:[1100,6],g:[14,420],k:'hard',two:6,mid:650,v:[5,-3,2],pw:1.2,cab:5},
 {hp:30,low:0,g:[.5,12],k:'tube',mid:450,v:[2,-1,1],pw:.8,cab:7},
 {hp:60,low:-4,edge:[2200,3],g:[.35,18],k:'tube',mid:450,v:[1,-4,3],pw:.9,cab:1},
 {hp:50,low:-1,g:[.2,1.6],k:'tanh',mid:550,v:[0,-1,2],pw:.25,cab:1},
 {hp:110,low:-9,edge:[1900,6.5],g:[5,190],k:'hard',two:2,mid:900,v:[2,4,-1.5],pw:2.4,cab:4},
 {hp:100,low:-9,edge:[900,6],g:[4,160],k:'tube',two:3.5,mid:700,v:[1,5,-3],pw:1.4,cab:0},
 {hp:170,low:-6,edge:[1700,6],g:[3,120],k:'diode',mid:1000,v:[-1,4,-1.5],pw:1.8,cab:6},
 {hp:45,low:-3,g:[4,120],k:'fuzz',mid:400,v:[5,1,-1],pw:1.8,cab:4},
 {hp:45,low:0,g:[.12,.9],k:'tanh',mid:900,v:[-1,-2,2],pw:.2,cab:9},
 {hp:28,low:0,g:[.25,5],k:'tanh',mid:650,v:[1.5,-3,4],pw:.4,cab:7},
 {hp:35,low:-2,g:[1,30],k:'tube',mid:500,v:[3,2,1],pw:1.5,cab:7}];
import {PlugNode} from './plugins.js';
import {model,cabinetOf,atRate} from './captures.js';
let namCode=null;export const setNam=b=>namCode=b;
const sgn=v=>(v>0?'+':'')+v.toFixed(1)+' dB';
export const FX={
 vst:{name:'Plugin',group:'Plugins',ps:[],build:(c,p,e,f)=>new PlugNode(c,f.vst,f.id,false)},
 comp:{name:'Compressor',group:'Dynamics',ps:[['thr','Threshold',-60,0,-20,dB],['ratio','Ratio',1,20,3,v=>v.toFixed(1)+':1'],['att','Attack',.001,.2,.008,ms],['rel','Release',.02,1,.12,ms],['gain','Gain',0,24,0,dB]],
  build(c,p){const n=worklet(c,'comp',{numberOfInputs:2,outputChannelCount:[2]});for(const k in p)n.parameters.get(k).value=p[k];const r={in:n,out:n,gr:0,set:(k,v,t)=>set(n.parameters.get(k),v,t,c)};n.port.onmessage=e=>r.gr=e.data;let from=null;
   /** Another track's sound decides how much this turns down. low: only its deep part, so that a kick is heard and the cymbals are not. */
   r.listen=(node,low,on)=>{n.parameters.get('low').value=low?1:0;n.parameters.get('key').value=on?1:0;if(node===from)return;try{from?.disconnect(n,0,1)}catch{}from=node;node?.connect(n,0,1)};const st=()=>{try{from?.disconnect(n,0,1)}catch{}};r.stop=st;return r}},
 gate:{name:'Noise Gate',group:'Dynamics',ps:[['thr','Threshold',-80,-10,-50,dB],['rel','Release',.02,1,.12,ms]],
  build(c,p){const n=worklet(c,'gate',{outputChannelCount:[2],parameterData:p});return{in:n,out:n,set:(k,v,t)=>set(n.parameters.get(k),v,t,c)}}},
 limit:{name:'Limiter',group:'Dynamics',ps:[['gain','Input Gain',0,18,0,dB],['ceil','Ceiling',-12,0,-.3,dB]],
  build(c,p){const n=worklet(c,'limit',{outputChannelCount:[2],parameterData:p});return{in:n,out:n,set:(k,v,t)=>set(n.parameters.get(k),v,t,c)}}},
 exciter:{name:'Exciter',group:'Dynamics',ps:[['freq','Frequency',1500,9000,4000,hz],['amt','Amount',0,1,.3,pct]],
  build(c,p){const i=G(c),o=G(c),f=new BiquadFilterNode(c,{type:'highpass',frequency:p.freq}),s=shaper(c,'tube'),w=G(c,p.amt*.6);s.pre.value=.5;i.connect(o);i.connect(f).connect(s.in);s.out.connect(w).connect(o);return{in:i,out:o,set:(k,v,t)=>k==='freq'?set(f.frequency,v,t,c):set(w.gain,v*.6,t,c)}}},
 amp:{name:'Amp',group:'Amps & Pedals',ps:[['model','Model',0,AMPS.length-1,0,sw(AMPS)],['gain','Gain',0,1,.4,pct],['bass','Bass',0,1,.5,pct],['mid','Mids',0,1,.5,pct],['treble','Treble',0,1,.5,pct],['pres','Presence',0,1,.5,pct],['out','Master',0,1,.6,pct],['cab','Cabinet',0,CABS.length,0,sw(['Matched',...CABS])],['mic','Mic Tone',0,1,.5,pct]],rebuild:['model','cab'],
  build(c,p){const A=AMP[Math.round(p.model)]||AMP[0],B=BQ(c),V=A.v,dg=v=>A.g[0]*(A.g[1]/A.g[0])**v;
   // Level each stage for a typical guitar (-18 dBFS), so the gain knob changes the sound more than the loudness.
   const sat=v=>{const x=Math.tanh(dg(v)*.125);return A.two?Math.tanh(A.two*x):x},nm=v=>.35/sat(v),tr=db2g(AMP_DB[AMP.indexOf(A)]),lv=()=>p.out*.42*tr/Math.tanh(A.pw*.35);
   const i=G(c),s1=shaper(c,A.k),n1=G(c,nm(p.gain)),b=B('lowshelf',140,V[0]+(p.bass-.5)*24),m=B('peaking',A.mid,V[1]+(p.mid-.5)*20,.8),t=B('highshelf',2400,V[2]+(p.treble-.5)*22),s3=shaper(c,'tanh'),pr=B('peaking',4000,(p.pres-.5)*14,.8),cb=cabinet(c,p.cab>=.5?Math.round(p.cab)-1:A.cab,p.mic),o=G(c,lv());
   s1.pre.value=dg(p.gain)/8;s3.pre.value=A.pw/8;const E=A.edge||[1000,0];chain(i,B('highpass',A.hp),B('lowshelf',180,A.low),B('peaking',E[0],E[1],.6),s1.in);let q=chain(s1.out,B('highpass',30)).out;
   if(A.two){const s2=shaper(c,'tube');s2.pre.value=A.two/8;q=chain(q,B('lowpass',8000),s2.in)&&chain(s2.out,B('highpass',30)).out}
   chain(q,n1,B('lowshelf',180,-A.low*(A.edge?.35:.7)),b,m,t,s3.in);chain(s3.out,pr,cb.in);cb.out.connect(o);p={...p};
   return{in:i,out:o,set(k,v,tm){p[k]=v;if(k==='gain'){set(s1.pre,dg(v)/8,tm,c);set(n1.gain,nm(v),tm,c)}else if(k==='out')set(o.gain,lv(),tm,c);else if(k==='mic')set(cb.mic.gain,(v-.5)*12,tm,c);else{const q={bass:[b,24,V[0]],mid:[m,20,V[1]],treble:[t,22,V[2]],pres:[pr,14,0]}[k];if(q)set(q[0].gain,q[2]+(v-.5)*q[1],tm,c)}}}}},
 cab:{name:'Speaker Cabinet',group:'Amps & Pedals',ps:[['type','Cabinet',0,CABS.length-1,0,sw(CABS)],['mic','Mic Tone',0,1,.5,pct],['level','Level',-18,12,0,dB]],rebuild:['type'],
  build(c,p){const k=cabinet(c,Math.round(p.type),p.mic),o=G(c,db2g(p.level));k.out.connect(o);return{in:k.in,out:o,set:(q,v,t)=>q==='mic'?set(k.mic.gain,(v-.5)*12,t,c):set(o.gain,db2g(v),t,c)}}},
 nam:{name:'Amp Capture',group:'Amps & Pedals',ps:[['drive','Input',-20,20,0,sgn],['level','Level',-20,20,0,sgn],['mix','Mix',0,1,1,pct]],
  build(c,p,e,f){const w=wetdry(c,p.mix),m=f?.cap&&model(f.cap.sid),a=G(c,db2g(p.drive)),o=G(c,db2g(p.level));if(m&&namCode){const n=worklet(c,'nam',{outputChannelCount:[1],channelCount:1,channelCountMode:'explicit',processorOptions:{code:namCode,...m}});chain(w.i,a,n,o,w.w)}else chain(w.i,a,o,w.w);
   return{in:w.i,out:w.o,set:(k,v,t)=>k==='mix'?w.m(v,t):set((k==='drive'?a:o).gain,db2g(v),t,c)}}},
 ir:{name:'Cabinet File',group:'Amps & Pedals',ps:[['level','Level',-20,20,0,sgn],['mix','Mix',0,1,1,pct]],
  build(c,p,e,f){const w=wetdry(c,p.mix),d=f?.ir&&cabinetOf(f.ir.asset),o=G(c,db2g(p.level));if(d){const L=atRate(d,c.sampleRate),b=new AudioBuffer({length:L[0].length,sampleRate:c.sampleRate,numberOfChannels:L.length});L.forEach((x,i)=>b.getChannelData(i).set(x));chain(w.i,new ConvolverNode(c,{disableNormalization:true,buffer:b}),o,w.w)}else chain(w.i,o,w.w);return{in:w.i,out:w.o,set:(k,v,t)=>k==='mix'?w.m(v,t):set(o.gain,db2g(v),t,c)}}},
 boost:{name:'Clean Boost',group:'Amps & Pedals',ps:[['gain','Boost',0,24,8,dB],['tight','Tighten',20,400,20,hz],['tone','Treble',-12,12,0,dB]],
  build(c,p){const B=BQ(c),h=B('highpass',p.tight),t=B('highshelf',2500,p.tone),g=G(c,db2g(p.gain));chain(h,t,g);return{in:h,out:g,set:(k,v,tm)=>k==='gain'?set(g.gain,db2g(v),tm,c):k==='tone'?set(t.gain,v,tm,c):set(h.frequency,v,tm,c)}}},
 od:{name:'Overdrive',group:'Amps & Pedals',ps:[['drive','Drive',0,1,.4,pct],['tone','Tone',0,1,.5,pct],['level','Level',0,1,.7,pct]],
  build(c,p){const B=BQ(c),h=B('highpass',40),pre=B('lowshelf',350,-7),s=shaper(c,'tube'),post=B('lowshelf',350,5),l=B('lowpass',900*10**p.tone,0,.5),o=G(c);const d=v=>1+v*v*45,lv=()=>p.level*.26/Math.tanh(d(p.drive)*.13);p={...p};s.pre.value=d(p.drive)/8;o.gain.value=lv();chain(h,pre,s.in);chain(s.out,post,l,B('highpass',22),o);
   return{in:h,out:o,set(k,v,t){p[k]=v;if(k==='tone')set(l.frequency,900*10**v,t,c);else{set(s.pre,d(p.drive)/8,t,c);set(o.gain,lv(),t,c)}}}}},
 dist:{name:'Distortion',group:'Amps & Pedals',ps:[['drive','Distortion',0,1,.55,pct],['mid','Mids',-15,15,0,dB],['tone','Tone',0,1,.5,pct],['level','Level',0,1,.6,pct]],
  build(c,p){const B=BQ(c),h=B('highpass',110),s=shaper(c,'diode'),m=B('peaking',650,p.mid,.8),l=B('lowpass',1200*7**p.tone,0,.6),o=G(c,p.level*.3),d=v=>(4+v*v*140)/8;s.pre.value=d(p.drive);chain(h,s.in);chain(s.out,B('lowshelf',160,4),m,l,B('highpass',25),o);
   return{in:h,out:o,set:(k,v,t)=>k==='drive'?set(s.pre,d(v),t,c):k==='mid'?set(m.gain,v,t,c):k==='tone'?set(l.frequency,1200*7**v,t,c):set(o.gain,v*.3,t,c)}}},
 fuzz:{name:'Fuzz',group:'Amps & Pedals',ps:[['drive','Fuzz',0,1,.7,pct],['tone','Tone',0,1,.5,pct],['level','Level',0,1,.5,pct]],
  build(c,p){const h=new BiquadFilterNode(c,{type:'highpass',frequency:90}),s=shaper(c,'fuzz'),l=new BiquadFilterNode(c,{type:'lowpass',frequency:600*12**p.tone}),b=new BiquadFilterNode(c,{type:'highpass',frequency:25}),o=G(c,p.level*.35);s.pre.value=(4+p.drive*120)/8;chain(h,s.in);chain(s.out,l,b,o);
   return{in:h,out:o,set(k,v,t){k==='tone'?set(l.frequency,600*12**v,t,c):k==='drive'?set(s.pre,(4+v*120)/8,t,c):set(o.gain,v*.35,t,c)}}}},
 wah:{name:'Auto Wah',group:'Amps & Pedals',ps:[['sens','Sensitivity',0,1,.5,pct],['base','Base',200,1500,450,hz],['res','Resonance',1,12,5,num],['mix','Mix',0,1,.8,pct]],
  build(c,p){const w=wetdry(c,p.mix),f=new BiquadFilterNode(c,{type:'bandpass',frequency:p.base,Q:p.res*.5}),a=new WaveShaperNode(c,{curve:new Float32Array([1,0,1])}),l=new BiquadFilterNode(c,{type:'lowpass',frequency:9,Q:.5}),g=G(c,p.sens*9000),mk=G(c,2);w.i.connect(f).connect(mk).connect(w.w);w.i.connect(a).connect(l).connect(g).connect(f.detune);return{in:w.i,out:w.o,set(k,v,t){k==='mix'?w.m(v,t):k==='sens'?set(g.gain,v*9000,t,c):k==='base'?set(f.frequency,v,t,c):set(f.Q,v*.5,t,c)}}}},
 chorus:{name:'Chorus',group:'Modulation',ps:[['rate','Rate',.05,6,.8,hz1],['depth','Depth',0,1,.4,pct],['mix','Mix',0,1,.4,pct]],
  build(c,p){const w=wetdry(c,p.mix),m=new ChannelMergerNode(c,{numberOfInputs:2}),s=G(c);s.channelCount=1;s.channelCountMode='explicit';w.i.connect(s);const L=[0,1].map(k=>{const d=new DelayNode(c,{delayTime:.012+k*.004,maxDelayTime:.06}),o=lfo(c,p.rate*(1+k*.13)),g=G(c,p.depth*.005*(k?-1:1));o.connect(g).connect(d.delayTime);s.connect(d).connect(m,0,k);return{o,g}});m.connect(w.w);
   return{in:w.i,out:w.o,stop:()=>L.forEach(x=>x.o.stop()),set(k,v,t){k==='mix'?w.m(v,t):L.forEach((x,i)=>k==='rate'?set(x.o.frequency,v*(1+i*.13),t,c):set(x.g.gain,v*.005*(i?-1:1),t,c))}}}},
 flanger:{name:'Flanger',group:'Modulation',ps:[['rate','Rate',.02,4,.25,hz1],['depth','Depth',0,1,.6,pct],['fb','Feedback',0,.92,.5,pct],['mix','Mix',0,1,.5,pct]],
  build(c,p){const w=wetdry(c,p.mix),d=new DelayNode(c,{delayTime:.005,maxDelayTime:.04}),o=lfo(c,p.rate,'triangle'),g=G(c,p.depth*.0028),f=G(c,p.fb);o.connect(g).connect(d.delayTime);w.i.connect(d).connect(w.w);d.connect(f).connect(d);return{in:w.i,out:w.o,stop:()=>o.stop(),set(k,v,t){k==='mix'?w.m(v,t):k==='rate'?set(o.frequency,v,t,c):k==='fb'?set(f.gain,v,t,c):set(g.gain,v*.0028,t,c)}}}},
 phaser:{name:'Phaser',group:'Modulation',ps:[['rate','Rate',.03,6,.5,hz1],['depth','Depth',0,1,.6,pct],['fb','Feedback',0,.85,.35,pct],['mix','Mix',0,1,.5,pct]],
  build(c,p){const w=wetdry(c,p.mix),o=lfo(c,p.rate),g=G(c,p.depth*2400),f=G(c,p.fb),A=[350,500,800,1200,1700,2400].map(frequency=>new BiquadFilterNode(c,{type:'allpass',frequency,Q:.6}));o.connect(g);A.forEach(a=>g.connect(a.detune));const q=G(c),fd=new DelayNode(c,{delayTime:.003});w.i.connect(q);chain(q,...A,w.w);A.at(-1).connect(f).connect(fd).connect(q);return{in:w.i,out:w.o,stop:()=>o.stop(),set(k,v,t){k==='mix'?w.m(v,t):k==='rate'?set(o.frequency,v,t,c):k==='fb'?set(f.gain,v,t,c):set(g.gain,v*2400,t,c)}}}},
 trem:{name:'Tremolo',group:'Modulation',ps:[['rate','Rate',.1,14,5,hz1],['depth','Depth',0,1,.5,pct],['pan','Auto Pan',0,1,0,sw(['Off','On'])]],rebuild:['pan'],
  build(c,p){const i=G(c),o=lfo(c,p.rate);if(p.pan>.5){const n=new StereoPannerNode(c),g=G(c,p.depth);o.connect(g).connect(n.pan);i.connect(n);return{in:i,out:n,stop:()=>o.stop(),set:(k,v,t)=>k==='rate'?set(o.frequency,v,t,c):set(g.gain,v,t,c)}}
   const n=G(c,1-p.depth/2),g=G(c,p.depth/2);o.connect(g).connect(n.gain);i.connect(n);return{in:i,out:n,stop:()=>o.stop(),set(k,v,t){if(k==='rate')set(o.frequency,v,t,c);else{set(g.gain,v/2,t,c);set(n.gain,1-v/2,t,c)}}}}},
 rotary:{name:'Rotary Speaker',group:'Modulation',ps:[['speed','Speed',0,1,.3,pct],['depth','Depth',0,1,.6,pct],['mix','Mix',0,1,.8,pct]],
  build(c,p){const w=wetdry(c,p.mix),r=v=>.6+v*6.2,o=lfo(c,r(p.speed)),d=new DelayNode(c,{delayTime:.003,maxDelayTime:.02}),g1=G(c,p.depth*.0006),a=G(c,.85),g2=G(c,p.depth*.25),n=new StereoPannerNode(c),g3=G(c,p.depth*.7);o.connect(g1).connect(d.delayTime);o.connect(g2).connect(a.gain);const ph=new DelayNode(c,{delayTime:.05});o.connect(ph).connect(g3).connect(n.pan);w.i.connect(d).connect(a).connect(n).connect(w.w);return{in:w.i,out:w.o,stop:()=>o.stop(),set(k,v,t){if(k==='mix')w.m(v,t);else if(k==='speed')o.frequency.setTargetAtTime(r(v),t??c.currentTime,.5);else{set(g1.gain,v*.0006,t,c);set(g2.gain,v*.25,t,c);set(g3.gain,v*.7,t,c)}}}}},
 ring:{name:'Ring Modulator',group:'Modulation',ps:[['freq','Frequency',10,2000,200,hz],['mix','Mix',0,1,.5,pct]],
  build(c,p){const w=wetdry(c,p.mix),o=lfo(c,p.freq),m=G(c,0);o.connect(m.gain);w.i.connect(m).connect(w.w);return{in:w.i,out:w.o,stop:()=>o.stop(),set:(k,v,t)=>k==='mix'?w.m(v,t):set(o.frequency,v,t,c)}}},
 echo:{name:'Tape Echo',group:'Echo & Reverb',ps:[['time','Note',.125,2,.75,beatName,BEATS],['fb','Repeat',0,.95,.35,pct],['tone','Tone',600,12000,3500,hz],['mix','Mix',0,1,.3,pct]],
  build(c,p,env){const w=wetdry(c,p.mix),sec=v=>clamp(v*60/env.bpm,.01,4),d=new DelayNode(c,{delayTime:sec(p.time),maxDelayTime:4.1}),f=G(c,p.fb),l=new BiquadFilterNode(c,{type:'lowpass',frequency:p.tone,Q:.3}),h=new BiquadFilterNode(c,{type:'highpass',frequency:90,Q:.3}),x=new DelayNode(c,{delayTime:.011}),pn=new StereoPannerNode(c,{pan:.0});p={...p};
   w.i.connect(d).connect(l).connect(h).connect(w.w);h.connect(f).connect(d);return{in:w.i,out:w.o,tail:4,set(k,v,t){p[k]=v;k==='mix'?w.m(v,t):k==='fb'?set(f.gain,v,t,c):k==='tone'?set(l.frequency,v,t,c):d.delayTime.setTargetAtTime(sec(v),t??c.currentTime,.05)},tempo(b){env={...env,bpm:b};d.delayTime.setTargetAtTime(sec(p.time),c.currentTime,.05)}}}},
 reverb:{name:'Space Reverb',group:'Echo & Reverb',ps:[['size','Size',.2,10,2,ms],['damp','Damping',0,1,.5,pct],['mix','Mix',0,1,.3,pct]],rebuild:['size','damp'],
  build(c,p){const w=wetdry(c,p.mix),v=new ConvolverNode(c,{disableNormalization:true,buffer:impulse(c,p.size,p.damp)});w.i.connect(v).connect(w.w);return{in:w.i,out:w.o,set:(k,x,t)=>k==='mix'&&w.m(x,t)}}},
 filt:{name:'Sweep Filter',group:'Filter & Lo-fi',ps:[['type','Type',0,2,0,sw(['Low Pass','Band Pass','High Pass'])],['cut','Cutoff',40,16000,1500,hz],['res','Resonance',.3,20,2,num],['rate','LFO Rate',.02,10,.3,hz1],['depth','LFO Depth',0,1,0,pct]],rebuild:['type'],
  build(c,p){const f=new BiquadFilterNode(c,{type:['lowpass','bandpass','highpass'][Math.round(p.type)],frequency:p.cut,Q:p.res}),o=lfo(c,Math.max(.02,p.rate)),g=G(c,p.depth*3600);o.connect(g).connect(f.detune);return{in:f,out:f,stop:()=>o.stop(),set(k,v,t){k==='cut'?set(f.frequency,v,t,c):k==='res'?set(f.Q,v,t,c):k==='rate'?set(o.frequency,v,t,c):set(g.gain,v*3600,t,c)}}}},
 crush:{name:'Bit Crusher',group:'Filter & Lo-fi',ps:[['bits','Bits',2,16,8,v=>v.toFixed(0)],['rate','Sample Rate',.02,1,.4,pct],['mix','Mix',0,1,.7,pct]],
  build(c,p){const w=wetdry(c,p.mix),n=worklet(c,'crush',{outputChannelCount:[2],parameterData:{bits:p.bits,rate:p.rate}});w.i.connect(n).connect(w.w);return{in:w.i,out:w.o,set:(k,v,t)=>k==='mix'?w.m(v,t):set(n.parameters.get(k),v,t,c)}}},
 tune:{name:'Pitch Correction',group:'Pitch & Stereo',ps:[['amt','Amount',0,1,1,pct],['speed','Speed',0,1,.8,pct],['shift','Shift',-12,12,0,v=>(v>0?'+':'')+v.toFixed(0)+' st']],
  build(c,p,env){const sc=()=>SCALES[env.mode].map(x=>(x+env.key)%12),n=worklet(c,'tune',{outputChannelCount:[2],parameterData:p,processorOptions:{scale:sc()}});return{in:n,out:n,set:(k,v,t)=>set(n.parameters.get(k),v,t,c),key(e){env=e;n.port.postMessage(sc())}}}},
 width:{name:'Stereo Width',group:'Pitch & Stereo',ps:[['w','Width',0,2,1.3,pct]],
  build(c,p){const i=G(c),s=new ChannelSplitterNode(c,{numberOfOutputs:2}),m=new ChannelMergerNode(c,{numberOfInputs:2}),a=[0,1].map(()=>G(c,(1+p.w)/2)),b=[0,1].map(()=>G(c,(1-p.w)/2));i.channelCount=2;i.channelCountMode='explicit';i.connect(s);for(const k of[0,1]){s.connect(a[k],k);a[k].connect(m,0,k);s.connect(b[k],k);b[k].connect(m,0,1-k)}return{in:i,out:m,set(k,v,t){a.forEach(x=>set(x.gain,(1+v)/2,t,c));b.forEach(x=>set(x.gain,(1-v)/2,t,c))}}}},
 octave:{name:'Octaver',group:'Amps & Pedals',ps:[['dry','Guitar',0,1,.8,pct],['down','Octave Down',0,1,.6,pct],['up','Octave Up',0,1,0,pct]],
  build(c,p){const B=BQ(c),i=G(c),o=G(c),d=G(c,p.dry),n=worklet(c,'suboct',{outputChannelCount:[1]}),dn=G(c,p.down*1.4),pre=B('lowpass',900),a=new WaveShaperNode(c,{curve:new Float32Array([1,0,1])}),up=G(c,p.up*2.4);i.connect(d).connect(o);i.connect(n).connect(dn).connect(o);chain(i,pre,a,B('highpass',120),up,o);
   return{in:i,out:o,set:(k,v,t)=>k==='dry'?set(d.gain,v,t,c):k==='down'?set(dn.gain,v*1.4,t,c):set(up.gain,v*2.4,t,c)}}},
 wahp:{name:'Pedal Wah',group:'Amps & Pedals',ps:[['pos','Pedal',0,1,.5,pct],['res','Resonance',1,10,4.5,num],['mix','Mix',0,1,1,pct]],
  build(c,p){const w=wetdry(c,p.mix),f=new BiquadFilterNode(c,{type:'bandpass',frequency:380*5.6**p.pos,Q:p.res}),g=G(c,2.4);chain(w.i,f,g,w.w);return{in:w.i,out:w.o,set:(k,v,t)=>k==='mix'?w.m(v,t):k==='res'?set(f.Q,v,t,c):set(f.frequency,380*5.6**v,t,c)}}},
 swell:{name:'Auto Swell',group:'Amps & Pedals',ps:[['time','Swell Time',.05,3,.6,ms],['thr','Sensitivity',-60,-10,-38,dB]],
  build(c,p){const n=worklet(c,'swell',{outputChannelCount:[2],parameterData:p});return{in:n,out:n,set:(k,v,t)=>set(n.parameters.get(k),v,t,c)}}},
 deess:{name:'De-esser',group:'Dynamics',ps:[['freq','Frequency',2500,11000,6000,hz],['thr','Threshold',-60,0,-34,dB],['amt','Reduction',0,24,10,dB]],
  build(c,p){const n=worklet(c,'deess',{outputChannelCount:[2],parameterData:p});return{in:n,out:n,set:(k,v,t)=>set(n.parameters.get(k),v,t,c)}}},
 trans:{name:'Punch Shaper',group:'Dynamics',ps:[['att','Attack',-1,1,.4,pct],['sus','Sustain',-1,1,0,pct],['gain','Gain',-12,12,0,dB]],
  build(c,p){const n=worklet(c,'trans',{outputChannelCount:[2],parameterData:p});return{in:n,out:n,set:(k,v,t)=>set(n.parameters.get(k),v,t,c)}}},
 vibe:{name:'Swirl Vibe',group:'Modulation',ps:[['rate','Rate',.1,9,1.4,hz1],['depth','Depth',0,1,.7,pct],['mix','Mix',0,1,.5,pct]],
  build(c,p){const w=wetdry(c,p.mix),o=lfo(c,p.rate),g=G(c,p.depth*1900),A=[90,420,1100,3600].map(frequency=>new BiquadFilterNode(c,{type:'allpass',frequency,Q:.35}));o.connect(g);A.forEach((a,i)=>{const k=G(c,[.7,1,1.15,.8][i]);g.connect(k).connect(a.detune)});chain(w.i,...A,w.w);return{in:w.i,out:w.o,stop:()=>o.stop(),set:(k,v,t)=>k==='mix'?w.m(v,t):k==='rate'?set(o.frequency,v,t,c):set(g.gain,v*1900,t,c)}}},
 vibrato:{name:'Vibrato',group:'Modulation',ps:[['rate','Rate',.5,10,5,hz1],['depth','Depth',0,1,.3,pct]],
  build(c,p){const d=new DelayNode(c,{delayTime:.006,maxDelayTime:.03}),o=lfo(c,p.rate),g=G(c),q=()=>p.depth*.018/(2*Math.PI*p.rate)*2;p={...p};g.gain.value=Math.min(.0055,q());o.connect(g).connect(d.delayTime);return{in:d,out:d,stop:()=>o.stop(),set(k,v,t){p[k]=v;if(k==='rate')set(o.frequency,v,t,c);set(g.gain,Math.min(.0055,q()),t,c)}}}},
 delay:{name:'Digital Delay',group:'Echo & Reverb',ps:[['time','Time',.01,1.5,.12,ms],['fb','Repeat',0,.95,.2,pct],['tone','Tone',600,16000,9000,hz],['mix','Mix',0,1,.3,pct]],
  build(c,p){const w=wetdry(c,p.mix),d=new DelayNode(c,{delayTime:p.time,maxDelayTime:1.6}),l=new BiquadFilterNode(c,{type:'lowpass',frequency:p.tone,Q:.3}),f=G(c,p.fb);chain(w.i,d,l,w.w);l.connect(f).connect(d);return{in:w.i,out:w.o,set:(k,v,t)=>k==='mix'?w.m(v,t):k==='fb'?set(f.gain,v,t,c):k==='tone'?set(l.frequency,v,t,c):d.delayTime.setTargetAtTime(v,t??c.currentTime,.05)}}},
 ping:{name:'Ping Pong Echo',group:'Echo & Reverb',ps:[['time','Note',.125,1.5,.5,beatName,BEATS.filter(b=>b<=1.5)],['fb','Repeat',0,.95,.4,pct],['tone','Tone',600,12000,5000,hz],['mix','Mix',0,1,.3,pct]],
  build(c,p,env){const w=wetdry(c,p.mix),sec=v=>clamp(v*60/env.bpm,.01,4),D=[0,1].map(()=>new DelayNode(c,{delayTime:sec(p.time),maxDelayTime:4.1})),l=new BiquadFilterNode(c,{type:'lowpass',frequency:p.tone,Q:.3}),f=G(c,p.fb),m=new ChannelMergerNode(c,{numberOfInputs:2}),s=G(c);s.channelCount=1;s.channelCountMode='explicit';p={...p};chain(w.i,s,D[0],l,D[1],f,D[0]);l.connect(m,0,0);D[1].connect(m,0,1);m.connect(w.w);const go=t=>D.forEach(d=>d.delayTime.setTargetAtTime(sec(p.time),t??c.currentTime,.05));
   return{in:w.i,out:w.o,set(k,v,t){p[k]=v;k==='mix'?w.m(v,t):k==='fb'?set(f.gain,v,t,c):k==='tone'?set(l.frequency,v,t,c):go(t)},tempo(b){env={...env,bpm:b};go()}}}},
 plate:{name:'Plate Reverb',group:'Echo & Reverb',ps:[['size','Decay',.3,6,1.8,ms],['pre','Pre-delay',0,.2,.02,ms],['low','Low Cut',20,800,180,hz],['mix','Mix',0,1,.25,pct]],rebuild:['size'],
  build(c,p){const w=wetdry(c,p.mix),d=new DelayNode(c,{delayTime:p.pre,maxDelayTime:.25}),h=new BiquadFilterNode(c,{type:'highpass',frequency:p.low}),v=new ConvolverNode(c,{disableNormalization:true,buffer:impulse(c,p.size,.12,.001)});chain(w.i,d,h,v,w.w);return{in:w.i,out:w.o,set:(k,x,t)=>k==='mix'?w.m(x,t):k==='low'?set(h.frequency,x,t,c):k==='pre'&&set(d.delayTime,x,t,c)}}},
 spring:{name:'Spring Reverb',group:'Echo & Reverb',ps:[['size','Decay',.6,4,2,ms],['tone','Tone',800,6000,3200,hz],['mix','Mix',0,1,.25,pct]],rebuild:['size'],
  build(c,p){const w=wetdry(c,p.mix),h=new BiquadFilterNode(c,{type:'highpass',frequency:160}),v=new ConvolverNode(c,{disableNormalization:true,buffer:springIR(c,p.size)}),l=new BiquadFilterNode(c,{type:'lowpass',frequency:p.tone,Q:.5});chain(w.i,h,v,l,w.w);return{in:w.i,out:w.o,set:(k,x,t)=>k==='mix'?w.m(x,t):k==='tone'&&set(l.frequency,x,t,c)}}},
 shimmer:{name:'Shimmer Reverb',group:'Echo & Reverb',ps:[['size','Size',1,10,5,ms],['shim','Shimmer',0,1,.5,pct],['mix','Mix',0,1,.4,pct]],rebuild:['size'],
  build(c,p){const w=wetdry(c,p.mix),n=worklet(c,'shift',{outputChannelCount:[2],parameterData:{semi:12}}),g=G(c,p.shim),v=new ConvolverNode(c,{disableNormalization:true,buffer:impulse(c,p.size,.35,.02)}),l=new BiquadFilterNode(c,{type:'lowpass',frequency:6500});w.i.connect(v);chain(w.i,n,l,g,v,w.w);return{in:w.i,out:w.o,set:(k,x,t)=>k==='mix'?w.m(x,t):k==='shim'&&set(g.gain,x,t,c)}}},
 vowel:{name:'Talk Filter',group:'Filter & Lo-fi',ps:[['vowel','Vowel',0,4,0,v=>'AEIOU'[Math.round(v)]],['rate','Motion Rate',.05,8,.5,hz1],['depth','Motion',0,1,0,pct],['mix','Mix',0,1,.8,pct]],
  build(c,p){const T=[[730,1090,2440],[530,1840,2480],[300,2290,3010],[570,840,2410],[320,870,2240]],w=wetdry(c,p.mix),o=lfo(c,p.rate),g=G(c,p.depth*700),f=v=>{const a=Math.floor(v),x=v-a,A=T[a],B=T[Math.min(4,a+1)];return A.map((q,i)=>q*(B[i]/q)**x)},F=f(p.vowel).map((q,i)=>{const n=new BiquadFilterNode(c,{type:'bandpass',frequency:q,Q:9}),k=G(c,[4,3,2][i]);w.i.connect(n).connect(k).connect(w.w);g.connect(n.detune);return n});o.connect(g);
   return{in:w.i,out:w.o,stop:()=>o.stop(),set(k,v,t){k==='mix'?w.m(v,t):k==='rate'?set(o.frequency,v,t,c):k==='depth'?set(g.gain,v*700,t,c):f(v).forEach((q,i)=>set(F[i].frequency,q,t,c))}}}},
 tape:{name:'Tape Machine',group:'Filter & Lo-fi',ps:[['drive','Saturation',0,1,.35,pct],['wow','Wow & Flutter',0,1,.2,pct],['age','Age',0,1,.3,pct]],
  build(c,p){const B=BQ(c),i=G(c),d=new DelayNode(c,{delayTime:.006,maxDelayTime:.02}),a=lfo(c,.7),b=lfo(c,6.3),ga=G(c,p.wow*.0016),gb=G(c,p.wow*.00012),s=shaper(c,'tube'),q=B('peaking',90,2*p.drive),l=B('lowpass',18000*.18**p.age),h=B('highpass',22+p.age*60),o=G(c),k=v=>1+v*7,lv=v=>1/k(v)**.72;a.connect(ga).connect(d.delayTime);b.connect(gb).connect(d.delayTime);s.pre.value=k(p.drive)/8;o.gain.value=lv(p.drive);chain(i,d,s.in);chain(s.out,q,h,l,o);
   return{in:i,out:o,stop(){a.stop();b.stop()},set(x,v,t){if(x==='drive'){set(s.pre,k(v)/8,t,c);set(o.gain,lv(v),t,c);set(q.gain,2*v,t,c)}else if(x==='wow'){set(ga.gain,v*.0016,t,c);set(gb.gain,v*.00012,t,c)}else{set(l.frequency,18000*.18**v,t,c);set(h.frequency,22+v*60,t,c)}}}}},
 geq:{name:'Graphic EQ',group:'Filter & Lo-fi',ps:[...[100,200,400,800,1600,3200,6400].map(f=>['b'+f,hz(f),-15,15,0,dB]),['level','Level',-15,15,0,dB]],
  build(c,p){const B=BQ(c),N=Object.fromEntries([100,200,400,800,1600,3200,6400].map(f=>['b'+f,B('peaking',f,p['b'+f],1.2)])),o=G(c,db2g(p.level)),L=Object.values(N);chain(...L,o);return{in:L[0],out:o,set:(k,v,t)=>k==='level'?set(o.gain,db2g(v),t,c):set(N[k].gain,v,t,c)}}},
 pitch:{name:'Pitch Shifter',group:'Pitch & Stereo',ps:[['semi','Shift',-12,12,7,v=>(v>0?'+':'')+v.toFixed(0)+' st'],['fine','Fine',-50,50,0,v=>v.toFixed(0)+' ct'],['mix','Mix',0,1,.5,pct]],
  build(c,p){const w=wetdry(c,p.mix),n=worklet(c,'shift',{outputChannelCount:[2],parameterData:{semi:p.semi,fine:p.fine}});chain(w.i,n,w.w);return{in:w.i,out:w.o,set:(k,v,t)=>k==='mix'?w.m(v,t):set(n.parameters.get(k),v,t,c)}}},
 doubler:{name:'Doubler',group:'Pitch & Stereo',ps:[['time','Spread',.008,.05,.022,ms],['det','Detune',0,1,.4,pct],['mix','Mix',0,1,.6,pct]],
  build(c,p){const w=wetdry(c,p.mix),s=G(c);s.channelCount=1;s.channelCountMode='explicit';w.i.connect(s);const L=[-1,1].map((k,i)=>{const d=new DelayNode(c,{delayTime:p.time*(1+i*.37),maxDelayTime:.1}),o=lfo(c,.31+i*.17),g=G(c,p.det*.0018*k),n=new StereoPannerNode(c,{pan:k*.9});o.connect(g).connect(d.delayTime);chain(s,d,n,w.w);return{d,o,g,k,i}});
   return{in:w.i,out:w.o,stop:()=>L.forEach(x=>x.o.stop()),set:(k,v,t)=>k==='mix'?w.m(v,t):L.forEach(x=>k==='time'?x.d.delayTime.setTargetAtTime(v*(1+x.i*.37),t??c.currentTime,.05):set(x.g.gain,v*.0018*x.k,t,c))}}},
};
function hz1(v){return v.toFixed(2)+' Hz'}
/** An effect's name: a plugin goes by its own. */
export const fxName=f=>f.vst?.name||FX[f.type].name;
export const fxDefaults=t=>Object.fromEntries(FX[t].ps.map(q=>[q[0],q[4]]));
export const fxParams=f=>({...fxDefaults(f.type),...f.p});
/* Channel EQ: [hp, lowGain, g1,f1, g2,f2, g3,f3, hiGain,hiFreq, lp] */
export const EQ_DEF=[20,0,0,250,0,1000,0,3500,0,8000,20000];
export function buildEQ(c,b){const N=[],B=(type,frequency,gain,Q)=>{const n=new BiquadFilterNode(c,{type,frequency:Math.min(frequency,c.sampleRate/2-100),gain,Q});N.push(n);return n};
  B('highpass',b[0],0,.7);B('lowshelf',100,b[1],.7);B('peaking',b[3],b[2],.9);B('peaking',b[5],b[4],.9);B('peaking',b[7],b[6],.9);B('highshelf',b[9],b[8],.7);B('lowpass',b[10],0,.7);chain(...N);
  return{in:N[0],out:N.at(-1),nodes:N,update(b){const S=(p,v)=>set(p,Math.min(v,c.sampleRate/2-100),null,c);S(N[0].frequency,b[0]);S(N[1].gain,b[1]);for(let i=0;i<3;i++){S(N[2+i].gain,b[2+i*2]);S(N[2+i].frequency,b[3+i*2])}S(N[5].gain,b[8]);S(N[5].frequency,b[9]);S(N[6].frequency,b[10])},
   response(freqs){const m=new Float32Array(freqs.length),p=new Float32Array(freqs.length),o=new Float32Array(freqs.length).fill(0);for(const n of N){n.getFrequencyResponse(freqs,m,p);for(let i=0;i<o.length;i++)o[i]+=20*Math.log10(m[i]+1e-6)}return o}}}
for(const k in FX)if(k!=='vst'){const f=FX[k].build;FX[k].build=(...a)=>{const up=made,L=made=[];let e;try{e=f(...a)}finally{made=up}if(L.length){const s=e.stop;e.stop=()=>{s?.();for(const n of L)n.port.postMessage({end:1})}}return e}}
