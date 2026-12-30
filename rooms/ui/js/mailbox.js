// Songs that stay in step between people without a room. Every save is a small sealed step that knows which step it came from. Steps and
// recordings travel straight between computers whenever two are on, or through a folder people share. Whoever has two ends of the same
// song joins them, and everybody who does so gets exactly the same result. This part knows nothing of the open song: it also runs alone in the background.
import {Line,openDoor,shutDoor,call,me,whoami,cleanName,rnd} from './link.js';
import {diff,apply,allowed,okSong,shared} from './sync.js';
const api=()=>window.host?.shared||window.testShared,en=new TextEncoder(),de=new TextDecoder();
export const canShare=()=>!!api();
const hex=u=>[...new Uint8Array(u)].map(x=>x.toString(16).padStart(2,'0')).join(''),sha=async s=>hex(await crypto.subtle.digest('SHA-256',en.encode(s)));
const L={};export const listen=(k,f)=>{(L[k]??=[]).push(f)};const tell=(k,...a)=>{for(const f of L[k]||[])f(...a)};
/** id -> {id, key, title, who:{code:{name,t,gone}}, steps:Map(id->{par,by,name,t,x}), files:Set, folder} */
export const songs=new Map();
export const newKeys=()=>({id:(rnd(24)).toLowerCase(),key:hex(crypto.getRandomValues(new Uint8Array(32)))});
export const okShare=s=>s&&/^[a-z0-9]{12,60}$/.test(s.id)&&/^[0-9a-f]{64}$/.test(s.key)?{id:s.id,key:s.key,title:cleanName(s.title,60),head:s.head?String(s.head).slice(0,80):null,hi:s.hi&&typeof s.hi==='object'?s.hi:null,loose:!!s.loose,who:(Array.isArray(s.who)?s.who:[]).filter(c=>okCode.test(c)).slice(0,30)}:null;
const okCode=/^WS-[A-Z2-9]{5}-[A-Z2-9]{5}$/;
/** On the song, or probably so: worth calling, and allowed to ask. */
const knows=(s,c)=>s.who[c]?!s.who[c].gone:!!s.maybe?.has(c);
/* ---- sealing ---- */
const all=async(u,t)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(t)).arrayBuffer());
const ckey=async s=>s.ck??=await crypto.subtle.importKey('raw',Uint8Array.from(s.key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['encrypt','decrypt']);
/** The name is sealed in too, so that one file cannot be passed off as another. */
const wrap=async(s,f,u,press)=>{if(press)u=await all(u,new CompressionStream('gzip'));const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:en.encode(f+(press?'|z':''))},await ckey(s),u)),o=new Uint8Array(13+c.length);o[0]=press?1:0;o.set(iv,1);o.set(c,13);return o};
const unwrap=async(s,f,o)=>{const z=o[0]===1,u=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:o.slice(1,13),additionalData:en.encode(f+(z?'|z':''))},await ckey(s),o.slice(13)));return z?all(u,new DecompressionStream('gzip')):u};
/* ---- steps ---- */
const kept=new Map(),keepStep=(s,id,p)=>{kept.set(s.id+id,p);if(kept.size>12)kept.delete(kept.keys().next().value)};
/** The song as it was at a step. */
export async function stepSong(s,id){if(kept.has(s.id+id))return kept.get(s.id+id);const o=JSON.parse(de.decode(await unwrap(s,'k-'+id,await api().read(s.id,'k-'+id))));keepStep(s,id,o.p);return o.p}
/** What a step holds of a song: not its name, which is each person's own file name. */
export const snap=p=>{const q={...shared(p)};delete q.name;return q};
const index=(s,o)=>s.steps.set(o.id,{par:(Array.isArray(o.par)?o.par:[]).map(String).slice(0,2),by:String(o.by||''),name:cleanName(o.name),t:+o.t||0,...(o.x?.length?{x:o.x.slice(0,40).map(String)}:{})});
const save=s=>api().keep(s.id,{key:s.key,title:s.title,who:s.who,steps:[...s.steps].map(([k,v])=>[k,v])});
const okStep=(id,o)=>o&&o.id===id&&okSong({...o.p,name:'x'});
/** Reads the steps that are on disk but not known yet. */
async function learn(s){s.files=new Set(await api().files(s.id));let n=0;for(const f of s.files){if(f[0]!=='k'||s.steps.has(f.slice(2)))continue;try{const o=JSON.parse(de.decode(await unwrap(s,f,await api().read(s.id,f))));if(!okStep(f.slice(2),o))throw Error('bad');index(s,o);n++}catch(e){await api().drop(s.id,f).catch(()=>{});s.files.delete(f)}}for(const k of[...s.steps.keys()])if(!s.files.has('k-'+k))s.steps.delete(k);return n}
const later=(a,b)=>a[1].t-b[1].t||(a[0]<b[0]?-1:1);
export function heads(s){const has=new Set();for(const v of s.steps.values())for(const p of v.par)has.add(p);return[...s.steps].filter(([k])=>!has.has(k)).sort(later).map(x=>x[0])}
const above=(s,id)=>{const o=new Set(),q=[id];while(q.length){const k=q.pop();if(o.has(k)||!s.steps.has(k))continue;o.add(k);q.push(...s.steps.get(k).par)}return o};
export const isPast=(s,a,b)=>above(s,b).has(a);
/** The newest step that both came from. */
const root=(s,a,b)=>{const A=above(s,a);return[...above(s,b)].filter(k=>A.has(k)).map(k=>[k,s.steps.get(k)]).sort(later).at(-1)?.[0]};
const over=(a,b)=>{const n=Math.min(a.length,b.length);for(let i=0;i<n;i++)if(a[i]!==b[i])return false;return true};
/** Joins two songs that came from the same one. Where both changed the same thing the later save counts, and x says where that was. */
export function join(base,a,b){a=JSON.parse(JSON.stringify(a));if(!base){const has=new Set(b.tracks.map(t=>t.id)),r=JSON.parse(JSON.stringify(b));r.tracks.push(...a.tracks.filter(t=>!has.has(t.id)));return{p:r,x:['*']}}
  const A=diff(base,a),B=diff(base,b),x=new Set(),same=(o,q)=>JSON.stringify(o)===JSON.stringify(q);for(const q of B)for(const o of A)if(over(o.p,q.p)&&!same(o,q)&&!(o.o||q.o))x.add(q.p.slice(0,q.p[0]==='tracks'?3:1).join('/'));
  const r=a;for(const o of B)if(allowed(r,o))apply(r,o);return okSong({...r,name:'x'})?{p:r,x:[...x]}:{p:JSON.parse(JSON.stringify(b)),x:['*']}}
