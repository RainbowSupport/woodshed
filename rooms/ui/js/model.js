import {drop,uid,emit,clamp} from './util.js';
import {patchById} from './patches.js';

/** App state. `S.p` is the project (plain JSON); audio lives in `assets`. */
export const S={p:null,selTrack:null,sel:new Set(),notes:new Set(),editRegion:null,path:null,dirty:false,
  ppb:28,snap:'smart',tool:'pointer',showAuto:false,autoKey:{},vers:[]};
export const assets=new Map(); // id -> {id,name,buffer,peaks}

export const TRACK_COLORS=['#d9713c','#3f9e93','#7a78d1','#c9a13b','#b9577f','#5b8fc4','#7fa650','#a56bc2'];
export function newProject(o={}){return{version:1,name:'Untitled',tempo:[{b:0,bpm:o.bpm||110}],trans:[{b:0,v:0}],sig:o.sig||[4,4],key:o.key??0,mode:o.mode||'major',
  end:128,cycle:{on:false,start:0,end:16},metro:true,countIn:1,markers:[],notes:'',tracks:[],
  master:{vol:0,pan:0,fx:[],auto:{},echo:{time:.75,fb:.35,tone:3500},verb:{size:2.2,damp:.5,pre:.015}}}}
export function newTrack(type,patchId,o={}){
  const pt=patchById(patchId||(type==='audio'?'a-clean':type==='drummer'?'k-studio':'k-grand'));
  const t={id:uid('t'),name:pt.name,type,patch:null,icon:pt.icon,color:TRACK_COLORS[(S.p?.tracks.length||0)%8],vol:0,pan:0,mute:false,solo:false,arm:false,monitor:false,
    input:'1',regions:[],auto:{},h:0,...o};
  applyPatch(t,pt.id); if(o.name)t.name=o.name; return t;
}
/** Loads a patch into a track: instrument, effects, sends. */
export function applyPatch(t,id){
  const pt=patchById(id),old=patchById(t.patch); const c=structuredClone(pt);
  const keepEq=t.type==='drummer'&&t.eq?.on&&JSON.stringify(t.eq.b)!==JSON.stringify(old?.eq?.b)?t.eq:null; // trying another kit keeps an EQ the user made
  if(!t.patch||t.name===old?.name)t.name=pt.name;
  const mix=t.inst?.e==='drm'&&c.inst?.e==='drm'?t.inst.p:null; // and the drum levels and switches
  t.patch=pt.id;t.icon=pt.icon;t.inst=c.inst||null;if(mix)for(const k in mix)if(/^x?(kick|snare|hats|toms|cym|perc)$/.test(k))t.inst.p[k]=mix[k];
  t.fx=(c.fx||[]).map(f=>({id:uid('f'),type:f[0],on:true,p:f[1]||{}}));
  t.eq=keepEq||c.eq||{on:false};t.echo=c.echo||0;t.verb=c.verb||0;t.arp=c.arp||{on:false,mode:'up',rate:.25,oct:1,gate:.8};
  for(const k in t.auto)if(/^(fx|inst):/.test(k))delete t.auto[k];
}
export const track=id=>S.p.tracks.find(t=>t.id===id);
export const curTrack=()=>track(S.selTrack);
export function findRegion(id){for(const t of S.p.tracks){for(const r of t.regions)if(r.id===id)return[t,r];for(const r of t.cells||[])if(r?.id===id)return[t,r]}return[null,null]}
export const selRegions=()=>[...S.sel].map(findRegion).filter(x=>x[1]);

