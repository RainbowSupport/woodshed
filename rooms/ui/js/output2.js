// The second output: the whole mix on another device as well. One setting for the song, within reach from every track.
import {cfg,saveCfg,out2Late,directOn,setOut2,sameOut,DEV,refreshDevices} from './engine.js';
import {secondLive} from './live.js';
import {h,emit} from './util.js';
import {knob,select,toggle,fmtDb} from './ui.js';
const apply=async()=>{saveCfg();const ok=await setOut2();emit('change');return ok};
export function pickOut2(id){const o=cfg.out2;o.id=id;o.name=DEV.outs.find(d=>d.id===id)?.name||'';if(id&&sameOut(id))emit('toast','That device already plays the main mix. Pick a different one to hear both.');return apply()}
/** Windows only names the devices once the app may use audio, which a song without audio tracks never asked for. */
let asked=false;const look=async()=>{await refreshDevices();if(!DEV.outs.length&&!asked){asked=true;try{const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop());await refreshDevices()}catch{}}emit('change')};
const turn=on=>{if(on&&!cfg.out2.id){emit('settings');return}cfg.out2.on=on;return apply()};
/** Whether what is played into an input is heard on the second output as well. The main output always follows the track's own monitoring button. */
export const setMon=v=>{cfg.out2.mon=v;return apply()};
export const out2Items=()=>[{t:'On',on:cfg.out2.on,f:()=>turn(true)},{t:'Off',on:!cfg.out2.on,f:()=>turn(false)},{t:'Monitoring on it too',on:cfg.out2.mon!==false,f:()=>setMon(cfg.out2.mon===false)},'-',...DEV.outs.map(d=>({t:d.name,on:cfg.out2.id===d.id,f:()=>{cfg.out2.on=true;pickOut2(d.id)}}))];
const liveSays=()=>{const s=secondLive();return s?.state===2?'. What you play into an input reaches it about '+Math.round(s.ms)+' ms after you play':s?.state===3?'. What you play into an input is not reaching it: '+(s.why||'it did not start'):''};
/** What the second output is doing now, in words. */
export function out2Says(){const o=cfg.out2,l=out2Late();const t=!o.on?'Off':l==null?'Starting':l<8?'In step with the main output':'About '+Math.round(l)+' ms after the main output'+(l>120?'. That device adds most of this itself; Bluetooth and TVs often do. A wired one will be quicker':'');return t+(o.on&&o.mon===false?'. Live inputs are heard on the main output only':o.on&&directOn()?liveSays():'')}
/** The same setting as a group of controls. */
export function out2Group(){const o=cfg.out2;look();
  const devs=()=>[['','Choose a device'],...DEV.outs.map(d=>[d.id,d.name]),...(o.id&&!DEV.outs.some(d=>d.id===o.id)?[[o.id,(o.name||'Chosen device')+' (not connected)']]:[])];
  const says=h('div.hint.o2s',out2Says());
  return h('div.grp',{title:'Plays the whole song on another device too. This is one setting for all tracks.'},h('div.gn','Second output'),h('div.gk',h('div.col',toggle('On',()=>o.on,v=>{if(v&&!o.id)emit('toast','Choose a device for the second output first.');else turn(v)},{quiet:true}),toggle('Monitoring',()=>o.mon!==false,v=>setMon(v),{quiet:true}),h('label','Device, all tracks',select(devs,()=>o.id||'',v=>{if(v)o.on=true;pickOut2(v)}))),knob({label:'Volume',min:-40,max:6,def:0,get:()=>o.vol,set:v=>{o.vol=v;saveCfg();setOut2()},fmt:fmtDb,off:()=>!o.on})),says)}
// One clock for every copy of that line: a clock for each kept every panel that was ever drawn in memory.
setInterval(()=>{for(const e of document.querySelectorAll('.o2s')){const t=out2Says();if(e.textContent!==t)e.textContent=t}},700);
