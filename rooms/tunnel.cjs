// The lines between computers for playing with friends. iroh (MIT or Apache 2.0) finds a computer by its key and a path to it: straight
// through where the network allows, otherwise over its makers' free relays. Everything is sealed from end to end.
const fs=require('fs'),path_=require('path'),ALPN=Buffer.from('woodshed/1'),LOCAL=process.env.WOODSHED_LOCALMAP;// tests: a folder instead of the internet
let lib=null,n=0,out=()=>{};const C=new Map(),EP=new Map();
const load=()=>lib??=require(process.env.WOODSHED_IROH||require('./native.js').file('iroh.node'));
const slow=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('slow')),ms))]);
const key=s=>load().SecretKey.fromBytes(Buffer.from(s,'hex'));
/** Be reachable under a key (64 hex digits), or a new one. Answers {id}. The name tells the places apart: 'me', 'door', 'inbox'. */
async function open(name,secret){try{const L=load();let e=EP.get(name);if(e&&(e.secret===secret||!secret))return{id:(await e.p).id().toString()};if(e)await shut(name);
    const p=(async()=>{const b=L.Endpoint.builder();if(LOCAL){b.applyMinimal();b.relayMode(L.RelayMode.disabled())}else b.applyN0();b.alpns([ALPN]);if(secret)b.secretKey(Buffer.from(secret,'hex'));const ep=await b.bind();if(LOCAL)fs.writeFileSync(path_.join(LOCAL,ep.id().toString()),JSON.stringify(ep.addr().directAddresses()));accept(name,ep);return ep})();
    e={p,secret};EP.set(name,e);p.catch(()=>EP.delete(name));const ep=await p;if(!LOCAL)await slow(ep.online(),5000).catch(()=>{});return{id:ep.id().toString()}}catch(e){return{error:e.message}}}
async function shut(name){const e=EP.get(name);if(!e)return;EP.delete(name);for(const x of[...C.values()])if(x.name===name)x.end();try{const ep=await e.p;if(LOCAL)try{const f=path_.join(LOCAL,ep.id().toString());if(fs.readFileSync(f,'utf8')===JSON.stringify(ep.addr().directAddresses()))fs.rmSync(f)}catch{}await ep.close()}catch{}}
async function accept(name,ep){for(;;){let i;try{i=await ep.acceptNext()}catch{break}if(!i)break;(async()=>{const c=await slow((async()=>(await i.accept()).connect())(),15000);if(C.size>80)return c.close(1n,Buffer.from('full'));hold(c,false,name,ep.id().toString())})().catch(()=>{})}}
/** Calls whoever holds a key. secret: the key itself, when it follows from a code; otherwise id. Answers {h} or {error}. */
async function dial(a,ms){try{const L=load(),r=await open('me');if(r.error)return r;const ep=await EP.get('me').p,id=a.secret?key(a.secret).public():L.EndpointId.fromString(String(a.id));let addrs=[];if(LOCAL){const f=path_.join(LOCAL,id.toString());if(!fs.existsSync(f))return{error:'nobody'};addrs=JSON.parse(fs.readFileSync(f))}
    const c=await slow(ep.connect(new L.EndpointAddr(id,null,addrs),ALPN),ms||12000);return{h:hold(c,true,'me',ep.id().toString())}}catch(e){return{error:e.message}}}
function hold(c,mine,name,me){const h=++n,x={c,name,w:{},q:{0:[],1:[]}};C.set(h,x);const end=()=>{if(C.delete(h))out({t:'close',h,name});try{c.close(0n,Buffer.from('bye'))}catch{}};x.end=end;c.closed().then(end,end);
  (async()=>{const R=[];for(const k of[0,1]){const s=mine?await c.openBi():await c.acceptBi();let ch=k;if(mine)await s.send.writeAll(Buffer.from([k]));else ch=(await s.recv.readExact(1))[0]?1:0;x.w[ch]=s.send;pump(x,ch,h);R.push([s.recv,ch])}out({t:'open',h,name,me,remote:c.remoteId().toString(),mine});for(const[r,ch]of R)read(r,h,ch).catch(end)})().catch(end);return h}
async function read(r,h,ch){for(;;){const d=Buffer.from(await r.readExact(5)),n=d.readUInt32LE(0);if(n>2e6)throw Error('big');const b=n?await r.readExact(n):Buffer.alloc(0);if(!C.has(h))return;out({t:'data',h,ch,d:d[4]?Buffer.from(b).toString('utf8'):new Uint8Array(b)})}}
async function pump(x,ch,h){if(x['on'+ch]||!x.w[ch])return;x['on'+ch]=true;try{while(x.q[ch].length){const d=x.q[ch].shift(),s=typeof d==='string',b=s?Buffer.from(d,'utf8'):Buffer.from(d),hd=Buffer.alloc(5);hd.writeUInt32LE(b.length,0);hd[4]=s?1:0;await x.w[ch].writeAll(Buffer.concat([hd,b]));if(ch)out({t:'sent',h,n:s?d.length:b.length})}}catch{x.end()}x['on'+ch]=false;if(x.q[ch].length)pump(x,ch,h)}
const send=(h,ch,d)=>{const x=C.get(h);if(x){x.q[ch].push(d);pump(x,ch,h)}},close=h=>C.get(h)?.end();
/** Is there a way to the internet right now? */
async function online(){const r=await open('me');if(r.error)return false;if(LOCAL)return true;try{const ep=await EP.get('me').p;return ep.homeRelayStatus().some(x=>x.isConnected??x.connected)}catch{return true}}
/** How a line runs: whether it goes over a relay, and how long the way is. */
const path=h=>{const x=C.get(h);if(!x)return null;try{const p=x.c.paths().find(p=>p.isSelected);return p?{relay:p.isRelay,ms:p.rttMs}:null}catch{return null}};
module.exports={open,shut,online,dial,send,close,path,on:f=>out=f,stop:()=>Promise.all([...EP.keys()].map(shut))};
