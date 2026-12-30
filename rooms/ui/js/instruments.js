import {endNode,rng} from './util.js';
import {SYN_DEF,PATCHES} from './patches.js';
import {PlugInst} from './plugins.js';
import {OLD_PIANOS} from './library.js';
import {assets} from './model.js';
/* ---------- sample store ---------- */
let zones=null;const bufs=new Map(),kits=new Map();
export async function loadZones(){zones??=Object.assign({},...await Promise.all(['zones','packs','pianos','extra'].map(async n=>(await fetch('samples/'+n+'.json')).json())),{});for(const[o,n]of Object.entries(OLD_PIANOS))zones[o]??=zones[n];
  // Recorded kits rarely come with hand percussion, and some lack toms or cymbals. The studio kit lends those, at a matching level.
  const G=zones['128-0'].zones,FAMS=[[39],[54],[60],[61],[70],[41,43,45,47,48,50],[42,44,46],[49,51,52,53,55,57,59]];for(const{inst:q}of PATCHES){const k=q?.e==='drm'&&!q.z.startsWith('128-')&&zones[q.z];if(!k||k.lent)continue;k.lent=true;const has=p=>k.zones.some(z=>p>=z.kl&&p<=z.kh),miss=FAMS.filter(F=>!F.some(has)).flat();k.zones=[...k.zones,...G.flatMap(z=>miss.filter(p=>p>=z.kl&&p<=z.kh).map(p=>({...z,kl:p,kh:p,at:(z.at||0)+(q.p.gain||0)-3})))]}
  return zones}
const fileOf=f=>'samples/'+f+(f.includes('/')?'.ogg':'.flac');
/** Decodes one recording from the sound library, cached while it is in use. */
export async function loadSound(ctx,id){const r=await fetch(fileOf('snd/'+id));if(!r.ok)throw Error('The sound file is missing');return ctx.decodeAudioData(await r.arrayBuffer())}
function buf(ctx,f){if(!bufs.has(f))bufs.set(f,fetch(fileOf(f)).then(r=>r.arrayBuffer()).then(a=>ctx.decodeAudioData(a)).then(b=>{const s=pack(b);bufs.set(f,s);return s}).catch(e=>{bufs.delete(f);throw e}));return bufs.get(f)}
// Samples are kept once, as 16-bit shared memory that every audio thread reads directly.
function pack(b){return{sr:b.sampleRate,ch:[...Array(b.numberOfChannels)].map((_,i)=>toInt16(b.getChannelData(i)))}}
const sizeOf=s=>s.ch.reduce((a,c)=>a+c.byteLength,0);
/** Frees the sounds that have gone unused the longest once the loaded ones pass about 1 GB. */
const uses=new Map(),LIMIT=1e9;
function tidy(keep){let sum=0;const own=new Map();for(const[f,b]of bufs)if(b.ch)sum+=sizeOf(b);if(sum<LIMIT)return;
  for(const z of[...uses.keys()])for(const x of zones[z].zones)if(uses.get(z).n>0||z===keep)own.set(x.f,1);
  for(const[z,u]of[...uses].sort((a,b)=>a[1].t-b[1].t)){if(sum<LIMIT*.7)break;if(u.n>0||z===keep)continue;const gone=[];for(const x of zones[z].zones){const b=bufs.get(x.f);if(!b?.ch||own.has(x.f))continue;sum-=sizeOf(b);bufs.delete(x.f);gone.push(x.f)}uses.delete(z);for(const c of live){const s=sent.get(c.context);gone.forEach(f=>s?.delete(f));c.port.postMessage({drop:gone})}}}
const use=(z,d)=>{const u=uses.get(z)||{n:0,t:0};u.n+=d;u.t=performance.now();uses.set(z,u)};const live=new Set();
export async function preload(ctx,inst){if(!inst||inst.e==='syn'||inst.e==='vst')return;if(inst.z.startsWith('syn:')){kits.has(inst.z)||kits.set(inst.z,makeKit(ctx,inst.z.slice(4)));return}
  if(isOwn(inst))return readyOwn(ctx,inst);await loadZones();if(!zones[inst.z])throw Error('This sound is not in this version of Woodshed.');if(!uses.has(inst.z))use(inst.z,0);tidy(inst.z);const fs=[...new Set(zones[inst.z].zones.map(z=>z.f))];await Promise.all(fs.map(f=>buf(ctx,f)))}
