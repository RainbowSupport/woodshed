// Turns an audio region into a playable buffer (tempo-follow, pitch shift, flex markers, reverse).
import {assets,b2s,bpmAt,S,transAt} from './model.js';
import {emit} from './util.js';
const cache=new Map();let W,seq=0;const wait=new Map();
/** Region content map: [srcSec, dstBeat]. Without follow, one content beat is 60/srcBpm seconds. */
export function contentMap(r){const a=assets.get(r.asset);if(!a)return[[0,0],[1,1]];const d=a.buffer.duration,k=r.bpm/60;const m=[[0,0],...(r.warp||[]).map(w=>[w.s,w.b]).sort((x,y)=>x[0]-y[0]),[d,0]];
  const L=m.at(-2);m[m.length-1][1]=L[1]+(d-L[0])*k;return m.filter((x,i)=>!i||x[0]>m[i-1][0]+1e-4&&x[1]>m[i-1][1]+1e-4)}
export const beatToSrc=(m,b)=>{for(let i=1;i<m.length;i++)if(b<=m[i][1]||i===m.length-1){const p=m[i-1],q=m[i];return p[0]+(q[0]-p[0])*(b-p[1])/(q[1]-p[1])}};
export const srcToBeat=(m,s)=>{for(let i=1;i<m.length;i++)if(s<=m[i][0]||i===m.length-1){const p=m[i-1],q=m[i];return p[1]+(q[1]-p[1])*(s-p[0])/(q[0]-p[0])}};
/** Returns {buffer,rate,off(beat)->bufferSec} ; buffer may be null while rendering. */
export function clip(r,p=S.p){
  const a=assets.get(r.asset);if(!a)return null;const semis=(r.semi||0)+(r.cents||0)/100+(r.follow?transAt(r.start,p):0),m=contentMap(r),orig0=r.start-(r.off||0);
  const pm=r.follow?m.flatMap((x,i)=>{if(!i)return[x];const o=[],pr=m[i-1];for(const e of p.tempo){const b=e.b-orig0;if(b>pr[1]+1e-3&&b<x[1]-1e-3)o.push([pr[0]+(x[0]-pr[0])*(b-pr[1])/(x[1]-pr[1]),b])}return[...o,x]}):m;
  const rt=p.rate||1,ext=x=>(x<0?x*60/p.tempo[0].bpm:b2s(x,p))/rt,dst=b=>r.follow?ext(orig0+b)-ext(orig0):b*60/r.bpm/rt;
  const map=pm.map(([s,b])=>[s,dst(b)]);const pr=2**(semis/12);
  const plain=map.every(([s,d])=>Math.abs(s-d)<.0008*Math.max(1,s))&&Math.abs(semis)<.004;
  let buffer=a.buffer;const mk=(ch,k)=>{const b=new AudioBuffer({length:ch[0].length,numberOfChannels:ch.length,sampleRate:a.buffer.sampleRate});ch.forEach((c,i)=>b.copyToChannel(c,i));put(k,b);return b};
  if(r.rev){const k='rev'+a.id;buffer=cache.get(k);if(!buffer){buffer=mk([...Array(a.buffer.numberOfChannels)].map((_,i)=>a.buffer.getChannelData(i).slice().reverse()),k)}}
  if(plain)return{buffer,rate:1,off:dst,ready:Promise.resolve(buffer),key:a.id+!!r.rev};
  const mm=map.map(([s,d])=>[s,d*pr]),key=a.id+!!r.rev+mm.map(x=>x[0].toFixed(3)+':'+x[1].toFixed(3)).join();
  let c=cache.get(key);if(!c){const src=buffer;W??=(()=>{const w=new Worker(new URL('./stretchWorker.js',import.meta.url),{type:'module'});w.onmessage=e=>{wait.get(e.data.id)(e.data.ch);wait.delete(e.data.id)};return w})();
    const id=++seq;c=new Promise(res=>wait.set(id,ch=>{const b=mk(ch,key);res(b);emit('clip',key)}));put(key,c);const ch=[...Array(src.numberOfChannels)].map((_,i)=>src.getChannelData(i).slice());W.postMessage({id,ch,sr:src.sampleRate,map:mm},ch.map(x=>x.buffer))}
  return{buffer:c instanceof AudioBuffer?c:null,rate:pr,off:b=>dst(b)*pr,ready:Promise.resolve(c),key};
}
/** Forgets stretched sound, which is large, when the song's speed changes. */
export function dropClips(keep){for(const k of cache.keys())if(!k.startsWith('rev')&&!keep.has(k))cache.delete(k)}
function put(k,v){cache.delete(k);cache.set(k,v);if(cache.size>60)for(const[q,x]of cache)if(x instanceof AudioBuffer){cache.delete(q);if(cache.size<=60)break}}
export function peaksOf(a){if(a.peaks)return a.peaks;const b=a.buffer,H=128,n=Math.ceil(b.length/H),lo=new Float32Array(n),hi=new Float32Array(n);for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++){let l=0,h=0;for(let k=i*H,e=Math.min(d.length,k+H);k<e;k++){const v=d[k];if(v<l)l=v;if(v>h)h=v}if(l<lo[i])lo[i]=l;if(h>hi[i])hi[i]=h}}return a.peaks={H,lo,hi,sr:b.sampleRate}}
