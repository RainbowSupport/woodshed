import {onTrack} from './room.js';
import {S,commit,edit,touch,curTrack,track} from './model.js';
import {h,drag,on,emit,clamp} from './util.js';
import {icon,slider,knob,menu,prompt,fpos,finv,fmtDb,bind,select} from './ui.js';
import {E,openInput,inputAn,DEV,setTrackInput,refreshDevices} from './engine.js';
import {midiPorts} from './keyboard.js';
import {V,rows,refresh,autoKey} from './timeline.js';
import {autoList,panF} from './automation.js';
import {out2Items} from './output2.js';
import * as A from './actions.js';
import {toggleFreeze} from './freeze.js';
let list,sig='';const meters=new Map();
export function mountHeaders(root){const vp=h('div.hd-vp');list=h('div.hd-list');vp.append(list);root.append(vp);on('scrollY',y=>list.style.transform=`translateY(${-y}px)`);on('change',build);on('rows',build);on('sel',build);
  vp.addEventListener('wheel',e=>{const b=document.querySelector('.tl-body');b.scrollTop+=e.deltaY});vp.ondblclick=e=>{if(e.target===vp||e.target===list)emit('newTrack')};build();const buf=new Float32Array(1024);
  const lv=an=>{an.getFloatTimeDomainData(buf);let m=0;for(const v of buf){const a=Math.abs(v);if(a>m)m=a}return m};
  const loop=()=>{for(const[id,m]of meters){const c=id==='master'?E.g?.master:E.g?.ch.get(id);if(!c)continue;let p=lv(c.an);const t=m.t;if(!E.playing&&t.type==='audio'&&(t.arm||S.selTrack===t.id)){const a=inputAn(id);if(a)p=Math.max(p,lv(a))}m.v=Math.max(p,m.v*.9);if(m.v<1e-4)m.v=0;const q=m.v<.001?0:clamp(fpos(20*Math.log10(m.v)),0,1);if(q!==m.q){m.q=q;m.el.style.transform=`scaleX(${1-q})`;m.el.parentNode.classList.toggle('clip',m.v>.99)}}requestAnimationFrame(loop)};loop()}
/** The people working on a track right now. */
const who=id=>{const w=h('span.hwho'),up=()=>{const L=onTrack(id),k=JSON.stringify(L.map(x=>[x.code,x.name,x.at?.rec]));if(w.dataset.k===k)return;w.dataset.k=k;w.replaceChildren(...L.map(x=>h('span.pface',{class:x.at?.rec?'rec':'',title:x.name+(x.at?.rec?' is recording here':' is working here'),style:{background:x.color}},x.name[0].toUpperCase())))};up();w.up=up;return w};
// One listener for all of them: one each kept every header that was ever drawn in memory.
on('at',()=>{for(const w of document.querySelectorAll('.hwho'))w.up?.()});
function build(){const R=rows();const s=JSON.stringify([S.showAuto,V.trackH,V.master,R.map(r=>[r.t.id,r.t.name,r.t.icon,r.t.type,r.t.id===S.selTrack,autoKey(r.t,r.master),(r.t.fx||[]).length,!!r.t.frozen])])+S.histId;if(s===sig)return;sig=s;meters.clear();list.replaceChildren(...R.map(row))}
const tf=(id,m)=>()=>m?S.p.master:track(id)||{vol:0,pan:0};
function row(r){const id=r.t.id,m=r.master,T=tf(id,m),t=r.t;const mk=(k,l,ti,c)=>h('button.hb',{type:'button',tabIndex:-1,title:ti,class:c,onclick:e=>{e.stopPropagation();e.currentTarget.blur();edit(ti,()=>T()[k]=!T()[k]);if((k==='monitor'||k==='arm')&&T()[k]&&t.type==='audio')openInput(track(id))}},l);
  const B=(k,l,ti,c)=>{const b=mk(k,l,ti,c);bind(b,()=>b.classList.toggle('on',!!T()[k]));return b};
  const mt=h('div.mtr',h('div.mtc'));meters.set(m?'master':id,{el:mt.firstChild,v:0,t});
  const vol=h('div.volw',mt,slider({class:'vol',pos:fpos,inv:finv,get:()=>T().vol,set:v=>T().vol=v,def:0,label:'Volume',tip:v=>'Volume '+fmtDb(v),pop:fmtDb}));
  const pan=m?null:knob({label:'',min:-1,max:1,def:0,class:'mini',title:'Pan. Double-click for centre.',get:()=>T().pan,set:v=>T().pan=Math.abs(v)<.04?0:v,fmt:panF,pop:true});
  const compact=V.trackH<58;const nm=h('div.hn',{title:'Double-click to rename',ondblclick:e=>{e.stopPropagation();if(!m)prompt('Track name',T().name,v=>v&&edit('Rename track',()=>T().name=v))}},h('span.hnt',m?'Master':t.name),t.frozen?h('span.fz',{title:'Frozen: plays a finished recording of itself. Change anything and it thaws.'},icon('snow')):null,m?null:who(id));
  const el=h('div.hd',{class:(t.id===S.selTrack&&!m?'sel ':'')+(compact?'compact ':'')+(m?'master ':'')+'ty-'+(t.type||'m'),style:{height:r.h+'px'},
    onpointerdown:e=>{if(e.button||e.target.closest('.slider,.knob,.hb'))return;if(!m)A.pick(id);if(m)return;const L=S.p.tracks,i0=L.findIndex(x=>x.id===id);let to=i0;drag(e,(dx,dy)=>{to=clamp(Math.round(i0+dy/(r.h+r.a)),0,L.length-1);el.style.transform=`translateY(${dy}px)`;el.classList.add('drag')},(e,mv)=>{el.style.transform='';el.classList.remove('drag');if(mv&&to!==i0)edit('Move track',()=>L.splice(to,0,L.splice(i0,1)[0]))})},
    oncontextmenu:e=>{e.preventDefault();if(m)return;A.pick(id);menu(e.clientX,e.clientY,trackItems())}},
    h('div.hic',{title:'Open sound library',onclick:()=>emit('panel','lib',true)},icon(m?'knob':t.icon)),h('div.hm',h('div.hr1',nm,h('div.hbs',m?null:B('mute','M','Mute','bm'),m?null:B('solo','S','Solo','bs'),t.type==='inst'||t.type==='audio'?B('arm','R','Record enable','br'):null,t.type==='audio'?B('monitor',icon('head'),'Input monitoring (use headphones)','bi'):null)),h('div.hr2',vol,pan)));
  if(!r.a)return el;const k=autoKey(t,m),L=autoList(t,m);return h('div',el,h('div.ha',{style:{height:r.a+'px'}},select(L.map(a=>[a.k,(T().auto[a.k]?.length?'• ':'')+a.n]),()=>k,v=>{S.autoKey[m?'master':id]=v;emit('rows')},{title:'Automation parameter'})))}
