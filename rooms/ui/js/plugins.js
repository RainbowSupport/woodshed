// VST3 plugins inside the app's own sound graph. The audio thread talks to the plugin host through shared memory, one slot per plugin.
import {emit,on} from './util.js';
const V=()=>window.host?.vst,SLOTS=64,WORDS=2048,A={ACK:1,STATE:2,STATUS:13};
export const plugins={on:false,list:[],bad:[],roots:[],scanning:null};
/** Saved plugin settings, by the `sid` a project refers to them with. Kept out of the project itself: some run to megabytes and would slow undo. */
export const states=new Map();
let sab=null,mem=null,linked=null;const used=new Set(),live=new Map(),nodes=new Map(),owner=new Map();
export const plugByUid=u=>plugins.list.find(p=>p.uid===u);
export async function scanPlugins(again){if(!V())return plugins;plugins.scanning??=(async()=>{try{const r=await V().list(again);Object.assign(plugins,{on:r.on,list:r.plugins,bad:r.bad,roots:r.roots||[]})}catch(e){console.error(e)}plugins.scanning=null;emit('plugins')})();await plugins.scanning;return plugins}
function link(){if(linked)return linked;return linked=new Promise((ok,no)=>{const f=e=>{if(e.source!==window||e.data?.vstLinked==null)return;removeEventListener('message',f);e.data.vstLinked?ok():(linked=null,no(Error(e.data.error||'The plugin bridge did not start.')))};addEventListener('message',f);if(sab)postMessage({vstRelink:1},'*');else{sab=new SharedArrayBuffer(SLOTS*WORDS*4);mem=new Int32Array(sab);postMessage({vstMemory:sab},'*')}})}
const free=s=>{Atomics.store(mem,s*WORDS+A.STATE,0);used.delete(s)};
/** One loaded plugin. `d` is the project's description {uid,name,vendor,sid}, `key` the effect or track it belongs to. */
export class PlugNode{
  constructor(ctx,d,key,inst){this.ctx=ctx;this.d=d;this.key=key;this.inst=inst;this.offline=ctx instanceof OfflineAudioContext;this.lat=0;this.state='loading';this.slot=-1;this.params=[];this.wait=[];
    if(!this.offline){if(!d.sid)d.sid='v'+crypto.randomUUID().slice(0,13);const o=owner.get(d.sid);if(o&&o!==key){const n='v'+crypto.randomUUID().slice(0,13);if(states.has(d.sid))states.set(n,states.get(d.sid));d.sid=n}owner.set(d.sid,key);nodes.set(key,this)}
    this.in=new GainNode(ctx,{channelCount:2,channelCountMode:'explicit'});this.out=new GainNode(ctx);if(!inst)this.in.connect(this.out);this.ready=this.load().catch(e=>{this.fail(e.message)})}
  fail(m){this.state=m==='missing'?'missing':'failed';this.why=m;if(!this.offline)emit('plugstate')}
  async load(){if(!V())return this.fail('Plugins work in the installed app only.');if(this.d.crashed&&!this.offline)return this.fail('It crashed');await link();if(this.dead)return;let s=0;while(s<SLOTS&&used.has(s))s++;if(s===SLOTS)return this.fail('No more than 64 plugins can run at once.');used.add(s);this.slot=s;const z=states.get(this.d.sid)||{};
    const r=await V().load({slot:s,uid:this.d.uid,rate:this.ctx.sampleRate,offline:this.offline,st:z.st,cst:z.cst});if(r.error){free(s);this.slot=-1;return this.fail(r.error)}if(this.dead){V().do('unload',s).then(()=>free(s));return}
    const I=mem,b=s*WORDS;Atomics.store(I,b+A.STATUS,1);Atomics.store(I,b+A.ACK,I[b]);Atomics.store(I,b+A.STATE,this.offline?2:1);this.params=r.params||[];this.lat=(r.latency||0)/this.ctx.sampleRate;
    this.n=new AudioWorkletNode(this.ctx,'vst',{numberOfInputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit',processorOptions:{sab,slot:s,offline:this.offline,inst:this.inst}});if(this.inst)this.n.connect(this.out);else if(this.offline){this.in.disconnect();this.in.connect(this.n);this.n.connect(this.out)}else{
      // The song may be playing: the plugin starts beside the plain sound, then the two fade across.
      const c=this.ctx,d=new GainNode(c),w=new GainNode(c,{gain:0}),t=c.currentTime+.07;this.in.connect(this.n);this.n.connect(w).connect(this.out);this.in.connect(d).connect(this.out);this.in.disconnect(this.out);
      d.gain.setValueAtTime(1,t);d.gain.linearRampToValueAtTime(0,t+.05);w.gain.setValueAtTime(0,t);w.gain.linearRampToValueAtTime(1,t+.05);setTimeout(()=>{try{this.in.disconnect(d);d.disconnect()}catch{}},200)}for(const m of this.wait)this.n.port.postMessage(m);this.wait=null;this.state='on';if(!this.offline){live.set(s,this);emit('plugstate')}}
  post(m){this.wait?this.wait.push(m):this.n?.port.postMessage(m)}
  transport(m){this.post(m)}
  event(e,t){this.post({...e,t:Math.max(t??0,this.ctx.currentTime)})}
  set(k,v,t){if(k[0]==='v')this.event({k:6,a:+k.slice(1)|0,v},t)}
  tempo(){}
  async open(title){if(this.slot<0||this.state!=='on')return this.why||'Still loading';const r=await V().do('show',this.slot,title);return r.error||''}
  async capture(){if(this.slot<0||this.offline||this.state!=='on')return;const r=await V().do('get',this.slot);if(r.ok)states.set(this.d.sid,{st:r.state,cst:r.ctrl})}
  async stop(){if(this.dead)return;this.dead=true;if(nodes.get(this.key)===this)nodes.delete(this.key);const s=this.slot;if(owner.get(this.d.sid)===this.key&&!this.offline)owner.delete(this.d.sid);if(s<0)return;await this.capture().catch(()=>{});live.delete(s);this.n?.port.postMessage({end:1});this.n?.disconnect();this.slot=-1;if(this.state==='gone')return;Atomics.store(mem,s*WORDS+A.STATE,0);await V().do('unload',s).catch(()=>{});free(s)}
}
/** A plugin instrument, with the same methods as the built-in ones. */
export class PlugInst extends PlugNode{
  constructor(ctx,i,key){super(ctx,i.vst,key,true);this.kind='vst';this.p={...i.p};this.out.gain.value=10**((this.p.gain||0)/20)}
  set(k,v,t){this.p[k]=v;if(k==='gain')this.out.gain.setTargetAtTime(10**(v/20),t??this.ctx.currentTime,.015);else super.set(k,v,t)}
  noteOn(p,v,t){t=Math.max(t,this.ctx.currentTime);this.event({k:1,a:p,v},t);let done=false;const off=x=>{if(!done){done=true;this.event({k:2,a:p,v:0},Math.max(x,t+.003))}};return{p,off,kill:off}}
  allOff(){this.post({all:1})} mod(v,t){this.event({k:5,a:0,v},t)} pitchBend(v,t){this.event({k:4,a:0,v:v/200},t)}
  flush(){return new Promise(r=>{if(!this.n)return r();const f=e=>{if(e.data.pong){this.n.port.removeEventListener('message',f);r()}};this.n.port.addEventListener('message',f);this.n.port.start();this.n.port.postMessage({ping:1})})}
  dispose(){this.stop();setTimeout(()=>this.out.disconnect(),80)}
}
export const plugAt=key=>nodes.get(key)||null;
/** Brings `states` up to date with what every open plugin is set to now. */
export const capturePlugins=()=>Promise.race([Promise.all([...live.values()].map(n=>n.capture().catch(()=>{}))),new Promise(r=>setTimeout(r,8000))]);
/** Plugin settings a project refers to, for saving. */
export const plugRefs=p=>[...p.tracks,p.master].flatMap(t=>[...(t.fx||[]).filter(f=>f.vst).map(f=>f.vst),...(t.inst?.vst?[t.inst.vst]:[])]);
let tm={};
export function initPlugins(){if(!V())return;V().onEvent(m=>{const n=live.get(m.slot);
    if(m.ev==='scan')emit('plugscan',m);
    else if(m.ev==='dirty'&&n){clearTimeout(tm[m.slot]);tm[m.slot]=setTimeout(()=>n.capture().then(()=>emit('plugdirty')),500)}
    else if(m.ev==='touched'&&n)emit('plugtouch',{node:n,id:m.id,name:m.name});
    else if(m.ev==='latency'&&n)n.lat=m.latency/n.ctx.sampleRate;
    else if(m.ev==='gone'){linked=null;const all=[...live.values()],bad=live.get(m.slot);live.clear();used.clear();if(mem)for(let s=0;s<SLOTS;s++)Atomics.store(mem,s*WORDS+A.STATE,0);for(const x of all){x.state='gone';x.n?.disconnect();owner.delete(x.d.sid)}emit('plugcrash',{bad,all})}});
  // Start the plugin host early, so the first plugin doesn't have to wait for it.
  scanPlugins().then(()=>{if(plugins.list.length)setTimeout(()=>link().catch(()=>{}),2500)})}
