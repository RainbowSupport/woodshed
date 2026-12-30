// A room: several people in one song. One of them hosts; if the host goes, the next in line carries on.
import {S,assets,share,resetHistory,tidySel,track,curTrack,newProject} from './model.js';
import {emit,on,uid} from './util.js';
import {E,play,stop,seek,heardPos} from './engine.js';
import {usedAssets,usedCaps} from './io.js';
import {plugRefs,states} from './plugins.js';
import {caps} from './captures.js';
import {toast} from './ui.js';
import {addVersion} from './versions.js';
import {Doc,shared,okSong,diff} from './sync.js';
import {newKeys,okShare,songs} from './mailbox.js';
import {isOnline,openDoor,shutDoor,call,Line,net,rnd,me,whoami,cleanName,packSound,openSound,post} from './link.js';
export const MAX=8,COLORS=['#7fd753','#5bb0f0','#f0a63c','#e868a0','#a98bf5','#4fd6c4','#f06a50','#d9d24a'];
/** The room I am in, or null. {code,title,pub,host,members,...} */
export let room=null;
export const blocked=()=>{try{return JSON.parse(localStorage.getItem('ws-blocked'))||[]}catch{return[]}};
export const block=(m,yes=true)=>{const L=blocked().filter(x=>x.code!==m.code);if(yes)L.push({code:m.code,name:m.name});localStorage.setItem('ws-blocked',JSON.stringify(L));emit('people')};
const door=c=>'room|'+c,say=()=>emit('room'),clone=o=>JSON.parse(JSON.stringify(o));
export const isFriend={f:()=>false};// set by friends.js
const mine=()=>room.members.find(m=>m.code===me.code);
/* ---- the song ---- */
let busy=false,timer=0,cost=0;const song=()=>S.p;
/** After somebody else's change. */
function seen(ops){const big=ops.some(o=>o.p.length<=2&&o.p[0]==='tracks'||o.p.length===1||o.p[2]==='inst'||o.p[2]==='type');tidySel();busy=true;if(big){S.histId=(S.histId||0)+1;emit('rows');emit('sel')}emit('change');busy=false;S.dirty=true;emit('dirty');needs()}
function scan(){clearTimeout(timer);timer=0;if(!room?.doc)return;const t=performance.now(),o=room.doc.scan();cost=performance.now()-t;if(o)needs()}
on('change',()=>{if(room?.doc&&!busy&&!timer)timer=setTimeout(scan,Math.max(110,cost*8))});
function start(host){room.doc=new Doc(song,host?outHost:outGuest,host);share.doc=room.doc;S.dirty=true;emit('dirty')}
/** The last changes in the order the host gave them. After a split, whoever comes back brings along what the others never got. ep: which stretch of hosting a number belongs to. */
const log=(ops,q)=>{const L=room.log??=[];if(ops.length)L.push({ep:room.ep,q,ops});if(L.length>6000)L.splice(0,2000)};
const extras=(r,m)=>{if(!m.ep||m.ep===r.ep||!r.log)return[];const has=new Map((Array.isArray(m.hist)?m.hist:[]).map(x=>[String(x.ep),+x.q]));return r.log.filter(x=>x.ep!==m.ep&&!(x.q<=has.get(x.ep))).map(x=>({n:0,ops:x.ops}))};
function outHost(ops,seq,by){log(ops,seq);for(const l of room.lines.values()){const m=l.mem;if(!m)continue;l.say({k:'ops',ops,q:seq,...(by&&m.code===by.from?{n:by.n}:{})})}room.hq=true}
function outGuest(ops,n){room.up?.say({k:'ops',ops,n})}
/* ---- recordings, captured amps and plugin settings that go with the song ---- */
const refs=()=>{const p=S.p,o=[...usedAssets(p)].filter(id=>!assets.has(id)).map(id=>'a:'+id);for(const id of usedCaps(p))if(!caps.has(id))o.push('c:'+id);if(!room.pub)for(const d of plugRefs(p))if(d.sid&&!states.has(d.sid))o.push('s:'+d.sid);return o.filter(x=>!/undefined|null/.test(x))};
/** Asks for whatever the song uses and this computer does not have. */
function needs(){if(!room||room.nt)return;room.nt=setTimeout(()=>{if(!room)return;room.nt=0;const now=Date.now(),want=refs().filter(id=>!(room.asked.get(id)>now-30000));room.want=refs().length;if(want.length){for(const id of want)room.asked.set(id,now);ask(want)}if(room.want)room.nt2??=setInterval(()=>{if(!room?.want){clearInterval(room?.nt2);if(room)room.nt2=null}else needs()},12000);say()},60)}
const ask=ids=>{if(room.host)for(const l of room.lines.values())l.say({k:'want',ids});else room.up?.say({k:'want',ids})};
const gave=new WeakMap();
async function give(line,id){const h=gave.get(line)||new Map();gave.set(line,h);if(h.get(id)>Date.now()-20000)return;h.set(id,Date.now());const k=id[0],x=id.slice(2);
  if(k==='a'){const a=assets.get(x);if(!a){h.delete(id);return room?.host&&wait(line,id)}const p=await packSound(a.buffer);if(!line.dead)line.give({id,name:cleanName(a.name,80),...p.head},p.data)}
  else{const o=k==='c'?caps.get(x):k==='s'&&!room.pub?states.get(x):null;if(!o){h.delete(id);return room?.host&&wait(line,id)}line.give({id},new TextEncoder().encode(JSON.stringify(o)).buffer)}}
