// What the mixer plays is not always the song exactly as it is stored: a frozen track plays its rendered sound, a comp plays parts of several
// takes, a punch-in leaves a hole in the old recording, and Live Loops replace what is in the timeline. This makes that version of the song.
import {cut,rEnd,rTotal} from './model.js';
/** Beats that neighbouring parts of a comp overlap, so that the change can't click. */
const seam=bpm=>.012*bpm/60;
/** A comp as separate regions, one for each stretch of a take. comp: [{t: take, b: where it starts, in beats from the region's own start}]. */
export function compParts(r,bpm=120){const C=r.comp,x=seam(bpm);if(!C?.length||!r.takes)return[r];const off=r.off||0,out=[];
  C.forEach((c,i)=>{const k=r.takes[c.t],a=Math.max(off,c.b),z=Math.min(off+r.len,C[i+1]?.b??1e9,k?k.len:0);if(!k||z-a<1e-3)return;const more=C[i+1]&&z<off+r.len-1e-6?Math.min(x,k.len-z):0,first=a<=off+1e-6,last=!more&&z>=off+r.len-1e-6;
    out.push({...r,id:r.id+'~'+i,comp:undefined,takes:undefined,asset:k.asset,start:r.start+a-off,off:a,len:z-a+more,loop:0,fi:first?r.fi||0:x,fo:last?r.fo||0:more||.002})});
  if((r.loop||0)<=r.len+1e-6)return out;const all=[];for(let k=0;k*r.len<r.loop-1e-6;k++)for(const p of out){const s=p.start+k*r.len,left=r.start+r.loop-s;if(left>1e-3)all.push({...p,id:p.id+'~'+k,start:s,len:Math.min(p.len,left)})}return all}
/** The regions of a track without what lies between a and b. */
export function hole(R,a,b){return R.flatMap(r=>rEnd(r)<=a+1e-6||r.start>=b-1e-6?[r]:[...(r.start<a-1e-6?cut(r,r.start,a):[]),...(rEnd(r)>b+1e-6?cut(r,b,rEnd(r)):[])])}
/** A launched loop as an ordinary region. Without an end it reaches as far as `far`. */
export const launched=(c,far)=>{const end=c.to??Math.max(far,c.from+c.r.len),L=end-c.from;return c.r.type==='band'?{...c.r,id:c.r.id+'@'+c.from,start:c.from,len:L,loop:0}:{...c.r,id:c.r.id+'@'+c.from,start:c.from,len:Math.min(c.r.len,L),loop:L>c.r.len+1e-6?L:0}};
const PLAIN={on:false};
/** o: {rate, hole:{ids,a,b}, cells:[{tid,r,from,to}], far, still:Set of track ids that stay silent} */
export function playable(p,o={}){const bpm=p.tempo[0].bpm;const tracks=p.tracks.map(t=>{let R=t.regions;
    if(o.still?.has(t.id))R=[];const L=o.cells?.filter(c=>c.tid===t.id&&!(c.to<=c.from));if(L?.length){const a=Math.min(...L.map(c=>c.from));R=[...hole(t.frozen?frozenRegions(t):R,a,1e9),...L.filter(c=>c.r).map(c=>launched(c,o.far||0))]}
    else if(t.frozen)R=o.still?.has(t.id)?[]:frozenRegions(t);
    if(o.hole?.ids.has(t.id))R=hole(R,o.hole.a,o.hole.b);
    if(R.some(r=>r.comp&&r.type==='audio'))R=R.flatMap(r=>r.comp&&r.type==='audio'?compParts(r,bpm):[r]);
    if(t.frozen&&!L?.length)return{...t,regions:R,type:'audio',inst:null,fx:[],eq:PLAIN,arp:PLAIN,mods:(t.mods||[]).filter(m=>!/^(fx|inst):/.test(m.k)),auto:Object.fromEntries(Object.entries(t.auto).filter(([k])=>!/^(fx|inst):/.test(k)))};
    return R===t.regions?t:{...t,regions:R}});
  return{...p,tracks,rate:o.rate||1,chords:o.chords||p.chords}}
const frozenRegions=t=>[{id:'fz'+t.frozen.asset,type:'audio',name:t.name,start:0,len:t.frozen.len,off:0,loop:0,asset:t.frozen.asset,bpm:t.frozen.bpm,follow:false,gain:t.frozen.gain||0,fi:0,fo:0}];
/** Everything a frozen sound depends on. When this changes, the frozen sound is out of date. */
export const frozenKey=(t,p)=>JSON.stringify([t.regions,t.type,t.inst,t.fx,t.eq,t.arp,Object.entries(t.auto).filter(([k])=>/^(fx|inst):/.test(k)),(t.mods||[]).filter(m=>/^(fx|inst):/.test(m.k)),p.tempo,p.trans,p.sig,p.key,p.mode,t.regions.some(r=>r.type==='band')?p.chords:0]);
