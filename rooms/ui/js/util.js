export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const lerp=(a,b,t)=>a+(b-a)*t;
let n=0; const own=Math.random().toString(36).slice(2,5);/* so that two people working on one song never make the same id */export const uid=(p='x')=>p+own+(Date.now()%1e9).toString(36)+(n++).toString(36)+Math.floor(Math.random()*1296).toString(36);
export const db2g=d=>d<=-60?0:10**(d/20), g2db=g=>g<=0.001?-60:20*Math.log10(g);
export const mtof=m=>440*2**((m-69)/12);
export const NOTE=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const noteName=p=>NOTE[((p%12)+12)%12]+(Math.floor(p/12)-2);
export const isBlack=p=>[1,3,6,8,10].includes(p%12);
export const SCALES={major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10]};
export function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
export function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
/** DOM builder: h('div.cls#id', {props}, ...children) */
/** Which computer this is, for wording and shortcut names. */
export const OS=globalThis.host?.platform==='darwin'?'Mac':globalThis.host?.platform==='linux'?'Linux':'Windows';const MAC=OS==='Mac';if(MAC)document.documentElement.classList.add('mac');
const say=s=>MAC?s.replace(/Ctrl\+(?=\w{2})/g,'Cmd+').replace(/Ctrl\+/g,'⌘').replace(/(⌘\S*?)Alt\+/g,'$1⌥').replace(/(⌘\S*?)Shift\+/g,'$1⇧').replace(/\bCtrl\b/g,'Cmd').replace(/\bDel\b/g,'⌫'):s;
export function h(tag,props,...kids){
  const m=tag.split(/(?=[.#])/); const e=document.createElement(m[0]||'div');
  for(const x of m.slice(1)) x[0]==='.'?e.classList.add(x.slice(1)):e.id=x.slice(1);
  if(props&&(props.nodeType||typeof props!=='object'||Array.isArray(props))){kids.unshift(props);props=null}
  for(const k in props||{}){const v=k==='title'&&typeof props[k]==='string'?say(props[k]):props[k]; if(v==null||v===false&&k!=='draggable')continue;
    if(k==='style'&&typeof v==='object'){for(const q in v)q.startsWith('--')?e.style.setProperty(q,v[q]):e.style[q]=v[q]}
    else if(k==='html')e.innerHTML=v; else if(k==='class')e.className+=' '+v;
    else if(k.startsWith('on'))e.addEventListener(k.slice(2),v); else if(k==='dataset')Object.assign(e.dataset,v);
    else if(k in e&&k!=='list')e[k]=v; else e.setAttribute(k,v)}
  for(const c of kids.flat(9))if(c!=null&&c!==false)e.append(c.nodeType?c:say(String(c)));
  return e;
}
export const $=(s,r=document)=>r.querySelector(s);
/** Pointer drag helper. move(dx,dy,ev), up(ev,moved) */
export function drag(ev,move,up){
  const x=ev.clientX,y=ev.clientY;let moved=false;
  const mm=e=>{if(!moved&&Math.hypot(e.clientX-x,e.clientY-y)<3)return;moved=true;move(e.clientX-x,e.clientY-y,e)};
  const uu=e=>{removeEventListener('pointermove',mm);removeEventListener('pointerup',uu);removeEventListener('pointercancel',uu);up&&up(e,moved)};
  addEventListener('pointermove',mm);addEventListener('pointerup',uu);addEventListener('pointercancel',uu);
}
const L={};
export const on=(e,f)=>{(L[e]??=new Set).add(f);return()=>L[e].delete(f)};
export const emit=(e,...a)=>{for(const f of L[e]||[])f(...a)};
export function fmtTime(s){s=Math.max(0,s);const m=Math.floor(s/60);return String(m).padStart(2,'0')+':'+(s%60).toFixed(3).padStart(6,'0')}

/** Takes x out of a list. Does nothing if it is no longer there, which happens when someone else in a room removed it first. */
export const drop=(L,x)=>{const i=L.indexOf(x);if(i>=0)L.splice(i,1)};

/** Ends an audio processor for good. Only cutting its cable is not enough: the browser keeps running it, and an open message port keeps it in memory. */
export const endNode=n=>{n.port.onmessage=null;n.port.postMessage({end:1});n.disconnect();setTimeout(()=>n.port.close(),1000)};
