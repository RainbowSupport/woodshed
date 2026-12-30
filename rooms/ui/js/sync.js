// One song, several people. The song is plain data, so a change is a short list of "this place now holds that".
// The host puts everybody's changes in one order. Each person sees their own change at once, and the order settles who is last.
/** Things that belong to the person and not to the song: what is armed or soloed, which input, the metronome, the cycle range. */
export const OWN={p:['cycle','metro','countIn','punch'],t:['solo','arm','monitor','input','inDev','inName','midiIn','out2','frozen']};
const DEF={solo:false,arm:false,monitor:false,input:'1'};
const omit=(o,K)=>{const r={};for(const k in o)if(!K.includes(k))r[k]=o[k];return r};
/** The part of a song that everyone shares. Not a copy: read it, do not change it. */
export const shared=p=>{const q=omit(p,OWN.p);q.tracks=p.tracks.map(t=>omit(t,OWN.t));return q};
const isO=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),clone=v=>v&&typeof v==='object'?JSON.parse(JSON.stringify(v)):v;
const keyed=a=>{const s=new Set();for(const x of a){if(!isO(x)||typeof x.id!=='string'||s.has(x.id))return false;s.add(x.id)}return true};
/** What turns a into b: [{p:path, v:value, a:after which one} | {p, d:1} | {p, o:order}]. A path step "#x" is the list item with the id x. */
export function diff(a,b,p=[],out=[]){if(a===b)return out;
  if(Array.isArray(a)&&Array.isArray(b)){if(!keyed(a)||!keyed(b)){if(JSON.stringify(a)!==JSON.stringify(b))out.push({p,v:clone(b)});return out}
    const A=new Map(a.map(x=>[x.id,x])),B=new Set(b.map(x=>x.id)),ids=[];for(const x of a)B.has(x.id)?ids.push(x.id):out.push({p:[...p,'#'+x.id],d:1});
    let prev=null;for(const x of b){if(!A.has(x.id)){out.push({p:[...p,'#'+x.id],v:clone(x),a:prev});ids.splice(prev===null?0:ids.indexOf(prev)+1,0,x.id)}else diff(A.get(x.id),x,[...p,'#'+x.id],out);prev=x.id}
    if(ids.some((x,i)=>x!==b[i].id))out.push({p,o:b.map(x=>x.id)});return out}
  if(isO(a)&&isO(b)){for(const k in a)if(b[k]===undefined&&a[k]!==undefined)out.push({p:[...p,k],d:1});for(const k in b){if(b[k]===undefined)continue;if(a[k]===undefined)out.push({p:[...p,k],v:clone(b[k])});else diff(a[k],b[k],[...p,k],out)}return out}
  out.push({p,v:clone(b)});return out}
const at=(l,k)=>l.findIndex(x=>x?.id===k);
function walk(root,p){let o=root;for(let i=0;i<p.length-1;i++){const k=p[i];o=k[0]==='#'?Array.isArray(o)?o[at(o,k.slice(1))]:undefined:isO(o)?Object.hasOwn(o,k)?o[k]:undefined:undefined;if(!o||typeof o!=='object')return}return o}
/** Makes one change. A place that is no longer there is left alone: deleting wins. */
export function apply(root,op){const k=op.p.at(-1);if(op.o){const l=k===undefined?root:child(walk(root,op.p),k);if(!Array.isArray(l))return false;const r=new Map(op.o.map((x,i)=>[x,i]));let last=-1;const w=new Map(l.map(x=>[x,last=r.get(x.id)??last+.5]));l.sort((x,y)=>w.get(x)-w.get(y));return true}
  const o=walk(root,op.p);if(!o||k===undefined)return false;
  if(k[0]==='#'){if(!Array.isArray(o))return false;const i=at(o,k.slice(1));if(op.d){if(i<0)return false;o.splice(i,1);return true}if(i>=0){o[i]=clone(op.v);return true}const j=op.a==null?-1:at(o,op.a);o.splice(op.a==null?0:j<0?o.length:j+1,0,clone(op.v));return true}
  if(!isO(o))return false;if(op.d)delete o[k];else o[k]=clone(op.v);return true}
