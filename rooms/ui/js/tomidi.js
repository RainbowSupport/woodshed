// Convert to MIDI: listens to a recording and writes what it hears as editable notes.
import {S,b2s,s2b,rEnd,newTrack,track,quantNotes,selRegions,edit} from './model.js';
import {uid,h,emit} from './util.js';import {modal,toast,range} from './ui.js';import {renderDry} from './actions.js';
const RATE=22050;
export async function mono22(b){const o=new OfflineAudioContext(1,Math.max(1,Math.ceil(b.duration*RATE)),RATE),s=new AudioBufferSourceNode(o,{buffer:b});s.connect(o.destination);s.start();return(await o.startRendering()).getChannelData(0)}
/** One listening session on a mono 22.05 kHz recording: ask it again with other settings without a second listen. */
export function listener(x){const w=new Worker(new URL('./transcribeWorker.js',import.meta.url),{type:'module'});let first=x,cur=null;
  w.onmessage=({data:d})=>{if(d.progress!=null){cur?.pr?.(d.progress);return}const c=cur;cur=null;if(d.error)c?.no(Error(d.error));else c?.ok(d.notes)};w.onerror=e=>{const c=cur;cur=null;c?.no(Error(e.message||'The note finder could not start.'))};
  let q=Promise.resolve();return{ask:(opt,pr)=>q=q.catch(()=>{}).then(()=>new Promise((ok,no)=>{cur={ok,no,pr};w.postMessage({x:first,opt});first=null})),close:()=>w.terminate()}}
/** Region notes (beats from its start) out of heard notes (seconds from its start). */
export function toBeats(L,start,grid){const t0=b2s(start),N=L.map(n=>{const s=s2b(t0+n.s)-start,e=s2b(t0+n.e)-start;return{id:uid('n'),p:n.p,s:Math.max(0,s),l:Math.max(.05,e-s),v:n.v}});if(grid)quantNotes(N,{grid,str:1});
  // Snapping can put two of the same note on one spot.
  const seen=new Set();return N.filter(n=>{const k=n.p+':'+n.s.toFixed(3);return!seen.has(k)&&seen.add(k)})}
export async function convert(t,r,o={}){const b=await renderDry(t,[r],r.start,rEnd(r)),x=await mono22(b),w=listener(x);try{return await w.ask({kind:'melody',sens:.5,...o},o.progress)}finally{w.close()}}
export function place(t,r,kind,L,grid,mute){const notes=toBeats(L,r.start,grid).sort((a,b)=>a.s-b.s),len=rEnd(r)-r.start,mid=[...notes].map(n=>n.p).sort((a,b)=>a-b)[notes.length>>1];
  edit('Convert to MIDI',p=>{const n=newTrack('inst',kind==='drums'?'k-studio':mid<50?'b-finger':'k-grand',{name:t.name+' (notes)'});const g={id:uid('r'),type:'midi',name:r.name,start:r.start,len,off:0,loop:0,notes,...(grid?{q:{grid,str:1,swing:0}}:{})};n.regions.push(g);const i=p.tracks.findIndex(x=>x.id===t.id);p.tracks.splice(i<0?p.tracks.length:i+1,0,n);if(mute){const q=track(t.id)?.regions.find(x=>x.id===r.id);if(q)q.mute=true}S.selTrack=n.id;S.sel=new Set([g.id]);S.editRegion=g.id});emit('openEditor')}
export async function toMidiDlg(){const[t,r]=selRegions().find(x=>x[1].type==='audio')||[];if(!r){toast('Select a recording first, then choose Convert to MIDI.');return}
  if(b2s(rEnd(r))-b2s(r.start)>900){toast('That recording is over 15 minutes long. Split it and convert the part you need.');return}
  const looks=/drum|beat|perc|kit/i.test(t.name+r.name)?'drums':/chord|strum|piano|keys/i.test(t.name+r.name)?'chords':'melody';const o={kind:looks,sens:.5},st={grid:0,mute:true};let L=null,w=null,dead=false,go=0;
  const bar=h('i'),msg=h('p.hint',{role:'status'},'Listening…'),prog=h('div.prog',bar);
  const ask=async()=>{const k=++go;L=null;btn(true);prog.style.visibility='';bar.style.width='0';msg.textContent='Listening…';try{w??=listener(await mono22(await renderDry(t,[r],r.start,rEnd(r))));if(dead){w.close();return}const n=await w.ask({...o},v=>{if(k===go)bar.style.width=v*100+'%'});if(k!==go||dead)return;L=n;bar.style.width='100%';msg.textContent=n.length?'Found '+n.length+(o.kind==='drums'?' drum hit':' note')+(n.length>1?'s':'')+'.':'No '+(o.kind==='drums'?'drum hits':'notes')+' found. Try more detail, or another kind of recording.';btn(!n.length)}catch(e){if(dead||k!==go)return;console.error(e);msg.textContent='Could not read this recording: '+e.message}};
  let tm=0;const later=()=>{clearTimeout(tm);tm=setTimeout(ask,200)};
  const sel=(v,f,L)=>h('select.sel',{onchange:e=>f(e.target.value)},L.map(([k,n])=>h('option',{value:k,selected:String(k)===String(v)},n)));
  const m=modal('Convert to MIDI',h('div.col',h('p','Woodshed listens to “'+r.name+'” and writes the notes it hears on a new track. You can edit them and play them with any instrument.'),
    h('label','What is on it',sel(o.kind,v=>{o.kind=v;ask()},[['melody','One note at a time: voice, bass, lead'],['chords','Chords: guitar, piano'],['drums','Drums or beatboxing']])),
    h('label','Detail',range({min:0,max:1,step:.05,value:o.sens,title:'Lower ignores quiet sounds, higher keeps more of them. Double-click to reset.',oninput:e=>{o.sens=+e.target.value;later()}},.5)),
    h('label','Timing',sel(0,v=>st.grid=+v,[[0,'As played'],[.5,'Snap to 1/8 notes'],[.25,'Snap to 1/16 notes'],[1/3,'Snap to 1/8 triplets']])),
    h('label.ck',h('input',{type:'checkbox',checked:true,onchange:e=>st.mute=e.target.checked}),'Mute the recording afterwards'),prog,msg),
    [{t:'Cancel'},{t:'Convert',primary:true,f:()=>{if(!L?.length)return false;place(t,r,o.kind,L,st.grid,st.mute);toast('Wrote '+L.length+(o.kind==='drums'?' drum hits':' notes')+' to a new track.')}}],{sticky:true,onclose:()=>{dead=true;clearTimeout(tm);w?.close()}});
  function btn(off){const b=m?.querySelector?.('.mbtns .primary');if(b)b.disabled=off}await ask()}
