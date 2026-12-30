import {S,assets,b2s as b2s0,s2b as s2b0,bpmAt as bpm0,barLen,beatUnit,transAt,rTotal,rEnd,songEnd,autoVal,arpeggiate,arpStep,track,commit,edit,carve,sortTrack} from './model.js';
import {FX,fxParams,buildEQ,EQ_DEF,setNam} from './effects.js';
import {packCap,filesOf,link} from './captures.js';link.asset=id=>assets.get(id);
import {preload,makeInst,isLoaded,DRUM_NAMES,loadSound} from './instruments.js';
import {clip} from './clips.js';
import {playable,frozenKey} from './playable.js';
import {autoParam} from './automation.js';
import {bandNotes} from './players.js';

import {capturePlugins,plugRefs} from './plugins.js';
import {drumNotes} from './drummer.js';
import {patchById} from './patches.js';
import {openDirect,FEED,clean} from './live.js';
import {endNode,emit,on,db2g,uid,clamp,hash,OS} from './util.js';
/* Practice mode and a band that follows the player change how fast the song runs without changing the song. */
const rateOf=p=>p===S.p?E.rate:p.rate||1;
const b2s=(b,p=S.p)=>b2s0(b,p)/rateOf(p),s2b=(s,p=S.p)=>s2b0(s*rateOf(p),p),bpmAt=(b,p=S.p)=>bpm0(b,p)*rateOf(p);
export const nowBpm=()=>bpmAt(position());

const env=p=>({bpm:bpmAt(0,p),key:p.key,mode:p.mode});
const sg=(ap,v,ctx,t)=>ap.setTargetAtTime(v,t??ctx.currentTime,.012);

/** Seconds a new effect gets to start up, eased into the sound, before it is heard. */
const LEAD=.07;
const ease=(g,c)=>{const t=c.currentTime+.005;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+.03)};
/** One mixer channel: source -> effects -> EQ -> fader -> mute -> pan -> master, plus sends. */
class Channel{
  constructor(g,t){const c=this.ctx=g.ctx;this.g=g;const G=v=>new GainNode(c,{gain:v});this.in=G(1);this.post=G(1);this.vol=G(db2g(t.vol||0));this.mute=G(1);this.pan=new AudioWorkletNode(c,'pan',{outputChannelCount:[2],parameterData:{pan:t.pan||0}});this.pan.pan=this.pan.parameters.get('pan');this.an=new AnalyserNode(c,{fftSize:1024,smoothingTimeConstant:.7});
    this.se=G(+t.echo||0);this.sv=G(+t.verb||0);this.post.connect(this.vol).connect(this.mute).connect(this.pan);this.pan.connect(this.an);this.pan.connect(this.se);this.pan.connect(this.sv);this.fx=[];this.val={vol:t.vol,pan:t.pan,echo:t.echo,verb:t.verb};this.fxVal={};this.srcs=new Set();this.rfx=new Map()}
  /** A track that has been muted for a while is taken apart, because even silent effects cost power. links(true) puts it back together at once. */
  links(on){if(on===!this.apart)return;this.apart=!on;for(const{a,w}of this.wires)on?a.connect(w):a.disconnect(w)}
  rest(){clearTimeout(this.nap);if(this.m===0&&!this.g.offline)this.nap=setTimeout(()=>{if(!this.m&&!this.dead)this.links(false)},4000)}
  /** Takes every effect off at once, so that chain() starts from nothing. */
  strip(){for(const x of this.wires||[]){try{x.a.disconnect(x.w)}catch{}x.w.disconnect()}for(const e of this.fx)e.stop?.();this.wires=null;this.items=[];this.fx=[];this.eq=null;this.sig=this.eqj=null;this.apart=false}
  /** Keeps this channel's effects as the track says. Effects that did not change stay in place and keep sounding. Where one is added, taken out,
      switched or has to be built anew, the old and the new stretch run side by side for a moment and fade across, so nothing clicks. */
  chain(t,p){const L=(t.fx||[]).filter(f=>f.on).map(f=>({k:f.id,f,s:JSON.stringify([f.type,f.vst?[f.vst.uid,f.vst.n,f.vst.crashed]:0,(FX[f.type].rebuild||[]).map(k=>fxParams(f)[k]),f.cap?.sid,f.ir?.asset])}));if(t.eq?.on)L.push({k:'eq',s:'eq'});
    const sig=JSON.stringify(L.map(x=>[x.k,x.s]));
    // Dragging a setting that needs a new effect asks for many in a row: one swap finishes before the next, which takes the newest setting.
    if(sig!==this.sig&&this.wires&&!this.g.offline&&performance.now()<this.free){this.again??=setTimeout(()=>{this.again=null;if(!this.dead)this.chain(this.t,this.g.p)},this.free-performance.now()+5)}
    else if(sig!==this.sig){this.sig=sig;const c=this.ctx,old=this.items||[],first=!this.wires;if(!first)this.links(true);let i=0;const items=L.map(x=>{const j=old.findIndex((o,n)=>n>=i&&o.k===x.k&&o.s===x.s);if(j>=0){i=j+1;return old[j]}
        let e;if(x.f){const f=x.f,v=fxParams(f);e=FX[f.type].build(c,v,env(p),f);e.id=f.id;for(const k in v)if(f.vst)e.set(k,v[k]);this.fxVal[f.id]={...v}}else{e=buildEQ(c,t.eq.b||EQ_DEF);this.eqj=JSON.stringify(t.eq.b)}return{k:x.k,s:x.s,e,fresh:true}});
      const ends=[{e:{out:this.in}},...items,{e:{in:this.post}}],was=this.wires||[],keep=new Set,now=c.currentTime+LEAD,swap=items.some(x=>x.fresh&&old.some(o=>o.k===x.k))?.16:.05;
      this.wires=ends.slice(1).map((x,n)=>{const a=ends[n].e.out,b=x.e.in,k=was.find(q=>q.a===a&&q.b===b);if(k){keep.add(k);return k}const soft=!first&&!this.g.offline,fade=soft&&!x.fresh,feed=soft&&x.fresh&&!ends[n].fresh,w=new GainNode(c,{gain:fade||feed?0:1});a.connect(w).connect(b);if(feed)ease(w,c);
        // The way back into a part that kept sounding is the one that fades.
        if(fade){w.gain.setValueAtTime(0,now);w.gain.linearRampToValueAtTime(1,now+swap)}return{a,w,b}});
      const gone=was.filter(q=>!keep.has(q)),left=old.filter(o=>!items.includes(o)),dropped=new Set(left.map(o=>o.e.in));for(const q of gone)if(!dropped.has(q.b)){q.w.gain.setValueAtTime(1,now);q.w.gain.linearRampToValueAtTime(0,now+swap)}
      const clear=()=>{for(const q of gone){try{q.a.disconnect(q.w)}catch{}q.w.disconnect()}for(const o of left)o.e.stop?.()};if(gone.length||left.length){const ms=(LEAD+swap)*1000;this.free=performance.now()+ms+40;setTimeout(clear,ms+30)}
      for(const x of items)delete x.fresh;this.items=items;this.fx=items.filter(x=>x.k!=='eq').map(x=>x.e);this.eq=items.find(x=>x.k==='eq')?.e||null;this.rest()}
    for(const f of t.fx||[]){const e=this.fx.find(x=>x.id===f.id);if(!e)continue;const v=fxParams(f),o=this.fxVal[f.id],R=FX[f.type].rebuild||[];for(const k in v)if(v[k]!==o[k]&&!R.includes(k)&&!t.auto?.['fx:'+f.id+':'+k]?.length){e.set(k,v[k]);o[k]=v[k]}}
    if(this.eq){const j=JSON.stringify(t.eq?.b);if(j!==this.eqj){this.eqj=j;this.eq.update(t.eq?.b||EQ_DEF)}}
    const j=JSON.stringify(env(p));if(this.envj&&j!==this.envj)for(const e of this.fx){e.tempo?.(env(p).bpm);e.key?.(env(p))}this.envj=j}
  /** Effects that belong to single regions: one small chain for each, between the region's sound and the track. */
  regionFx(t,p){const L=new Map();for(const r of t.regions||[])if(r.fx?.list.some(f=>f.on))L.set(r.fx.id,r.fx);
    for(const[id,x]of this.rfx)if(!L.has(id)){this.rfx.delete(id);x.end()}
    for(const[id,q]of L){const on=q.list.filter(f=>f.on&&f.type!=='vst'),sig=JSON.stringify(on.map(f=>[f.id,f.type,(FX[f.type].rebuild||[]).map(k=>fxParams(f)[k]),f.cap?.sid,f.ir?.asset]));let x=this.rfx.get(id);
      if(x?.sig!==sig){const c=this.ctx,was=x,into=new GainNode(c),out=new GainNode(c),E=on.map(f=>{const v=fxParams(f),e=FX[f.type].build(c,v,env(p),f);e.id=f.id;e.v={...v};return e});let n=into;for(const e of E){n.connect(e.in);n=e.out}n.connect(out).connect(this.in);
        x={sig,into,E,end(){const g=out.gain,t=c.currentTime;g.setTargetAtTime(0,t+.1,.05);setTimeout(()=>{out.disconnect();for(const e of E)e.stop?.()},600)}};this.rfx.set(id,x);was?.end();if(was&&!this.g.offline&&E_.playing)queueMicrotask(resyncClips)}
      for(const f of on){const e=x.E.find(e=>e.id===f.id),v=fxParams(f);for(const k in v)if(v[k]!==e.v[k]){e.set(k,v[k]);e.v[k]=v[k]}}}}
  /** Puts settings that a moving knob was turning back where the user left them. */
  unmod(L=[]){for(const k of this.modded||[]){if(L.includes(k))continue;const[a,b,n]=k.split(':');if(a==='fx'&&this.fxVal[b])this.fxVal[b][n]=undefined;else if(a==='inst'&&this.iv)this.iv[b]=undefined;else this.val[k]=undefined}this.modded=L}
  sync(t,p,solo){this.t=t;this.unmod((t.mods||[]).map(m=>m.k));this.chain(t,p);this.regionFx(t,p);const c=this.ctx;
    for(const[k,ap,f]of[['vol',this.vol.gain,db2g],['pan',this.pan.pan,x=>x],['echo',this.se.gain,x=>x],['verb',this.sv.gain,x=>x]]){const v=+t[k]||0;if(typeof t[k]!=='object'&&v!==this.val[k]&&!t.auto?.[k]?.length){this.val[k]=v;sg(ap,f(v),c)}}
    const m=t.mute||t.keyOnly||(solo&&!t.solo)?0:1;if(m!==this.m){this.m=m;if(!this.g.offline){const a=this.in.gain,n=c.currentTime;a.cancelScheduledValues(n);a.setValueAtTime(m,m?n:n+.1)} // nothing goes in while muted, so its effects can rest
      if(m)this.links(true);this.rest();
      this.g.offline?this.mute.gain.value=m:sg(this.mute.gain,m,c)}
    const i=t.inst,is=i&&i.e+(i.z||'')+(i.e==='syn'?t.patch:i.vst?i.vst.uid+(i.vst.crashed?'x':'')+(i.vst.n||''):'');
    if(is!==this.is){this.is=is;const old=this.inst;this.inst=null;old?.dispose();if(i)this.ready=preload(c,i).then(()=>{if(this.is!==is||this.dead)return;this.inst=makeInst(c,this.t.inst,'i'+t.id);this.iv={...this.t.inst.p};this.inst.out.connect(this.in);this.inst.transport?.({tp:this.g.tp||[]});for(const e of this.fx)e.transport?.({tp:this.g.tp||[]});emit('loaded');if(this.g.offline)return this.inst.ready}).catch(e=>{console.error(e);emit('toast','Could not load '+t.name)})}
    else if(this.inst&&i)for(const k in i.p)if(i.p[k]!==this.iv[k]&&!t.auto?.['inst:'+k]?.length){this.iv[k]=i.p[k];this.inst.set(k,i.p[k])}}
  auto(key,v,t){const c=this.ctx;if(key==='vol')sg(this.vol.gain,db2g(v),c,t);else if(key==='pan')sg(this.pan.pan,v,c,t);else if(key==='echo')sg(this.se.gain,v,c,t);else if(key==='verb')sg(this.sv.gain,v,c,t);else{const[a,b,k]=key.split(':');if(a==='inst')this.inst?.set(b,v,t);else if(a==='fx')this.fx.find(e=>e.id===b)?.set(k,v,t)}
    this.val[key]=undefined;if(this.iv&&key.startsWith('inst:'))this.iv[key.slice(5)]=undefined}
  stopClips(t){for(const s of this.srcs){try{s.g.gain.cancelScheduledValues(t);s.g.gain.setTargetAtTime(0,t,.004);s.n.stop(t+.04)}catch{}}this.srcs.clear()}
  /** Seconds of delay this channel's plugins add. Everything scheduled on it starts that much earlier. */
  late(){let s=this.inst?.lat||0;for(const e of this.fx)s+=e.lat||0;return Math.min(s,.5)}
  dispose(){this.dead=true;clearTimeout(this.nap);clearTimeout(this.again);this.stopClips(this.ctx.currentTime);this.inst?.dispose();for(const e of this.fx)e.stop?.();for(const x of this.rfx.values())x.end();setTimeout(()=>{this.in.disconnect();this.post.disconnect();endNode(this.pan);this.se.disconnect();this.sv.disconnect()},80)}
}