export const isLoaded=inst=>!inst||inst.e==='syn'||inst.e==='vst'||(inst.z.startsWith('syn:')?kits.has(inst.z):!!zones&&!!zones[inst.z]&&zones[inst.z].zones.every(z=>!!bufs.get(z.f)?.ch));

/* ---------- instruments made from the user's own recordings ---------- */
// Their recordings travel with the song like any other. `own` in the track's instrument says which one plays where.
export const isOwn=i=>typeof i?.z==='string'&&i.z.startsWith('own:')&&Array.isArray(i.own?.zones);
export const ownAssets=i=>isOwn(i)?[...new Set(i.own.zones.map(z=>z.a))]:[];
let shelf=null;/** Where recordings of saved instruments are kept on this computer: id -> asset or null. */export const setShelf=f=>shelf=f;
const num=(v,lo,hi,d)=>{v=+v;return v>=lo&&v<=hi?v:d};
async function readyOwn(ctx,i){const off=ctx instanceof OfflineAudioContext;await loadZones();if(!zones[i.z])zones[i.z]={name:i.own.name,zones:i.own.zones.slice(0,1200).map(z=>({f:'own:'+z.a,kl:num(z.kl,0,127,0),kh:num(z.kh,0,127,127),vl:num(z.vl,0,127,0),vh:num(z.vh,0,127,127),root:num(z.root,0,127,60),at:num(z.at,-60,60,0),tune:num(z.tune,-1200,1200,0),a:.0005,r:num(z.r,.05,60,1),...(z.pd?{pd:1}:{}),...(z.rn>1?{rn:num(z.rn,1,16,1),rr:num(z.rr,0,15,0)}:{}),...(z.le>z.ls?{ls:num(z.ls,0,600,0),le:num(z.le,0,600,0)}:{})}))};
  if(!uses.has(i.z))use(i.z,0);tidy(i.z);for(const a of ownAssets(i)){const f='own:'+a;if(!assets.has(a)){const x=await shelf?.(a);if(x&&!assets.has(a))assets.set(a,x)}if(bufs.get(f)?.ch)continue;
    // In a room, recordings can still be on their way.
    for(let n=0;!assets.has(a)&&!off&&n<1500;n++)await new Promise(r=>setTimeout(r,400));const b=assets.get(a)?.buffer;if(b)bufs.set(f,pack(b))}}
/* ---------- parameter descriptions for Smart Controls ---------- */
const pc=v=>Math.round(v*100)+'%',x1=v=>v.toFixed(2)+'×',s=v=>v<1?Math.round(v*1000)+' ms':v.toFixed(2)+' s',st=v=>(v>0?'+':'')+v.toFixed(0)+' st',db=v=>(v>0?'+':'')+v.toFixed(1)+' dB',hz=v=>v>=1000?(v/1000).toFixed(1)+' kHz':Math.round(v)+' Hz';
export const WAVES=['Sine','Triangle','Saw','Square'];
export const INST_PARAMS={
 vst:[['Plugin',['gain','Level',-24,12,db]]],
 smp:[['Tone',['tone','Tone',0,1,pc],['gain','Level',-18,12,db]],['Envelope',['a','Attack',0,2,s],['r','Release',.1,4,x1]],['Vibrato',['vib','Depth',0,40,v=>v.toFixed(0)+' ct'],['vr','Rate',2,9,hz]]],
 drm:[['Kit',['tone','Tone',0,1,pc],['tune','Tune',-12,12,st],['dec','Decay',.05,1,pc],['gain','Level',-18,12,db]],['Mix',['kick','Kick',-24,12,db],['snare','Snare',-24,12,db],['hats','Hi-hats',-24,12,db],['toms','Toms',-24,12,db],['cym','Cymbals',-24,12,db],['perc','Percussion',-24,12,db]]],
 syn:[['Oscillators',['w1','Wave 1',0,3,v=>WAVES[Math.round(v)],1],['w2','Wave 2',0,3,v=>WAVES[Math.round(v)],1],['oct2','Pitch 2',-24,24,st,1],['mix','Mix',0,1,pc],['det','Detune',0,50,v=>v.toFixed(0)+' ct'],['uni','Unison',1,7,v=>v.toFixed(0),1],['sub','Sub',0,1,pc],['noise','Noise',0,1,pc],['fm','FM',0,10,v=>v.toFixed(1)],['fr2','FM Ratio',.25,8,v=>v.toFixed(2)]],
  ['Filter',['cut','Cutoff',60,16000,hz],['res','Resonance',.1,20,v=>v.toFixed(1)],['fenv','Env Amount',0,5,v=>v.toFixed(1)+' oct'],['fa','Attack',.001,3,s],['fd','Decay',.01,4,s],['fs','Sustain',0,1,pc],['drv','Drive',0,1,pc]],
  ['Amp',['a','Attack',.001,3,s],['d','Decay',.01,4,s],['s','Sustain',0,1,pc],['r','Release',.01,5,s],['gain','Level',-24,6,db]],
  ['Motion',['lr','LFO Rate',.05,14,hz],['lp','To Pitch',0,100,v=>v.toFixed(0)+' ct'],['lf','To Filter',0,2400,v=>v.toFixed(0)+' ct'],['glide','Glide',0,.6,s],['mono','Mode',0,1,v=>v>.5?'Mono':'Poly',1]]]};
