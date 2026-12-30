// The page's end of the direct instrument path. While a track is being listened to, its input goes interface -> effects -> headphones in a
// process of its own, and the untouched input arrives here a moment later for recording, the tuner and the meters.
import {emit} from './util.js';
export const direct={stats:null,info:null,why:''};let seq=0;
/** Input samples are placed on the app's clock exactly this long after they were played, which recordings are then moved back by. */
export const FEED=.08;
/** A device's name the way Windows itself has it. */
export const clean=s=>(s||'').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i,'').replace(/^(Default|Communications) - /,'');
/** Whether an input is opened gently, and why: '' or 'fast' no, 'known' its driver is fragile, 'crash' everything stopped last time, 'slow' chosen. */
export const gentle=async(name,to)=>await window.host?.liveGentle?.(clean(name),to)||'';
/** Resolves to {node, ch, set(state), close(), onend} or null when the direct path can't be used. */
export async function openDirect(ctx,input,output,state,names,files=()=>[]){
  direct.name=clean(names?.[0]);if(!window.host?.live)return null;const key='l'+ ++seq;
  const port=await new Promise(r=>{const t=setTimeout(()=>{removeEventListener('message',f);r(null)},6000),f=e=>{if(e.source!==window||e.data?.livePort!==key)return;clearTimeout(t);removeEventListener('message',f);r(e.ports[0])};addEventListener('message',f);window.host.live({key,input:clean(input),output:clean(output),names:names.map(clean),direct:true,ms:0,state,files:files()})});
  if(!port){direct.why='It did not start.';return null}
  return new Promise(ok=>{let node=null,off=null,best=1e9,timer,open=false;const o={ch:1,node:null,onend:null,set:s=>{const f=files(true);port.postMessage(f.length?{state:s,files:f}:{state:s})},snap(){node?.port.postMessage({snap:true})},close(){clearTimeout(timer);clearInterval(pinger);o.onend=null;try{port.postMessage({stop:true})}catch{}node?.port.postMessage({end:1});node?.disconnect();direct.stats=direct.info=null}};
    const giveUp=setTimeout(()=>{if(!open){direct.why='It did not answer.';o.close();ok(null)}},8000);
    // The other process stamps sound with its own clock. The quickest of many round trips tells how far the two are apart.
    const ping=()=>port.postMessage({ping:performance.timeOrigin+performance.now()});
    // The audio clock moves in steps, so its true position is the furthest it was seen ahead of the ordinary one, but only lately: it falls back
    // for good whenever the sound breaks up, runs a little slow on many devices, and jumps ahead while the output starts.
    const seen=[];const clock=()=>{if(ctx.state!=='running'||off==null||!node){seen.length=0;return}const n=performance.now(),l=ctx.currentTime-(performance.timeOrigin+n)/1e3;seen.push([n,l]);while(seen[0][0]<n-700)seen.shift();let m=-Infinity;for(const s of seen)if(s[1]>m)m=s[1];node.port.postMessage({lead:m+off/1e3+FEED})};
    // Asked at uneven moments, so that the steps are not always met at the same height.
    const beat=()=>{clock();timer=setTimeout(beat,12+Math.random()*20)};let pinger;
    port.onmessage=({data:m})=>{
      if(m.pong!=null){const n=performance.timeOrigin+performance.now(),trip=n-m.pong;if(trip<best+.05){best=trip;off=(m.pong+n)/2-m.now}else best+=.002;return}
      if(m.l){node?.port.postMessage(m,m.r?[m.l.buffer,m.r.buffer]:[m.l.buffer]);return}
      if(m.open){open=true;clearTimeout(giveUp);o.ch=m.open.ch;direct.info=m.open;direct.why='';node=o.node=new AudioWorkletNode(ctx,'feed',{numberOfInputs:0,outputChannelCount:[2],processorOptions:{rate:m.open.rate}});for(let i=0;i<8;i++)setTimeout(ping,i*25);pinger=setInterval(ping,1000);beat();ok(o)}
      else if(m.stats){direct.stats=m.stats;emit('live')}
      else if(m.trouble)console.error(m.trouble);
      else if(m.failed||m.lost){clearTimeout(timer);clearInterval(pinger);clearTimeout(giveUp);direct.why=m.failed||'The interface was disconnected.';direct.stats=direct.info=null;if(open)o.onend?.();else ok(null)}};port.start()})}
/** The delay from string to headphones in milliseconds, as far as the PC can tell. */
/** What the live input is doing on the second output: 0 off, 1 opening, 2 playing, 3 failed, 4 it is the main output already. */
export const secondLive=()=>{const s=direct.stats;return s?{state:s.second||0,ms:s.secondDelay+.3,why:s.secondWhy}:null};
export const directMs=()=>{const s=direct.stats;return s?s.input+s.queue+s.output+.3:null};
