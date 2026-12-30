// Listens to a recording away from the screen's own thread.
import {split,pitch,tidyOrder,rejoin} from './makeinst.js';
onmessage=({data:{x,sr,more,whole}})=>{try{let L=split(x,sr,more);if(whole)L=L.sort((a,b)=>(b.pk+12*Math.log10(b.e-b.s))-(a.pk+12*Math.log10(a.e-a.s))).slice(0,12).sort((a,b)=>a.s-b.s);L.forEach((n,i)=>{Object.assign(n,pitch(x,n.s,n.e,sr));if(i%3===0)postMessage({p:(i+1)/L.length})});if(!whole)L=rejoin(L,sr);const moved=whole?0:tidyOrder(L);postMessage({L,moved})}catch(e){postMessage({error:e.message})}};
