// Always listening back: the last two minutes that went into the inputs and keyboards are kept, so that something played without
// recording can still be brought into the song. Nothing leaves memory until the button is pressed.
import {S,assets,edit,track,carve,sortTrack,rEnd,barLen,bpmAt,newTrack} from './model.js';
import {E,cfg,saveCfg,inputNode,wasAt,recLatency,openInput,DEV} from './engine.js';
import {uid,on,emit} from './util.js';
import {toast} from './ui.js';
const KEEP=120,taps=new Map(),keys=[];let from=0;
export const setKeep=v=>{cfg.keep=v;saveCfg();if(!v){for(const x of taps.values())drop(x);taps.clear();keys.length=0}else tap();emit('kept')};
const drop=x=>{try{x.src.disconnect(x.n)}catch{}x.n.port.postMessage('stop');x.n.disconnect()};
/** Follows the inputs as they open and close. */
let held=0;export const hold=v=>{held+=v;tap()};const live=()=>cfg.keep||held>0;
function tap(){if(!live())return;for(const[id,x]of taps)if(inputNode(id)!==x.src||x.wide!==(track(id)?.input==='12')){drop(x);if(!inputNode(id)||!track(id))taps.delete(id);else{const L=x.L;taps.delete(id);listen(id,x.wide===(track(id).input==='12')?L:[])}}
  for(const t of S.p.tracks)if(t.type==='audio'&&!taps.has(t.id)&&inputNode(t.id))listen(t.id,[])}
function listen(id,L){const src=inputNode(id),wide=track(id).input==='12',n=new AudioWorkletNode(E.ctx,'rec',{numberOfOutputs:0,channelCount:wide?2:1,channelCountMode:'explicit'}),x={src,n,L,wide};
  n.port.onmessage=e=>{if(e.data.done)return;const c=e.data;L.push(c);const old=c.frame-KEEP*E.ctx.sampleRate;while(L.length&&L[0].frame<old)L.shift()};src.connect(n);n.port.postMessage('start');taps.set(id,x)}
export function initCapture(){on('inputs',tap);on('played',e=>{if(!live()||E.recording)return;keys.push(e);while(keys.length&&keys[0].t<e.t-KEEP)keys.shift();emit('kept')});
  on('sel',()=>{const t=track(S.selTrack);/* Opening a Bluetooth headset's microphone turns its sound into telephone quality, so those wait until they are asked for. */const d=DEV.ins.find(d=>d.id===(t?.inDev||cfg.inId))||DEV.ins[0];if(cfg.keep&&t?.type==='audio'&&DEV.ins.length&&!E.recording&&!/hands-?free|bluetooth|airpods|headset/i.test(d.name))openInput(t)});let was=false;on('transport',()=>{if(was&&!E.recording)forget();was=E.recording})}
