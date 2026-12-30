// Colour themes. One rule turns every colour of the ordinary look into another, for the page and for everything drawn by hand.
import {emit,h} from './util.js';
import {toast} from './ui.js';
import {win,winClose} from './win.js';
export const THEMES=[['green','Green'],['blue','Ocean blue'],['violet','Violet'],['amber','Amber'],['graphite','Graphite'],['light','Light']];
/** Themes the user made: {id,name,a:primary colour,b:secondary colour}. */
export const mine=()=>{try{return JSON.parse(localStorage.getItem('ws-themes'))||[]}catch{return[]}};const keep=L=>localStorage.setItem('ws-themes',JSON.stringify(L));
export const themeList=()=>[...THEMES,...mine().map(t=>[t.id,t.name])];
export function saveTheme(name,a,b,id){const L=mine(),old=L.find(t=>t.id===id)||L.find(t=>t.name.toLowerCase()===name.toLowerCase());if(old)Object.assign(old,{name,a,b});else L.push({id:'my'+Date.now().toString(36),name,a,b});keep(L);return(old||L.at(-1)).id}
export function dropTheme(id){keep(mine().filter(t=>t.id!==id));if(now===id)return setTheme('green')}
const five=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));let two=null;
const HUE={blue:208,violet:268,amber:36,graphite:0,light:112};let now='green',css='',el=null;const memo=new Map();
export const theme=()=>now;
const hsl=(r,g,b)=>{r/=255;g/=255;b/=255;const a=Math.max(r,g,b),i=Math.min(r,g,b),l=(a+i)/2,d=a-i;if(!d)return[0,0,l];const s=d/(1-Math.abs(2*l-1)),h=a===r?((g-b)/d+6)%6:a===g?(b-r)/d+2:(r-g)/d+4;return[h*60,s,l]};
const rgb=(h,s,l)=>{const f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1))))};return[f(0),f(8),f(4)]};
const hex=v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0');
function turn(c){let x=c.slice(1);if(x.length<5)x=[...x].map(q=>q+q).join('');const[r,g,b]=[0,2,4].map(i=>parseInt(x.slice(i,i+2),16)),a=x.slice(6);let[h,s,l]=hsl(r,g,b);const green=h>=70&&h<=150&&s>.16,plain=s<=.16||(Math.max(r,g,b)-Math.min(r,g,b))<14;
  if(two){const[ph,ps,pl]=two.a,[bh,bs,bl]=two.b;if(green){h=ph+(h-105)*.12;s=Math.min(1,s*Math.min(1.1,ps*1.25));if(two.light){if(l>.5)l=Math.min(.38,pl);else{l=Math.max(.4,l);const lum=()=>rgb((h+360)%360,s,l).reduce((v,x,i)=>v+[.2126,.7152,.0722][i]*(x/255)**2.2,0);while(l<.8&&lum()<.27)l+=.02}}else l=l>.45?Math.max(.42,Math.min(.92,l+(pl-.5)*.7)):Math.min(.42,l+(pl-.5)*.2)}
    else if(plain){h=bh;if(two.light){l=l>.5?.05+(1-l)*.5:Math.max(.3,Math.min(.98,.97-l*.95+(bl-.82)));s=l>.5?bs*.75:Math.min(bs,.12)}else if(l<.5){l=Math.min(.55,Math.max(.02,l+(Math.min(bl,.33)-.16)*(l<.1?.5:1)));s=bs*.8}else s=Math.min(.1,bs*.3)}
    else if(two.light&&l<.2)l=1-l}
  else if(now==='light'){if(plain){l=l>.5?.06+(1-l)*.55:.97-l*.95;s=Math.min(s,.06)}else if(green)l=l>.5?.34:Math.max(.42,l);else if(l<.2)l=1-l}
  else if(green){h=HUE[now]+(h-105)*.25;if(now==='graphite')s*=.08;else if(now!=='amber')l=Math.min(.95,l*1.06)}else if(plain&&now!=='graphite'&&l<.5){h=HUE[now];s=Math.min(.14,.05+s)}
  return'#'+rgb((h+360)%360,s,l).map(hex).join('')+a}
