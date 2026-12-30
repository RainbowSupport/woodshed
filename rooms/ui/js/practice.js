// Practice: slow a song down without changing its pitch, loop a part, and let it get faster each time round.
import {S,edit,selRegions,rEnd,barLen,songEnd} from './model.js';
import {E,setRate,play,stop,heardPos} from './engine.js';
import {playable} from './playable.js';
import {clip,dropClips} from './clips.js';
import {h,on,emit,clamp} from './util.js';
import {range} from './ui.js';
import {win} from './win.js';
export const P={up:0,to:1};
/** Works out the stretched sound for a speed ahead of time, so that the change has no gap. */
function prepare(rate){const q=playable(S.p,{...E,rate}),keep=new Set();for(const p of[q,playable(S.p,E)])for(const t of p.tracks)for(const r of t.regions)if(r.type==='audio'){const c=clip(r,p);if(c)keep.add(c.key)}dropClips(keep)}
export const speed=v=>{v=clamp(Math.round(v*100)/100,.4,1.25);prepare(v);setRate(v);emit('rate')};
on('wrap',()=>{if(!P.up||E.rate>=P.to-.001)return;const nx=Math.min(P.to,Math.round((E.rate+P.up)*100)/100);
  // Told a little before the loop starts again: change when it does.
  const c=S.p.cycle,left=(c.end-heardPos())*60/(S.p.tempo[0].bpm*E.rate);setTimeout(()=>{if(!E.playing)return;setRate(nx);emit('rate');if(nx<P.to)prepare(Math.min(P.to,nx+P.up))},Math.max(0,left*1000))});
export function practiceWin(){const pc=h('b.bigp'),sl=range({min:40,max:125,step:1,value:Math.round(E.rate*100),oninput:e=>{pc.textContent=e.target.value+'%'},onchange:e=>speed(+e.target.value/100)},100);
  const see=()=>{pc.textContent=Math.round(E.rate*100)+'%';sl.value=Math.round(E.rate*100);for(const b of q.children)b.classList.toggle('on',Math.abs(+b.dataset.v-E.rate)<.005);lp.checked=S.p.cycle.on};
  const q=h('div.row.pq',[.5,.6,.7,.8,.9,1].map(v=>h('button.pb',{dataset:{v},onclick:()=>speed(v)},v*100+'%'))),lp=h('input',{type:'checkbox',onchange:e=>{const on=e.target.checked;edit('Cycle',p=>{const c=p.cycle,L=selRegions();if(on&&L.length){c.start=Math.floor(Math.min(...L.map(x=>x[1].start))/barLen())*barLen();c.end=Math.ceil(Math.max(...L.map(x=>rEnd(x[1])))/barLen()-1e-6)*barLen()}else if(on&&c.end<=c.start){c.start=Math.floor(E.pos/barLen())*barLen();c.end=c.start+barLen()*4}c.on=on})}});
  const un=[on('rate',see),on('change',see)];win('practice','Practice',()=>{setTimeout(see);return h('div.prac',h('div.row',pc,sl),q,h('label.ck',lp,'Loop the yellow-green strip (or the selected region)'),h('div.row',h('label.ck',h('input',{type:'checkbox',checked:!!P.up,onchange:e=>{P.up=e.target.checked?+st.value/100:0;if(P.up)prepare(Math.min(P.to,E.rate+P.up))}}),'Get faster each time round by'),st),h('p.hint','The song file is not changed: only how fast it plays here. Pitch stays the same. Close this window to go back to full speed.'))},{class:'wprac',onclose:()=>{un.forEach(f=>f());P.up=0;speed(1)}})}
const st=h('select.sel',{onchange:e=>{if(P.up)P.up=+e.target.value/100}},[2,5,10].map(v=>h('option',{value:v,selected:v===5},v+'%')));