const wait=(line,id)=>{const w=room.waits.get(id)||new Set();w.add(line);room.waits.set(id,w);const now=Date.now();if(!(room.asked.get(id)>now-20000)){room.asked.set(id,now);for(const l of room.lines.values())if(l!==line)l.say({k:'want',ids:[id]})}};
async function file(line,m,data){const id=String(m.id||''),x=id.slice(2);if(!room||!refs().includes(id)&&!room.waits.has(id))return;
  try{if(id[0]==='a'){if(!assets.has(x)){const buffer=await openSound(m,data);assets.set(x,{id:x,name:cleanName(m.name,80)||'Recording',buffer})}}else{const o=JSON.parse(new TextDecoder().decode(data));if(id[0]==='c'){if(typeof o.text!=='string')return;caps.set(x,{name:cleanName(o.name,80),text:o.text})}else if(!room.pub)states.set(x,o)}}catch(e){console.warn('file',e);room?.asked.delete(id);return}
  if(!room)return;room.got=null;for(const l of room.waits.get(id)||[])if(l!==line&&!l.dead)give(l,id);room.waits.delete(id);room.want=refs().length;S.histId=(S.histId||0)+1;busy=true;emit('change');emit('clip',null);busy=false;say()}
const lineOn=o=>({file:(m,d)=>file(o.line(),m,d),part:(m,n)=>{if(!room||m.size<4e5)return;const t=Date.now();if(t-(room.gt||0)<250&&n<m.size)return;room.gt=t;room.got=n<m.size?Math.round(n/m.size*100):null;say()}});
/* ---- opening a room ---- */
/** o: {title, pub, ask} */
export async function openRoom(o){await whoami();if(room)leave();room={keep:S.share?{id:S.share.id,key:S.share.key,last:S.share.head}:newKeys(),code:rnd(6),ep:rnd(8),hist:[],known:new Set(),title:cleanName(o.title,40)||S.p.name,pub:!!o.pub,ask:!!o.ask,host:true,lines:new Map(),chat:[],asked:new Map(),waits:new Map(),bans:new Set(),knocks:[],together:false,members:[{code:me.code,name:me.name,color:COLORS[0],host:true}],state:'on'};addVersion('Before the room');start(true);stand();say();return room}
/** Host: be reachable under the room's code, and keep checking that calls to it really end up here. */
function stand(){const r=room;r.tick=0;reach(r);r.an=setInterval(()=>r===room&&r.pub&&r.net&&announce(),240000);r.hk=setInterval(()=>{if(room!==r)return;if(r.hq||(r.calmed=(r.calmed||0)+1)%3===0){r.hq=false;const h={k:'sum',q:r.doc.seq,h:r.doc.hash()};for(const l of r.lines.values())if(l.mem)l.say(h)}
  if(r.dark||!r.lines.size&&r.known.size||Date.now()-(r.moved||0)<60000||++r.tick%4===0)check(r)},5000)}