async function store(s,o){await api().write(s.id,'k-'+o.id,await wrap(s,'k-'+o.id,en.encode(JSON.stringify(o)),true));s.files.add('k-'+o.id);index(s,o);keepStep(s,o.id,o.p)}
/** One end again, whatever came in. */
async function mend(s){let h=heads(s);while(h.length>1){const[a,b]=h,g=root(s,a,b),[pa,pb]=[await stepSong(s,a),await stepSong(s,b)],r=join(g?await stepSong(s,g):null,pa,pb);await store(s,{id:'m'+(await sha(a+'|'+b)).slice(0,30),par:[a,b],by:'',name:'',t:s.steps.get(b).t,x:r.x,p:r.p});h=heads(s)}return h[0]||null}
/* one thing at a time per song */
const line_=new Map(),turn=(s,f)=>{const p=(line_.get(s.id)||Promise.resolve()).then(f);line_.set(s.id,p.catch(e=>console.warn('shared song',e)));return p};
/** A new save. parent: the step it came from. */
export const addStep=(s,{id,p,par,hi})=>turn(s,async()=>{if(!s.steps.has(id))await store(s,{id,...(hi||head4(s,par)),p});await mend(s);await save(s);after(s,true)});
/** What is known about a step beside its contents. */
export const head4=(s,par)=>({par:par&&s.steps.has(par)?[par]:[],by:me.code,name:me.name,t:Math.max(Date.now(),(s.steps.get(par)?.t||0)+1)});
export const newStep=()=>'s'+rnd(20).toLowerCase();
/* ---- recordings and the like: a- sounds, c- captured amps, s- plugin settings ---- */
export const hasFile=(s,f)=>s.files.has(f);
export const putFile=async(s,f,head,data)=>{if(s.files.has(f))return;const h=en.encode(JSON.stringify(head)),d=new Uint8Array(data),u=new Uint8Array(4+h.length+d.length);new DataView(u.buffer).setUint32(0,h.length,true);u.set(h,4);u.set(d,4+h.length);await api().write(s.id,f,await wrap(s,f,u,false));s.files.add(f)};
export const getFile=async(s,f)=>{const u=await unwrap(s,f,await api().read(s.id,f)),n=new DataView(u.buffer,u.byteOffset).getUint32(0,true);return{head:JSON.parse(de.decode(u.subarray(4,4+n))),data:u.slice(4+n).buffer}};
const fxf=L=>(Array.isArray(L)?L:[]).flatMap(f=>[f?.ir?.asset&&'a-'+f.ir.asset,f?.cap?.sid&&'c-'+f.cap.sid,f?.vst?.sid&&'s-'+f.vst.sid]);
/** Everything a song needs besides its own text. */
export const needed=p=>[...new Set([p.master,...p.tracks].flatMap(t=>[...fxf(t.fx),t.inst?.vst?.sid&&'s-'+t.inst.vst.sid,...(Array.isArray(t.inst?.own?.zones)?t.inst.own.zones.map(z=>z?.a&&'a-'+z.a):[]),...[...(t.regions||[]),...(t.cells||[])].flatMap(r=>r?[...(r.type==='audio'?[r.asset,...(r.takes||[]).map(x=>x.asset)].map(a=>a&&'a-'+a):[]),...fxf(r.fx?.list)]:[])]).filter(f=>f&&/^[acs]-[\w-]{1,80}$/.test(f)))];
export async function missing(s){const h=heads(s).at(-1);return h?needed(await stepSong(s,h)).filter(f=>!s.files.has(f)):[]}
/* ---- which songs ---- */
export async function addSong(k){let s=songs.get(k.id);if(s)return s;s={id:k.id,key:k.key,title:k.title||'Song',who:{},steps:new Map(),files:new Set(),folder:null,maybe:new Set(k.who||[])};await whoami();s.who[me.code]={name:me.name,t:Date.now()};songs.set(s.id,s);await turn(s,async()=>{await learn(s);await save(s)});tell('list');start();round(s);return s}
export async function setTitle(s,t){t=cleanName(t,60);if(t&&t!==s.title){s.title=t;await turn(s,()=>save(s))}}
/** Takes the song out of step on this computer, and tells the others I am gone. */
export async function leaveSong(s){who(s,{[me.code]:{name:me.name,t:Date.now(),gone:1}});await turn(s,()=>save(s));for(const l of lines.values())if(l.ok&&s.who[l.peer.code])await have(l,s);await new Promise(r=>setTimeout(r,400));songs.delete(s.id);await api().forget(s.id);tell('list')}
export async function dropPerson(s,code){who(s,{[code]:{...s.who[code],t:Date.now(),gone:2}});await turn(s,()=>save(s));for(const l of lines.values())if(l.ok&&l.peer.code!==code&&s.who[l.peer.code])have(l,s);tell('song',s)}
/** The newest word about each person counts. */
function who(s,W){let ch=false;for(const c in W){if(!okCode.test(c)||Object.keys(s.who).length>60)continue;const w=W[c],o=s.who[c];if(!w||!(+w.t>0)||+w.t>Date.now()+864e5||o&&o.t>=+w.t)continue;s.who[c]={name:cleanName(w.name)||'Player',t:+w.t,...(w.gone?{gone:w.gone===2?2:1}:{})};ch=true}return ch}
export const others=s=>Object.entries(s.who).filter(([c,w])=>c!==me?.code&&!w.gone).map(([code,w])=>({code,name:w.name,on:!!lines.get(code)?.ok,seen:s.seen?.[code]||0}));
/** A name for the song's own folder that does not give its id away. */
const tagF=async s=>(await sha('folder|'+s.id)).slice(0,20);
export async function setFolder(s,root){s.folder=await api().setFolder(s.id,root,await tagF(s));tell('song',s);if(s.folder)await folder(s)}
export async function folder(s){if(!s.folder)return;await turn(s,async()=>{const r=await api().sync(s.id);if(!r)return;const was=s.folderWhy;s.folderWhy=r.error||'';s.folderLeft=r.left;if(r.got.length){await learn(s);await mend(s);await save(s);after(s)}else if(was!==s.folderWhy)tell('song',s)})}
/* ---- straight between computers ---- */
export const lines=new Map();const miss=new Map(),dialing=new Set();let on=false,tick=0;
const tag=(s,code)=>sha('tag|'+s.id+'|'+[me.code,code].sort().join('|'));
const mine=s=>[...s.steps.keys()];
async function have(l,s){if(!l.ok)return;l.say({k:'have',g:await tag(s,l.peer.code),who:s.who,f:mine(s)})}
async function find(l,g){for(const s of songs.values())if(await tag(s,l.peer.code)===g)return s}
async function heard(l,m){if(typeof m.g!=='string')return;const s=await find(l,m.g);if(!s)return;const c=l.peer.code,w=s.who[c];
  if(m.k==='have'){if(w?.gone===2||w?.gone&&!(m.who?.[c]?.t>w.t&&!m.who[c].gone))return;/* put out by somebody: no way back in; who left alone may come back */const add=!w;let ch=who(s,m.who&&typeof m.who==='object'?m.who:{});if(s.who[c]?.gone){await turn(s,()=>save(s));tell('song',s);return}if(add&&!s.who[c]){s.who[c]={name:l.peer.name,t:Date.now()};ch=true}(s.seen??={})[c]=Date.now();
    const F=(Array.isArray(m.f)?m.f:[]).slice(0,20000).filter(x=>typeof x==='string'&&/^\w{4,60}$/.test(x)),M=F.filter(x=>!s.steps.has(x)),T=new Set(F);if(ch){await turn(s,()=>save(s))}if(M.length)l.say({k:'want',g:m.g,f:M.map(x=>'k-'+x)});else get(l,s,m.g);if(!m.re&&(ch||mine(s).some(x=>!T.has(x))||add))l.say({k:'have',g:m.g,who:s.who,f:mine(s),re:1});tell('song',s)}
  else if(m.k==='want'&&!w?.gone&&Array.isArray(m.f)){for(const f of m.f.slice(0,3000))if(typeof f==='string'&&s.files.has(f)){const G=l.gave??=new Map(),k=s.id+f;if(G.get(k)>Date.now()-60000)continue;G.set(k,Date.now());try{l.give({g:m.g,f},(await api().read(s.id,f)).slice().buffer)}catch{}}}}
