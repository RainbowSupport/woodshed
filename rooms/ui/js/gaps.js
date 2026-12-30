// Taking time out of a song, or putting some in.
import {S,edit,cut,rEnd,barLen,selRegions,songEnd,transAt,bpmAt,findRegion,sortTrack} from './model.js';
import {toast} from './ui.js';
import {emit} from './util.js';
import {seek,E} from './engine.js';
const EP=1e-6;
/** Points on a line (tempo, chords, automation): what lies in a…z goes, and the value that held at z holds from a. step: values jump instead of sloping. */
const points=(L,a,z,make,step=true)=>{const d=z-a,at=L.findLast(e=>e.b<=z+EP),keep=L.filter(e=>e.b<a-EP),after=L.filter(e=>e.b>z+EP).map(e=>({...e,b:e.b-d}));if(!step){const o=[...keep];if(L.some(e=>e.b>=a-EP&&e.b<=z+EP)||keep.length&&after.length){const v=make(z);if(v!=null)o.push({b:a,v})}return[...o,...after]}return at&&at.b>=a-EP?[...keep,{...at,b:a},...after]:[...keep,...after]};
const autoAt=(L,b)=>{if(!L.length)return null;if(b<=L[0].b)return L[0].v;for(let i=1;i<L.length;i++)if(b<=L[i].b)return L[i-1].v+(L[i].v-L[i-1].v)*(b-L[i-1].b)/((L[i].b-L[i-1].b)||1);return L.at(-1).v};
/** Removes the regions chosen, and moves what follows on the same track up to close the hole. */
export function delClose(){const sel=selRegions();if(!sel.length)return;edit('Delete and close gap',()=>{const by=new Map();for(const[t,r]of sel)by.set(t,[...(by.get(t)||[]),r]);for(const[t,R]of by){R.sort((a,b)=>b.start-a.start);for(const r of R){const len=rEnd(r)-r.start,z=rEnd(r);t.regions.splice(t.regions.indexOf(r),1);for(const q of t.regions)if(q.start>=z-EP)q.start-=len}sortTrack(t)}S.sel.clear();if(!findRegion(S.editRegion)[1])S.editRegion=null})}
/** Removes a stretch of the whole song, on every track. */
export function cutTime(a=S.p.cycle.start,z=S.p.cycle.end){if(z-a<EP)return;edit('Remove part of the song',p=>{const d=z-a,bpm0=bpmAt(z),tr=transAt(z);
    for(const t of p.tracks){const o=[];for(const r of t.regions){const e=rEnd(r);if(e<=a+EP)o.push(r);else if(r.start>=z-EP)o.push({...r,start:r.start-d});else{if(r.start<a-EP)o.push(...cut(r,r.start,a));if(e>z+EP)o.push(...cut(r,z,e).map(q=>({...q,start:q.start-d})))}}const ids=new Set();for(const r of o){if(ids.has(r.id))r.id='r'+Math.random().toString(36).slice(2);ids.add(r.id)}t.regions=o;sortTrack(t)}
    for(const t of[...p.tracks,p.master])for(const k in t.auto)t.auto[k]=points(t.auto[k],a,z,b=>autoAt(t.auto[k],b),false);
    p.tempo=points(p.tempo,a,z);p.trans=points(p.trans,a,z);if(p.chords?.length)p.chords=points(p.chords,a,z);if(!p.tempo.length||p.tempo[0].b>EP)p.tempo.unshift({b:0,bpm:bpm0});if(!p.trans.length||p.trans[0].b>EP)p.trans.unshift({b:0,v:tr});
    p.markers=p.markers.flatMap(m=>{const e=m.start+m.len,in1=Math.max(0,Math.min(e,z)-Math.max(m.start,a)),len=m.len-in1;return len<EP?[]:[{...m,start:m.start>=z?m.start-d:Math.min(m.start,a),len}]});p.cycle.on=false;S.sel.clear();if(!findRegion(S.editRegion)[1])S.editRegion=null});if(E.pos>a)seek(E.pos>z?E.pos-(z-a):a);toast('Removed '+(z-a)/barLen()+((z-a)/barLen()===1?' bar':' bars')+' from every track.')}
/** Puts silence into the whole song at a, moving everything after it later. */
export function addTime(a=S.p.cycle.start,z=S.p.cycle.end){if(z-a<EP)return;edit('Insert silence',p=>{const d=z-a;for(const t of p.tracks){t.regions=t.regions.flatMap(r=>rEnd(r)<=a+EP?[r]:r.start>=a-EP?[{...r,start:r.start+d}]:[...cut(r,r.start,a),...cut(r,a,rEnd(r)).map(q=>({...q,start:q.start+d,id:'r'+Math.random().toString(36).slice(2)}))]);sortTrack(t)}
    for(const t of[...p.tracks,p.master])for(const k in t.auto)t.auto[k]=t.auto[k].map(e=>e.b>=a-EP?{...e,b:e.b+d}:e);const sh=L=>L.map(e=>e.b>=a-EP&&e.b>EP?{...e,b:e.b+d}:e);p.tempo=sh(p.tempo);p.trans=sh(p.trans);if(p.chords)p.chords=sh(p.chords);p.markers=p.markers.map(m=>m.start>=a-EP?{...m,start:m.start+d}:m.start+m.len>a+EP?{...m,len:m.len+d}:m);p.end=Math.max(p.end,songEnd(p)+barLen(p));p.cycle.on=false})}
