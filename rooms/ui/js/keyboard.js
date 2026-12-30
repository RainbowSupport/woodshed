import {S,curTrack} from './model.js';
import {h,on,emit,drag,isBlack,noteName} from './util.js';
import {E,noteOn,noteOff,sustain,wheel} from './engine.js';
import {btn,icon} from './ui.js';
// Computer-keyboard playing: home row is white keys, the row above is black keys.
const MAP={KeyA:0,KeyW:1,KeyS:2,KeyE:3,KeyD:4,KeyF:5,KeyT:6,KeyG:7,KeyY:8,KeyH:9,KeyU:10,KeyJ:11,KeyK:12,KeyO:13,KeyL:14,KeyP:15,Semicolon:16,Quote:17};
export const KB={on:false,oct:0,vel:.8};let el=null;const held=new Map();
export function toggleKeyboard(v=!KB.on){KB.on=v;if(!v){for(const p of held.values())noteOff(p);held.clear();el?.remove();el=null}else build();emit('ui')}
function build(){el?.remove();const base=48+KB.oct*12,W=[];const keys=h('div.kbk');let wi=0;const byP={};for(let p=base-12;p<=base+29;p++){const bk=isBlack(p);const code=Object.entries(MAP).find(([,o])=>o+base+0===p)?.[0];const lab=code?{Semicolon:';',Quote:"'"}[code]||code.slice(3):'';const k=h(bk?'div.bk':'div.wk',{dataset:{p}},lab?h('span',lab):null,p%12===0?h('em',noteName(p)):null);if(bk)k.style.left=`calc(${wi} * var(--kw) - var(--kw) * .3)`;else wi++;byP[p]=k;keys.append(k)}
  const at=e=>+document.elementFromPoint(e.clientX,e.clientY)?.closest?.('[data-p]')?.dataset.p||null;keys.onpointerdown=e=>{let p=at(e);if(!p)return;const v=q=>{const r=byP[q].getBoundingClientRect();return .35+.6*Math.min(1,(e.clientY-r.top)/r.height)};noteOn(p,v(p));drag(e,(a,b,ev)=>{const q=at(ev);if(q!==p){if(p)noteOff(p);p=q;if(q)noteOn(q,.8)}},()=>p&&noteOff(p))};
  el=h('div.kbw',h('div.kbh',h('b','Musical Typing'),h('span.kbi','Z / X octave · C / V loudness · Tab sustain · 1 / 2 bend'),h('span.kbo'),btn({title:'Octave down',icon:'left',click:()=>oct(-1)}),btn({title:'Octave up',icon:'right',click:()=>oct(1)}),btn({title:'Close',icon:'x',click:()=>toggleKeyboard(false)})),keys);document.body.append(el);el._k=byP;info();el.querySelector('.kbh').onpointerdown=e=>{if(e.target.closest('button'))return;const r=el.getBoundingClientRect();drag(e,(dx,dy)=>{el.style.left=Math.max(0,Math.min(innerWidth-100,r.left+dx))+'px';el.style.top=Math.max(0,Math.min(innerHeight-40,r.top+dy))+'px';el.style.bottom='auto';el.style.transform='none'})}}
const info=()=>{if(el)el.querySelector('.kbo').textContent='Octave '+(KB.oct>0?'+':'')+KB.oct+' · Velocity '+Math.round(KB.vel*127)};
const oct=d=>{const l=el?.style.cssText;for(const p of held.values())noteOff(p);held.clear();KB.oct=Math.max(-3,Math.min(4,KB.oct+d));build();if(l)el.style.cssText=l};
on('key',(p,d)=>el?._k?.[p]?.classList.toggle('dn',d));
export function kbDown(e){if(!KB.on||e.ctrlKey||e.metaKey||e.altKey)return false;if(e.code in MAP){if(!e.repeat&&!held.has(e.code)){const p=48+KB.oct*12+MAP[e.code];held.set(e.code,p);noteOn(p,KB.vel)}return true}if(e.repeat)return['KeyZ','KeyX','KeyC','KeyV','Tab','Digit1','Digit2'].includes(e.code);
  switch(e.code){case'KeyZ':oct(-1);return true;case'KeyX':oct(1);return true;case'KeyC':KB.vel=Math.max(.1,KB.vel-.1);info();return true;case'KeyV':KB.vel=Math.min(1,KB.vel+.1);info();return true;case'Tab':sustain(true);return true;case'Digit1':wheel('bend',-1);return true;case'Digit2':wheel('bend',1);return true}return false}
export function kbUp(e){if(held.has(e.code)){noteOff(held.get(e.code));held.delete(e.code);return true}if(KB.on&&e.code==='Tab'){sustain(false);return true}if(KB.on&&(e.code==='Digit1'||e.code==='Digit2'))wheel('bend',0);return false}
addEventListener('blur',()=>{for(const p of held.values())noteOff(p);held.clear()});
/* ---- MIDI controllers ---- */
export let midiPorts=[];export async function initMidi(){if(!navigator.requestMIDIAccess)return;try{const m=await navigator.requestMIDIAccess();const hook=()=>{midiPorts=[...m.inputs.values()].filter(i=>i.state==='connected').map(i=>i.name);for(const i of m.inputs.values())i.onmidimessage=e=>msg(e,i.name);emit('midi')};m.onstatechange=hook;hook()}catch(e){console.warn('MIDI unavailable',e)}}
export const midiPlayed=new Map();
/** The track a keyboard plays: the selected one, unless that track listens to a different keyboard. */
const midiTo=port=>{const s=S.p.tracks.find(t=>t.id===S.selTrack);if(!port||!s?.midiIn||s.midiIn===port)return S.selTrack;return S.p.tracks.find(t=>t.midiIn===port)?.id};
export function msg(e,port){const tid=midiTo(port);if(!tid)return;const[s,a,b]=e.data,c=s&240;if(c===144&&b){midiPlayed.set(a,tid);noteOn(a,b/127,tid)}else if(c===128||c===144){noteOff(a,midiPlayed.get(a)||tid);midiPlayed.delete(a)}else if(c===176){if(a===64)sustain(b>63,tid);else if(a===1)wheel('mod',b/127,tid);else if(a===123)sustain(false)}else if(c===224)wheel('bend',((b<<7|a)-8192)/8192,tid)}
