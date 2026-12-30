// Live Loops: a grid of loops, one row for each track. A click starts a loop at the next bar, a column starts everything in it, and what was
// played can be written into the timeline afterwards.
import {S,edit,track,barLen,bpmAt,rEnd,rTotal,cut,songEnd,sortTrack,selRegions,carve} from './model.js';
import {E,play,stop,seek,position,heardPos,refreshLive} from './engine.js';
import {launched} from './playable.js';
import {V,COL,ui as TL,refresh} from './timeline.js';
import {kindOK,drumRegion,grow} from './actions.js';
import {bandRegion} from './bandui.js';
import {loopNotes} from './loops.js';
import {loadSound} from './instruments.js';
import {assets} from './model.js';
import {h,uid,on,emit,clamp} from './util.js';
import {menu,prompt,toast,icon} from './ui.js';
export const LL={on:false,last:0,took:null};let root,grid,clip=null,raf=0;
const scenes=()=>Math.max(8,...S.p.tracks.map(t=>(t.cells||[]).findLastIndex(Boolean)+2));
const names=()=>S.p.sceneNames||{};
/** What plays, or is about to, on a track: the entry whose time it is, and one that is waiting. */
const state=tid=>{const p=heardPos();let now=null,next=null;for(const c of E.cells)if(c.tid===tid){if(c.from<=p+1e-6&&!(c.to<=p))now=c;else if(c.from>p)next=c}return{now,next}};
/** The next bar that can still be reached. */
const nextBar=()=>{const bl=barLen(),b=position()+.42*bpmAt(position())*E.rate/60;return Math.ceil(b/bl-1e-6)*bl};
/** Starts loops, or stops them where r is null: L = [[track id, region or null]]. */
export function launch(L){if(E.recording)return;const running=E.playing&&LL.playing;if(!running){if(E.playing)stop();if(!L.some(x=>x[1]))return;LL.playing=true;LL.took=null;E.still=new Set(S.p.tracks.map(t=>t.id));E.far=0;LL.home=E.pos;E.cells=L.filter(x=>x[1]).map(([tid,r])=>({tid,r:ready(r),from:0}));E.pos=0;play(0,{free:true});paint();return}
  const at=nextBar();for(const[tid,r]of L){E.cells=E.cells.filter(c=>c.tid!==tid||c.from<at-1e-6);const cur=E.cells.findLast(c=>c.tid===tid&&!(c.to<=at));if(!r&&!cur)continue;if(cur)cur.to=at;if(r)E.cells.push({tid,r:ready(r),from:at})}refreshLive();paint()}
const ready=r=>{const q=structuredClone(r);q.start=0;q.loop=0;return q};
export const scene=i=>{LL.last=i;launch(S.p.tracks.map(t=>[t.id,t.cells?.[i]||null]))};
const press=(tid,i)=>{const r=track(tid).cells?.[i],{now,next}=state(tid),q=next||now;if(!r)return;LL.last=i;launch([[tid,q?.r.id===r.id?null:r]])};
export const spaceLive=()=>{if(E.playing)stop();else scene(LL.last)};
on('transport',()=>{if(LL.playing&&!E.playing){LL.playing=false;const end=E.pos;seek(LL.home||0);const C=E.cells.map(c=>({...c,to:Math.min(c.to??end,end)})).filter(c=>c.to-c.from>.25);LL.took=C.length?{C,end}:null;E.cells=[];E.still=null;E.far=0;refreshLive();build()}});
/** Writes the last performance into the timeline: at the start of an empty song, or after what is there. */
export function toTimeline(){const T=LL.took;if(!T)return;const bl=barLen(),e=songEnd(),off=e?Math.ceil(e/bl-1e-6)*bl:0;edit('Performance to timeline',p=>{S.sel.clear();for(const c of T.C){const t=track(c.tid);if(!t)continue;const L=Math.max(bl/4,Math.round(c.to*4)/4-c.from),r={...launched({...c,to:c.from+L},0),id:uid('r')};r.start+=off;t.regions.push(r);sortTrack(t);S.sel.add(r.id)}p.cycle.on=false;grow(p)});LL.took=null;show(false);emit('scrollTo',off);toast('Your performance is in the timeline'+(off?', after bar '+Math.round(off/bl):'')+'.')}
export function setCell(tid,i,r){const t=track(tid);if(!t)return;t.cells??=[];while(t.cells.length<i)t.cells.push(null);t.cells[i]=r}
const cellOf=r=>{const q=structuredClone(r);q.id=uid('r');q.start=0;q.loop=0;delete q.fi;delete q.fo;return q};
/** Fills the grid from the song: one scene for each section, or for each eight bars. */
export function fromSong(){const bl=barLen(),M=S.p.markers.length?[...S.p.markers].sort((a,b)=>a.start-b.start).map(m=>[m.start,m.start+m.len,m.name]):[...Array(Math.min(16,Math.ceil(songEnd()/bl/8)))].map((_,i)=>[i*8*bl,(i+1)*8*bl,'Part '+(i+1)]);if(!songEnd()){toast('There is nothing in the timeline yet.');return}
  edit('Loops from the song',p=>{p.sceneNames={};for(const t of p.tracks)t.cells=[];M.forEach(([a,z,n],i)=>{p.sceneNames[i]=n;for(const t of p.tracks){const R=t.regions.filter(r=>!r.mute&&r.start<z-1e-6&&rEnd(r)>a+1e-6);if(!R.length)continue;const r=R.reduce((x,y)=>Math.min(rEnd(y),z)-Math.max(y.start,a)>Math.min(rEnd(x),z)-Math.max(x.start,a)?y:x),inside=r.loop>r.len?r:cut(r,Math.max(a,r.start),Math.min(z,rEnd(r)))[0],c=cellOf(inside);if(r.loop>r.len)c.len=r.len;setCell(t.id,i,c)}})});emit('change')}