/** What was recorded in the ordinary way does not need to be kept a second time. */
const forget=()=>{from=E.ctx.currentTime;keys.length=0;emit('kept')};
const BL=.05;
/** Loud and quiet: [time it starts, whether something is played] for each twentieth of a second. */
function activity(L,sr){const out=[];let e=0,n=0,t0=null;for(const c of L){const d=c.ch[0];if(t0==null)t0=c.frame/sr;for(let i=0;i<d.length;i++){e+=d[i]*d[i];if(++n>=BL*sr){out.push([c.frame/sr+i/sr-BL,Math.sqrt(e/n)]);e=n=0}}}const s=out.map(x=>x[1]).sort((a,b)=>a-b),floor=Math.max(.0025,(s[Math.floor(s.length*.1)]||0)*4);return out.map(([t,v])=>[t,v>floor])}
/** The stretch to keep: from the last long silence until now. T: moments with sound. */
function phrase(T,gap=8){if(!T.length)return null;let i=T.length-1;while(i&&T[i]-T[i-1]<gap)i--;return[T[i],T.at(-1)]}
/** Runs of the song since `from`: {t, z, b, pts}, one for each start, jump or time round a loop. A change of speed on the way is a point in pts, not a new run. */
function runs(){const L=E.log,now=E.ctx.currentTime,out=[];let r=null;for(let i=0;i<L.length;i++){const x=L[i];if(!x.on){r=null;continue}const z=L[i+1]?.t??now,q=r?.pts.at(-1),b=q&&q.b+(x.t-q.t)*q.k;if(q&&Math.abs(b-x.b)<.03){r.pts.push({t:x.t,b:x.b,k:bpmAt(x.b)*x.rate/60});r.z=z}else out.push(r={t:x.t,z,b:x.b,pts:[{t:x.t,b:x.b,k:bpmAt(x.b)*x.rate/60}]})}return out.filter(r=>r.z>Math.max(from,now-KEEP)&&r.z-r.t>.25)}
const beat=(r,t)=>{let q=r.pts[0];for(const x of r.pts)if(x.t<=t)q=x;return q.b+(t-q.t)*q.k};
/** Points that tie a recording to the bars when the speed changed while it was played. */
const ties=(r,a,z)=>{if(r.pts.length<2)return null;const W=[];for(let b=Math.ceil(r.b+1e-6);;b++){let t=null;for(let i=0;i<r.pts.length;i++){const p=r.pts[i],n=r.pts[i+1];if(b>=p.b-1e-6&&(!n||b<n.b)){t=p.t+(b-p.b)/p.k;break}}if(t==null||t>z)break;if(t>a+.05)W.push({s:t-a,b:b-r.b})}return W.length?W:null};
const cut=(L,a,b,sr)=>{const n=Math.max(1,Math.round((b-a)*sr)),f0=Math.round(a*sr),C=L[0].ch.length,buf=new AudioBuffer({length:n,numberOfChannels:C,sampleRate:sr});for(const c of L){const o=c.frame-f0,d=c.ch[0].length;if(o+d<=0||o>=n)continue;const s=Math.max(0,-o),e=Math.min(d,n-o);c.ch.forEach((x,i)=>i<C&&buf.copyToChannel(x.subarray(s,e),i,o+s))}return buf};
/** What a track heard between two moments of the audio clock: {asset, loud} or {notes, …} in beats of k per second, or null for silence. pad: silence put before it, in seconds. */
export function grab(id,a,z,lat,k,pad=0,len=z-a+pad){const t=track(id),sr=E.ctx.sampleRate;if(t.type==='audio'){const x=taps.get(id);if(!x?.L.length)return null;const b=cut(x.L,a+lat-pad,a+lat-pad+len,sr);let m=0,e=0;for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c),p=Math.round(pad*sr),q=Math.min(d.length,Math.round((pad+z-a)*sr)),f=Math.min(240,q-p);d.fill(0,0,p);d.fill(0,q);if(p)for(let i=0;i<f;i++)d[p+i]*=i/f;for(let i=1;i<=f;i++)d[q-i]*=i/f;for(let i=p;i<q;i++){m=Math.max(m,Math.abs(d[i]));e+=d[i]*d[i]}}const as={id:uid('a'),name:t.name+' loop',buffer:b};return{as,quiet:m<.006}}
  const N=[],open=new Map(),cc=[],o=E.ctx.outputLatency||0;for(const q of keys){if(q.tid!==id)continue;const x=q.t-(lat==null?0:o);if(q.cc){if(x>=a-.05&&x<z)cc.push([q.cc,(x-a+pad)*k,q.v]);continue}const w=open.get(q.p);if(w){w.l=Math.max(.05,(x-w.t)*k);open.delete(q.p)}if(q.on){const n={id:uid('n'),p:q.p,v:q.v,t:x,l:99};open.set(q.p,n);N.push(n)}}
  const M=N.filter(n=>n.t>=a-.07&&n.t<z-.02).map(({t,...n})=>{const s=Math.max(0,(t-a+pad)*k);return{...n,s,l:Math.min(n.l,Math.max(.05,len*k-s))}});if(!M.length)return null;const r={notes:M};for(const[c,s,v]of cc)(r[c]??=[]).push({s:Math.max(0,s),v});return r}
