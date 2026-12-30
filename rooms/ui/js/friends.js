// The friends list. Everything here goes through the meeting point in a few small, signed messages; there is no account and no server of ours.
import {emit,on} from './util.js';
import {openDoor,shutDoor,call,Tube,me,whoami,sign,verify,seal,unseal,codeOf,cleanName} from './link.js';
import {room,isFriend,blocked} from './room.js';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},keep=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
/** friends: {code,name,pub,dh,seen,at,room}; asks: requests to me; sent: requests I made; invites: {code (friend), name, room, title, t} */
export const F={list:read('ws-friends',[]),asks:read('ws-asks',[]),sent:read('ws-sent',[]),invites:[],online:false,hide:read('ws-hide',false)};
const save=()=>{keep('ws-friends',F.list.map(({code,name,pub,dh})=>({code,name,pub,dh})));keep('ws-asks',F.asks);keep('ws-sent',F.sent);emit('people')};
const inbox=c=>'inbox|'+c,friend=c=>F.list.find(f=>f.code===c);isFriend.f=c=>!!friend(c);let up=false,tick=0;const tubes=new Map(),miss=new Map();
export const isOn=f=>Date.now()-(f.seen||0)<95000;
export const validCode=s=>{const c=String(s).toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^WS/,'');return/^[A-HJ-NP-Z2-9]{10}$/.test(c)?'WS-'+c.slice(0,5)+'-'+c.slice(5):null};
/** Signed, and sealed for a friend: the meeting point can see that something was sent, not what. */
async function tell(to,o){if(!up)return;const f=friend(to),b=JSON.stringify({...o,name:me.name,to,t:Date.now()}),body=f?await seal(f.dh,b):b,msg=JSON.stringify({ws:1,pub:me.pub,dh:me.dh,z:!!f,body,sig:await sign('wsf|'+to+'|'+body)});
  // One line per friend stays open; who does not answer is tried less often.
  let t=await tubes.get(to);if(!t||t.over){const m=miss.get(to)||{n:0,at:0};if((o.k==='ping'||o.k==='req')&&m.n>2&&Date.now()-m.at<Math.min(75000,m.n*20000))return;const p=call(inbox(to),12000).then(t=>{t?.hear({data(){},gone:()=>{if(tubes.get(to)===p)tubes.delete(to);const f=friend(to);if(f&&isOn(f)){f.seen=Date.now()-75000;emit('people')}}});return t});tubes.set(to,p);t=await p;if(!t){tubes.delete(to);miss.set(to,{n:m.n+1,at:Date.now()});return}miss.delete(to)}
  t.send(0,msg)}
/** What friends may see of the room I host. */
const myRoom=()=>room?.host&&(room.pub||room.drop!==false)?{code:room.code,title:room.title,n:room.members.length}:room?{in:1}:null;
async function heard(p){if(!p?.ws||typeof p.body!=='string'||p.body.length>6000)return;const from=await codeOf(String(p.pub),String(p.dh));if(from===me.code||blocked().some(b=>b.code===from)||!await verify(p.pub,'wsf|'+me.code+'|'+p.body,p.sig))return;const f=friend(from);let o;try{o=p.z?await unseal(p.dh,p.body):p.body;o=JSON.parse(o)}catch{return}if(o?.to!==me.code||Math.abs(Date.now()-o.t)>864e5)return;const name=cleanName(o.name)||'Player';
  if(o.k==='req'){if(f){tell(from,{k:'yes'});return}const s=F.sent.find(x=>x.code===from);if(s){befriend({code:from,name,pub:p.pub,dh:p.dh});tell(from,{k:'yes'});return}if(F.asks.length<40&&!F.asks.some(x=>x.code===from)){F.asks.push({code:from,name,pub:p.pub,dh:p.dh});save();emit('friendask',name)}return}
  if(o.k==='yes'){if(F.sent.some(x=>x.code===from)&&!f){befriend({code:from,name,pub:p.pub,dh:p.dh});emit('friendyes',name)}return}
  if(!f||!p.z)return;const was=isOn(f);if(f.name!==name){f.name=name;save()}f.seen=Date.now();f.room=okRoom(o.room);
  if(o.k==='ping')tell(from,{k:'pong',room:myRoom()});if(o.k==='off'){f.seen=0;f.room=null}
  if(o.k==='inv'&&f.room?.code){F.invites=F.invites.filter(x=>x.code!==from);F.invites.push({code:from,name,room:f.room.code,title:f.room.title,t:Date.now()});emit('invited',F.invites.at(-1))}
  if(o.k==='unf'){F.list=F.list.filter(x=>x!==f);save()}if(was!==isOn(f)||o.k!=='pong'||f.room)emit('people')}
const okRoom=r=>r&&/^[A-Z2-9]{6}$/.test(r.code)?{code:r.code,title:cleanName(r.title,40),n:r.n|0}:r?.in?{in:1}:null;
function befriend(x){F.list=F.list.filter(f=>f.code!==x.code);F.list.push({...x,seen:Date.now()});F.asks=F.asks.filter(a=>a.code!==x.code);F.sent=F.sent.filter(a=>a.code!==x.code);save()}
/** Connects to the meeting point, so that friends see me and can write. Only runs for people who use this. */
export async function goOnline(){await whoami();if(up||F.hide)return;up=true;const a=await openDoor('inbox',inbox(me.code),t=>t.hear({data:(c,d)=>{if(c||typeof d!=='string'||d.length>9000)return t.end();let p;try{p=JSON.parse(d)}catch{return t.end()}heard(p).catch(e=>console.warn(e))}}));if(a.error){up=false;if(a.error!=='app')setTimeout(goOnline,20000);return}F.online=true;emit('people');round();clearInterval(tick);tick=setInterval(round,40000)}
function round(){for(const f of F.list)tell(f.code,{k:'ping',room:myRoom()});for(const s of F.sent)tell(s.code,{k:'req'});emit('people')}
export function setHide(v){F.hide=v;keep('ws-hide',v);if(v){for(const f of F.list)tell(f.code,{k:'off'});clearInterval(tick);setTimeout(async()=>{up=false;F.online=false;for(const t of tubes.values())(await t)?.end();tubes.clear();shutDoor('inbox')},700)}else goOnline();emit('people')}
export async function addFriend(raw){await goOnline();const c=validCode(raw);if(!c)throw Error('A friend code looks like WS-ABCDE-FGHJK.');if(c===me.code)throw Error('That is your own code.');if(friend(c))throw Error('You are already friends.');const a=F.asks.find(x=>x.code===c);if(a)return accept(a);if(!F.sent.some(x=>x.code===c))F.sent.push({code:c,t:Date.now()});save();tell(c,{k:'req'});return c}
export function accept(a){befriend(a);tell(a.code,{k:'yes'});setTimeout(()=>tell(a.code,{k:'ping',room:myRoom()}),900)}
export function decline(a){F.asks=F.asks.filter(x=>x!==a);save()}
export function cancelAsk(s){F.sent=F.sent.filter(x=>x!==s);save()}
export function unfriend(f){tell(f.code,{k:'unf'}).then(()=>{F.list=F.list.filter(x=>x!==f);save()})}
export const invite=f=>tell(f.code,{k:'inv',room:{code:room.code,title:room.title,n:room.members.length}});
let was='';on('room',()=>{const k=room?.host?room.code+room.drop:'';if(k!==was){was=k;if(up)round()}});
addEventListener('pagehide',()=>{});
export function initFriends(){if(F.list.length||F.sent.length||F.asks.length||localStorage.getItem('ws-me'))goOnline()}
