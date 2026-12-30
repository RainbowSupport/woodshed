// Finding other people and talking to them directly. A free public meeting point (PeerJS) passes the first few messages; after that the two computers talk to each other.
export const net={broker:'wss://0.peerjs.com/peerjs',boards:['https://ntfy.sh','https://ntfy.envs.net'],topic:'woodshed-rooms-1',
  ice:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}],V:1};
const AB='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',en=new TextEncoder(),de=new TextDecoder();
export const rnd=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>AB[x&31]).join('');
const b64=u=>{let s='';for(const x of new Uint8Array(u))s+=String.fromCharCode(x);return btoa(s)},un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export const cleanName=(s,n=20)=>String(s??'').replace(/[\p{C}\p{Zl}\p{Zp}]/gu,'').trim().slice(0,n);
/* ---- who I am: two keys made on this computer. The friend code is worked out from them, so nobody else can use it. ---- */
const EC={name:'ECDSA',namedCurve:'P-256'},DH={name:'ECDH',namedCurve:'P-256'},SG={name:'ECDSA',hash:'SHA-256'};
export const codeOf=async(pub,dh)=>{const h=new Uint8Array(await crypto.subtle.digest('SHA-256',en.encode(pub+'|'+dh))),c=[...h.slice(0,10)].map(x=>AB[x&31]).join('');return'WS-'+c.slice(0,5)+'-'+c.slice(5)};
export let me=null;
export async function whoami(){if(me)return me;let k=null;try{k=JSON.parse(localStorage.getItem('ws-me'))}catch{}const S=crypto.subtle;
  if(!k?.s){const a=await S.generateKey(EC,true,['sign','verify']),b=await S.generateKey(DH,true,['deriveKey']);k={s:await S.exportKey('jwk',a.privateKey),d:await S.exportKey('jwk',b.privateKey),pub:b64(await S.exportKey('raw',a.publicKey)),dh:b64(await S.exportKey('raw',b.publicKey)),name:'Player '+rnd(3)};localStorage.setItem('ws-me',JSON.stringify(k))}
  me={pub:k.pub,dh:k.dh,name:k.name,code:await codeOf(k.pub,k.dh),sk:await S.importKey('jwk',k.s,EC,false,['sign']),dk:await S.importKey('jwk',k.d,DH,false,['deriveKey'])};return me}
export function rename(n){n=cleanName(n);if(!n||!me)return me?.name;me.name=n;const k=JSON.parse(localStorage.getItem('ws-me'));k.name=n;localStorage.setItem('ws-me',JSON.stringify(k));return n}
export const sign=async s=>b64(await crypto.subtle.sign(SG,me.sk,en.encode(s)));
export const verify=async(pub,s,sig)=>{try{return await crypto.subtle.verify(SG,await crypto.subtle.importKey('raw',un64(pub),EC,false,['verify']),un64(sig),en.encode(s))}catch{return false}};
const keyFor=async dh=>crypto.subtle.deriveKey({name:'ECDH',public:await crypto.subtle.importKey('raw',un64(dh),DH,false,[])},me.dk,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
export const seal=async(dh,o)=>{const iv=crypto.getRandomValues(new Uint8Array(12)),c=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(dh),en.encode(JSON.stringify(o)));return b64(iv)+'.'+b64(c)};
export const unseal=async(dh,s)=>{const[a,b]=s.split('.');return JSON.parse(de.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(a)},await keyFor(dh),un64(b))))};
/* ---- the meeting point ---- */
/** A name at the meeting point. on.msg(from, kind, payload), on.up(), on.taken(), on.gone(from): nobody has that name. */
export class Spot{constructor(id,on){this.id=id;this.on=on;this.tok=rnd(10);this.wait=1000;this.up=false;this.dial()}
  dial(){if(this.end)return;const w=this.w=new WebSocket(net.broker+'?key=peerjs&id='+encodeURIComponent(this.id)+'&token='+this.tok+'&version=1.5.5');
    w.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.type==='OPEN'){this.up=true;this.wait=1000;clearInterval(this.hb);this.hb=setInterval(()=>w.readyState===1&&w.send('{"type":"HEARTBEAT"}'),5000);this.on.up?.();const q=this.q||[];this.q=[];for(const x of q)this.send(...x)}else if(m.type==='ID-TAKEN'){this.taken=true;this.on.taken?.()}else if(m.type==='EXPIRE')this.on.gone?.(m.src);else if(m.src&&m.payload&&m.type!=='ERROR')this.on.msg?.(m.src,m.type,m.payload)};
    w.onclose=()=>{this.up=false;clearInterval(this.hb);if(this.end)return;this.on.down?.();setTimeout(()=>this.dial(),this.taken?6000:this.wait);this.taken=false;this.wait=Math.min(30000,this.wait*1.7)}}
  send(dst,type,payload){if(this.up&&this.w.readyState===1)this.w.send(JSON.stringify({type,dst,payload}));else if(!this.end)(this.q??=[]).push([dst,type,payload])}
  close(){this.end=true;clearInterval(this.hb);this.w.onclose=null;this.w.close()}}