/** Opens the door, so that people with the code get here. */
async function reach(r){const a=await openDoor('door',door(r.code),t=>arrive(r,t));if(room!==r||!r.host){if(!room?.host)shutDoor('door');return}r.net=a.error==='app'?null:!a.error;if(a.error&&a.error!=='app')r.dr=setTimeout(()=>room===r&&r.host&&!r.dark&&reach(r),8000);else if(r.pub)announce();say()}
const again=async r=>{await shutDoor('door');if(room===r&&r.host)reach(r)};
/** When a lost connection has left two hosts, the one with more people stays; then the one who was first. */
const rank=r=>({n:1+[...r.lines.values()].filter(l=>l.mem).length,t:r.moved||0,c:me.code}),beats=(a,b)=>a.n!==b.n?a.n>b.n:a.t!==b.t?a.t<b.t:a.c<b.c;
const okRank=(a,c)=>a&&typeof a==='object'?{n:Math.max(1,Math.min(MAX,a.n|0)),t:Math.max(0,+a.t||0),c}:null;
/** Calls my own room, to see who answers. Me: all is well. Nobody: open the door again. Somebody else: the room went on there while I was cut off. */
async function check(r){if(r.busy)return;r.busy=true;try{
  if(!await isOnline()){if(room===r&&r.host&&!r.lines.size&&r.known.size&&!r.dark){r.dark=true;r.net=false;shutDoor('door');say()}return}
  const t=await call(door(r.code),8000);if(room!==r||!r.host)return t?.end();
  if(!t){if(call.why==='app'||!await isOnline()||room!==r||!r.host)return;if(r.dark){r.dark=false;r.none=0;reach(r)}else if(++r.none>=2){r.none=0;await again(r)}return}
  r.none=0;await new Promise(done=>{let l;const end=()=>{l.close('left');done()},tm=setTimeout(end,6000),fin=()=>{clearTimeout(tm);setTimeout(end,300)};
    const other=x=>{fin();if(room!==r||!r.host||l.peer.code===me.code)return;if(x&&beats(x,rank(r)))stepDown(r);else setTimeout(()=>room===r&&r.host&&(r.dark=false,again(r)),1500)};
    l=new Line(t,{open:()=>{if(l.peer.code===me.code)fin()},msg:m=>{if(m.k==='host')other(okRank(m,l.peer.code));else if(m.k==='in'){l.say({k:'bye'});other({n:okWho(m.members).filter(x=>!x.away&&x.code!==me.code).length,t:1,c:l.peer.code})}else if(m.k==='no')fin()},close:()=>{clearTimeout(tm);done()}},{look:rank(r)})})
 }finally{r.busy=false}}
const announce=(shut,r=room)=>{const now=Date.now();if(!shut&&now-(r.said||0)<25000){r.st??=setTimeout(()=>{r.st=null;room===r&&announce()},25000);return}r.said=now;post({v:net.V,code:r.code,title:r.title,host:me.name,by:me.code,n:r.members.length,s:r.ps=(r.ps||0)+1,...(shut?{shut:1}:{})})};
export function setPub(v){if(!room?.host||room.pub===v)return;if(!v)announce(true);room.pub=v;if(v)announce();roster();say()}
export function setAsk(v){if(room?.host){room.ask=v;say()}}
function arrive(r,t){if(room!==r||!r.host||r.lines.size>24)return t.end();const id=t.h;let l;l=new Line(t,{msg:m=>fromGuest(r,l,m),open:()=>knock(r,l),close:why=>gone(r,id,l,why),...lineOn({line:()=>l})});r.lines.set(id,l)}
function knock(r,l){const w=l.peer;if(w.look){if(w.code===me.code)return;const x=okRank(w.look,w.code);if(r.known.has(w.code)){l.say({k:'host',...rank(r)});if(beats(x,rank(r)))setTimeout(()=>room===r&&r.host&&stepDown(r),300)}return}const no=why=>{l.say({k:'no',why});setTimeout(()=>l.close('refused'),400)};if(r.bans.has(w.code)||blocked().some(x=>x.code===w.code))return no('refused');const was=r.members.find(m=>m.code===w.code);if(w.code===me.code)return no('self');if(!was&&r.members.length>=MAX)return no('full');
  if(r.ask&&!was&&!isFriend.f(w.code)&&!r.let?.has(w.code)){r.knocks.push(l);l.say({k:'wait'});say();emit('knock',w.name);return}admit(r,l)}