const child=(o,k)=>k[0]==='#'?Array.isArray(o)?o[at(o,k.slice(1))]:undefined:o?.[k];
const over=(a,b)=>{const n=Math.min(a.length,b.length);for(let i=0;i<n;i++)if(a[i]!==b[i])return false;return true};
/** The same, on the song in front of the person: their own settings stay as they are. */
export function applyLive(root,op){const T=op.p[0]==='tracks'&&op.p.length===2&&op.v;const old=T&&root.tracks[at(root.tracks,op.p[1].slice(1))];const r=apply(root,op);if(r&&T){const t=root.tracks[at(root.tracks,op.p[1].slice(1))];if(t){Object.assign(t,DEF);if(old)for(const k of OWN.t){if(k in old)t[k]=old[k];else delete t[k]}}}return r}
export function hash(p){const s=JSON.stringify(p);let a=0x9e3779b1,b=0x85ebca6b;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}return((a^a>>>15)>>>0).toString(36)+((b^b>>>13)>>>0).toString(36)}
/* ---- what may come in from other people ---- */
const TYPES=['inst','audio','drummer'],TOP=['version','name','tempo','trans','sig','key','mode','end','markers','notes','tracks','master','chords'];
const num=v=>typeof v==='number'&&Number.isFinite(v),str=v=>typeof v==='string'&&v.length<400;
const okVal=(v,d=0)=>{if(d>14)return false;if(typeof v==='number')return Number.isFinite(v);if(v===null||typeof v==='boolean')return true;if(typeof v==='string')return v.length<200000;if(Array.isArray(v))return v.every(x=>okVal(x,d+1));if(typeof v==='object')return Object.keys(v).every(k=>k!=='__proto__'&&k!=='constructor'&&k!=='prototype'&&k[0]!=='#'&&okVal(v[k],d+1));return false};
const okReg=r=>isO(r)&&str(r.id)&&str(r.type)&&num(r.start)&&num(r.len)&&(r.notes===undefined||Array.isArray(r.notes)&&r.notes.every(okNote))&&(r.type!=='midi'||Array.isArray(r.notes)),okNote=n=>isO(n)&&str(n.id)&&num(n.p)&&num(n.s)&&num(n.l)&&num(n.v);
const okTrack=t=>isO(t)&&str(t.id)&&str(t.name)&&TYPES.includes(t.type)&&num(t.vol)&&num(t.pan)&&Array.isArray(t.regions)&&t.regions.every(okReg)&&Array.isArray(t.fx)&&t.fx.every(f=>isO(f)&&str(f.id)&&str(f.type)&&isO(f.p||{}))&&isO(t.auto)&&isO(t.eq)&&(t.inst===null||isO(t.inst)&&isO(t.inst.p||{}));
export const okSong=p=>isO(p)&&okVal(p)&&Array.isArray(p.tracks)&&p.tracks.length<400&&p.tracks.every(okTrack)&&okTempo(p.tempo)&&Array.isArray(p.trans)&&p.trans.length>0&&okSig(p.sig)&&num(p.end)&&isO(p.master)&&isO(p.master.echo)&&isO(p.master.verb)&&Array.isArray(p.master.fx)&&Array.isArray(p.markers)&&num(p.key);
const okTempo=T=>Array.isArray(T)&&T.length>0&&T.every(e=>isO(e)&&num(e.b)&&num(e.bpm)&&e.bpm>=5&&e.bpm<=999),okSig=s=>Array.isArray(s)&&s.length===2&&s.every(x=>num(x)&&x>0&&x<65);
const kind=v=>v===null?'null':Array.isArray(v)?'array':typeof v;
/** Would this change leave a song that works? root is the song before it. */
export function allowed(root,op){if(!isO(op)||!Array.isArray(op.p)||!op.p.length||op.p.length>14||!op.p.every(k=>typeof k==='string'&&k.length>0&&k.length<120&&!/^(__proto__|constructor|prototype)$/.test(k)))return false;const p=op.p;if(!TOP.includes(p[0]))return false;
  if(op.o)return Array.isArray(op.o)&&op.o.every(str);const leaf=p.at(-1),item=leaf[0]==='#',tr=p[0]==='tracks';
  if(tr&&(p.length<2||p[1][0]!=='#'||OWN.t.includes(p[2])))return false;
  if(op.d)return item||p.length>1&&!(tr&&p.length===3&&/^(id|name|type|vol|pan|regions|fx|auto|eq|inst)$/.test(leaf))&&!(tr&&p[2]==='regions'&&p.length===5&&/^(id|type|start|len|notes)$/.test(leaf))&&!(p[0]==='master'&&p.length===2)||p[0]==='chords';
  if(!('v'in op)||!okVal(op.v)||op.a!=null&&!str(op.a))return false;const v=op.v;
  if(item&&(!isO(v)||v.id!==leaf.slice(1)))return false;if(tr&&p.length===2)return okTrack(v);if(tr&&p[2]==='regions'){if(p.length===3)return Array.isArray(v)&&v.every(okReg);if(p.length===4)return okReg(v);if(p[4]==='notes'){if(p.length===5)return Array.isArray(v)&&v.every(okNote);if(p.length===6)return okNote(v)}}
  if(p.length===1&&leaf==='tempo')return okTempo(v);if(leaf==='sig'&&p.length===1)return okSig(v);if(p[0]==='tempo'||p[0]==='sig')return false;
  const was=child(walk(root,p)||{},leaf);return was===undefined||was===null||v===null&&tr&&p.length===3&&leaf==='inst'||kind(was)===kind(v)||!(p.length===1||tr&&p.length===3||p[0]==='master'&&p.length===2||typeof was==='number'&&p.length>3&&p[2]==='regions')}
