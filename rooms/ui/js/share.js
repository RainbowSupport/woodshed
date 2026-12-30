// The open song and its shared copy: a save adds a step, a step from somebody else is put into the open song while you work.
import {h,on,emit} from './util.js';
import {S,assets,share as roomDoc,rebase,tidySel} from './model.js';
import {toast,modal,icon} from './ui.js';
import {win,winOpen} from './win.js';
import {packSound,openSound,cleanName,me} from './link.js';
import {caps} from './captures.js';
import {states} from './plugins.js';
import {diff,apply,applyLive,allowed} from './sync.js';
import {addVersion} from './versions.js';
import {E} from './engine.js';
import * as M from './mailbox.js';
import {room,kept} from './room.js';
const cur=()=>S.share&&M.songs.get(S.share.id);
export const isShared=()=>!!cur();
const when=t=>{const d=new Date(t),n=new Date(),m=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});return d.toDateString()===n.toDateString()?'at '+m:'on '+d.toLocaleDateString([],{month:'short',day:'numeric'})+' at '+m};
/* ---- saving ---- */
async function putAll(s,p){for(const f of M.needed(p)){if(M.hasFile(s,f))continue;const id=f.slice(2);if(f[0]==='a'){const a=assets.get(id);if(a?.buffer){const q=await packSound(a.buffer);await M.putFile(s,f,{name:cleanName(a.name,80),...q.head},q.data)}}else{const o=(f[0]==='c'?caps:states).get(id);if(o)await M.putFile(s,f,{},new TextEncoder().encode(JSON.stringify(o)).buffer)}}}
/** Called with each save, before the file is written. Answers a job to run after it. */
export async function stepFor(){const s=cur();if(!s)return null;const p=JSON.parse(JSON.stringify(M.snap(S.p))),was=S.share.head&&s.steps.has(S.share.head)?S.share.head:null;if(was&&!diff(await M.stepSong(s,was),p).length)return null;
  const id=M.newStep();const hi=M.head4(s,was);S.share={...S.share,head:id,hi};return async()=>{await putAll(s,p);await M.addStep(s,{id,p,hi});if(room?.keep?.id===s.id)kept(id)}}
/* ---- opening ---- */
async function pull(s,p){let n=0;for(const f of M.needed(p)){const id=f.slice(2),has=f[0]==='a'?assets.has(id):(f[0]==='c'?caps:states).has(id);if(has)continue;if(!M.hasFile(s,f)){n++;continue}try{const q=await M.getFile(s,f);if(f[0]==='a')assets.set(id,{id,name:cleanName(q.head.name,80)||'Recording',buffer:await openSound(q.head,q.data)});else{const o=JSON.parse(new TextDecoder().decode(q.data));if(f[0]==='c'){if(typeof o.text==='string')caps.set(id,{name:cleanName(o.name,80),text:o.text})}else states.set(id,o)}}catch(e){console.warn('shared file',e);n++}}return n}
let busy=null;
/** Brings the open song to the newest step, keeping what was changed here and not saved yet. */
export function update(quiet){return busy=(busy||Promise.resolve()).then(()=>bring(quiet)).catch(e=>console.warn('update',e))}
async function bring(quiet){const s=cur();if(!s||S.share.off)return;const head=M.heads(s).at(-1);if(!head)return;const from=S.share.head,lost=await pull(s,await M.stepSong(s,head));s.waits=lost;
  if(head===from){if(lost!==bring.n){bring.n=lost;S.histId=(S.histId||0)+1;emit('change');draw()}else{S.histId=(S.histId||0)+1;emit('change')}return}
  // While recording, the song under it stays put.
  if(E.recording){clearTimeout(bring.t);bring.t=setTimeout(()=>update(quiet),1500);return}
  const base=from&&s.steps.has(from)?await M.stepSong(s,from):null,to=await M.stepSong(s,head);if(!cur()||cur()!==s||S.share.head!==from)return;const now=M.snap(S.p);
  let goal=JSON.parse(JSON.stringify(to));const own=base?diff(base,now):[];for(const o of own)if(allowed(goal,o))apply(goal,o);const ops=diff(now,goal);S.share={...S.share,head,hi:s.steps.get(head)};
  if(!ops.length)return;const steps=[...M.songs.get(s.id).steps].filter(([k])=>M.isPast(s,k,head)&&!(from&&M.isPast(s,k,from))),names=[...new Set(steps.filter(([,v])=>v.by&&v.by!==me.code).map(([,v])=>v.name))],mixed=steps.some(([,v])=>v.x?.length)||own.length&&ops.length;
  if(!room){addVersion();const X=steps.filter(([,v])=>v.x?.length);for(const[,v]of X.slice(-2))for(const q of v.par){const w=s.steps.get(q);if(!w)continue;const p=await M.stepSong(s,q).catch(()=>null);if(p)S.vers.push({id:'v'+q,name:(w.by===me.code?'Yours':w.name?w.name+'’s':'Earlier')+', before joining',t:w.t,p:{...S.p,...JSON.parse(JSON.stringify(p))}})}if(X.length)emit('vers')}
  const big=ops.some(o=>o.p.length<=2);for(const o of ops)applyLive(S.p,o);rebase(p=>{for(const o of ops)applyLive(p,o)});tidySel();S.notes.clear();if(big){S.histId=(S.histId||0)+1;emit('rows');emit('sel')}emit('change');
  if(!room&&names.length){const t=Math.max(...steps.map(([,v])=>v.t));toast((own.length?names.join(' and ')+' saved changes, and they are now joined with yours.':'Updated to what '+names.join(' and ')+' saved '+when(t)+'.')+(steps.some(([,v])=>v.x?.length)?' You both changed the same thing in a few places. The later save counts there, and the other is in Versions of this song.':''),9000)}else if(!room&&!quiet)toast('Updated to your latest save.');draw()}