/* ---- tempo ---- */
export const bpmAt=(b,p=S.p)=>{let v=p.tempo[0].bpm;for(const e of p.tempo){if(e.b<=b+1e-9)v=e.bpm;else break}return v};
export function b2s(b,p=S.p){let s=0;const T=p.tempo;for(let i=0;i<T.length;i++){const e=T[i+1]?.b??Infinity;if(b<=e)return s+(b-T[i].b)*60/T[i].bpm;s+=(e-T[i].b)*60/T[i].bpm}return s}
export function s2b(s,p=S.p){const T=p.tempo;for(let i=0;i<T.length;i++){const e=T[i+1]?.b??Infinity,d=(e-T[i].b)*60/T[i].bpm;if(s<=d)return T[i].b+s*T[i].bpm/60;s-=d}return 0}
export const transAt=(b,p=S.p)=>{let v=0;for(const e of p.trans){if(e.b<=b+1e-9)v=e.v;else break}return v};
export const barLen=(p=S.p)=>p.sig[0]*4/p.sig[1];
export const beatUnit=(p=S.p)=>4/p.sig[1];
export function posStr(b){const bl=barLen(),u=beatUnit();b=Math.max(0,b)+1e-6;const bar=Math.floor(b/bl),bt=Math.floor((b%bl)/u),r=(b%bl)%u;const six=Math.floor(r/.25);return[bar+1,bt+1,six+1,Math.floor((r-six*.25)/.25*240)+1]}

/* ---- region geometry ---- */
export const rTotal=r=>Math.max(r.len,r.loop||0);
export const rEnd=r=>r.start+rTotal(r);
export const songEnd=(p=S.p)=>Math.max(0,...p.tracks.flatMap(t=>t.regions.map(rEnd)));

/** Opens the knobs or the EQ of the track whose region is being edited. */
export const openSound=ev=>{const t=findRegion(S.editRegion)[0];if(t)S.selTrack=t.id;emit('sel');emit(ev)};
/* ---- undo: snapshots of the JSON project ---- */
let last='',undoS=[],redoS=[];
/** While a room is open its shared copy of the song looks after undo, so that nobody takes back somebody else's work. */
export const share={doc:null};
export function resetHistory(){last=JSON.stringify(S.p);undoS=[];redoS=[]}
/** Puts somebody else's changes into every state that undo can go back to, so that undo takes back only what was done here. Far steps are let go. */
export function rebase(f){if(share.doc)return;const go=e=>{const p=JSON.parse(e[1]);f(p);return[e[0],JSON.stringify(p)]};undoS=undoS.slice(-30).map(go);redoS=redoS.slice(-30).map(go);const p=JSON.parse(last||'null');if(p){f(p);last=JSON.stringify(p)}}
export function commit(label='Edit'){if(share.doc){if(share.doc.commit(label)){S.dirty=true;emit('dirty')}emit('change');return}const j=JSON.stringify(S.p);if(j===last){emit('change');return}
  undoS.push([label,last]);if(undoS.length>150)undoS.shift();redoS=[];last=j;S.dirty=true;emit('change');emit('dirty')}
export const touch=()=>emit('change');           // live update during a drag, committed later
export function edit(label,fn){let r;try{r=fn(S.p)}catch(e){if(!share.doc)throw e;
    // In a room, what a menu or window was about can be deleted by someone else while it is open.
    console.info('Edit skipped: '+label,e.message);emit('toast','That could not be done, because someone else just changed it.')}commit(label);return r}
/** Forgets selections of things that are gone. */
export function tidySel(){if(!curTrack())S.selTrack=S.p.tracks[0]?.id||null;S.sel=new Set([...S.sel].filter(i=>findRegion(i)[1]));if(S.editRegion&&!findRegion(S.editRegion)[1])S.editRegion=null}
const swapShared=k=>{const r=share.doc[k]();if(r){tidySel();S.notes.clear();S.dirty=true;emit('change');emit('dirty')}return r};
function swap(a,b){const e=a.pop();if(!e)return null;b.push([e[0],last]);last=e[1];S.p=JSON.parse(e[1]);
  tidySel();S.notes.clear();S.dirty=true;emit('change');emit('dirty');return e[0]}
export const undo=()=>share.doc?swapShared('undo'):swap(undoS,redoS),redo=()=>share.doc?swapShared('redo'):swap(redoS,undoS);
export const undoLabel=()=>(share.doc?share.doc.undoS:undoS).at(-1)?.[0],redoLabel=()=>(share.doc?share.doc.redoS:redoS).at(-1)?.[0];