/* ---- one connection ---- */
const fp=s=>/a=fingerprint:(\S+ \S+)/i.exec(s?.sdp||'')?.[1]?.toUpperCase()||'';const PART=16000,BIN=48*1024;
/* The second way through, in the installed app: see tunnel.js. */
const T=()=>window.host?.tunnel||window.testTunnel,opened=new Map(),calls=new Map(),expect=new Map(),tubes=new Map();let tunP=null,tunId='';
export const tun=()=>!T()?Promise.resolve(null):tunP??=(async()=>{T().on(m=>{const t=tubes.get(m.h);if(m.t==='open'){const l=m.mine?calls.get(m.h):expect.get(m.remote);calls.delete(m.h);if(l)l.tube(m.h,m.remote);else if(m.mine)opened.set(m.h,m.remote);else T().close(m.h)}else if(m.t==='data')t?.line.inc(t.p,m.ch,typeof m.d==='string'?m.d:m.d.buffer.byteLength===m.d.byteLength?m.d.buffer:m.d.slice().buffer);else if(m.t==='sent'){if(m.ch)t?.p.sent(m.n)}else if(m.t==='close'){tubes.delete(m.h);opened.delete(m.h);if(t&&t.line.pipe===t.p)t.line.close('lost')}});const a=await T().start();if(a.error){console.warn('tunnel',a.error);tunP=null;return null}tunId=a.id;return a})();
/** A direct line to one person. Two channels: small messages, and files that may take a while. on: {msg, file(head,buffer), open, close(why), part(head,got)} */
export class Line{
  constructor(spot,dst,cid,on,caller){Object.assign(this,{spot,dst,cid,on,caller,ok:false,late:[],files:[],in:'',seen:Date.now()});const pc=this.pc=new RTCPeerConnection({iceServers:net.ice});
    pc.onicecandidate=e=>e.candidate&&spot.send(dst,'CANDIDATE',{cid,c:e.candidate.toJSON()});pc.onconnectionstatechange=()=>{const s=pc.connectionState;if(s==='failed')this.noRtc();clearTimeout(this.dt);if(s==='disconnected'&&this.pipe===this.rtc)this.dt=setTimeout(()=>this.close('lost'),9000)};
    const P=this.rtc={ch:{},send:(c,d)=>P.ch[c]?.readyState==='open'&&P.ch[c].send(d),left:()=>P.ch[1]?.bufferedAmount||0,end:()=>pc.close(),bind:()=>[fp(pc.localDescription),fp(pc.remoteDescription)]};
    pc.ondatachannel=e=>this.chan(e.channel);if(caller){this.chan(pc.createDataChannel('talk'));this.chan(pc.createDataChannel('files'));(async()=>{await pc.setLocalDescription(await pc.createOffer());spot.send(dst,'OFFER',{rtc:1,v:net.V,cid,sdp:pc.localDescription.sdp})})().catch(()=>this.noRtc()).then(()=>{
      // At the same time, the other way through: whichever opens first is used.
      tun().then(a=>{if(a&&!this.dead&&!this.pipe)spot.send(dst,'CANDIDATE',{cid,ir:{id:a.id}})})})}
    this.t0=setTimeout(()=>this.ok||this.close('slow'),40000);this.beat=setInterval(()=>{if(!this.ok)return;this.say({k:'.'});if(Date.now()-this.seen>25000)this.close('lost')},4000)}
  noRtc(){this.rtcDead=true;if(this.pipe===this.rtc||!T()||this.irDead)this.close('failed')}
  async offer(p){await this.pc.setRemoteDescription({type:'offer',sdp:p.sdp});await this.pc.setLocalDescription(await this.pc.createAnswer());this.spot.send(this.dst,'ANSWER',{rtc:1,cid:this.cid,sdp:this.pc.localDescription.sdp});this.flush()}
  async answer(p){this.heard=true;await this.pc.setRemoteDescription({type:'answer',sdp:p.sdp});this.flush()}
  flush(){for(const c of this.late)this.pc.addIceCandidate(c).catch(()=>{});this.late=[]}
  cand(c){this.pc.remoteDescription?this.pc.addIceCandidate(c).catch(()=>{}):this.late.push(c)}
  /** The other side's address for the second way. */
  async ir(x){if(!T()||this.dead||this.pipe||typeof x?.id!=='string')return;if(!this.caller){expect.set(x.id,this);const a=await tun();if(a&&!this.dead)this.spot.send(this.dst,'CANDIDATE',{cid:this.cid,ir:a});return}
    this.heard=true;const r=await T().dial(x);if(r.error){this.irDead=true;console.warn('tunnel',r.error);if(this.rtcDead&&!this.pipe)this.close('failed');return}if(this.dead||this.pipe)return T().close(r.h);const o=opened.get(r.h);o?this.tube(r.h,o):calls.set(r.h,this)}
  tube(h,remote){if(this.dead||this.pipe){T().close(h);return}const me=tunId;let q=0;const P=this.irp={h,send:(c,d)=>{if(c)q+=typeof d==='string'?d.length:d.byteLength;T().send(h,c,typeof d==='string'?d:new Uint8Array(d))},left:()=>q,sent:n=>{q-=n;this.pump()},end:()=>setTimeout(()=>T().close(h),150),bind:()=>[me,remote]};tubes.set(h,{line:this,p:P});if(this.caller)this.use(P)}
  chan(c){const k=c.label==='talk'?0:1,P=this.rtc;P.ch[k]=c;c.binaryType='arraybuffer';if(k)c.bufferedAmountLowThreshold=BIN*4,c.onbufferedamountlow=()=>this.pump();c.onopen=()=>{if(this.caller&&P.ch[0]?.readyState==='open'&&P.ch[1]?.readyState==='open')this.use(P);else this.pump()};c.onmessage=e=>this.inc(P,k,e.data);c.onclose=()=>this.pipe===P&&this.close('lost')}
  /** The caller picks the way; the other side follows. */
  use(P){if(this.pipe||this.dead)return;this.pipe=P;this.way=P===this.rtc?'web':'tunnel';if(P!==this.rtc)this.pc.close();this.nonce=rnd(20);this.raw({k:'hi',v:net.V,pub:me.pub,dh:me.dh,name:me.name,x:this.nonce});this.pump()}
  inc(P,k,d){if(!this.pipe&&!this.caller)this.use(P);if(this.pipe===P)k?this.bin(d):this.read(d)}
  raw(o){const s=JSON.stringify(o);if(!this.pipe)return;for(let i=0;i<s.length;i+=PART)this.pipe.send(0,(i+PART>=s.length?'!':'+')+s.slice(i,i+PART))}
  say(o){if(this.ok)this.raw(o)}
  async read(d){if(typeof d!=='string'||this.dead)return;this.seen=Date.now();if(this.in.length>4e7)return this.close('bad');this.in+=d.slice(1);if(d[0]==='+')return;let m;try{m=JSON.parse(this.in)}catch{return this.close('bad')}this.in='';
    if(this.ok){if(m.k!=='.')this.on.msg?.(m);return}
    // Both sides prove who they are, and that nobody sits in between: the signature covers both ends of this very connection.
    if(m.k==='hi'){if(m.v!==net.V){this.vers=m.v;return this.close('version')}this.peer={pub:String(m.pub),dh:String(m.dh),name:cleanName(m.name)||'Player',code:await codeOf(m.pub,m.dh)};this.raw({k:'proof',s:await sign('ws1|'+m.x+'|'+this.pipe.bind().join('|'))});return}
    if(m.k==='proof'){for(let i=0;i<50&&!this.peer;i++)await new Promise(r=>setTimeout(r,20));if(!this.peer||!await verify(this.peer.pub,'ws1|'+this.nonce+'|'+this.pipe.bind().reverse().join('|'),m.s))return this.close('bad');this.raw({k:'ready'});this.mine=true;this.go();return}
    if(m.k==='ready'){this.theirs=true;this.go()}}
  go(){if(this.mine&&this.theirs&&!this.ok){this.ok=true;clearTimeout(this.t0);this.pump();this.on.open?.(this)}}
  /** Sends a file: head is a small object, data an ArrayBuffer. */
  give(head,data){this.files.push({head:{...head,size:data.byteLength},data,at:-1});this.pump()}
  pump(){const c={send:d=>this.pipe.send(1,d)};if(!this.ok||!this.files.length)return;while(this.files.length&&this.pipe.left()<BIN*16){const f=this.files[0];if(f.at<0){c.send(JSON.stringify(f.head));f.at=0;if(f.data.byteLength)continue}else{c.send(f.data.slice(f.at,f.at+BIN));f.at+=BIN}if(f.at>=f.data.byteLength)this.files.shift()}}
  get left(){return this.files.reduce((a,f)=>a+f.data.byteLength-Math.max(0,f.at),0)}
  bin(d){this.seen=Date.now();if(!this.ok&&!this.mine)return;if(typeof d==='string'){try{const m=JSON.parse(d);if(!(m.size>=0&&m.size<8e8))return this.close('bad');this.rx={m,u:[],n:0}}catch{return this.close('bad')}}else if(this.rx){this.rx.u.push(d);this.rx.n+=d.byteLength}const r=this.rx;if(!r)return;if(r.n>r.m.size)return this.close('bad');this.on.part?.(r.m,r.n);if(r.n===r.m.size){this.rx=null;const o=new Uint8Array(r.n);let k=0;for(const x of r.u){o.set(new Uint8Array(x),k);k+=x.byteLength}this.on.file?.(r.m,o.buffer)}}
  close(why='closed'){if(this.dead)return;this.dead=true;clearTimeout(this.t0);clearTimeout(this.dt);clearInterval(this.beat);for(const[k,l]of expect)if(l===this)expect.delete(k);setTimeout(()=>{this.pc.close();this.irp?.end()},200);this.on.close?.(why,this)}
}
/* ---- recordings on the wire: exact, and about a third smaller ---- */
const work=`const all=async(s,t)=>new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(t)).arrayBuffer());
onmessage=async e=>{const{id,op}=e.data;try{if(op==='pack'){const{ch}=e.data,n=ch[0].length,u=new Uint8Array(n*4*ch.length);ch.forEach((d,c)=>{let a=0,b=0,o=c*n*4;for(let i=0;i<n;i++,o++){let x=Math.round(d[i]*8388607)||0;x=x>8388607?8388607:x<-8388608?-8388608:x;const q=x-2*a+b,z=(q<<1^q>>31)>>>0;b=a;a=x;u[o]=z&255;u[o+n]=z>>8&255;u[o+2*n]=z>>16&255;u[o+3*n]=z>>>24}});
 const z=await all(u,new CompressionStream('gzip'));postMessage({id,data:z.buffer},[z.buffer])}else{const{data,n,C}=e.data,u=await all(data,new DecompressionStream('gzip'));if(u.length!==n*4*C)throw Error('size');const ch=[];for(let c=0;c<C;c++){const d=new Float32Array(n);let a=0,b=0,o=c*n*4;for(let i=0;i<n;i++,o++){const z=(u[o]|u[o+n]<<8|u[o+2*n]<<16|u[o+3*n]<<24)>>>0,q=z>>>1^-(z&1),x=q+2*a-b;b=a;a=x;d[i]=x/8388607}ch.push(d)}postMessage({id,ch},ch.map(d=>d.buffer))}}catch(err){postMessage({id,err:String(err)})}}`;