/** Recordings that the newest state needs. */
async function get(l,s,g){const M=await missing(s);if(M.length)l.say({k:'want',g:g||await tag(s,l.peer.code),f:M})}
async function took(l,m,data){const s=await find(l,String(m.g)),f=String(m.f);if(!s||s.who[l.peer.code]?.gone||!/^[kasc]-[\w-]{1,80}$/.test(f)||s.files.has(f))return;const u=new Uint8Array(data);
  await turn(s,async()=>{if(s.files.has(f))return;let o;try{o=await unwrap(s,f,u)}catch{return}if(f[0]==='k'){try{o=JSON.parse(de.decode(o))}catch{return}if(!okStep(f.slice(2),o))return;index(s,o)}await api().write(s.id,f,u);s.files.add(f)});
  (s.fresh??=new Set()).add(f);clearTimeout(s.ft);s.ft=setTimeout(()=>turn(s,async()=>{const F=s.fresh;s.fresh=new Set();if([...F].some(f=>f[0]==='k')){await mend(s);await save(s)}after(s,true)}),l.rx?1500:250)}
/** Something is new here: the screen, the folder and everybody on the line hear of it. */
function after(s,pass){tell('song',s);tell('new',s);for(const l of lines.values())if(l.ok){if(!knows(s,l.peer.code))continue;if(pass)have(l,s);get(l,s)}if(s.folder&&pass)folder(s);if(pass)round(s)}
function wire(t,out){let l;l=new Line(t,{open:()=>{const c=l.peer.code,old=lines.get(c);if(c===me.code)return l.close('self');if(old&&old!==l&&old.ok&&!old.dead){/* both called at once: both keep the same one */if((me.code<c)===!!out){lines.set(c,l);old.close('twice')}else{l.close('twice');return}}else lines.set(c,l);miss.delete(c);tell('people');(async()=>{for(const s of songs.values())if(knows(s,c))await have(l,s)})()},msg:m=>heard(l,m).catch(e=>console.warn(e)),file:(m,d)=>took(l,m,d).catch(e=>console.warn(e)),close:()=>{const c=l.peer?.code;if(c&&lines.get(c)===l){lines.delete(c);tell('people')}}});return l}
async function ring(code){if(!on||lines.get(code)||dialing.has(code))return;const m=miss.get(code)||{n:0,at:0};if(Date.now()-m.at<Math.min(150000,m.n*15000))return;dialing.add(code);try{const t=await call('sync|'+code,12000);if(!t){miss.set(code,{n:m.n+1,at:Date.now()});return}wire(t,true)}finally{dialing.delete(code)}}
/** Tries everybody who is on a song. now: also those who just did not answer. */
export function round(s,now){if(!on)return;const C=new Set((s?[s]:[...songs.values()]).flatMap(s=>[...others(s).map(o=>o.code),...(s.maybe||[])].filter(c=>c!==me.code&&knows(s,c))));for(const c of C){if(now)miss.delete(c);ring(c)}}
let opening=null;
/** Loads what is on this computer and starts looking for the others. Does nothing for people who share no song. */
export async function start(){if(on||!api())return;if(opening)return opening;return opening=(async()=>{await load();if(!songs.size)return;await whoami();on=true;const a=await openDoor('sync','sync|'+me.code,t=>wire(t,false));if(a.error&&a.error!=='app')setTimeout(()=>on&&openDoor('sync','sync|'+me.code,t=>wire(t,false)),20000);for(const s of songs.values())folder(s);round();let n=0;tick=setInterval(()=>{n++;for(const s of songs.values())if(n%2===0)folder(s);round();if(n%4===0)for(const l of lines.values())if(l.ok)for(const s of songs.values())if(knows(s,l.peer.code))have(l,s)},10000)})().finally(()=>opening=null)}
let loaded=null;export const load=()=>loaded??=(async()=>{if(!api())return;for(const m of await api().songs()){if(!/^[0-9a-f]{64}$/.test(m.key)||songs.has(m.id))continue;const s={id:m.id,key:m.key,title:m.title,who:m.who||{},steps:new Map(m.steps||[]),files:new Set(),folder:m.folder};songs.set(s.id,s);await turn(s,async()=>{if(await learn(s)){await mend(s);await save(s)}})}tell('list')})();
export async function stop(){on=false;clearInterval(tick);for(const l of lines.values())l.close('left');await shutDoor('sync')}
/** All up to date with what is within reach: the folder, and anyone who answers within ms. */
export async function catchUp(s,ms=2500){await folder(s);round(s,true);const t=Date.now();while(Date.now()-t<ms&&(dialing.size||s.fresh?.size))await new Promise(r=>setTimeout(r,120));await turn(s,()=>mend(s));return heads(s).at(-1)}
export const sizeOf=s=>api().size(s.id);
export const sharedWith=id=>{const s=songs.get(id);return s?[me?.code,...others(s).map(o=>o.code)].filter(Boolean):[]};