/** Remove or trim whatever a dropped region covers on the same track (GarageBand-style overwrite). */
export function carve(t,keep){
  for(const k of keep)for(const r of [...t.regions]){
    if(keep.includes(r)||r===k)continue;const a=k.start,b=rEnd(k),s=r.start,e=rEnd(r);
    if(e<=a+1e-6||s>=b-1e-6)continue;
    if(s>=a-1e-6&&e<=b+1e-6){drop(t.regions,r);S.sel.delete(r.id);continue}
    const parts=[];if(s<a-1e-6)parts.push(cut(r,s,a));if(e>b+1e-6)parts.push(cut(r,b,e));
    t.regions.splice(t.regions.indexOf(r),1,...parts.flat());
  }
}
/** Return region(s) covering [a,b) of r. A looped region may split into a head, a loop body and a tail. */
export function cut(r,a,b){
  const mk=(s,len,off,loop)=>{const c=structuredClone(r);c.id=uid('r');c.start=s;c.len=len;c.off=(r.off||0)+off;c.loop=loop>len+1e-6?loop:0;
    if(c.type==='audio'){if(s>r.start+1e-6)c.fi=0;if(s+Math.max(len,c.loop)<rEnd(r)-1e-6)c.fo=0}return c};
  const ph=a-r.start,k=Math.floor(ph/r.len+1e-9),inn=ph-k*r.len,out=[];
  if(inn>1e-6){const l=Math.min(r.len-inn,b-a);out.push(mk(a,l,inn,0));a+=l}
  if(b-a>1e-6){const tot=b-a;if(tot>=r.len-1e-6)out.push(mk(a,r.len,0,tot));else out.push(mk(a,tot,0,0))}
  if(out[0]&&Math.abs(a-r.start)<1e-6&&out.length===1)out[0].id=r.id;
  return out;
}
export function splitAt(t,r,b){if(b<=r.start+1e-6||b>=rEnd(r)-1e-6)return[r];const L=cut(r,r.start,b),R=cut(r,b,rEnd(r));t.regions.splice(t.regions.indexOf(r),1,...L,...R);return[...L,...R]}
export function sortTrack(t){t.regions.sort((a,b)=>a.start-b.start)}

/* ---- automation ---- */
export function autoVal(pts,b){if(!pts?.length)return null;if(b<=pts[0].b)return pts[0].v;for(let i=1;i<pts.length;i++)if(b<pts[i].b){const p=pts[i-1],q=pts[i];return q.b===p.b?q.v:p.v+(q.v-p.v)*(b-p.b)/(q.b-p.b)}return pts.at(-1).v}

/* ---- snapping ---- */
export function gridSize(ppb=S.ppb){if(S.snap==='off')return 0;if(S.snap!=='smart')return +S.snap;const bl=barLen();return ppb<7?bl*4:ppb<16?bl:ppb<45?1:ppb<110?.5:.25}
export function snapB(b,e,ppb){const g=e?.ctrlKey||e?.metaKey?0:gridSize(ppb);return g?Math.round(b/g)*g:b}

/* ---- MIDI note expansion ---- */
export function quantNotes(notes,q){for(const n of notes){const o=n.s0??n.s;if(!q||!q.grid){if(n.s0!=null){n.s=n.s0;delete n.s0}continue}
  const g=q.grid;let k=Math.round(o/g),t=k*g;if(q.swing&&k%2)t+=g*q.swing*.5;n.s0=o;n.s=Math.max(0,o+(t-o)*(q.str??1))}}
export function arpeggiate(notes,a,len){
  if(!a?.on||!notes.length)return notes;const out=[],st=a.rate;let i=0,dir=1;
  for(let t=0;t<len-1e-6;t+=st){const held=notes.filter(n=>n.s<=t+.02&&n.s+n.l>t+.02);if(!held.length){i=0;continue}
    for(const e of arpStep(held,a,i,Math.round(t/st)))out.push({...e,s:t,l:st*a.gate});i++}
  return out;
}
export function arpStep(held,a,i,salt=i){
  let ps=[...held].sort((x,y)=>x.p-y.p);const all=[];for(let o=0;o<a.oct;o++)for(const n of ps)all.push({...n,p:n.p+12*o});
  if(a.mode==='chord')return ps;const L=all.length;let k=i%L;
  if(a.mode==='down')k=L-1-k;else if(a.mode==='updown'&&L>1){const c=2*L-2;k=i%c;if(k>=L)k=c-k}else if(a.mode==='random')k=Math.abs(Math.imul(salt+7,2654435761)>>>5)%L;
  return[all[k]];
}