export const paramSpec=(e,k)=>{for(const g of INST_PARAMS[e]||[])for(const q of g.slice(1))if(q[0]===k)return q};

const sent=new WeakMap();
// The audio thread's copy is 16-bit, half the memory of the decoded one.
const toInt16=d=>{const n=d.length*2,o=new Int16Array(globalThis.crossOriginIsolated?new SharedArrayBuffer(n):n);for(let i=0;i<d.length;i++){const v=d[i]*32767;o[i]=v>32767?32767:v<-32767?-32767:v}return o};
/** Sends decoded samples to a context's audio thread once; every instrument there shares them. */
function upload(ctx,port,zs){let S=sent.get(ctx);if(!S)sent.set(ctx,S=new Set());const s=[];for(const z of zs){if(S.has(z.f))continue;const b=z.b?z.pk??=pack(z.b):bufs.get(z.f);if(!b?.ch)continue;S.add(z.f);s.push({id:z.f,...b})}if(s.length)port.postMessage({s})}
let vid=0,pid=0;
/** Main-thread handle for one instrument. Notes are timed messages to the 'inst' processor. */
export class Player{
  constructor(ctx,inst){this.ctx=ctx;this.kind=inst.e;const p=this.p=inst.e==='syn'?{...SYN_DEF,...inst.p}:{...inst.p};const Z=inst.e==='syn'?[]:inst.z.startsWith('syn:')?kits.get(inst.z):zones?.[inst.z]?.zones||[];
    this.n=new AudioWorkletNode(ctx,'inst',{numberOfInputs:0,outputChannelCount:[2],processorOptions:{kind:inst.e,p,zones:Z.map(({b,pk,...z})=>z)}});this.pp=new Map();this.n.port.onmessage=e=>{if(e.data.pong!=null){this.active=e.data.n;this.pp.get(e.data.pong)?.(e.data.n);this.pp.delete(e.data.pong)}};this.z=inst.e!=='syn'&&!inst.z.startsWith('syn:')&&zones?.[inst.z]?inst.z:null;if(this.z){use(this.z,1);if(!(ctx instanceof OfflineAudioContext))live.add(this.n)}upload(ctx,this.n.port,Z);
    this.out=new GainNode(ctx,{gain:10**((p.gain||0)/20)*(inst.e==='syn'?.5:1)});if(inst.e==='syn'){this.ws=new WaveShaperNode(ctx,{oversample:'2x'});this.drive(p.drv);this.n.connect(this.ws).connect(this.out)}else{this.lp=new BiquadFilterNode(ctx,{type:'lowpass',Q:.3,frequency:this.tone(p.tone)});this.n.connect(this.lp).connect(this.out)}}
  post(m,t){m.t=t??this.ctx.currentTime;this.n.port.postMessage(m)}
  tone(v){return Math.min(this.ctx.sampleRate/2-10,220*2**(v*6.6))}
  drive(v){if(v<=.001){this.ws.curve=null;return}const c=new Float32Array(1025),g=1+v*9;for(let i=0;i<1025;i++){const x=(i/512-1)*2;c[i]=Math.tanh(x*g)/Math.tanh(g)*(.9-.25*v)}this.ws.curve=c}
  set(k,v,t){this.p[k]=v;const c=t??this.ctx.currentTime;if(k==='tone'&&this.lp)this.lp.frequency.setTargetAtTime(this.tone(v),c,.015);else if(k==='gain')this.out.gain.setTargetAtTime(10**(v/20)*(this.ws?.5:1),c,.015);else if(k==='drv'){if(t==null)this.drive(v)}else this.post({k:'set',n:k,v},t)}
  mod(v,t){this.post({k:'mod',v},t)} pitchBend(v,t){this.post({k:'bend',v},t)}
  noteOn(p,v,t,f){const id=++vid;t=Math.max(t,this.ctx.currentTime);this.post({k:'on',id,p,v,f},t);return{p,off:x=>this.post({k:'off',id},Math.max(x,t+.003)),kill:x=>this.post({k:'kill',id},Math.max(x,t))}}
  allOff(){this.n.port.postMessage({k:'all'})}
  /** Resolves with the number of sounding voices once the audio thread has received everything sent so far. */
  flush(){return new Promise(r=>{const id=++pid;this.pp.set(id,r);this.n.port.postMessage({ping:id})})}
  dispose(){if(this.z){use(this.z,-1);this.z=null}live.delete(this.n);this.allOff();setTimeout(()=>{endNode(this.n);this.out.disconnect()},80)}
}
export const makeInst=(ctx,inst,key)=>inst.e==='vst'?new PlugInst(ctx,inst,key):new Player(ctx,inst);