/** Everything that turns a project into sound inside one AudioContext (live or offline). */
export class Graph{
  constructor(ctx,offline){this.ctx=ctx;this.offline=offline;this.ch=new Map();const G=v=>new GainNode(ctx,{gain:v});this.sum=G(1);this.echoIn=G(1);this.verbIn=G(1);
    this.master=new Channel(this,{vol:0,pan:0});this.sum.connect(this.master.in);this.lim=new AudioWorkletNode(ctx,'limit',{outputChannelCount:[2],parameterData:{ceil:-.3,gain:0}});this.master.pan.connect(this.lim);
    this.anL=new AnalyserNode(ctx,{fftSize:1024});this.anR=new AnalyserNode(ctx,{fftSize:1024});const sp=this.sp=new ChannelSplitterNode(ctx,{numberOfOutputs:2});this.lim.connect(sp);sp.connect(this.anL,0);sp.connect(this.anR,1);this.lim.connect(ctx.destination);this.comp=new Map()}
  add(t){const c=new Channel(this,t);c.pan.connect(this.sum);c.se.connect(this.echoIn);c.sv.connect(this.verbIn);return c}
  /** The echo and reverb that all tracks share. A new setting fades in over the old one, one swap at a time. */
  shared(n,key,from,build){const K=n[0]+'k',B=this.busy??={},wait=(B[n]||0)-performance.now();if(this[n]&&!this.offline&&wait>0){B[n+'?']??=setTimeout(()=>{B[n+'?']=0;this.sync(this.p)},wait+5);return}
    this[K]=key;const o=this[n],e=this[n]=build(),c=this.ctx,soft=o&&!this.offline,w=e.w=new GainNode(c,{gain:soft?0:1}),i=e.i=new GainNode(c,{gain:soft?0:1}),t=c.currentTime+LEAD;from.connect(i).connect(e.in);if(soft)ease(i,c);e.out.connect(w).connect(this.sum);if(!o)return;
    if(this.offline){from.disconnect(o.i);return o.w.disconnect()}w.gain.setValueAtTime(0,t);w.gain.linearRampToValueAtTime(1,t+.16);o.w.gain.setValueAtTime(1,t);o.w.gain.linearRampToValueAtTime(0,t+.16);const ms=(LEAD+.16)*1000;B[n]=performance.now()+ms+40;setTimeout(()=>{from.disconnect(o.i);o.w.disconnect();o.stop?.()},ms+30)}
  sync(p){this.p=p;const m=p.master,E=env(p);const ek=JSON.stringify(m.echo)+E.bpm,vk=JSON.stringify(m.verb);
    if(ek!==this.ek)this.shared('echo',ek,this.echoIn,()=>FX.echo.build(this.ctx,{...m.echo,mix:1},E));
    if(vk!==this.vk)this.shared('verb',vk,this.verbIn,()=>FX.reverb.build(this.ctx,{...m.verb,mix:1}));
    this.master.sync(m,p,false);const solo=p.tracks.some(t=>t.solo),ids=new Set(p.tracks.map(t=>t.id));
    for(const[id,c]of this.ch)if(!ids.has(id)){c.dispose();this.ch.delete(id)}
    for(const t of p.tracks){let c=this.ch.get(t.id);if(!c){c=this.add(t);this.ch.set(t.id,c)}c.sync(t,p,solo)}this.keys(p)}
  /** Side chains: a compressor that listens to another track instead of its own. */
  keys(p){for(const t of p.tracks)for(const f of t.fx||[]){if(f.type!=='comp')continue;const e=this.ch.get(t.id)?.fx.find(x=>x.id===f.id);if(!e?.listen)continue;const s=f.side&&f.side!==t.id?this.ch.get(f.side):null;e.listen(s&&!s.dead?s.post:null,!!f.low,!!f.side)}}
  /** Sound data that is not a number spreads through a mix and stays in every filter and echo it passes. This finds where it is and builds those parts anew. */
  heal(){const f=new Float32Array(1024),bad=c=>{c.an.getFloatTimeDomainData(f);return f.some(v=>!Number.isFinite(v))},L=[...this.ch.values()].filter(bad);for(const c of[...L,this.master]){c.strip();c.free=0;c.post.disconnect();c.vol.disconnect();c.vol=new GainNode(this.ctx,{gain:db2g(typeof c.val.vol==='number'?c.val.vol:c.t?.vol||0)});c.post=new GainNode(this.ctx);c.post.connect(c.vol).connect(c.mute)}this.ek=this.vk=null;this.sync(this.p);
    if(L.length)emit('toast',L.map(c=>c.t.name).join(', ')+' sent out damaged sound and was started again. If it keeps happening, take its last plugin or effect off.')}
  ready(){return Promise.all([this.master,...this.ch.values()].flatMap(c=>[c.ready,c.inst?.ready,...c.fx.map(e=>e.ready)]))}
  /** Tells plugins where the song is: [{t: context time, b: beat, s: seconds, bpm, num, den, on}]. */
  transport(tp){this.tp=tp;for(const c of[this.master,...this.ch.values()]){c.inst?.transport?.({tp});for(const e of c.fx)e.transport?.({tp})}}
  late(){let m=0;for(const c of this.ch.values())m=Math.max(m,c.late());return m}
  /** Flattened, sorted note events of a track. */
  events(t){const key=JSON.stringify([t.regions,t.arp,t.inst?.e,this.p.trans,this.p.sig,t.regions.some(r=>r.type==='band')?[this.p.chords,this.p.key,this.p.mode,t.regions.some(r=>r.band?.lock)?this.p.tracks.filter(x=>x!==t&&!x.mute&&(x.type==='drummer'||x.inst?.e==='drm')).map(x=>x.regions):0]:0]);let c=this.comp.get(t.id);if(c?.key===key)return c.ev;const ev=noteEvents(t,this.full||this.p);this.comp.set(t.id,{key,ev});return ev}
  invalidate(){for(const c of this.comp.values())c.key=null}
  /** Schedule [b0,b1). timeOf maps beats to context time; chase starts material already under b0; endB truncates. */
  sched(b0,b1,timeOf,{chase,endB=Infinity,only}={}){const p=this.p,now=this.offline?0:this.ctx.currentTime;
    const at=b=>Math.max(now+.001,timeOf(b));
    const at0=at;for(const t of p.tracks){const c=this.ch.get(t.id);if(!c||only&&!only.has(t.id))continue;const L=c.late(),at=L?b=>Math.max(now+.001,timeOf(b)-L):at0;
      if(t.type!=='audio'&&c.inst){const ev=this.events(t),drum=t.inst.e==='drm';let i=lower(ev,b0);
        if(chase&&!drum)for(let k=Math.max(0,i-400);k<i;k++){const e=ev[k];if(e.b<b0-1e-6&&e.b+e.d>b0+.06)this.note(c,e,b0,e.b+e.d,at,endB)}
        for(;i<ev.length&&ev[i].b<b1-1e-9;i++){const e=ev[i];if(e.cc){e.cc==='bend'?c.inst.pitchBend(e.v*200,at(e.b)):c.inst.mod(e.v,at(e.b));continue}this.note(c,e,e.b,e.b+e.d,at,endB)}}
      for(const r of t.regions){if(r.type!=='audio'||r.mute)continue;const E=rEnd(r);if(E<=b0||r.start>=b1)continue;
        for(let k=Math.max(0,Math.floor((b0-r.start)/r.len+1e-9));;k++){const s=r.start+k*r.len,e=Math.min(E,s+r.len);if(s>=b1-1e-9||s>=E-1e-6)break;if(s>=b0-1e-9)this.clip(c,r,s,s,e,at,endB);else if(chase&&e>b0+1e-6)this.clip(c,r,s,b0,e,at,endB)}}
      this.autos(c,t,b0,b1,at)}
    this.autos(this.master,p.master,b0,b1,at)}
  autos(c,t,b0,b1,at){for(const m of t.mods||[])this.mod(c,t,m,b0,b1,at);for(const k in t.auto||{}){const pts=t.auto[k];if(!pts.length||t.mods?.some(m=>m.k===k))continue;for(let b=b0;b<b1;b+=.05){if(pts.length>1&&(b>=pts[0].b-.1&&b<=pts.at(-1).b+.1)||b===b0)c.auto(k,autoVal(pts,b),at(b))}}}
  /** A moving knob: a wave around the place where the knob, or its automation, stands. */
  mod(c,t,m,b0,b1,at){const P=autoParam(t,m.k);if(!P)return;const st=Math.min(.05,m.beats/24);for(let i=Math.ceil(b0/st-1e-6);i*st<b1-1e-9;i++){const b=i*st,base=P.pos(autoVal(t.auto?.[m.k],b)??P.get());c.auto(m.k,P.inv(clamp(base+m.depth*wave(m,b),0,1)),at(b))}}
  note(c,e,s,en,at,endB){const v=c.inst.noteOn(e.p,e.v,at(s),e.f);v.off(at(Math.min(en,endB)))}
  clip(c,r,occ,from,end,at,endB){const k=clip(r,this.p);if(!k?.buffer)return;end=Math.min(end,endB);const t0=at(from),t1=at(end);if(t1-t0<.002)return;const o=Math.max(0,r.follow?k.off((r.off||0)+from-occ):k.off(r.off||0)+(b2s(from,this.p)-b2s(occ,this.p))*k.rate);if(o>=k.buffer.duration)return;
    const n=new AudioBufferSourceNode(this.ctx,{buffer:k.buffer,playbackRate:k.rate}),g=new GainNode(this.ctx,{gain:0}),/* One region's effects make the whole track two channels wide, which would lift its mono recordings by 3 dB. */A=db2g(r.gain||0)*(c.rfx.size&&!c.fx.length&&k.buffer.numberOfChannels===1?Math.SQRT1_2:1),E=rEnd(r);n.connect(g).connect(c.rfx.get(r.fx?.id)?.into||c.in);
    const fi=r.fi||0,fo=r.fo||0,val=b=>A*(fi&&b<r.start+fi?Math.max(0,(b-r.start)/fi):1)*(fo&&b>E-fo?Math.max(0,(E-b)/fo):1);
    g.gain.setValueAtTime(0,t0);const v0=val(from);const de=o>.001?.003:.0005;g.gain.linearRampToValueAtTime(v0,t0+de);const fe=r.start+fi,fs=E-fo;
    if(fi&&fe>from&&fe<end)g.gain.linearRampToValueAtTime(val(fe),Math.max(t0+de+.001,at(fe)));
    if(fo&&fs<end){if(fs>from)g.gain.setValueAtTime(val(fs),Math.max(t0+de+.002,at(fs)));g.gain.linearRampToValueAtTime(val(end),Math.max(t0+de+.003,t1-.004))}else g.gain.setValueAtTime(val(end-1e-4)||A,Math.max(t0+de+.002,t1-.004));
    g.gain.linearRampToValueAtTime(0,t1);n.start(t0,o);n.stop(t1+.005);const s={n,g};c.srcs.add(s);n.onended=()=>{n.disconnect();g.disconnect();c.srcs.delete(s)}}
}
/** -1..1 at beat b. */
const wave=(m,b)=>{const x=b/m.beats+(m.ph||0),q=x-Math.floor(x);switch(m.shape){case'tri':return q<.25?4*q:q<.75?2-4*q:4*q-4;case'up':return 2*q-1;case'down':return 1-2*q;case'square':return q<.5?1:-1;case'random':{const v=Math.sin((Math.floor(x)+1)*127.1+m.k.length*311.7)*43758.5453;return(v-Math.floor(v))*2-1}default:return Math.sin(2*Math.PI*x)}};
const lower=(a,b)=>{let l=0,h=a.length;while(l<h){const m=l+h>>1;if(a[m].b<b-1e-9)l=m+1;else h=m}return l};
export function regionNotes(r,p=S.p){return r.type==='drum'?drumNotes(r):r.type==='band'?bandNotes(r,p):r.notes||[]}
/** Notes let go while the pedal is down ring until it comes up, or until the same key is struck again. */
export function pedalled(ns,sus){const P=[...sus].sort((a,b)=>a.s-b.s),B=P.map(x=>({b:x.s})),next=new Map();return[...ns].sort((a,b)=>b.s-a.s).map(n=>{const e=n.s+n.l,again=next.get(n.p)??Infinity;next.set(n.p,n.s);let i=lower(B,e+1e-6);if(lower(B,n.s+1e-6)&&P[lower(B,n.s+1e-6)-1].v>=.5&&!n.f)n={...n,f:'ped'};if(!(P[i-1]?.v>=.5))return n;while(i<P.length&&P[i].v>=.5)i++;return{...n,l:Math.max(n.l,Math.min(P[i]?.s??1e6,again)-n.s)}}).reverse()}
export function noteEvents(t,p=S.p){const ev=[];const drum=t.inst?.e==='drm';
  for(const r of t.regions){if(r.mute||r.type==='audio')continue;const off=r.off||0,E=rEnd(r);let ns=regionNotes(r,p);if(r.sus?.length&&!drum)ns=pedalled(ns,r.sus);if(t.arp?.on&&!drum)ns=arpeggiate(ns,t.arp,off+r.len);
    for(let k=0;r.start+k*r.len<E-1e-6;k++){const o=r.start+k*r.len-off,pe=Math.min(E,r.start+(k+1)*r.len);
      for(const n of ns){if(n.s<off-1e-6||n.s>=off+r.len-1e-6||n.m)continue;const b=o+n.s;if(b>=E-1e-6)continue;ev.push({b,d:Math.max(.02,Math.min(n.l,pe-b)),p:clamp(n.p+(drum?0:(r.semi||0)+transAt(b,p)),0,127),v:clamp(n.v+(r.vel||0),.02,1),f:n.f})}
      for(const cc of['bend','mod'])for(const x of r[cc]||[]){const b=o+x.s;if(x.s>=off&&x.s<off+r.len&&b<E)ev.push({b,cc,v:x.v})}}}
  return ev.sort((a,b)=>a.b-b.b)}