export function answerKnock(l,yes){const r=room;if(!r)return;r.knocks=r.knocks.filter(x=>x!==l);if(yes&&!l.dead)admit(r,l);else{l.say({k:'no',why:'refused'});setTimeout(()=>l.close('refused'),400)}say()}
function admit(r,l){const w=l.peer;scan();for(const[id,x]of r.lines)if(x!==l&&x.mem?.code===w.code){x.mem=null;x.close('again')}let m=r.members.find(x=>x.code===w.code);if(!m){m={code:w.code,name:w.name,color:COLORS.find(c=>!r.members.some(x=>x.color===c))||COLORS[r.members.length%8]};r.members.push(m);tell(m.name+' joined.');addVersion('When '+m.name+' joined')}m.name=w.name;m.away=false;l.mem=m;r.known.add(w.code);l.say({k:'in',keep:r.pub?null:r.keep,ep:r.ep,hist:r.hist,code:r.code,title:r.title,pub:r.pub,members:r.members,p:r.doc.base,q:r.doc.seq,chat:r.chat.slice(-60)});roster();if(r.pub)announce();say()}
const tell=t=>{const c={t,sys:1,at:Date.now()};room.chat.push(c);if(room.host)for(const l of room.lines.values())if(l.mem)l.say({k:'chat',c});emit('chat',c)};
const roster=()=>{const r=room;for(const l of r.lines.values())if(l.mem)l.say({k:'who',members:r.members,pub:r.pub,title:r.title})};
function gone(r,id,l,why){r.lines.delete(id);r.knocks=r.knocks.filter(x=>x!==l);if(room!==r)return;const m=l.mem;if(m&&r.members.includes(m)){if(why==='lost'||why==='slow'){m.away=true;if(!r.lines.size)check(r);m.at=null;setTimeout(()=>{if(room===r&&m.away&&r.members.includes(m)){r.members=r.members.filter(x=>x!==m);tell(m.name+' lost the connection.');roster();say()}},40000)}else{r.members=r.members.filter(x=>x!==m);tell(m.name+' left.');if(r.pub)announce()}roster()}say()}
/** Host: a small allowance, so that one person cannot flood the room. */
const calm=(l,n)=>{const t=Date.now();if(t-(l.bt||0)>5000){l.bt=t;l.bn=0}l.bn=(l.bn||0)+n;return l.bn<6e4};
function fromGuest(r,l,m){if(room!==r||!l.mem)return;const w=l.mem;if(m.k==='ops'){if(!Array.isArray(m.ops)||!calm(l,m.ops.length+1)){l.close('bad');return}const ok=r.doc.take(m.ops,w.code,+m.n||0);if(ok.length)seen(ok)}
  else if(m.k==='want'){if(Array.isArray(m.ids))for(const id of m.ids.slice(0,500))if(typeof id==='string')give(l,id)}
  else if(m.k==='all')l.say({k:'all',p:r.doc.base,q:r.doc.seq});
  else if(m.k==='at'){if(!calm(l,20))return;w.at=okAt(m.at);for(const x of r.lines.values())if(x!==l&&x.mem)x.say({k:'at',code:w.code,at:w.at});emit('at')}
  else if(m.k==='chat'){const t=cleanName(m.t,500);if(!t||!calm(l,3000))return;const c={from:w.code,name:w.name,color:w.color,t,at:Date.now()};r.chat.push(c);for(const x of r.lines.values())if(x.mem)x.say({k:'chat',c});emit('chat',c);say()}
  else if(m.k==='go'){const g=okGo(m);if(!g)return;for(const x of r.lines.values())if(x!==l&&x.mem)x.say({k:'go',...g,name:w.name});follow(g,w.name)}
  else if(m.k==='kept'){kept(m.id,l)}
  else if(m.k==='name'){w.name=cleanName(m.name)||w.name;roster();say()}
  else if(m.k==='bye')l.close('left')}