export const hasKept=()=>keys.length>0||[...taps.values()].some(x=>x.L.length);
/** Puts what was just played into the song. Where the song was running it goes where it was played; otherwise it starts at the playhead. */
export function keepIt(){if(E.recording){toast('Already recording.');return 0}if(!cfg.keep){toast('Always-on capture is off. You can turn it on in Settings.');return 0}
  const sr=E.ctx.sampleRate,now=E.ctx.currentTime,out=E.ctx.outputLatency||0,got=[],R=runs();
  const spot=T=>{const p=phrase(T);if(!p)return null;const[a,b]=p,ins=R.filter(r=>r.z>a&&r.t<b+.3);if(!ins.length)return{a:Math.max(from,a-.12),b:b+.6};return{a,b,runs:ins}};
  // Several times round the same loop become takes; otherwise the last stretch that has sound in it.
  const place=(s,has)=>{const L=s.runs.filter(has);if(!L.length)return null;const z=L.at(-1),same=L.filter(r=>Math.abs(r.b-z.b)<1e-6);return same.length>1?same:[z]};
  for(const[id,x]of taps){const t=track(id);if(!t||!x.L.length)continue;const lat=recLatency(t),A=activity(x.L,sr).filter(q=>q[1]&&q[0]>=from).map(q=>q[0]),s=spot(A);if(!s||s.b-s.a<.15)continue;
    const mk=(a,b)=>{const as={id:uid('a'),name:t.name+' kept',buffer:cut(x.L,a,b,sr)};assets.set(as.id,as);return as},end=x.L.at(-1).frame/sr+.0;
    if(!s.runs){const b=Math.min(end,s.b),as=mk(s.a,b);got.push([t,{id:uid('r'),type:'audio',name:t.name,start:E.pos,len:(b-s.a)*bpmAt(E.pos)/60,off:0,loop:0,asset:as.id,bpm:bpmAt(E.pos),follow:false,gain:0,fi:0,fo:0}]);continue}
    const P=place(s,r=>A.some(q=>q>=r.t+lat-.1&&q<r.z+lat));if(!P)continue;const K=P.map(r=>{const b=Math.min(end,r.z+lat),z=beat(r,b-lat)-r.b,w=ties(r,r.t,b-lat);return{asset:mk(r.t+lat,b).id,len:z,b:r.b,bpm:r.pts.length>1?z*60/(b-lat-r.t):r.pts[0].k*60,w}}),k=K.at(-1),r={id:uid('r'),type:'audio',name:t.name,start:k.b,len:k.len,off:0,loop:0,asset:k.asset,bpm:k.bpm,follow:true,gain:0,fi:0,fo:0,...(k.w&&K.length<2?{warp:k.w}:{})};if(K.length>1){r.takes=K.map(q=>({asset:q.asset,len:q.len}));r.take=K.length-1}got.push([t,r])}
  for(const id of new Set(keys.map(k=>k.tid))){const t=track(id);if(!t||t.type==='audio')continue;const N=[],open=new Map(),cc=[];for(const k of keys){if(k.tid!==id)continue;const q=k.t-out;if(k.cc){cc.push({cc:k.cc,t:q,v:k.v});continue}const o=open.get(k.p);if(o){o.l=Math.max(.03,q-o.t);open.delete(k.p)}if(k.on){const n={p:k.p,v:k.v,t:q,l:now-out-q};N.push(n);open.set(k.p,n)}}
    if(!N.length)continue;const T=N.flatMap(n=>[n.t,n.t+n.l]).sort((a,b)=>a-b),s=spot(T);if(!s)continue;const note=(n,b,k)=>({id:uid('n'),p:n.p,s:Math.max(0,b),l:Math.max(.05,n.l*k),v:n.v});
    const make=(a,z,b0,k,R)=>{const at=R?t=>beat(R,t)-b0:t=>(t-a)*k;const bl=barLen(),st=b0==null?0:Math.floor(b0/bl)*bl,o=b0==null?0:b0-st,L=N.filter(n=>n.t>=a-.06&&n.t<z);if(!L.length)return null;const q={notes:L.map(n=>note(n,o+at(n.t),k)),st};for(const c of cc)if(c.t>=a-2&&c.t<z)(q[c.cc]??=[]).push({s:Math.max(0,o+at(c.t)),v:c.v});q.len=Math.max(bl,Math.ceil(Math.max(...q.notes.map(n=>n.s+n.l))/bl-.02)*bl);return q};
    if(!s.runs){const k=bpmAt(E.pos)/60,q=make(s.a+.12,s.b,null,k);if(q)got.push([t,{id:uid('r'),type:'midi',name:t.name,start:E.pos,off:0,loop:0,len:q.len,notes:q.notes,...cck(q)}]);continue}
    const P=place(s,r=>N.some(n=>n.t>=r.t-.06&&n.t<r.z));if(!P)continue;const K=P.map(r=>make(r.t,r.z,r.b,r.pts.at(-1).k,r)).filter(Boolean),q=K.at(-1),r={id:uid('r'),type:'midi',name:t.name,start:q.st,off:0,loop:0,len:q.len,notes:q.notes,...cck(q)};if(K.length>1){r.takes=structuredClone(K.map(({st,...x})=>x));r.take=K.length-1}got.push([t,r])}
  if(!got.length){toast('Nothing was played in the last two minutes'+(taps.size||S.p.tracks.some(t=>t.type!=='audio')?'.':'. Select a track with an input or a keyboard first.'));return 0}
  edit('Keep what I played',p=>{S.sel.clear();for(let[t,r]of got){// Never over something that is already there: a second track takes it instead.
      if(t.regions.some(q=>q.start<rEnd(r)-1e-6&&rEnd(q)>r.start+1e-6)){const c=structuredClone(t);c.id=uid('t');c.name=t.name.replace(/ \(kept\)$/,'')+' (kept)';c.regions=[];c.auto={};c.mods=[];delete c.frozen;c.arm=c.solo=c.monitor=false;for(const f of c.fx)f.id=uid('f');p.tracks.splice(p.tracks.indexOf(t)+1,0,c);t=c}
      t.regions.push(r);sortTrack(t);S.sel.add(r.id);S.selTrack=t.id;const e=rEnd(r);if(e>p.end)p.end=Math.ceil(e/barLen()/4)*4*barLen()}});
  from=now;keys.length=0;emit('kept');emit('sel');toast('Kept what you just played on '+[...new Set(got.map(x=>x[0].name))].join(' and ')+'.',3500);return got.length}
const cck=q=>Object.fromEntries(['sus','bend','mod'].filter(k=>q[k]).map(k=>[k,q[k]]));