/* ================= live engine ================= */
export const cfg=Object.assign({inId:'',outId:'',latAdj:0,hint:'interactive',direct:true,clickVol:.5,keyTakes:false,keep:true,out2:{on:false,id:'',name:'',vol:0,click:false}},JSON.parse(localStorage.getItem('ws-audio')||'{}'));
export const saveCfg=()=>localStorage.setItem('ws-audio',JSON.stringify(cfg));
export const E={ctx:null,g:null,playing:false,recording:false,pos:0,inputOn:false,held:new Map(),sus:false,susHeld:new Set(),rate:1,cells:[],far:0,hole:null,still:null,log:[]};const E_=E;
let timer,anchors=[],schedB=0,dirty=false,metNext=0;
export async function initAudio(){
  const ctx=E.ctx=new AudioContext({latencyHint:cfg.hint==='interactive'?0:cfg.hint});await ctx.audioWorklet.addModule(new URL('./worklets.js',import.meta.url));
  if(cfg.outId&&ctx.setSinkId)try{await ctx.setSinkId(cfg.outId)}catch{cfg.outId=''}
  try{setNam(new Uint8Array(await(await fetch(new URL('../lib/nam.wasm',import.meta.url))).arrayBuffer()))}catch(e){console.warn(e)}
  E.g=new Graph(ctx);E.g.lim.port.addEventListener('message',e=>{if(e.data==='bad')E.g.heal()});E.g.lim.port.start();E.met=new GainNode(ctx,{gain:cfg.clickVol});E.met.connect(ctx.destination);E.g.sync(S.p);
  let q=false;on('change',()=>{if(!q){q=true;queueMicrotask(()=>{q=false;sync()})}});on('clip',k=>{if(E.playing){const L=E.g.p.tracks.filter(t=>!k||t.regions.some(r=>r.type==='audio'&&clip(r,E.g.p)?.key===k));if(L.length)resyncClips(L)}});
  const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),20)'],{type:'text/javascript'})));w.onmessage=tick;
  const wake=()=>ctx.state!=='running'&&ctx.resume();addEventListener('pointerdown',wake,true);addEventListener('keydown',wake,true);
  await refreshDevices();if(cfg.out2.on)setOut2();let dt;navigator.mediaDevices.addEventListener?.('devicechange',()=>{clearTimeout(dt);dt=setTimeout(async()=>{await refreshDevices();if(cfg.out2.on&&(!o2||!DEV.outs.some(d=>d.id===o2.id))){dropOut2();setOut2()}},600)})}