const CH=[['1','Input 1'],['2','Input 2'],['12','Stereo, inputs 1 and 2']];
/** Input choices for the selected track: device and channel for audio, keyboard for instruments. */
function inputItems(){const t=curTrack();if(t.type==='audio'){refreshDevices();const chans=(id,n)=>({t:n,on:(t.inDev||'')===id,sub:CH.map(([c,l])=>({t:l,on:(t.inDev||'')===id&&t.input===c,f:()=>setTrackInput(t.id,id,c)}))});
    const gone=t.inDev&&!DEV.ins.some(d=>d.id===t.inDev||d.name===t.inName);return[{t:'Track input',sub:[chans('','Default from Settings'),'-',...DEV.ins.map(d=>chans(d.id,d.name)),gone?{t:(t.inName||'Chosen input')+' (not connected)',on:true,off:true}:null]},'-']}
  if(t.type==='inst')return[{t:'Track keyboard',sub:[{t:'Any MIDI keyboard',on:!t.midiIn,f:()=>edit('Track keyboard',()=>curTrack().midiIn='')},...midiPorts.map(n=>({t:n,on:t.midiIn===n,f:()=>edit('Track keyboard',()=>curTrack().midiIn=n)}))]},'-'];return[]}
export const trackItems=()=>[...inputItems(),{t:'Second output (all tracks)',sub:out2Items()},'-',{t:'Rename track…',k:'Shift+Enter',f:()=>{const t=curTrack();prompt('Track name',t.name,v=>v&&edit('Rename track',()=>t.name=v))}},{t:'Duplicate track',f:()=>A.dupTrack(false)},{t:'Duplicate track with regions',f:()=>A.dupTrack(true)},{t:curTrack()?.frozen?'Unfreeze track':'Freeze track (saves processor)',off:!curTrack()?.frozen&&!curTrack()?.regions.length,f:toggleFreeze},{t:'Bounce track to audio',f:A.bounceTrack},{t:'Select all regions on track',f:()=>{S.sel=new Set(curTrack().regions.map(r=>r.id));emit('change')}},'-',{t:'Delete track',k:'Ctrl+Del',f:()=>A.delTrack()}];
