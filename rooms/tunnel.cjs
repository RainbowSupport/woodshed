// The direct line between two computers for playing with friends, when the browser's own way through the network does not work.
// iroh (MIT or Apache 2.0) finds a path by itself: straight through where it can, otherwise over its makers' free relays, always sealed end to end.
const ALPN=Buffer.from('woodshed/1');let lib=null,ep=null,starting=null,n=0,out=()=>{};const C=new Map();
const load=()=>lib??=require(process.env.WOODSHED_IROH||require('./native.js').file('iroh.node'));
const wait=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('slow')),ms))]);
/** Where this computer can be found: {id, relay, addrs}. */
async function start(){starting??=(async()=>{const L=load(),b=L.Endpoint.builder();b.applyMinimal();b.alpns([ALPN]);b.relayMode(process.env.WOODSHED_NORELAY?L.RelayMode.disabled():L.RelayMode.defaultMode());ep=await b.bind();accept(ep);if(!process.env.WOODSHED_NORELAY)await wait(ep.online(),5000).catch(()=>{});return ep})();
  try{const e=await starting,a=e.addr();return{id:e.id().toString(),relay:a.relayUrl(),addrs:a.directAddresses().slice(0,12)}}catch(e){starting=null;return{error:e.message}}}
async function accept(e){for(;;){let inc;try{inc=await e.acceptNext()}catch{break}if(!inc)break;(async()=>{const c=await(await inc.accept()).connect();if(C.size>40){c.close(1n,Buffer.from('full'));return}hold(c,false)})().catch(()=>{})}}
/** Calls the computer at an address. Answers its number, or an error. */
async function dial(a){try{const e=await starting,L=load(),c=await wait(e.connect(new L.EndpointAddr(L.EndpointId.fromString(String(a.id)),a.relay||null,(a.addrs||[]).map(String)),ALPN),20000);return{h:hold(c,true)}}catch(e){return{error:e.message}}}
function hold(c,mine){const h=++n,x={c,w:{},q:{0:[],1:[]}};C.set(h,x);const end=()=>{if(C.delete(h))out({t:'close',h});try{c.close(0n,Buffer.from('bye'))}catch{}};x.end=end;c.closed().then(end,end);
  (async()=>{for(const k of[0,1]){const s=mine?await c.openBi():await c.acceptBi();let ch=k;if(mine)await s.send.writeAll(Buffer.from([k]));else ch=(await s.recv.readExact(1))[0]?1:0;x.w[ch]=s.send;pump(x,ch,h);read(s.recv,h,ch).catch(end)}out({t:'open',h,remote:c.remoteId().toString(),mine})})().catch(end);return h}
async function read(r,h,ch){for(;;){const d=Buffer.from(await r.readExact(5)),n=d.readUInt32LE(0);if(n>2e6)throw Error('big');const b=n?await r.readExact(n):Buffer.alloc(0);if(!C.has(h))return;out({t:'data',h,ch,d:d[4]?Buffer.from(b).toString('utf8'):new Uint8Array(b)})}}
async function pump(x,ch,h){if(x['on'+ch]||!x.w[ch])return;x['on'+ch]=true;try{while(x.q[ch].length){const d=x.q[ch].shift(),s=typeof d==='string',b=s?Buffer.from(d,'utf8'):Buffer.from(d),hd=Buffer.alloc(5);hd.writeUInt32LE(b.length,0);hd[4]=s?1:0;await x.w[ch].writeAll(Buffer.concat([hd,b]));out({t:'sent',h,ch,n:s?d.length:b.length})}}catch{x.end()}x['on'+ch]=false}
const send=(h,ch,d)=>{const x=C.get(h);if(x){x.q[ch].push(d);pump(x,ch,h)}};
const close=h=>C.get(h)?.end();
/** How a call travels: 'direct' or 'relay'. */
const path=h=>{const x=C.get(h);try{return x?JSON.parse(JSON.stringify(x.c.paths(),(k,v)=>typeof v==='bigint'?Number(v):v)):null}catch{return null}};
module.exports={start,dial,send,close,path,on:f=>out=f,stop:async()=>{const e=ep;ep=starting=null;for(const x of[...C.values()])x.end();await e?.close()}};