/** Somebody kept the shared song: the next save anywhere follows from that one. */
export function kept(id,from){const r=room;if(!r?.keep)return;id=String(id).slice(0,80);if(!from)scan();r.keep.last=id;if(r.host){for(const x of r.lines.values())if(x!==from&&x.mem)x.say({k:'kept',id})}else r.up?.say({k:'kept',id})}
/** Host: puts somebody out. ban: and keeps them out of this room. */
export function remove(m){const r=room;if(!r?.host)return;r.bans.add(m.code);r.known.delete(m.code);r.members=r.members.filter(x=>x.code!==m.code);for(const l of r.lines.values())if(l.mem?.code===m.code){l.mem=null;l.say({k:'no',why:'removed'});setTimeout(()=>l.close('refused'),400)}tell(m.name+' was removed.');roster();if(r.pub)announce();say()}
/* ---- joining ---- */
/** Joins a room by its code. Resolves once inside; throws with a plain reason. */
export async function joinRoom(code,o={}){await whoami();code=String(code).toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==6)throw Error('A room code has six letters and numbers.');if(room)leave();
  const r=room={code,ep:'',hist:[],known:new Set(),title:'',host:false,lines:new Map(),chat:[],asked:new Map(),waits:new Map(),bans:new Set(),knocks:[],together:false,members:[],state:'joining'};say();
  try{await new Promise((ok,no)=>{r.no=no;r.okay=ok;dial(r)})}catch(e){if(room===r){quiet(r);r.up?.close('left');room=null;say()}throw e}return r}
async function dial(r){const first=r.state==='joining',on=first||await isOnline(),t=await call(door(r.code),first?20000:7000);if(room!==r||r.host)return t?.end();if(!t){/* Only tries made while I was online say anything about the host. */const w=call.why;r.miss=!first&&on&&await isOnline()?(r.miss||0)+1:0;if(room!==r||r.host)return;call.why=w;upGone(r,null,call.why==='app'?'app':'nobody');return}let l;l=r.up=new Line(t,{msg:m=>fromHost(r,l,m),close:why=>upGone(r,l,why),...lineOn({line:()=>l})})}
const WHY={app:'Playing with friends works in the installed app.',nobody:'There is no room with that code right now. Check the code and your internet connection, or ask for a new one.',refused:'The host did not let you in.',removed:'The host removed you from the room.',full:'That room is full.',self:'That is your own room, open in another window.',version:'You and the host have different versions of Woodshed. Both need the newest one.',closed:'The host closed the room.'};
const fail='The connection could not be made. Please try again in a moment.';
function upGone(r,l,why){if(room!==r||r.host||l&&r.up!==l)return;r.up=null;if(r.state==='joining'){r.no(Error(WHY[r.why||why]||fail));return}if(r.why){const w=WHY[r.why];end(r);toast(w+' You keep a copy of the song.',9000);return}
  // The host went away: try once more, then the next in line takes over.
  if(r.state!=='lost'){r.state='lost';r.since=Date.now();r.miss=0;const H=r.members.find(m=>m.host);r.oldHost=H?.code;say()}const line=r.members.filter(m=>m.code!==r.oldHost&&!m.away),turn=line.findIndex(m=>m.code===me.code),t=Date.now()-r.since;
  if(t>600000){end(r);toast('The room could not be reached any more. You keep a copy of the song.',9000);return}
  clearTimeout(r.rt);const gone=r.miss>1&&Date.now()>(r.hold||0);if(turn===0&&(r.handed||gone&&t>3000))return takeOver(r);if(turn>0&&gone&&t>30000*turn+20000)return takeOver(r);r.rt=setTimeout(()=>room===r&&!r.host&&!r.up&&dial(r),r.handed?900:t>60000?4000:1200)}
/** The room went on without me after all: go back in as a guest, with what I changed meanwhile. */
function stepDown(r){scan();const old=r.doc;for(const l of r.lines.values())if(l.mem){l.say({k:'move'});l.mem=null;setTimeout(()=>l.close('left'),300)}quiet(r);r.host=false;r.moved=0;r.dark=false;r.state='lost';r.since=Date.now();r.miss=0;r.hold=Date.now()+40000;r.oldHost=null;for(const m of r.members)m.host=false;r.doc=new Doc(song,outGuest,false);r.doc.undoS=old.undoS;r.doc.redoS=old.redoS;share.doc=r.doc;setTimeout(()=>room===r&&!r.host&&dial(r),900);say()}
function takeOver(r){scan();if(r.oldHost)r.known.add(r.oldHost);r.hist=[...r.hist,{ep:r.ep,q:r.doc.seq}].slice(-40);r.ep=rnd(8);r.host=true;r.moved=Date.now();r.dark=false;r.none=0;r.state='on';r.handed=false;r.why=null;r.members=r.members.filter(m=>m.code!==r.oldHost);for(const m of r.members){m.host=m.code===me.code;if(!m.host){m.away=true;setTimeout(()=>{if(room===r&&m.away&&r.members.includes(m)){r.members=r.members.filter(x=>x!==m);roster();say()}},60000)}}
  const old=r.doc;r.doc=new Doc(song,outHost,true);r.doc.seq=old.seq+1000;for(const x of old.pend)log(x.ops,r.doc.seq);/* what I had sent but the old host never confirmed */r.doc.undoS=old.undoS;r.doc.redoS=old.redoS;share.doc=r.doc;r.asked.clear();stand();tell('You are hosting the room now.');say();needs()}