let clipSig='',lastTempo='';
/** The song as the mixer should play it now. */
const live=()=>playable(E.alt?E.alt(S.p):S.p,E);
export const refreshLive=()=>sync();
function thaw(){const L=S.p.tracks.filter(t=>t.frozen&&(t.frozen.key!==hash(frozenKey(t,S.p))||!assets.has(t.frozen.asset)));for(const t of L)delete t.frozen;if(L.length)emit('toast',L.map(t=>t.name).join(', ')+(L.length>1?' were':' was')+' unfrozen, because something in the sound changed.');if(L.length)emit('rows')}
/** The recordings of a track that sound between two beats, in a form that can be compared. A loop that only reaches further than before is the same. */
const sounding=(t,a,z)=>JSON.stringify((t?.regions||[]).filter(r=>r.type==='audio'&&!r.mute&&rEnd(r)>a&&r.start<z).map(r=>({...r,loop:r.loop?Math.min(r.loop,z+1-r.start):0})));
function sync(){thaw();const q=live(),was=E.g.p;E.g.sync(q);const all=JSON.stringify([q.tempo,q.trans,q.rate]),s=JSON.stringify(q.tracks.map(t=>t.regions.filter(r=>r.type==='audio')));
  // Only what changed under the playhead starts again; everything else plays on undisturbed.
  if(s+all!==clipSig){const same=clipSig.endsWith(all);clipSig=s+all;for(const t of q.tracks)for(const r of t.regions)if(r.type==='audio')clip(r,q);if(E.playing){const b=position(),L=q.tracks.filter(t=>!same||sounding(t,b,schedB)!==sounding(was?.tracks.find(x=>x.id===t.id),b,schedB));if(L.length)resyncClips(L)}}
  const ts=JSON.stringify(S.p.tempo);if(E.playing&&lastTempo!==ts){const b=position();anchor([{t:E.ctx.currentTime,b}]);schedB=Math.max(b,Math.min(schedB,b+.1));tellPos()}lastTempo=ts;updateInputs()}
/** A new start for the clock, remembered so that what was played can be put back in its place later. */
function anchor(L){anchors=L;for(const a of L)note1(a)}const note1=a=>{E.log.push({t:a.t,b:a.b,rate:E.rate,on:true});if(E.log.length>400)E.log.splice(0,100)};
/** Song position at a past moment, or null when the song was not running. */
export function wasAt(t){let a=null;for(const x of E.log)if(x.t<=t)a=x;return a?.on?s2b0(b2s0(a.b)+(t-a.t)*a.rate):null}
/** Changes the speed of everything without touching the song. */
export function setRate(v){if(Math.abs(v-E.rate)<1e-4)return;if(!E.playing){E.rate=v;sync();return}const now=E.ctx.currentTime,b=position(now);E.rate=v;anchor([{t:now,b}]);tellPos();sync()}
function resyncClips(only=E.g.p.tracks){const now=E.ctx.currentTime+.02,b=position(now);for(const t of only){const c=E.g.ch.get(t.id);if(!c)continue;c.stopClips(now)}
  if(schedB<=b)return;for(const t of only)for(const r of t.regions){if(r.type!=='audio'||r.mute||rEnd(r)<=b||r.start>=schedB)continue;const c=E.g.ch.get(t.id);for(let k=Math.max(0,Math.floor((b-r.start)/r.len+1e-9));;k++){const s=r.start+k*r.len,e=Math.min(rEnd(r),s+r.len);if(s>=schedB||s>=rEnd(r)-1e-6)break;if(e>b)E.g.clip(c,r,s,Math.max(s,b),e,x=>timeOf(x),cycEnd())}}}
const cyc=()=>{const c=S.p.cycle;return c.on&&!S.p.punch&&!E.cells.length&&!E.follow&&!E.free&&c.end>c.start+.1?c:null};
const cycEnd=()=>{const c=cyc();return c&&schedB<=c.end+1e-6?c.end:Infinity};
const timeOf=(b,a=anchors.at(-1))=>a.t+b2s(b)-b2s(a.b);
/** Song position marks for plugins: one per tempo change after each start or loop point. */
export function marks(L,p=S.p,on=true){return L.flatMap(({t,b})=>[b,...p.tempo.map(e=>e.b).filter(x=>x>b)].map(x=>({t:t+b2s(x,p)-b2s(b,p),b:x,s:b2s(x,p),bpm:bpmAt(x,p),num:p.sig[0],den:p.sig[1],on}))).sort((a,b)=>a.t-b.t)}
const tellPos=()=>E.g?.transport(marks(anchors.slice(-3)));
/** Song position in beats at context time t (default: what is being heard now). */
export function position(t=E.ctx.currentTime){if(!E.playing)return E.pos;let a=anchors[0];for(const x of anchors)if(x.t<=t)a=x;return Math.max(a.b,t<a.t?a.b:s2b(b2s(a.b)+t-a.t))}
export const heardPos=()=>E.playing?position(E.ctx.currentTime-(E.ctx.outputLatency||0)):E.pos;
export async function play(from=E.pos,o={}){
  if(E.playing)return;await E.ctx.resume();sync();const slow=setTimeout(()=>emit('loading',true),250);const need=E.g.p.tracks.flatMap(t=>t.regions.filter(r=>r.type==='audio').map(r=>clip(r,E.g.p)?.ready));await Promise.race([Promise.all([...need,E.g.ready()]),new Promise(r=>setTimeout(r,20000))]);clearTimeout(slow);emit('loading',false);if(E.playing)return;
  const c=cyc();if(c&&!o.free&&(from<c.start-1e-6||from>=c.end-1e-6))from=c.start;const pre=o.countIn?o.countIn*barLen()*60/bpmAt(from):0;
  const t0=o.at??E.ctx.currentTime+.08+E.g.late()+pre;anchor([{t:t0,b:from}]);tellPos();schedB=from;metNext=Math.ceil(from/beatUnit()-1e-6)*beatUnit();E.playing=true;E.first=true;E.startPos=from;
  if(pre){const n=Math.round(o.countIn*S.p.sig[0]),u=beatUnit()*60/bpmAt(from);for(let i=0;i<n;i++)click(t0-(n-i)*u,i%S.p.sig[0]===0)}
  tick();emit('transport')}
