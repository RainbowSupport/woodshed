// Freezing swaps a track's instrument and effects for a finished recording of them, which costs the processor next to nothing.
import {S,assets,edit,track,curTrack,bpmAt,s2b,songEnd,rEnd} from './model.js';
import {E,render} from './engine.js';
import {frozenKey} from './playable.js';
import {h,uid,hash,emit,on} from './util.js';
import {menu,modal,toast} from './ui.js';
const HEAD=12;
export async function freeze(ids){ids=ids.filter(id=>{const t=track(id);return t&&!t.frozen&&t.regions.length});if(!ids.length){toast('There is nothing to freeze on this track yet.');return}
  const bar=h('i'),msg=h('p.hint',''),m=modal(ids.length>1?'Freezing '+ids.length+' tracks':'Freezing “'+track(ids[0]).name+'”',h('div.col',h('p','Its sound is being worked out once, so it no longer has to be while you play.'),h('div.prog.go',bar),msg),[],{sticky:true}),done=[];
  try{for(const[i,id]of ids.entries()){const t0=track(id);msg.textContent=t0.name;const p=structuredClone(S.p),t=p.tracks.find(x=>x.id===id);Object.assign(t,{vol:-HEAD,pan:0,echo:0,verb:0});for(const k of['vol','pan','echo','verb'])delete t.auto[k];t.mods=(t.mods||[]).filter(x=>/^(fx|inst):/.test(x.k));for(const x of p.tracks)if(x.id!==id&&x.frozen&&!t.fx.some(f=>f.side===x.id))x.regions=[];
      p.master={...p.master,vol:0,pan:0,fx:[],eq:null,auto:{},mods:[]};const end=Math.max(...t.regions.map(rEnd)),b=await render({from:0,to:end,tracks:[id],sr:E.ctx.sampleRate,p,onProgress:v=>bar.style.width=Math.round((i+Math.min(1,v))/ids.length*100)+'%'}),pre=Math.round(.01*b.sampleRate)+64;
      // The quiet end of the reverb is not worth keeping.
      let n=b.length;const D=[b.getChannelData(0),b.getChannelData(1)];while(n>pre+2000&&Math.abs(D[0][n-1])<2e-5&&Math.abs(D[1][n-1])<2e-5)n--;const o=new AudioBuffer({length:n-pre,numberOfChannels:2,sampleRate:b.sampleRate});D.forEach((d,c)=>o.copyToChannel(d.subarray(pre,n),c));
      done.push([id,o,hash(frozenKey(t0,S.p))])}
    edit(ids.length>1?'Freeze tracks':'Freeze track',()=>{for(const[id,o,key]of done){const t=track(id);if(!t)continue;const as={id:uid('a'),name:t.name+' (frozen)',buffer:o};assets.set(as.id,as);t.frozen={asset:as.id,len:s2b(o.duration),bpm:bpmAt(0),gain:HEAD,key}}});emit('rows')}
  catch(e){console.error(e);toast('Could not freeze it. '+e.message)}finally{m.close()}}
export const unfreeze=ids=>{edit('Unfreeze',()=>{for(const id of ids)delete track(id)?.frozen});emit('rows')};
export const toggleFreeze=()=>{const t=curTrack();if(t)t.frozen?unfreeze([t.id]):freeze([t.id])};
/* ---- load meter ---- */
export const load={cpu:null,gaps:0};
export function loadMeter(){const i=h('i'),el=h('button.load',{tabIndex:-1,title:'Processor load',onclick:e=>{e.currentTarget.blur();const r=el.getBoundingClientRect(),T=S.p.tracks,cur=curTrack(),busy=T.filter(t=>!t.frozen&&t.regions.length),can=busy.filter(t=>t!==cur);
      menu(r.left,r.bottom+4,[{t:load.cpu==null?'Processor load is only shown in the installed app':'Woodshed uses '+Math.round(load.cpu*100)+'% of your processor',head:true},{t:load.gaps?load.gaps+' dropout'+(load.gaps>1?'s':'')+' since you opened the app':'No dropouts',head:true},'-',{t:cur?.frozen?'Unfreeze '+cur.name:'Freeze '+(cur?.name||'track'),off:!cur?.regions.length&&!cur?.frozen,f:toggleFreeze},{t:'Freeze every other track',off:!can.length,f:()=>freeze(can.map(t=>t.id))},{t:'Unfreeze everything',off:!T.some(t=>t.frozen),f:()=>unfreeze(T.filter(t=>t.frozen).map(t=>t.id))}])}},h('span',i),h('small','CPU'));
  let last=null;const see=async()=>{const u=await window.host?.load?.().catch(()=>null);if(u!=null)load.cpu=load.cpu==null?u:load.cpu*.5+u*.5;const s=E.ctx?.playbackStats;if(s){const n=s.underrunEvents??s.fallbackFramesEvents??0;if(last!=null&&n>last)load.gaps+=n-last;last=n}
    const v=load.cpu??0;i.style.height=Math.round(Math.min(1,v)*100)+'%';el.classList.toggle('warm',v>.6);el.classList.toggle('hot',v>.85);el.title='Processor load'+(load.cpu==null?'':': '+Math.round(v*100)+'%')+(load.gaps?', '+load.gaps+' dropouts':'')};setInterval(see,1500);see();return el}