M.listen('new',s=>{if(cur()===s)update()});M.listen('song',()=>draw());M.listen('list',()=>draw());M.listen('people',()=>draw());
/** After a file was opened. */
export async function opened(){const k=S.share;if(!k)return;await M.load();const s=M.songs.get(k.id);if(s){k.key=s.key;await M.start();await M.folder(s);await fix(s);await update();M.round(s,true);return}
  modal('This song is shared',h('div',h('p','Other people keep “'+(k.title||S.p.name)+'” up to date between their computers. Join in, and everyone’s saves reach you, and yours reach them.'),h('p.hint','They will see your name. Computers connect directly, so people on the song could find out your internet address.')),[{t:'Open my own copy',f:()=>{S.share=null;S.dirty=true;emit('dirty');emit('change')}},{t:'Join in',primary:true,f:()=>{(async()=>{const s=await M.addSong(k);await M.catchUp(s,6000);await fix(s);await update();toast('You are on this song now. Each save goes to the others.',7000)})()}}])}
/** The step this file came from may never have been stored here, for example on a new computer. */
async function fix(s){const k=S.share;if(k?.head&&k.hi&&!k.loose&&!s.steps.has(k.head)){const p=JSON.parse(JSON.stringify(M.snap(S.p)));await putAll(s,p);await M.addStep(s,{id:k.head,p,hi:k.hi})}}
/* ---- the question when a room's song is saved ---- */
const no=new Set();
// Also after leaving: the song on the screen is still the one made together.
on('room',()=>{if(room?.state==='on'&&room.doc)S.offer=!room.pub&&room.keep&&(room.members.length>1||S.offer)?{keep:room.keep,with:[...new Set([...(S.offer?.with||[]),...room.members.map(m=>m.code)])]}:null});
export const offered=()=>{const o=S.offer;return o&&!cur()&&!no.has(o.keep.id)&&M.canShare()?{...o.keep,who:o.with}:null};
/** Answers false when the person closes it without choosing. */
export function askShare(first){return new Promise(ok=>{const st={on:true,stay:stay.on,folder:null};const g=h('div.shq',h('p',first?'You can keep this song up to date with other people. Every save reaches them, and theirs reach you, even when you work at different times.':'You made this together. Whenever anyone saves, everyone gets the newest version, even when you work at different times.'),
    h('label.ck',h('input',{type:'checkbox',checked:true,onchange:e=>{st.on=e.target.checked;rest.classList.toggle('off',!st.on)}}),'Keep this song up to date for everyone on it'));
  const rest=h('div.shr',h('label.ck',h('input',{type:'checkbox',checked:st.stay,disabled:!stay.can,onchange:e=>st.stay=e.target.checked}),'Stay online in the background when I close Woodshed'),h('p.hint',stay.can?'Woodshed sits by the clock, uses little power, and starts with your computer. You can turn it off there or in Shared songs.':'This works in the installed app.'),
    h('p.shn',icon('people'),h('span','Two computers have to be on at the same time to swap saves, unless you choose a shared folder. A computer that is asleep counts as off.')),
    h('div.prow',h('button.pb',{onclick:async e=>{const r=await window.host?.shareFolder?.();if(r){st.folder=r;e.target.nextSibling.textContent=short(r)}}},'Use a shared folder…'),h('small.hint','Google Drive, Dropbox or OneDrive. Works when the others are off.')),
    h('p.hint','Anyone you give this file to can join in. The files are sealed, so a cloud service cannot read them.'));g.append(rest);let done=false;const end=v=>{done=true;ok(v)};
  modal(first?'Share this song?':'Keep this song up to date for everyone?',g,[{t:'Cancel'},{t:first?'Share this song':'Save',primary:true,f:()=>end(st)}],{class:'wsh',onclose:()=>setTimeout(()=>done||ok(false))})})}