function click(t,acc){const o=new OscillatorNode(E.ctx,{frequency:acc?1760:1175,type:'triangle'}),g=new GainNode(E.ctx,{gain:0});g.gain.setValueAtTime(acc?1:.65,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);o.connect(g).connect(E.met);o.start(t);o.stop(t+.06)}
function tick(){if(!E.playing)return;const now=E.ctx.currentTime,hz=now+(document.hidden?1.2:E.follow||E.free?.16:.3);let guard=0;if(E.cells.length&&schedB+32>E.far){E.far=Math.ceil((schedB+64)/64)*64;sync()}
  while(guard++<20){const a=anchors.at(-1),c=cyc();const hb=hz<=a.t?a.b:s2b(b2s(a.b)+hz-a.t);const wrap=c&&schedB<c.end-1e-9&&hb>=c.end;const to=wrap?c.end:hb;
    if(to>schedB){E.g.sched(schedB,to,b=>timeOf(b,a),{chase:E.first,endB:c&&schedB<c.end?c.end:Infinity});E.first=false;
      const u=beatUnit();if(S.p.metro&&(!E.metRecOnly||E.recording))for(let b=Math.ceil(schedB/u-1e-6)*u;b<to-1e-9;b+=u)click(Math.max(now,timeOf(b,a)),Math.abs(b/barLen()-Math.round(b/barLen()))<1e-6);schedB=to}
    if(!wrap)break;anchors.push({t:timeOf(c.end,a),b:c.start});note1(anchors.at(-1));emit('wrap',anchors.length-1);tellPos();schedB=c.start;E.first=true;if(anchors.length>200&&!E.recording)anchors.shift()}
  if(rec?.punch&&position()>=rec.punch.b+barLen()/2)stop();if(!E.recording&&!cyc()&&!E.cells.length&&!E.follow&&!E.free){const p=position();if(p>=S.p.end)stop()}
}
export function stop(){if(!E.playing)return;const p=position();const now=E.ctx.currentTime;if(E.recording)finishRec(p);E.playing=false;E.recording=false;E.pos=Math.max(0,p);E.log.push({t:now,on:false});E.wasHole=E.hole;E.hole=null;for(const c of E.g.ch.values()){c.inst?.allOff(now);c.stopClips(now);c.inst?.pitchBend(0);c.unmod()}E.g.transport(marks([{t:now,b:E.pos}],S.p,false));sync();emit('transport')}
export function seek(b){b=Math.max(0,b);if(E.playing){if(E.recording)return;const now=E.ctx.currentTime;for(const c of E.g.ch.values()){c.inst?.allOff(now);c.stopClips(now)}anchor([{t:now+.04+E.g.late(),b}]);tellPos();schedB=b;E.first=true;E.pos=b;tick()}else{E.pos=b;for(const t of S.p.tracks){const c=E.g.ch.get(t.id);if(c)for(const k in t.auto)if(t.auto[k].length)c.auto(k,autoVal(t.auto[k],b))}}emit('transport')}

/* ---- live playing ---- */
const recN=new Map();
export function noteOn(p,v=.8,tid=S.selTrack){const t=track(tid),c=E.g.ch.get(tid);if(!t||!c?.inst)return;const k=tid+':'+p;const now=E.ctx.currentTime,old=E.held.get(k);if(!E.quiet)emit('played',{on:true,p,v,tid,t:now});
  // Struck again while it still sounds, from the key or the pedal: the first note ends here, also in the recording.
  if(old){E.held.delete(k);E.susHeld.delete(k);old.voice?.off(now);endRecNote(k)}
  if(t.arp?.on&&t.inst.e!=='drm'){E.held.set(k,{arp:true,p,v,tid});startArp(tid)}else E.held.set(k,{voice:c.inst.noteOn(p,v,now,E.sus?'ped':undefined),p,v,tid});
  if(E.recording&&rec.midi.has(tid)){const b=recPos();if(b!=null)recN.set(k,{p,v,b,loop:rec.wraps()})}emit('key',p,true,tid)}
export function noteOff(p,tid=S.selTrack){if(!E.held.has(tid+':'+p))for(const h of E.held.values())if(h.p===p&&!E.susHeld.has(h.tid+':'+p)){tid=h.tid;break}const k=tid+':'+p,h=E.held.get(k);if(!h)return;if(E.sus){E.susHeld.add(k);endRecNote(k);emit('played',{p,tid,t:E.ctx.currentTime});emit('key',p,false,tid);return}E.held.delete(k);h.voice?.off(E.ctx.currentTime);endRecNote(k);emit('played',{p,tid,t:E.ctx.currentTime});emit('key',p,false,tid)}
function endRecNote(k){const n=recN.get(k);if(!n)return;recN.delete(k);if(!E.playing)return;let e=recPos();const tid=k.split(':')[0];if(e==null||e<n.b)e=cyc()?.end??n.b+.25;rec.midi.get(tid)?.push({p:n.p,s:n.b,l:Math.max(.05,e-n.b),v:n.v,lp:n.loop})}
/** The pedal is recorded as itself, not as longer notes: `sus` in a region holds {s, v}, 1 for down. */
export function sustain(on,tid=S.selTrack){if(!!E.sus===!!on)return;E.sus=!!on;if(!on){for(const k of E.susHeld){const h=E.held.get(k);E.held.delete(k);h?.voice?.off(E.ctx.currentTime)}E.susHeld.clear()}emit('played',{cc:'sus',v:on?1:0,tid,t:E.ctx.currentTime});recPedal(on,tid)}
function recPedal(on,tid){if(!E.recording||!rec?.cc.has(tid))return;const b=recPos()??rec.from;rec.cc.get(tid).push({cc:'sus',s:b,v:on?1:0,lp:rec.wraps()})}
export function wheel(kind,v,tid=S.selTrack){const c=E.g.ch.get(tid);if(!c?.inst)return;kind==='bend'?c.inst.pitchBend(v*200):c.inst.mod(v);emit('played',{cc:kind,v,tid,t:E.ctx.currentTime});if(E.recording&&rec.cc.has(tid)){const b=recPos();if(b!=null)rec.cc.get(tid).push({cc:kind,s:b,v,lp:rec.wraps()})}}
let arpT=null,arpI=0,arpN=0;function startArp(tid){if(arpT)return;arpI=0;arpN=E.ctx.currentTime;const f=()=>{const t=track(tid),c=E.g.ch.get(tid),H=[...E.held.values()].filter(h=>h.arp&&h.tid===tid);if(!H.length||!t?.arp?.on||!c?.inst){clearInterval(arpT);arpT=null;return}const st=t.arp.rate*60/bpmAt(E.playing?position():0);
  while(arpN<E.ctx.currentTime+.06){for(const e of arpStep(H,t.arp,arpI)){const v=c.inst.noteOn(e.p,e.v,arpN);v.off(arpN+st*t.arp.gate)}arpI++;arpN+=st}};arpT=setInterval(f,20);f()}
export function panic(){for(const c of E.g.ch.values())c.inst?.allOff();E.held.clear();E.susHeld.clear();E.sus=false}