/** One person's copy of a shared song. */
export class Doc{
  /** song() is the live song; send(ops,n) passes changes on; host: this copy decides the order. */
  constructor(song,send,host){this.song=song;this.send=send;this.host=host;this.n=0;this.seq=0;this.pend=[];const j=clone(shared(song()));this.base=j;this.sent=clone(j);this.last=clone(j);this.undoS=[];this.redoS=[]}
  /** Finds what the person changed since the last look, and sends it. */
  scan(){const ops=diff(this.sent,shared(this.song()));if(!ops.length)return null;for(const o of ops)apply(this.sent,o);if(this.host){for(const o of ops)apply(this.base,o);this.send(ops,++this.seq,null)}else{const n=++this.n;this.pend.push({n,ops});this.send(ops,n)}return ops}
  /** Host: somebody's changes. Answers what was let through. */
  take(ops,from,n){this.scan();const ok=[];for(const o of ops)if(allowed(this.base,o)&&apply(this.base,o)){ok.push(o);apply(this.sent,o);apply(this.last,o);applyLive(this.song(),o)}this.send(ok,++this.seq,{from,n});return ok}
  /** Guest: changes in the host's order. mine: they are my own, coming back. */
  got(ops,seq,mine){if(seq<=this.seq)return null;if(seq!==this.seq+1)return'gap';this.seq=seq;for(const o of ops)if(!(allowed(this.base,o)&&apply(this.base,o)))this.odd=true;if(mine!=null){this.pend=this.pend.filter(x=>x.n>mine);if(!this.pend.length)this.settle();return[]}
    const extra=diff(this.sent,shared(this.song()));if(extra.length)this.scan();const S=this.song();for(const o of ops){apply(this.sent,o);apply(this.last,o);applyLive(S,o)}
    for(const x of this.pend)for(const q of x.ops)if(ops.some(o=>over(o.p,q.p))){apply(this.sent,q);applyLive(S,q)}return ops}
  /** With nothing on its way, my copy must be exactly the host's. */
  settle(){const d=diff(this.sent,this.base);if(!d.length)return;const S=this.song();const mine=diff(this.sent,shared(S));for(const o of d){apply(this.sent,o);apply(this.last,o);applyLive(S,o)}for(const o of mine)applyLive(S,o);this.fixed=(this.fixed||0)+1}
  /** Starts again from the host's whole song, keeping changes that are still on their way. */
  full(p,seq){this.scan();this.base=clone(p);this.seq=seq;const S=this.song(),d=diff(shared(S),this.base);for(const o of d)applyLive(S,o);this.sent=clone(this.base);this.last=clone(this.base);for(const x of this.pend)for(const q of x.ops){apply(this.sent,q);applyLive(S,q)}}
  hash(){return hash(this.base)}
  /* undo: takes back what I did, not what the others did */
  commit(label){const now=shared(this.song()),inv=diff(now,this.last);if(!inv.length)return false;const fwd=diff(this.last,now);for(const o of fwd)apply(this.last,o);this.undoS.push([label,inv]);if(this.undoS.length>150)this.undoS.shift();this.redoS=[];return true}
  swap(a,b){const e=a.pop();if(!e)return null;const S=this.song();for(const o of e[1])applyLive(S,o);const now=shared(S),back=diff(now,this.last);for(const o of diff(this.last,now))apply(this.last,o);b.push([e[0],back]);return e[0]}
  undo(){return this.swap(this.undoS,this.redoS)}redo(){return this.swap(this.redoS,this.undoS)}
}