const short=p=>p.length>42?'…'+p.slice(-40):p;
/** Applies the answer. k: the keys the room handed out, or new ones. */
export async function turnOn(st,k){if(!st.on){no.add(k.id);return}k={...k,title:S.p.name};const s=await M.addSong(k);for(const c of k.who||[])s.maybe?.add(c);if(k.last&&!s.steps.has(k.last))await M.catchUp(s,4000);S.share={id:k.id,key:k.key,title:k.title,head:k.last&&s.steps.has(k.last)?k.last:null};if(st.stay!==stay.on)await setStay(st.stay);if(st.folder)await M.setFolder(s,st.folder).catch(e=>toast(e.message));return s}
/* ---- staying online ---- */
export const stay={on:false,can:!!window.host?.stay};(async()=>{if(stay.can)stay.on=await window.host.stay()})();
export async function setStay(v){if(!stay.can)return;stay.on=await window.host.stay(!!v);draw()}
/* ---- the window ---- */
let box=null;const B=(t,f,o={})=>h('button.pb',{class:o.c||'',title:o.title||'',disabled:o.off,onclick:f},t);
export async function shareWin(){await M.load();if(winOpen('shared'))return;win('shared','Shared songs',()=>{box=h('div.fwin.wshl');draw();return box},{class:'wpeople',onclose:()=>box=null})}
const mb=n=>n>1e9?(n/1e9).toFixed(1)+' GB':n>1e6?Math.round(n/1e6)+' MB':'under 1 MB';
let dq=0;function draw(){emit('shared');if(!box||dq)return;dq=requestAnimationFrame(()=>{dq=0;if(box)paint()})}
function paint(){const s=cur(),O=s?M.others(s):[];const L=[];if(s){const l=[...s.steps].filter(([,v])=>v.by).sort((a,b)=>a[1].t-b[1].t).at(-1)?.[1];L.push(h('h3',s.title),h('p.hint',(l?'Last saved '+when(l.t)+(l.by===me.code?' by you.':' by '+l.name+'.'):'Nothing saved yet.')+(s.waits?' '+s.waits+(s.waits>1?' recordings are':' recording is')+' still on the way.':'')),
    O.length?h('div.flist',O.map(o=>h('div.prow',h('i.pdot',{class:o.on?'on':''}),h('span.fnm',h('b',o.name),h('small',o.on?'Online now, up to date':'Not reachable now. Gets your saves when you are both on'+(s.folder?', or from the shared folder':'')+'.')),B('Remove',()=>modal('Stop sharing with '+o.name+'?',h('p','They keep the song as it is now, and get no more saves from this computer or the others on it.'+(s.folder?' Take them out of the shared folder as well, in your cloud service.':'')),[{t:'Cancel'},{t:'Remove',danger:true,f:()=>M.dropPerson(s,o.code)}]),{c:'quiet'})))):h('p.hint','Nobody else yet. Send them the saved file (File, Save as), and they can join in when they open it.'),
    h('div.prow',s.folder?[h('span.fnm',h('b','Shared folder'),h('small',s.folderWhy||short(s.folder.root))),B('Stop using it',()=>M.setFolder(s,null),{c:'quiet'})]:[h('span.fnm',h('b','Shared folder'),h('small','Lets saves arrive when the others are off. Everyone picks the same Google Drive, Dropbox or OneDrive folder.')),B('Choose…',async()=>{const r=await window.host?.shareFolder?.();if(r){await M.setFolder(s,r);await update()}},{off:!window.host?.shareFolder})]),
    h('div.prow',h('i.sp'),B('Stop sharing this song',()=>modal('Stop sharing “'+s.title+'”?',h('p','You keep the song as it is now. It stops getting the others’ saves, and they stop getting yours.'),[{t:'Cancel'},{t:'Stop sharing',danger:true,f:async()=>{S.share=null;S.dirty=true;emit('dirty');await M.leaveSong(s);draw()}}]),{c:'danger'})))}
  else L.push(h('h3',S.p.name),h('p.hint','This song is only on your computer.'),h('div.prow',B('Share this song…',shareThis,{c:'primary',off:!M.canShare()})));
  L.push(h('label.ck',{title:stay.can?'':'This works in the installed app.'},h('input',{type:'checkbox',checked:stay.on,disabled:!stay.can,onchange:e=>setStay(e.target.checked)}),'Stay online in the background, so saves arrive when Woodshed is closed'));
  const R=[...M.songs.values()].filter(x=>x!==s);if(R.length)L.push(h('h3','Other shared songs on this computer'),h('div.flist',R.map(x=>{const z=h('small',M.others(x).map(o=>o.name).join(', ')||'Only you');M.sizeOf(x).then(n=>z.textContent+=', '+mb(n));return h('div.prow',h('span.fnm',h('b',x.title),z),B('Stop',()=>modal('Stop sharing “'+x.title+'”?',h('p','Your saved file stays. The copies kept for sharing are removed from this computer, so saves of others that you have not opened yet are gone from here.'),[{t:'Cancel'},{t:'Stop sharing',danger:true,f:()=>M.leaveSong(x)}]),{c:'quiet'}))})));box.replaceChildren(...L.flat())}
/** For a song that was not made in a room. */
async function shareThis(){const st=await askShare(true);if(!st||!st.on)return;await turnOn(st,offered()||M.newKeys());emit('saveShared');draw()}