/* ---- audio input & recording ---- */
/* Each track can use its own input device. t.inDev is a device id ('' follows Settings), t.input a channel ('1', '2' or '12' for both). */
export const DEV={ins:[],outs:[]};
export async function refreshDevices(){const D=await navigator.mediaDevices.enumerateDevices().catch(()=>[]),f=k=>D.filter(d=>d.kind===k&&!['default','communications',''].includes(d.deviceId)).map(d=>({id:d.deviceId,name:d.label||'Device',group:d.groupId}));DEV.ins=f('audioinput');DEV.outs=f('audiooutput');const def=k=>D.find(d=>d.kind===k&&d.deviceId==='default')?.label||'';DEV.defs=[def('audioinput'),def('audiooutput')];DEV.defOut=D.find(d=>d.kind==='audiooutput'&&d.deviceId==='default')?.groupId;emit('devices');return DEV}
const open=new Map(),inp=new Map();E.inAn=null;
/** The device a track listens to. If its id is gone, a device with the same name counts as the same one. */
const devId=t=>{const id=t?.inDev;if(!id)return cfg.inId||'';if(DEV.ins.some(d=>d.id===id))return id;return DEV.ins.find(d=>d.name===t.inName)?.id||id};
const connected=id=>open.get(id)?.src?open.get(id):null;
/** The real names of the two devices, also when they are the system's defaults. */
const liveNames=(id,name)=>[id?name||DEV.ins.find(q=>q.id===id)?.name||'':DEV.defs?.[0]||'',cfg.outId?DEV.outs.find(q=>q.id===cfg.outId)?.name||'':DEV.defs?.[1]||''];
async function openDev(id,name){const o=open.get(id);if(o)return o.ready;const d={};open.set(id,d);return d.ready=(async()=>{let stream;
  if(wantDirect(id)){const x=await openDirect(E.ctx,id?name||DEV.ins.find(q=>q.id===id)?.name:'',cfg.outId?DEV.outs.find(q=>q.id===cfg.outId)?.name:'',liveState(id),liveNames(id,name),liveFiles(id));if(open.get(id)!==d){x?.close();return false}
    if(x){d.live=x;d.ch=x.ch;d.lat=FEED;x.onend=()=>{if(open.get(id)!==d)return;closeDev(id);emit('toast','The direct connection to your interface stopped. Using the normal '+OS+' path.');noDirect=true;updateInputs()};wire(d,x.node);updateInputs();emit('input');return true}noDirect=true;emit('live')}
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:id?{exact:id}:undefined,echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:{ideal:2},latency:{ideal:0}}})}
  catch(e){if(open.get(id)===d)open.delete(id);emit('toast',e.name==='NotFoundError'?'No microphone or audio input was found.':e.name==='OverconstrainedError'?(name||'The chosen audio input')+' is not connected. Right-click the track to pick another input.':e.name==='NotAllowedError'?(OS==='Mac'?'Your Mac is blocking microphone access. Turn it on in System Settings, Privacy & Security, Microphone.':OS==='Linux'?'Microphone access was refused.':'Windows is blocking microphone access. Turn it on in Settings, Privacy & security, Microphone.'):'Could not open the audio input: '+e.message);return false}
  if(open.get(id)!==d){stream.getTracks().forEach(t=>t.stop());return false}
  const st=stream.getAudioTracks()[0].getSettings();d.stream=stream;d.ch=st.channelCount||1;d.lat=st.latency||.01;wire(d,new MediaStreamAudioSourceNode(E.ctx,{mediaStream:stream}));
  stream.getAudioTracks()[0].onended=()=>{if(open.get(id)===d){closeDev(id);emit('toast','An audio input was disconnected.')}};if(!DEV.ins.length||DEV.ins[0].name==='Device')refreshDevices();updateInputs();emit('input');return true})()}
const wire=(d,src)=>{d.src=src;d.split=new ChannelSplitterNode(E.ctx,{numberOfOutputs:2});src.connect(d.split);d.an=new AnalyserNode(E.ctx,{fftSize:4096});src.connect(d.an)};
/* The direct path carries one input device. Plugins can't run in it, so a track with one stays on the normal path. */
let noDirect=false;const listening=id=>S.p.tracks.filter(t=>t.type==='audio'&&t.monitor&&devId(t)===id);
const wantDirect=id=>{if(!cfg.direct||noDirect||!window.host?.live)return false;const L=listening(id);return L.length>0&&!L.some(t=>(t.fx||[]).some(f=>f.on&&f.type==='vst'))&&![...open].some(([k,d])=>k!==id&&d.live)};
/** True while an input is heard through the direct path. */
export const directOn=()=>[...open.values()].some(d=>d?.live);
export const setDirect=on=>{cfg.direct=on;noDirect=false;saveCfg();openInput(true)};
/** What the direct path needs to know to make a track sound the way the mixer would. */
function liveState(id){const p=S.p,m=p.master,solo=p.tracks.some(t=>t.solo),n=v=>typeof v==='number'?v:0;const o=cfg.out2;return{second:o.on&&o.id&&o.mon!==false&&!sameOut(o.id)?{name:clean(DEV.outs.find(d=>d.id===o.id)?.name||o.name),vol:n(o.vol)}:null,env:env(p),echo:m.echo||{},verb:m.verb||{},vol:m.mute?-60:n(m.vol),tracks:listening(id).map(t=>({id:t.id,input:t.input||'1',inGain:t.inGain||0,vol:t.mute||(solo&&!t.solo)?-60:n(t.vol),pan:n(t.pan),echo:n(t.echo),verb:n(t.verb),eq:t.eq?.on?t.eq.b||EQ_DEF:null,fx:(t.fx||[]).map(f=>({id:f.id,type:f.type,on:!!f.on&&!f.side,p:f.p,...packCap(f)}))}))}}
/** Captures and cabinets the direct path hasn't been given yet. */
const liveFiles=id=>{const had=new Set;return()=>filesOf(listening(id).flatMap(t=>t.fx||[])).filter(([k])=>!had.has(k)&&had.add(k))};
function closeDev(id){const d=open.get(id);open.delete(id);d?.live?.close();d?.stream?.getTracks().forEach(t=>t.stop());d?.src?.disconnect();for(const[k,i]of inp)if(i.dev===id){dropIn(i);inp.delete(k)}if(E.inAn===d?.an)E.inAn=null}
const dropIn=i=>{i.g.disconnect();i.m.disconnect();i.a.disconnect()};
/** Opens the input a track uses. Pass true to reopen everything after a settings change. */
export async function openInput(t){if(t===true){closeInput();noDirect=false;t=null}t=t?.id?t:track(S.selTrack);if(t?.type!=='audio')t=null;const id=devId(t),ok=await openDev(id,t?.inName);if(ok){E.inAn=open.get(id)?.an||null;E.inLat=open.get(id)?.lat}
  for(const x of S.p.tracks)if(x.type==='audio'&&x.monitor&&devId(x)!==id)openDev(devId(x),x.inName);return ok}
export function closeInput(){for(const id of[...open.keys()])closeDev(id)}
function inNode(t){const dev=devId(t),d=connected(dev);if(!d)return null;let i=inp.get(t.id);const sel=dev+'|'+t.input;if(i&&i.sel===sel&&i.d===d)return i;if(i)dropIn(i);const g=new GainNode(E.ctx,{gain:db2g(t.inGain||0)}),m=new GainNode(E.ctx,{gain:0}),a=new AnalyserNode(E.ctx,{fftSize:1024});
  if(t.input==='12'&&d.ch>1)d.src.connect(g);else{g.channelCount=1;g.channelCountMode='explicit';d.split.connect(g,t.input==='2'&&d.ch>1?1:0)}g.connect(m);g.connect(a);i={g,m,a,sel,d,dev,to:null,lv:t.inGain||0};inp.set(t.id,i);return i}
function updateInputs(){if(!open.size){aside([]);return}for(const[id,i]of inp)if(!track(id)){dropIn(i);inp.delete(id)}const au=S.p.tracks.filter(t=>t.type==='audio'),used=new Set([...au.map(devId),cfg.inId||'']);for(const id of[...open.keys()])if(!used.has(id)&&connected(id)&&!E.recording)closeDev(id);
  for(const[id,d]of[...open])if(d.src&&!E.recording&&wantDirect(id)!==!!d.live){const t=au.find(t=>devId(t)===id);closeDev(id);openDev(id,t?.inName)}else if(d.live){const s=liveState(id),j=JSON.stringify(s);if(j!==d.sent){d.sent=j;d.live.set(s)}}
  for(const t of au){const i=inNode(t);if(!i){const o=inp.get(t.id);if(o){dropIn(o);inp.delete(t.id)}if(t.monitor)openDev(devId(t),t.inName);continue}const c=E.g.ch.get(t.id);if(c&&i.to!==c){i.m.disconnect();i.m.connect(c.in);i.to=c}if(i.lv!==(t.inGain||0)){i.lv=t.inGain||0;sg(i.g.gain,db2g(i.lv),E.ctx)}sg(i.m.gain,t.monitor&&!i.d.live?1:0,E.ctx)}aside(au);emit('inputs')}
/** Where a track's input arrives, before its effects: what a recording is made from. */
export const inputNode=id=>inp.get(id)?.g;
/* With monitoring off on the second output, a track that is listened to through the mixer (one with a plugin, say) goes around it: into a small
   mixer of its own with the same master settings, which only the main output plays. The track's recorded parts take the same way meanwhile. */
let side=null;function aside(au){const g=E.g,on=cfg.out2.on&&cfg.out2.mon===false&&!!o2,L=new Set;if(on)for(const t of au){const i=inp.get(t.id),c=g.ch.get(t.id);if(t.monitor&&i&&!i.d.live&&c)L.add(c)}
  if(L.size){let fresh=false;if(!side){fresh=true;side=new Graph(E.ctx);side.lim.connect(g.sp);side.lim.port.addEventListener('message',e=>{if(e.data==='bad'){g.heal();side?.heal()}});side.lim.port.start()}const p=S.p;side.sync({...p,tracks:[],master:{...p.master,fx:(p.master.fx||[]).filter(f=>f.type!=='vst')}});
    // Its limiter looks ahead a little, so it has to be running before a sound moves over, or that sound would break off for a moment.
    if(fresh){side.at=performance.now()+200;setTimeout(updateInputs,220)}if(performance.now()<side.at)return}
  for(const c of g.ch.values()){const to=L.has(c)?side:g;if((c.to||g)===to)continue;const was=c.to||g;c.to=to;for(const[a,k]of[[c.pan,'sum'],[c.se,'echoIn'],[c.sv,'verbIn']]){a.connect(to[k]);a.disconnect(was[k])}}
  if(!L.size&&side){const x=side;side=null;setTimeout(()=>{endNode(x.lim);x.master.dispose()},3000)}}