export function map(c){if(now==='green'||typeof c!=='string'||c[0]!=='#')return c;let v=memo.get(c);if(v===undefined)memo.set(c,v=turn(c));return v}
const P=CanvasRenderingContext2D.prototype;for(const k of['fillStyle','strokeStyle']){const d=Object.getOwnPropertyDescriptor(P,k);Object.defineProperty(P,k,{...d,set(v){d.set.call(this,now==='green'?v:map(v))}})}
export async function setTheme(n,save=true){const c=typeof n==='object'?n:mine().find(t=>t.id===n);if(c){n=c.id||'try';const b=hsl(...five(c.b));two={a:hsl(...five(c.a)),b,light:b[2]>.55}}else{two=null;if(!THEMES.some(t=>t[0]===n))n='green'}if(!css)css=await(await fetch('style.css')).text();now=n;memo.clear();if(!el)document.head.append(el=document.createElement('style'));
  // Values that stand on coloured things keep their colour: they are marked in the style sheet.
  el.textContent=n==='green'?'':css.replace(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b(?!\/\*k\*\/)(?=[^{}]*\})/gi,map);document.documentElement.dataset.theme=two?(two.light?'light':'mine'):n;if(save)localStorage.setItem('ws-theme',n);dispatchEvent(new Event('resize'));emit('change');emit('theme')}
export const initTheme=()=>setTheme(localStorage.getItem('ws-theme')||'green',false);

/** The window for making a theme. Every change shows at once; closing it without saving puts the old theme back. */
export function themeWin(id){const t0=mine().find(t=>t.id===(id??now)),was=now==='try'?'green':now,L={green:['#6bcf3f','#282a28'],blue:['#3f9fe0','#22282e'],violet:['#9a63e0','#28242e'],amber:['#e8a13a','#2a2620'],graphite:['#b8bcb8','#282a28'],light:['#3f9c2a','#eceeec']};let[a,b]=t0?[t0.a,t0.b]:L[was]||L.green,saved=false,tm;
  const show=()=>{clearTimeout(tm);tm=setTimeout(()=>setTheme({a,b},false),40)},pick=(n,d,get,set)=>{const c=h('input.clr',{type:'color',value:get(),title:'Open the colour picker',oninput:e=>{set(e.target.value);x.value=e.target.value;show()}}),x=h('input.txt.hexc',{value:get(),maxLength:7,spellcheck:false,ariaLabel:n+' as a code',onkeydown:e=>e.stopPropagation(),onchange:e=>{let v=e.target.value.trim();if(v[0]!=='#')v='#'+v;if(/^#[0-9a-f]{6}$/i.test(v)){v=v.toLowerCase();set(v);c.value=v;show()}x.value=get()}});return h('label.clrl',c,h('span',h('b',n),h('small',d)),x)};
  const nm=h('input.txt',{value:t0?.name||'',placeholder:'Name, such as Sunset',maxLength:24,onkeydown:e=>{e.stopPropagation();if(e.key==='Enter')save()}});
  const save=()=>{const v=nm.value.trim();if(!v){toast('Give your theme a name first.');nm.focus();return}if(THEMES.some(t=>t[1].toLowerCase()===v.toLowerCase())){toast('That name belongs to a built-in theme. Please choose another.');return}clearTimeout(tm);saved=true;setTheme(saveTheme(v,a,b,t0&&t0.name===v?t0.id:undefined));toast('“'+v+'” is in the theme list: View, then Theme.');winClose('theme')};
  win('theme',t0?'Change “'+t0.name+'”':'Custom theme',()=>h('div.thw',pick('Primary colour','Buttons, knobs and the display',()=>a,v=>a=v),pick('Secondary colour','The background and panels',()=>b,v=>b=v),h('label.nmr','Name',nm),h('div.row',h('button.pb.primary',{onclick:save},'Save theme'),t0?h('button.pb.danger',{onclick:()=>{clearTimeout(tm);saved=true;dropTheme(t0.id);winClose('theme')}},'Delete theme'):null)),{onclose:()=>{clearTimeout(tm);if(!saved)setTheme(was,false)}})}
/** The Theme menu. */
export const themeItems=()=>[...THEMES.map(([k,n])=>({t:n,on:now===k,f:()=>setTheme(k)})),...(mine().length?['-',...mine().map(t=>({t:t.name,on:now===t.id,f:()=>setTheme(t.id)}))]:[]),'-',{t:'New custom theme…',f:()=>newTheme()},mine().some(t=>t.id===now)?{t:'Change or delete this theme…',f:()=>themeWin(now)}:null];
export const newTheme=()=>themeWin('');