let W=null,wn=0;const jobs=new Map(),job=(m,t)=>{if(!W){W=new Worker(URL.createObjectURL(new Blob([work],{type:'text/javascript'})));W.onmessage=e=>{const j=jobs.get(e.data.id);jobs.delete(e.data.id);e.data.err?j[1](Error(e.data.err)):j[0](e.data)}}return new Promise((ok,no)=>{const id=++wn;jobs.set(id,[ok,no]);W.postMessage({...m,id},t)})};
export async function packSound(b){const ch=[...Array(b.numberOfChannels)].map((_,i)=>b.getChannelData(i).slice());const r=await job({op:'pack',ch},ch.map(x=>x.buffer));return{head:{n:b.length,C:ch.length,sr:b.sampleRate},data:r.data}}
export async function openSound(m,data){if(!(m.n>0&&m.n<2e8&&(m.C===1||m.C===2)&&m.sr>=8000&&m.sr<=192000))throw Error('bad recording');const r=await job({op:'open',data,n:m.n,C:m.C},[data]);const b=new AudioBuffer({length:m.n,numberOfChannels:m.C,sampleRate:m.sr});r.ch.forEach((d,i)=>b.copyToChannel(d,i));return b}
/* ---- the board of public rooms ---- */
export async function post(o){let ok=0;await Promise.all(net.boards.map(b=>fetch(b+'/'+net.topic,{method:'POST',body:JSON.stringify(o)}).then(r=>{if(r.ok)ok++}).catch(()=>{})));return ok}
/** Rooms announced in the last few minutes, newest word on each. null: no board answered. */
export async function readBoard(){let any=false;const M=new Map();await Promise.all(net.boards.map(async b=>{try{const r=await fetch(b+'/'+net.topic+'/json?poll=1&since=10m',{signal:AbortSignal.timeout(8000)});if(!r.ok)return;const t=await r.text();any=true;for(const l of t.split('\n')){try{const e=JSON.parse(l);if(e.event!=='message')continue;const m=JSON.parse(e.message);if(m.v!==net.V||!/^[A-Z2-9]{6}$/.test(m.code))continue;const old=M.get(m.code);if(!old||old.at<e.time||old.at===e.time&&(m.s||0)>(old.s||0))M.set(m.code,{code:m.code,title:cleanName(m.title,40)||'Untitled',host:cleanName(m.host)||'Player',by:String(m.by||''),n:Math.max(1,Math.min(8,m.n|0)),s:+m.s||0,shut:!!m.shut,at:e.time})}catch{}}}catch{}}));return any?[...M.values()].filter(x=>!x.shut).sort((a,b)=>b.at-a.at):null}