/** True for a track whose live sound the second output leaves out. */
export const isAside=id=>E.g.ch.get(id)?.to===side&&!!side;
export const inputAn=id=>inp.get(id)?.a;
/** Points one track at an input and, if the track is listening, switches straight over. */
export function setTrackInput(id,dev,ch){if(E.recording){emit('toast','Stop recording before changing the input.');return}edit('Track input',()=>{const t=track(id);t.inDev=dev;t.inName=DEV.ins.find(d=>d.id===dev)?.name||'';if(ch)t.input=ch});const t=track(id);openInput(t)}
export const inputName=t=>{const n=t.inDev?t.inName||'Audio input':'Default input';return n+', '+(t.input==='12'?'stereo 1+2':'input '+t.input)};

/* ---- second output: the same stereo mix on another device ---- */
let o2=null;
const dropOut2=()=>{if(!o2)return;const o=o2;o2=null;try{E.g.lim.disconnect(o.g)}catch{}try{E.met.disconnect(o.g)}catch{}o.g.disconnect();o.tap.port.postMessage(0);o.un?.port.postMessage(0);o.ctx?.close().catch(()=>{})};
/** How far the second output is behind the main one, in ms, or null while it is off. */
export const out2Late=()=>o2?.un&&o2.wait!=null?Math.max(0,1e3*(o2.wait+(o2.ctx.outputLatency||o2.ctx.baseLatency||0)-(E.ctx.outputLatency||E.ctx.baseLatency||0))):null;
export async function setOut2(){const c=cfg.out2;updateInputs();if(!c.on||!c.id){dropOut2();return true}
  const id=DEV.outs.some(d=>d.id===c.id)?c.id:DEV.outs.find(d=>d.name===c.name)?.id;if(o2&&o2.id!==id)dropOut2();let mine=o2;
  try{if(!id)throw Error('It is not connected.');
    if(!o2){const sab=new SharedArrayBuffer(16+16384*8),op={processorOptions:{sab}},g=new GainNode(E.ctx),tap=new AudioWorkletNode(E.ctx,'tap',{numberOfOutputs:0,channelCount:2,channelCountMode:'explicit',...op});g.connect(tap);E.g.lim.connect(g);mine=o2={id,g,tap,met:false,wait:null};
      // A context of its own on the other device, so nothing buffers more than that device needs.
      const x=mine.ctx=new AudioContext({latencyHint:0,sampleRate:E.ctx.sampleRate,sinkId:id});await x.audioWorklet.addModule(new URL('./worklets.js',import.meta.url));if(o2!==mine)return true;
      const un=mine.un=new AudioWorkletNode(x,'untap',{numberOfInputs:0,outputChannelCount:[2],...op});un.port.onmessage=e=>{mine.wait=e.data.wait;mine.gaps=e.data.late};un.connect(x.destination);await x.resume()}
    if(o2!==mine)return true;mine.g.gain.value=db2g(c.vol);if(mine.met!==!!c.click){mine.met=!!c.click;mine.met?E.met.connect(mine.g):E.met.disconnect(mine.g)}updateInputs();return true}
  catch(e){if(o2===mine)dropOut2();emit('toast',(c.name||'The second output')+' could not be used as the second output. '+e.message);return false}}
/** True when the second output is the device that already plays the main mix. */
export const sameOut=id=>cfg.outId?cfg.outId===id:!!DEV.defOut&&DEV.outs.find(d=>d.id===id)?.group===DEV.defOut;
let rec=null;const recPos=()=>{const t=E.ctx.currentTime-(E.ctx.outputLatency||0);if(t<anchors[0].t-.15)return null;return Math.max(anchors[0].b,position(t))};
export async function record(){if(E.recording){stop();return}
  let ts=S.p.tracks.filter(t=>t.arm);if(!ts.length){const t=track(S.selTrack);if(t)ts=[t]}ts=ts.filter(t=>t.type!=='drummer');if(!ts.length){emit('toast','Select an audio or instrument track to record on.');return}
  const au=ts.filter(t=>t.type==='audio');for(const t of au)if(!await openInput(t))return;if(E.playing)stop();const c=cyc(),P=S.p.punch&&S.p.cycle.end>S.p.cycle.start?{a:S.p.cycle.start,b:S.p.cycle.end}:null,from=c?c.start:P&&(E.pos>=P.a-1e-6||P.a-E.pos>barLen()*8)?Math.max(0,P.a-barLen()*2):E.pos;
  rec={audio:new Map(),midi:new Map(ts.filter(t=>t.type==='inst').map(t=>[t.id,[]])),cc:new Map(ts.filter(t=>t.type==='inst').map(t=>[t.id,[]])),from,punch:P,cyc:c?{...c}:null,wraps:()=>anchors.filter(a=>a.t<=E.ctx.currentTime).length-1};
  for(const t of au){const i=inNode(t),n=new AudioWorkletNode(E.ctx,'rec',{numberOfOutputs:0,channelCount:t.input==='12'?2:1,channelCountMode:'explicit'}),R={n,chunks:[],done:null};n.port.onmessage=e=>e.data.done?R.done?.():(R.chunks.push(e.data),emit('recpeak',t.id));R.fin=new Promise(r=>R.done=r);i.g.connect(n);n.port.postMessage('start');rec.audio.set(t.id,R)}
  E.recording=true;E.recTracks=new Set(ts.map(t=>t.id));E.recFrom=P?P.a:from;E.recTo=P?.b;E.hole=P?{ids:E.recTracks,...P}:null;const me=rec;await play(from,{countIn:P&&from<P.a?0:S.p.countIn});
  // The output's delay is read all through the take, since single readings wander. The live input is put exactly in place just before the take's first sound arrives.
  if(me===rec&&me){me.outs=[];const see=()=>{if(rec!==me)return;me.outs.push(E.ctx.outputLatency||0);if(me.outs.length>4000)me.outs.splice(0,2000);setTimeout(see,100)};see();if(au.length)setTimeout(()=>{if(rec===me)for(const d of open.values())d.live?.snap()},Math.max(0,(anchors[0].t+recLatency(au[0])-.03-E.ctx.currentTime)*1e3))}
  if(E.sus)for(const id of rec?.cc.keys()||[])rec.cc.get(id).push({cc:'sus',s:from,v:1});emit('transport')}