/* ---------- original synthesized drum kits ---------- */
function makeKit(ctx,type){const sr=ctx.sampleRate,R=rng(type.length*991+type.charCodeAt(0)),Z=[],TAU=Math.PI*2;
  const put=(p,len,fn,at=0,pan=0)=>{const n=Math.floor(len*sr),b=new AudioBuffer({length:n,sampleRate:sr}),d=b.getChannelData(0);fn(d,n);let m=0;for(const x of d)m=Math.max(m,Math.abs(x));const fd=Math.min(400,n);for(let i=0;i<n;i++){d[i]*=.9/(m||1);if(i>n-fd)d[i]*=(n-i)/fd}Z.push({f:'syn:'+type+p,kl:p,kh:p,vl:0,vh:127,root:p,b,at,pan,s:1})};
  const cfg={club:{f:48,s:260,kd:.32,kp:.028,drv:2.2,sd:.16,hh:.045},trap:{f:42,s:180,kd:.9,kp:.04,drv:1.6,sd:.2,hh:.03},tech:{f:46,s:340,kd:.42,kp:.02,drv:5,sd:.12,hh:.06}}[type];
  const kick=(f,s,kd,kp,drv)=>(d,n)=>{let ph=0;for(let i=0;i<n;i++){const t=i/sr;ph+=TAU*(f+s*Math.exp(-t/kp))/sr;d[i]=Math.tanh(Math.sin(ph)*Math.exp(-t/kd*2.4)*drv)+(R()*2-1)*Math.exp(-t*500)*.35}};
  const hp=(fc)=>{let x1=0,y=0;const a=Math.exp(-TAU*fc/sr);return x=>{y=a*(y+x-x1);x1=x;return y}},lp=fc=>{let y=0;const a=1-Math.exp(-TAU*fc/sr);return x=>y+=a*(x-y)};
  const snare=(f,dc,nz)=>(d,n)=>{let ph=0;const h=hp(1100),l=lp(9500);for(let i=0;i<n;i++){const t=i/sr;ph+=TAU*(f+f*.9*Math.exp(-t*70))/sr;d[i]=Math.sin(ph)*Math.exp(-t*24)*.7+l(h(R()*2-1))*Math.exp(-t/dc*2.2)*nz}};
  const clap=(d,n)=>{const h=hp(800),l=lp(5200);for(let i=0;i<n;i++){const t=i/sr;let e=0;for(const o of[0,.011,.021])if(t>=o)e=Math.max(e,Math.exp(-(t-o)*190));if(t>=.03)e=Math.max(e,Math.exp(-(t-.03)*17));d[i]=l(h(R()*2-1))*e}};
  const hat=dc=>(d,n)=>{const h=hp(6500),h2=hp(6500),F=[205.3,304.4,369.6,522.7,540,800].map(x=>x*1.9);for(let i=0;i<n;i++){const t=i/sr;let m=0;for(const f of F)m+=(f*t%1)<.5?1:-1;d[i]=h2(h(m*.16+(R()*2-1)*.5))*Math.exp(-t/dc*2.3)}};
  const cym=(dc,c)=>(d,n)=>{const h=hp(c),F=[263,421,587,913,1229,1601,2137];for(let i=0;i<n;i++){const t=i/sr;let m=0;for(const f of F)m+=(f*2.1*t%1)<.5?1:-1;d[i]=h(m*.1+(R()*2-1)*.7)*(Math.exp(-t/dc*2)+.6*Math.exp(-t*22))}};
  const tom=f=>(d,n)=>{let ph=0;for(let i=0;i<n;i++){const t=i/sr;ph+=TAU*(f+f*.8*Math.exp(-t*26))/sr;d[i]=Math.sin(ph)*Math.exp(-t*8)+(R()*2-1)*Math.exp(-t*130)*.2}};
  put(35,cfg.kd*2,kick(cfg.f*.85,cfg.s,cfg.kd*1.2,cfg.kp,cfg.drv));put(36,cfg.kd*2,kick(cfg.f,cfg.s,cfg.kd,cfg.kp,cfg.drv));put(37,.09,(d,n)=>{for(let i=0;i<n;i++){const t=i/sr;d[i]=(Math.sin(TAU*1720*t)+Math.sin(TAU*460*t)*.6)*Math.exp(-t*75)}},4);
  put(38,.4,snare(type==='trap'?205:185,cfg.sd,.9),2);put(39,.4,clap,2);put(40,.35,snare(230,cfg.sd*.7,1.1),2);
  put(42,.15,hat(cfg.hh),9,.15);put(44,.12,hat(cfg.hh*.7),11,.15);put(46,.6,hat(.32),9,.15);put(49,2.2,cym(1.3,3800),8,-.2);put(57,1.8,cym(1,4600),8,.3);put(51,1.4,cym(.8,6200),11,.3);put(53,.8,(d,n)=>{for(let i=0;i<n;i++){const t=i/sr;d[i]=(Math.sin(TAU*2210*t)+.6*Math.sin(TAU*3370*t))*Math.exp(-t*7)}},12,.3);put(55,.7,cym(.35,5000),9);put(52,1.4,cym(.8,3000),9);put(59,1.6,cym(1,5600),11,.2);
  [[41,72],[43,88],[45,108],[47,130],[48,155],[50,185]].forEach(([p,f],i)=>put(p,.6,tom(f),3,(i-2.5)*.14));
  put(54,.25,hat(.12),10);put(56,.35,(d,n)=>{for(let i=0;i<n;i++){const t=i/sr;d[i]=(((562*t%1)<.5?1:-1)+((845*t%1)<.5?1:-1))*Math.exp(-t*13)}},9);put(69,.1,hat(.06),12,-.3);put(70,.09,hat(.045),11,-.3);put(75,.08,(d,n)=>{for(let i=0;i<n;i++){const t=i/sr;d[i]=Math.sin(TAU*2500*t)*Math.exp(-t*70)}},7,.2);
  [[60,340],[61,260],[62,370],[63,330],[64,220]].forEach(([p,f])=>put(p,.35,tom(f),6,-.2));return Z}
export const DRUM_NAMES={35:'Kick 2',36:'Kick',37:'Side Stick',38:'Snare',39:'Clap',40:'Snare 2',41:'Low Tom 2',42:'Closed Hat',43:'Low Tom',44:'Pedal Hat',45:'Mid Tom 2',46:'Open Hat',47:'Mid Tom',48:'High Tom 2',49:'Crash',50:'High Tom',51:'Ride',52:'China',53:'Ride Bell',54:'Tambourine',55:'Splash',56:'Cowbell',57:'Crash 2',58:'Vibraslap',59:'Ride 2',60:'High Bongo',61:'Low Bongo',62:'Mute Conga',63:'Open Conga',64:'Low Conga',65:'High Timbale',66:'Low Timbale',67:'High Agogo',68:'Low Agogo',69:'Cabasa',70:'Shaker',71:'Whistle',72:'Long Whistle',73:'Short Guiro',74:'Long Guiro',75:'Claves',76:'High Block',77:'Low Block',78:'Mute Cuica',79:'Open Cuica',80:'Mute Triangle',81:'Triangle'};