function fromHost(r,l,m){if(room!==r||r.up!==l)return;
  if(m.k==='in'){if(!okSong(m.p)){r.why='version';l.close();return}r.title=cleanName(m.title,40);r.pub=!!m.pub;if(okShare(m.keep))r.keep={...okShare(m.keep),last:m.keep.last?String(m.keep.last).slice(0,80):null};r.members=okWho(m.members);for(const x of r.members)if(x.code!==me.code)r.known.add(x.code);const more=extras(r,m);r.ep=String(m.ep||'');r.hist=(Array.isArray(m.hist)?m.hist:[]).slice(-40).map(x=>({ep:String(x.ep),q:+x.q||0}));r.chat=(Array.isArray(m.chat)?m.chat:[]).map(okChat).filter(Boolean);
    if(r.state==='joining'){stop();const p={...newProject(),...m.p};p.tracks=p.tracks.map(t=>({...t,solo:false,arm:false,monitor:false,input:'1'}));r.fresh?.();S.p=p;S.offer=null;const kn=!r.pub&&songs.get(r.keep?.id);S.share=kn?{id:kn.id,key:kn.key,title:kn.title,head:kn.steps.has(r.keep.last)?r.keep.last:null}:null;S.vers=[];S.path=null;S.sel.clear();S.notes.clear();S.editRegion=null;S.selTrack=p.tracks[0]?.id||null;E.pos=0;start(false);r.doc.seq=m.q;r.state='on';seen([{p:['tracks']}]);emit('vers');E.pos=0;emit('transport');r.okay(r)}
    else{r.state='on';r.handed=false;r.doc.scan();const back=r.doc.pend=[...more,...r.doc.pend];r.doc.full(m.p,m.q);r.doc.pend=[];for(const x of back){const n=++r.doc.n;r.doc.pend.push({n,ops:x.ops});l.say({k:'ops',ops:x.ops,n})}r.asked.clear();seen([{p:['tracks']}])}sendAt(true);say();return}
  if(m.k==='wait'){r.waiting=true;say();return}if(m.k==='no'){r.why=WHY[m.why]?m.why:'refused';l.close();return}if(m.k==='shut'){r.why='closed';l.close();return}if(!r.doc)return;
  if(m.k==='ops'){const g=r.doc.got(m.ops,m.q,m.n);if(g==='gap')l.say({k:'all'});else{if(g&&Array.isArray(m.ops))log(m.ops,m.q);if(g?.length)seen(g)}}
  else if(m.k==='all'){if(okSong(m.p)){r.doc.full(m.p,m.q);seen([{p:['tracks']}])}}
  else if(m.k==='sum'){if(m.q!==r.doc.seq||m.h!==r.doc.hash()){r.mend=(r.mend||0)+1;l.say({k:'all'})}else if(!r.doc.pend.length){scan();if(!r.doc.pend.length)r.doc.settle()}}
  else if(m.k==='who'){r.members=okWho(m.members,r.members);for(const x of r.members)if(x.code!==me.code)r.known.add(x.code);r.pub=!!m.pub;say()}
  else if(m.k==='at'){const w=r.members.find(x=>x.code===m.code);if(w){w.at=okAt(m.at);emit('at')}}
  else if(m.k==='chat'){const c=okChat(m.c);if(c){r.chat.push(c);emit('chat',c);say()}}
  else if(m.k==='want'){if(Array.isArray(m.ids))for(const id of m.ids.slice(0,500))if(typeof id==='string')give(l,id)}
  else if(m.k==='go'){const g=okGo(m);if(g)follow(g,cleanName(m.name))}
  else if(m.k==='kept'){if(r.keep)r.keep.last=String(m.id).slice(0,80)}
  else if(m.k==='hand'){r.handed=true}
  else if(m.k==='move'){r.hold=Date.now()+40000}}