const blank=t=>t.type==='drummer'?drumRegion(t.who||'mara',0,barLen()*4,t.regions[0]?.drum):t.who?bandRegion(t.who,0,barLen()*4,t.regions.find(r=>r.band)?.band):{id:uid('r'),type:'midi',name:t.name,start:0,len:barLen()*(t.inst?.e==='drm'?1:4),off:0,loop:0,notes:[]};
function cellMenu(e,t,i){e.preventDefault();const r=t.cells?.[i],sel=selRegions().find(([x,q])=>kindOK(t,q)),bl=barLen();menu(e.clientX,e.clientY,r?[{t:'Edit',f:()=>editCell(r)},{t:'Rename…',f:()=>prompt('Rename loop',r.name,v=>v&&edit('Rename loop',()=>r.name=v))},{t:'Length',sub:[1,2,4,8].map(n=>({t:n+(n>1?' bars':' bar'),on:Math.abs(r.len-n*bl)<1e-6,off:r.type==='audio'&&n*bl>r.len+1e-6,f:()=>edit('Loop length',()=>r.len=n*bl)}))},{t:'Copy',f:()=>clip=cellOf(r)},{t:'Delete',f:()=>edit('Delete loop',()=>t.cells[i]=null)}]:
   [t.type!=='audio'?{t:t.type==='drummer'||t.who?'New '+(t.type==='drummer'?'drummer':'player')+' loop':t.inst?.e==='drm'?'New beat':'New empty loop',f:()=>{const q=blank(t);edit('New loop',()=>setCell(t.id,i,q));editCell(q)}}:null,{t:'Copy the selected region here',off:!sel,f:()=>edit('Add loop',()=>setCell(t.id,i,cellOf(sel[1])))},{t:'Paste',off:!clip||!kindOK(t,clip),f:()=>edit('Paste loop',()=>setCell(t.id,i,cellOf(clip)))}])}
const editCell=async r=>{if(r.type==='midi'){const{setView}=await import('./pianoroll.js');const[t]=(await import('./model.js')).findRegion(r.id);if(!t)return;if(t.inst?.e==='drm')setView('steps')}S.editRegion=r.id;emit('openEditor');emit('change')};
/** A loop from the browser dropped on a cell. */
async function dropped(l,t,i){if(l.snd){let as=assets.get('lib-'+l.id);if(!as){try{as={id:'lib-'+l.id,name:l.name,buffer:await loadSound(E.ctx,l.id)}}catch(e){toast('Could not load '+l.name+'.');return}assets.set(as.id,as)}const bpm=l.bpm||bpmAt(0);edit('Add loop',p=>setCell(t.id,i,{id:uid('r'),type:'audio',name:l.name,start:0,len:l.bpm?l.beats:Math.max(1,Math.round(as.buffer.duration*bpm/60)),off:0,loop:0,asset:as.id,bpm,follow:!!l.bpm,semi:l.bpm&&l.key!=null?(p.key-l.key+18)%12-6:0,gain:0,fi:0,fo:0}))}
  else edit('Add loop',p=>setCell(t.id,i,{id:uid('r'),type:'midi',name:l.name,start:0,len:l.len,off:0,loop:0,notes:loopNotes(l,p.key).map(n=>({...n,id:uid('n')}))}))}