export const recChunks=id=>rec?.audio.get(id)?.chunks;export const recMidi=id=>rec?.midi.get(id);
export const recLatency=(t,out=E.ctx.outputLatency||0)=>out+(E.ctx.baseLatency||0)+((t&&inp.get(t.id)?.d.lat)||E.inLat||0)+cfg.latAdj/1000;
async function finishRec(endPos){const R=rec,A=[...anchors],tEnd=E.ctx.currentTime;for(const k of[...recN.keys()])endRecNote(k);if(E.sus)for(const c of R.cc.values())if(c.some(x=>x.cc==='sus'))c.push({cc:'sus',s:R.cyc?R.cyc.end:Math.max(R.from,endPos),v:0});rec=null;const wraps=A.filter(a=>a.t<tEnd);
  const P=R.punch;
  for(let[id,ns]of R.midi){const t=track(id);if(!t)continue;let cc=R.cc.get(id);if(P){ns=ns.filter(n=>n.s>=P.a-.06&&n.s<P.b-1e-3).map(n=>({...n,s:Math.max(P.a,n.s),l:Math.min(n.l,P.b-Math.max(P.a,n.s))}));cc=cc.filter(x=>x.s>=P.a&&x.s<P.b)}if(!ns.length&&!cc.some(x=>x.cc!=='sus'))continue;const bl=barLen();if(P){const r={id:uid('r'),type:'midi',name:t.name,start:P.a,len:P.b-P.a,off:0,loop:0,notes:ns.map(n=>({id:uid('n'),p:n.p,s:n.s-P.a,l:n.l,v:n.v}))};for(const x of cc)(r[x.cc]??=[]).push({s:x.s-P.a,v:x.v});t.regions.push(r);carve(t,[r]);sortTrack(t);S.sel=new Set([r.id]);continue}
    if(R.cyc&&cfg.keyTakes){const by=new Map();for(const n of ns){const L=by.get(n.lp||0)||{notes:[]};by.set(n.lp||0,L);L.notes.push({id:uid('n'),p:n.p,s:n.s-R.cyc.start,l:n.l,v:n.v})}for(const x of cc){const L=by.get(x.lp||0);if(L)(L[x.cc]??=[]).push({s:x.s-R.cyc.start,v:x.v})}const K=[...by].sort((a,b)=>a[0]-b[0]).map(x=>({...x[1],len:R.cyc.end-R.cyc.start}));if(!K.length)continue;const k=K.at(-1),r={id:uid('r'),type:'midi',name:t.name,start:R.cyc.start,len:k.len,off:0,loop:0,...structuredClone(k),takes:K,take:K.length-1};if(K.length<2){delete r.takes;delete r.take}t.regions.push(r);carve(t,[r]);sortTrack(t);S.sel=new Set([r.id]);continue}
    const s0=R.cyc?R.cyc.start:Math.floor(Math.min(...ns.map(n=>n.s),...cc.map(n=>n.s))/bl)*bl,e0=R.cyc?R.cyc.end:Math.max(s0+bl,Math.ceil(Math.max(...ns.map(n=>n.s+n.l),...cc.map(x=>x.s),s0)/bl-1e-6)*bl);
    // playing over an existing MIDI region merges into it, as when overdubbing
    const ex=t.regions.find(r=>r.type==='midi'&&r.start<=s0+1e-6&&rEnd(r)>=e0-1e-6&&!r.loop);const mk=n=>({id:uid('n'),p:n.p,s:n.s,l:n.l,v:n.v});
    const r=ex||{id:uid('r'),type:'midi',name:t.name,start:s0,len:e0-s0,off:0,loop:0,notes:[]};const d=(r.off||0)-r.start;for(const n of ns)r.notes.push({...mk(n),s:Math.max(0,n.s+d)});for(const x of cc)(r[x.cc]??=[]).push({s:x.s+d,v:x.v});r.notes.sort((a,b)=>a.s-b.s);for(const k of new Set(cc.map(x=>x.cc)))r[k].sort((a,b)=>a.s-b.s);if(!ex){t.regions.push(r);if(!R.cyc)carve(t,[r])}sortTrack(t);S.sel=new Set([r.id])}
  const sr=E.ctx.sampleRate;
  for(const[id,q]of R.audio){q.n.port.postMessage('stop');await Promise.race([q.fin,new Promise(r=>setTimeout(r,500))]);endNode(q.n);const t=track(id);if(!t||!q.chunks.length)continue;const f0=q.chunks[0].frame,tot=q.chunks.at(-1).frame+q.chunks.at(-1).ch[0].length-f0,C=q.chunks[0].ch.length,all=[...Array(C)].map(()=>new Float32Array(tot));for(const c of q.chunks)c.ch.forEach((x,i)=>all[i]?.set(x,c.frame-f0));
    const lat=recLatency(t,R.outs?.length?[...R.outs].sort((a,b)=>a-b)[R.outs.length>>1]:undefined),takes=[];(!wraps.length?[]:P?[{t:wraps[0].t+b2s(P.a)-b2s(wraps[0].b),b:P.a}]:wraps).forEach((a,i)=>{const te=P?Math.min(tEnd,a.t+b2s(P.b)-b2s(P.a)):wraps[i+1]?.t??tEnd,s=Math.round((a.t+lat)*sr)-f0,e=Math.min(tot,Math.round((te+lat)*sr)-f0),n=e-s;if(n<sr*.12)return;const b=new AudioBuffer({length:n,numberOfChannels:C,sampleRate:sr});all.forEach((x,k)=>b.copyToChannel(x.subarray(Math.max(0,s),e),k,Math.max(0,-s)));
      const as={id:uid('a'),name:t.name+' '+(t.regions.length+1),buffer:b};assets.set(as.id,as);takes.push({asset:as.id,len:s2b(b2s(a.b)+n/sr)-a.b,b:a.b})});
    if(!takes.length)continue;const last=takes.length>1&&takes.at(-1).len<takes[0].len*.9?takes.length-2:takes.length-1,k=takes[last];
    const r={id:uid('r'),type:'audio',name:t.name,start:k.b,len:k.len,off:0,loop:0,asset:k.asset,bpm:bpmAt(k.b),follow:true,gain:0,fi:0,fo:0};if(takes.length>1){r.takes=takes.map(x=>({asset:x.asset,len:x.len}));r.take=last}t.regions.push(r);carve(t,[r]);/* a moment of the old take that sticks out at the end */const e=rEnd(r);t.regions=t.regions.filter(x=>x===r||x.start<e-1e-6||x.start>e+1e-6||rEnd(x)-x.start>.25);sortTrack(t);S.sel=new Set([r.id])}
  commit('Record')}

/* ---- previews ---- */
let pv=null;export function stopPreview(){if(!pv)return;clearTimeout(pv.tm);pv.c.dispose();pv=null;emit('preview',null)}
export async function preview(patch,notes,len,id,loop=true){stopPreview();await E.ctx.resume();const pt=structuredClone(patchById(patch));const t={id:'pv',name:pt.name,vol:-3,pan:0,patch,inst:pt.inst,fx:(pt.fx||[]).map((f,i)=>({id:'p'+i,type:f[0],on:true,p:f[1]})),eq:pt.eq,echo:pt.echo,verb:pt.verb,auto:{},arp:pt.arp};const c=E.g.add(t);c.sync({...t,regions:[]},S.p,false);const me=pv={c,id};emit('preview',id);await c.ready;if(pv!==me)return;
  const sp=60/bpmAt(E.pos),go=t0=>{for(const n of arpeggiate(notes,t.arp,len)){const v=c.inst.noteOn(n.p,n.v,t0+n.s*sp);v.off(t0+(n.s+n.l)*sp)}const nx=t0+len*sp;me.tm=setTimeout(()=>loop?go(nx):stopPreview(),Math.max(0,(nx-E.ctx.currentTime-(loop?.1:-1.5))*1000))};go(E.ctx.currentTime+.05)}
export async function previewAsset(buffer){stopPreview();await E.ctx.resume();const n=new AudioBufferSourceNode(E.ctx,{buffer});n.connect(E.g.sum);n.start();return()=>n.stop()}
/** Plays a library recording. Loops run at the song's tempo by changing speed, so the preview is quick and the pitch shifts slightly. */
export async function previewSound(s){stopPreview();await E.ctx.resume();const me=pv={id:s.id,c:{dispose(){me.n?.stop()}}};emit('preview',s.id);let b;try{b=await loadSound(E.ctx,s.id)}catch(e){if(pv===me)stopPreview();throw e}if(pv!==me)return;
  const n=me.n=new AudioBufferSourceNode(E.ctx,{buffer:b,loop:!!s.bpm,playbackRate:s.bpm?clamp(bpmAt(E.pos)/s.bpm,.75,1.33):1});n.connect(E.g.sum);n.onended=()=>{if(pv===me)stopPreview()};n.start()}

/* ---- offline render ---- */
export async function render({from=0,to,tracks,sr=44100,tail=true,onProgress,p=S.p}){
  await capturePlugins();p=structuredClone(p);delete p.rate;to??=songEnd(p);const T0=b2s(from,p),dur=Math.max(.1,b2s(to,p)-T0)+(tail?Math.min(6,1.5+p.master.verb.size):0);
  const plug=plugRefs(p).length>0,room=plug?.5:0,ctx=new OfflineAudioContext(2,Math.ceil((dur+room)*sr),sr);await ctx.audioWorklet.addModule(new URL('./worklets.js',import.meta.url));const g=new Graph(ctx,true);
  if(tracks){g.full=playable(structuredClone(p)); // a player can follow the drums even when only the player is wanted
    const keys=new Set(p.tracks.filter(t=>tracks.includes(t.id)).flatMap(t=>t.fx.filter(f=>f.on&&f.side).map(f=>f.side)));for(const t of p.tracks){if(tracks.includes(t.id))t.mute=false;else if(keys.has(t.id)&&!t.mute)t.keyOnly=true;else t.out=true;t.solo=false}p.tracks=p.tracks.filter(t=>!t.out)}p=playable(p);
  g.sync(p);await g.ready();await Promise.all(p.tracks.flatMap(t=>t.regions.filter(r=>r.type==='audio').map(r=>clip(r,p)?.ready)));
  const late=g.late(),pre=.01+late,bAt=t=>s2b(t+T0-late,p),time=b=>b2s(b,p)-T0+pre,step=1;let b=from,first=true;g.transport(marks([{t:pre,b:from}],p));
  const chunk=t=>{const nb=Math.min(to,bAt(t+step));if(nb>b){g.sched(b,nb,time,{chase:first,endB:to});first=false;b=nb}onProgress?.(t/dur)};
  const flush=()=>Promise.race([Promise.all([...g.ch.values()].map(c=>c.inst?.flush())),new Promise(r=>setTimeout(r,3000))]);chunk(0);await flush();for(let t=step;t<dur-.05;t+=step){ctx.suspend(Math.max(.01,t-.2)).then(async()=>{chunk(t);await flush();ctx.resume()})}
  const rest=plug&&!E.playing&&!E.recording&&E.ctx?.state==='running';if(rest)await E.ctx.suspend(); // live plugins would compete with the export for the processor
  let out;try{out=await ctx.startRendering()}finally{if(rest)E.ctx.resume()}for(const c of g.ch.values())c.dead=true;if(!plug)return out;
  for(const c of[g.master,...g.ch.values()]){c.inst?.stop?.();for(const e of c.fx)if(e.d)e.stop()}
  // Drop the head start that slow plugins needed.
  const n=Math.ceil(dur*sr),k=Math.round(late*sr),cut=new AudioBuffer({length:n,numberOfChannels:2,sampleRate:sr});for(let i=0;i<2;i++)cut.copyToChannel(out.getChannelData(i).subarray(k,k+n),i);return cut}