const okWho=(L,old=[])=>(Array.isArray(L)?L:[]).slice(0,MAX+2).map(m=>({code:String(m.code).slice(0,20),name:cleanName(m.name)||'Player',color:COLORS.includes(m.color)?m.color:COLORS[0],host:!!m.host,away:!!m.away,at:old.find(x=>x.code===m.code)?.at||okAt(m.at)}));
const okChat=c=>c&&cleanName(c.t,500)?{t:cleanName(c.t,500),sys:c.sys?1:0,from:String(c.from||''),name:cleanName(c.name),color:COLORS.includes(c.color)?c.color:COLORS[0],at:+c.at||0}:null;
const okAt=a=>a&&typeof a==='object'?{t:String(a.t||'').slice(0,40),rec:!!a.rec,b:Math.max(0,+a.b||0),play:!!a.play}:null;
const okGo=m=>Number.isFinite(+m.b)&&+m.b>=0?{on:!!m.on,b:+m.b}:null;
/* ---- leaving ---- */
function quiet(r){clearTimeout(r.rt);clearInterval(r.an);clearInterval(r.hk);clearTimeout(r.st);clearTimeout(r.nt);clearInterval(r.nt2);clearTimeout(r.dr);if(r.host)setTimeout(()=>{if(!room?.host)shutDoor('door')},600)}
function end(r){quiet(r);room=null;share.doc=null;resetHistory();emit('at');say()}
/** shut: a host can close the room for everyone; otherwise the next person carries on. */
export function leave(shut){const r=room;if(!r)return;scan();if(r.host){const next=!shut&&r.members.some(m=>m.code!==me.code&&!m.away);if(r.pub&&!next)announce(true,r);for(const l of r.lines.values()){l.say({k:next&&l.mem?'hand':'shut'});setTimeout(()=>l.close('left'),500)}}else{r.up?.say({k:'bye'});const u=r.up;setTimeout(()=>u?.close('left'),300)}end(r)}
export function retitle(){if(!room)return;if(room.host){mine().name=me.name;roster()}else room.up?.say({k:'name',name:me.name});say()}
/* ---- who is doing what ---- */
let atS='',atT=0;function sendAt(force){if(!room?.doc)return;const at={t:S.selTrack||'',rec:!!E.recording,play:!!E.playing,b:Math.round(heardPos()*4)/4},s=JSON.stringify([at.t,at.rec,at.play,at.play?0:at.b]);if(s===atS&&!force)return;atS=s;const m=mine();if(m)m.at=at;if(room.host)for(const l of room.lines.values()){if(l.mem)l.say({k:'at',code:me.code,at})}else room.up?.say({k:'at',at});emit('at')}
const later=()=>{if(room?.doc&&!atT)atT=setTimeout(()=>{atT=0;sendAt()},250)};on('sel',later);on('transport',()=>{later();if(room?.together&&!following)go()});
/** Everyone on a track, except me. */
export const onTrack=id=>room?room.members.filter(m=>m.code!==me?.code&&!m.away&&m.at?.t===id):[];
export function chat(t){t=cleanName(t,500);if(!t||!room?.doc)return;if(room.host){const m=mine(),c={from:me.code,name:me.name,color:m.color,t,at:Date.now()};room.chat.push(c);for(const l of room.lines.values())if(l.mem)l.say({k:'chat',c});emit('chat',c);say()}else room.up?.say({k:'chat',t})}
/* ---- playing the song at the same moment ---- */
let following=false;function go(){const g={k:'go',on:!!E.playing&&!E.recording,b:Math.max(0,E.playing?heardPos():E.pos)};if(room.host)for(const l of room.lines.values()){if(l.mem)l.say({...g,name:me.name})}else room.up?.say(g)}
async function follow(g){if(!room?.together||E.recording)return;following=true;try{if(g.on){if(E.playing)seek(g.b+.1);else await play(g.b+.1)}else if(E.playing)stop();else seek(g.b)}finally{setTimeout(()=>following=false,60)}}
export function setTogether(v){if(room){room.together=v;say()}}
