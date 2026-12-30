// Knobs that move by themselves: a slow or fast wave, in time with the song, around the place where the knob stands.
import {S,edit,curTrack,touch,commit} from './model.js';
import {autoList,autoParam} from './automation.js';
import {h,uid,on,emit} from './util.js';
import {menu,select,knob} from './ui.js';
import {win} from './win.js';
const SHAPES=[['sine','Smooth wave'],['tri','Straight up and down'],['up','Rise, then drop'],['down','Drop, then rise'],['square','Jump between two'],['random','Random steps']];
export const SPEEDS=[.25,1/3,.5,1,2,4,8,16,32],say=v=>({.25:'1/16',.5:'1/8',1:'1 beat'})[v]||(v<.5?'1/8 triplet':v<4&&v!==4?v+' beats':v/4+(v===4?' bar':' bars'));
export const canMove=(t,k)=>t&&autoList(t).some(a=>a.k===k);
export const moving=(t,k)=>!!t?.mods?.some(m=>m.k===k);
export function addMod(k){const t=curTrack();if(!t)return;if(!moving(t,k))edit('Moving knob',()=>(t.mods??=[]).push({id:uid('m'),k,shape:'sine',beats:4,depth:.2,ph:0}));modsWin()}
export const stopMod=k=>edit('Stop moving knob',()=>{const t=curTrack();t.mods=t.mods.filter(m=>m.k!==k)});
/** What a right-click on a knob offers. */
export function knobMenu(e,k,reset){const t=curTrack(),can=canMove(t,k);e.preventDefault();e.stopPropagation();menu(e.clientX,e.clientY,[moving(t,k)?{t:'Change how it moves…',f:modsWin}:{t:'Make it move by itself…',off:!can,f:()=>addMod(k)},moving(t,k)?{t:'Stop moving',f:()=>stopMod(k)}:null,{t:'Draw automation',off:!can,f:()=>{S.autoKey[t.id]=k;if(!S.showAuto)S.showAuto=true;emit('rows')}},reset?{t:'Reset',f:reset}:null])}
export function modsWin(){const box=h('div.mods');let sig='';const draw=()=>{const t=curTrack(),s=t?t.id+JSON.stringify((t.mods||[]).map(m=>[m.id,m.k])):'';if(s===sig)return;sig=s;if(!t){box.replaceChildren(h('p.hint','Select a track first.'));return}const L=autoList(t),M=t.mods||[];
    box.replaceChildren(h('p.hint',M.length?'On '+t.name+'. Each one swings around the place where its knob stands.':'Nothing moves on '+t.name+' yet. Choose a knob below, or right-click any knob in Smart Controls.'),...M.map(m0=>{const m=()=>curTrack()?.mods?.find(x=>x.id===m0.id)||m0;return h('div.modr',h('b',autoParam(t,m0.k)?.n||'A knob that is gone'),h('button.mini',{title:'Stop moving',onclick:()=>edit('Stop moving knob',()=>{t.mods=t.mods.filter(x=>x.id!==m0.id)})},'×'),select(SHAPES,()=>m().shape,v=>edit('Shape',()=>m().shape=v)),knob({label:'One round',vals:SPEEDS,def:4,get:()=>m().beats,set:v=>m().beats=v,fmt:say}),knob({label:'How far',min:0,max:.5,def:.2,get:()=>m().depth,set:v=>m().depth=v,fmt:v=>Math.round(v*200)+'%'}),knob({label:'Starts at',min:0,max:1,def:0,get:()=>m().ph||0,set:v=>m().ph=v,fmt:v=>Math.round(v*360)+'°'}))}),
      h('label','Add a knob',select([['','Choose…'],...L.filter(a=>!moving(t,a.k)).map(a=>[a.k,a.n])],()=>'',v=>v&&addMod(v))))};
  const un=[on('change',draw),on('sel',draw)];win('mods','Moving knobs',()=>{draw();return box},{class:'wmods',onclose:()=>un.forEach(f=>f())})}
