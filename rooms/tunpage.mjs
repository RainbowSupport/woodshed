// Gives a test page what the installed app gives it: the tunnel, run by this process.
import {createRequire} from 'module';const rq=createRequire(import.meta.url);
export async function giveTunnel(p,file){delete rq.cache[rq.resolve(file)];const T=rq(file);p.tunnel=T;
 await p.exposeFunction('_tun',async(op,a,b,d)=>{if(op==='send')T.send(a,b,d.b?new Uint8Array(Buffer.from(d.b,'base64')):d.s);else return T[op](a,b)});
 let q=[],busy=false;const flush=async()=>{if(busy)return;busy=true;while(q.length){const m=q;q=[];await p.evaluate(m=>{for(const x of m){if(x.b!==undefined){const s=atob(x.b);x.d=Uint8Array.from(s,c=>c.charCodeAt(0))}_tunf?.(x)}},m).catch(()=>{})}busy=false};T.on(m=>{q.push(m.t==='data'&&typeof m.d!=='string'?{t:'data',h:m.h,ch:m.ch,b:Buffer.from(m.d).toString('base64')}:m);flush()});
 p.on('close',()=>T.stop());
 await p.addInitScript(()=>{const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};window._tunf=null;window.testTunnel={open:(n,s)=>_tun('open',n,s),online:()=>_tun('online'),shut:n=>_tun('shut',n),dial:(a,m)=>_tun('dial',a,m),path:h=>_tun('path',h),close:h=>_tun('close',h),send:(h,k,d)=>_tun('send',h,k,typeof d==='string'?{s:d}:{b:b64(d)}),on:f=>window._tunf=f}})}
