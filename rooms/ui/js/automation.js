import {FX,fxParams,fxDefaults} from './effects.js';
import {INST_PARAMS} from './instruments.js';
import {fpos,finv,fmtDb} from './ui.js';
import {clamp} from './util.js';
const pct=v=>Math.round(v*100)+'%';
const panF=v=>Math.abs(v)<.01?'Center':Math.round(Math.abs(v)*100)+'% '+(v<0?'L':'R');export{panF};
/** Everything on a track that can be automated. */
export function autoList(t,master){const o=[{k:'vol',n:'Volume'},...(master?[]:[{k:'pan',n:'Pan'},{k:'echo',n:'Echo Send'},{k:'verb',n:'Reverb Send'}])];if(t.inst)for(const g of INST_PARAMS[t.inst.e])for(const q of g.slice(1))if(['tone','gain','vib','vr','cut','lr','lp','lf'].includes(q[0]))o.push({k:'inst:'+q[0],n:'Instrument · '+q[1],q});
  for(const f of t.fx||[])for(const q of FX[f.type].ps)if(!(FX[f.type].rebuild||[]).includes(q[0]))o.push({k:'fx:'+f.id+':'+q[0],n:FX[f.type].name+' · '+q[1],q,f});
  // A plugin can have hundreds of settings: offer the ones that were moved in its window.
  for(const[id,n]of Object.entries(t.inst?.vst?.auto||{}))o.push({k:'inst:v'+id,n:t.inst.vst.name+' · '+n,q:['v'+id,n,0,1,.5,pct]});for(const f of t.fx||[])for(const[id,n]of Object.entries(f.vst?.auto||{}))o.push({k:'fx:'+f.id+':v'+id,n:f.vst.name+' · '+n,q:['v'+id,n,0,1,.5,pct],f});return o}
export function autoParam(t,k){if(k==='vol')return{n:'Volume',get:()=>t.vol,pos:fpos,inv:finv,fmt:fmtDb};if(k==='pan')return{n:'Pan',get:()=>t.pan,pos:v=>(v+1)/2,inv:q=>q*2-1,fmt:panF};if(k==='echo'||k==='verb')return{n:k==='echo'?'Echo Send':'Reverb Send',get:()=>t[k]||0,pos:v=>v,inv:q=>q,fmt:pct};
  const a=autoList(t).find(x=>x.k===k);if(!a)return null;const[,n,min,max,,f]=a.q,log=min>0&&max/min>=40;return{n:a.n,get:()=>(a.f?fxParams(a.f)[a.q[0]]:t.inst.p[a.q[0]])??(a.q[0][0]==='v'&&/^v\d/.test(a.q[0])?.5:0),pos:v=>log?Math.log(v/min)/Math.log(max/min):(v-min)/(max-min),inv:q=>log?min*(max/min)**clamp(q,0,1):min+(max-min)*clamp(q,0,1),fmt:/^v\d/.test(a.q[0])?pct:a.f?f:a.q[4]}}