export function mountLive(el){root=h('div.livew');el.append(root);root.style.display='none';on('change',()=>LL.on&&build());on('rows',()=>LL.on&&build())}
export function show(v){LL.on=v;root.style.display=v?'':'none';document.body.classList.toggle('livemode',v);if(v){build();cancelAnimationFrame(raf);tick()}else if(LL.playing)stop();emit('live')}
let sig='';function build(){if(!LL.on)return;const N=scenes(),s=JSON.stringify([N,V.trackH,S.showAuto,V.autoH,names(),!!LL.took,laneOff(),S.p.tracks.map(t=>[t.id,t.type,t.cells?.map(r=>r&&[r.id,r.name,r.type,r.len,r.mute])]),barLen()]);if(s===sig){paint();return}sig=s;const bl=barLen(),old=grid?.scrollLeft||0;
  const head=h('div.lvh',{style:{height:laneOff()+'px'}},h('div.lvbar',h('button.pb',{onclick:fromSong,title:'One column for each section of the song'},'Fill from the song'),h('button.pb',{onclick:()=>launch(S.p.tracks.map(t=>[t.id,null])),title:'Every loop stops at the end of its bar'},'Stop all'),LL.took?h('button.pb.primary',{onclick:toTimeline},'Put my performance in the timeline'):null,h('span.hint','Click a loop to start it at the next bar, and again to stop it. Drag loops here from the Loops browser.')));
  const sc=h('div.lvs',[...Array(N)].map((_,i)=>h('button.lvsc',{title:'Start this whole column. Right-click to name it.',onclick:()=>scene(i),oncontextmenu:e=>{e.preventDefault();prompt('Name this scene',names()[i]||'',v=>edit('Name scene',p=>{(p.sceneNames??={})[i]=v}))}},icon('play'),names()[i]||String(i+1))));
  grid=h('div.lvg',{onscroll:()=>emitScroll()},sc,S.p.tracks.map(t=>h('div.lvr',{style:{height:V.trackH+(S.showAuto?V.autoH:0)+'px'}},[...Array(N)].map((_,i)=>{const r=t.cells?.[i];return h('div.lvc',{class:r?'has':'',dataset:{t:t.id,i},title:r?r.name+', '+(r.len/bl).toFixed(r.len%bl?1:0)+' bars':'',style:r?{'--c':COL[r.type][0],'--d':COL[r.type][1]}:{},onclick:()=>r?press(t.id,i):launch([[t.id,null]]),ondblclick:()=>{if(r)editCell(r);else if(t.type!=='audio'){const q=blank(t);edit('New loop',()=>setCell(t.id,i,q));editCell(q)}},oncontextmenu:e=>cellMenu(e,t,i),ondragover:e=>{const l=window.dragLoop;if(l&&t.type===(l.snd?'audio':'inst')){e.preventDefault();e.stopPropagation();e.currentTarget.classList.add('over')}},ondragleave:e=>e.currentTarget.classList.remove('over'),ondrop:e=>{e.preventDefault();e.stopPropagation();dropped(window.dragLoop,t,i)}},r?[h('b',r.name),h('small',(r.len/bl).toFixed(r.len%bl?1:0)+(r.len===bl?' bar':' bars')),h('i.ring')]:null)}))));
  root.replaceChildren(head,grid);grid.scrollLeft=old;grid.scrollTop=TL.scrollY;paint()}
const laneOff=()=>36+Object.entries(V.lanes).reduce((a,[k,v])=>a+(v?{marker:26,chord:30,tempo:46,trans:34}[k]:0),0);
const emitScroll=()=>{emit('scrollY',grid.scrollTop)};
function paint(){if(!LL.on||!grid)return;for(const c of grid.querySelectorAll('.lvc.has')){const t=track(c.dataset.t),r=t?.cells?.[+c.dataset.i];if(!r)continue;const{now,next}=LL.playing?state(t.id):{},on=now?.r.id===r.id,q=next?.r.id===r.id,end=on&&(next||now.to!=null);c.classList.toggle('play',on);c.classList.toggle('wait',!!q||!!end);if(on){const b=heardPos()-now.from;c.style.setProperty('--p',((b%r.len)/r.len*100).toFixed(1)+'%')}}}
function tick(){if(!LL.on)return;paint();raf=requestAnimationFrame(tick)}
