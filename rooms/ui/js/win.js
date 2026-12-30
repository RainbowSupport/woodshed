// Small windows that stay open while you play. The rest of the app, and its keys, keep working around them.
import {h,drag,clamp} from './util.js';
import {btn} from './ui.js';
const open=new Map();let top=40;
/** Opens a window, or closes it when it is open already. make(close) returns its content. o: {class, onclose, x, y} */
export function win(id,title,make,o={}){const old=open.get(id);if(old){old();return null}const close=()=>{open.delete(id);localStorage.setItem('ws-win-'+id,JSON.stringify([el.offsetLeft,el.offsetTop]));el.remove();o.onclose?.()};
  const el=h('div.win',{class:o.class||'',role:'dialog',ariaLabel:title,onpointerdown:()=>el.style.zIndex=String(++top)},h('div.wint',{onpointerdown:e=>{if(e.target.closest('button'))return;const x=el.offsetLeft,y=el.offsetTop;drag(e,(dx,dy)=>put(x+dx,y+dy))}},h('b',title),btn({icon:'x',title:'Close',click:()=>close()})));
  const put=(x,y)=>{el.style.left=clamp(x,0,Math.max(0,innerWidth-el.offsetWidth))+'px';el.style.top=clamp(y,0,Math.max(0,innerHeight-40))+'px'};
  el.append(h('div.winb',make(close)));document.body.append(el);let at=null;try{at=JSON.parse(localStorage.getItem('ws-win-'+id))}catch{}put(...(at||[(innerWidth-el.offsetWidth)/2,o.y??96]));el.style.zIndex=String(++top);open.set(id,close);return el}
export const winOpen=id=>open.has(id);export const winClose=id=>open.get(id)?.();
