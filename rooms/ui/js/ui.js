import {h,drag,clamp,on,emit} from './util.js';
import {commit,touch,curTrack} from './model.js';
import {I} from './icons.js';
export const icon=(n,c='')=>h('span.ic',{html:I[n]||'',class:c});
export const btn=(o,...k)=>h('button.btn',{type:'button',tabIndex:-1,title:o.title||'',class:(o.class||'')+(o.on?' on':''),onclick:e=>{e.currentTarget.blur();o.click(e)}},o.icon?icon(o.icon):null,...k);
/* Controls refresh themselves on 'change' while attached to the page. */
const live=new Set();export const bind=(el,f)=>{live.add([el,f]);f();return el};
let n=0;on('change',()=>{const sweep=++n%30===0;for(const x of live){if(x[0].isConnected)x[1]();else if(sweep&&x[2]++)live.delete(x);else x[2]??=0}});
/** Small value popup beside a control, shown while it is being moved. */
let bub=null,bubT;
function bubble(el,text){if(!bub){bub=h('div.bubble');document.body.append(bub)}clearTimeout(bubT);bub.textContent=text;bub.classList.add('on');const r=el.getBoundingClientRect(),w=bub.offsetWidth,up=r.top-bub.offsetHeight-6;bub.style.left=clamp(r.left+r.width/2-w/2,4,innerWidth-w-4)+'px';bub.style.top=(up>4?up:r.bottom+6)+'px'}
const unbubble=(ms=500)=>{clearTimeout(bubT);bubT=setTimeout(()=>bub?.classList.remove('on'),ms)};
/** Where a double-click takes a control: a value, or a function that knows it at that moment. */
const rest=o=>typeof o.def==='function'?o.def():o.def;
/** A plain slider in a window. Double-click puts it back to def. */
export const range=(o,def)=>h('input',{type:'range',title:'Double-click to reset.',...o,ondblclick:e=>{const i=e.target;i.value=def;i.dispatchEvent(new Event('input'));i.dispatchEvent(new Event('change'))}});
/** Rotary control. o:{label,min,max,def,fmt,get,set,log,steps,vals,size,commit,pop} pop: show the value in a popup while moving. */
export function knob(o){
  const R=18,vals=o.vals,log=o.log??(o.min>0&&o.max/o.min>=40),toN=v=>vals?vals.reduce((b,x,i)=>Math.abs(x-v)<Math.abs(vals[b]-v)?i:b,0)/(vals.length-1):log?Math.log(v/o.min)/Math.log(o.max/o.min):(v-o.min)/(o.max-o.min),toV=q=>{q=clamp(q,0,1);if(vals)return vals[Math.round(q*(vals.length-1))];let v=log?o.min*(o.max/o.min)**q:o.min+(o.max-o.min)*q;if(o.int)v=Math.round(v);return v};
  const arc=(a,b)=>{const p=t=>{const r=(t*270-225)*Math.PI/180;return[22+R*Math.cos(r),22+R*Math.sin(r)]};const[x,y]=p(a),[X,Y]=p(b);return`M${x} ${y}A${R} ${R} 0 ${(b-a)*270>180?1:0} 1 ${X} ${Y}`};
  const zero=o.min<0&&!log?toN(0):0;const el=h('div.knob',{title:o.title||'Drag up or down. Double-click to reset.',class:o.class||''});const val=h('div.kv'),dial=h('div.kd',{html:`<svg viewBox="0 0 44 44"><path class="ka" d="${arc(0,1)}"/><path class="kb"/><circle class="kc" cx="22" cy="22" r="12.500"/><line class="kl" x1="22" y1="12" x2="22" y2="17"/></svg>`});
  el.append(dial,h('div.kn',o.label),val);const b=dial.querySelector('.kb'),l=dial.querySelector('.kl');
  const show=()=>{const v=o.get(),q=clamp(toN(v),0,1);const a=Math.min(q,zero),z=Math.max(q,zero);b.setAttribute('d',z-a>.002?arc(a,z):'');l.setAttribute('transform',`rotate(${q*270-135} 22 22)`);val.textContent=o.fmt?o.fmt(v):v.toFixed(2);el.classList.toggle('off',!!o.off?.());if(o.mod)el.classList.toggle('mov',!!curTrack()?.mods?.some(m=>m.k===o.mod))};
  const pop=()=>o.pop&&bubble(dial,o.fmt(o.get())),put=(v,done)=>{o.set(v);touch();pop();if(done){commit(o.label);unbubble(900)}};
  dial.onpointerdown=e=>{if(e.button)return;e.preventDefault();const q0=toN(o.get());document.body.classList.add('knobbing');pop();drag(e,(dx,dy,ev)=>put(toV(q0+(dx-dy)/(ev.shiftKey?900:170))),(ev,m)=>{document.body.classList.remove('knobbing');unbubble();if(m)commit(o.label)})};
  el.ondblclick=e=>{e.stopPropagation();const d=rest(o);if(d!=null)put(d,true)};let wt;if(o.mod){el.oncontextmenu=e=>emit('knobMenu',{e,k:o.mod,reset:()=>{const d=rest(o);if(d!=null)put(d,true)}});el.dataset.k=o.mod}dial.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const s=vals?1/(vals.length-1):o.int?1/(o.max-o.min):.02;put(toV(toN(o.get())-Math.sign(e.deltaY)*s));clearTimeout(wt);unbubble(900);wt=setTimeout(()=>commit(o.label),400)},{passive:false});
  return bind(el,show)}
export function slider(o){const f=h('div.sf'),t=h('div.st'),el=h('div.slider',{class:o.class||'',title:o.title||''},f,t);const toN=v=>o.pos?o.pos(v):(v-o.min)/(o.max-o.min),toV=q=>o.inv?o.inv(clamp(q,0,1)):o.min+(o.max-o.min)*clamp(q,0,1);
  const show=()=>{const q=clamp(toN(o.get()),0,1)*100;f.style.width=q+'%';t.style.left=q+'%';if(o.tip)el.title=o.tip(o.get())},pop=()=>o.pop&&bubble(t,o.pop(o.get()));
  el.onpointerdown=e=>{if(e.button)return;e.preventDefault();e.stopPropagation();const r=el.getBoundingClientRect(),go=x=>{o.set(toV((x-r.left-7)/(r.width-14)));o.live?o.live():touch();show()};if(e.target!==t)go(e.clientX);pop();const x0=toN(o.get());drag(e,(dx,dy,ev)=>{if(ev.shiftKey){o.set(toV(x0+dx/r.width/6));o.live?o.live():touch();show()}else go(ev.clientX);pop()},()=>{unbubble();o.done?o.done():commit(o.label||'Adjust')})};
  el.ondblclick=e=>{e.stopPropagation();const d=rest(o);if(d!=null){o.set(d);o.live?o.live():touch();show();o.done?o.done():commit(o.label||'Reset')}};return bind(el,show)}
/** Fader law: position 0..1 to dB, unity at 0.75. */
export const fpos=d=>d<=-60?0:d<=0?.75*(1+d/60)**1.8:.75+d/6*.25,finv=q=>q<=0?-60:q<=.75?60*((q/.75)**(1/1.8)-1):(q-.75)/.25*6;
export const fmtDb=v=>v<=-60?'-∞ dB':(v>0?'+':'')+v.toFixed(1)+' dB';
export function select(opts,get,set,o={}){const s=h('select.sel',{tabIndex:-1,title:o.title||'',onchange:e=>{set(e.target.value);e.target.blur()}});const fill=()=>{const L=typeof opts==='function'?opts():opts;const j=JSON.stringify(L);if(j!==s._j){s._j=j;s.replaceChildren(...L.map(([v,t])=>h('option',{value:v},t)))}s.value=String(get())};return bind(s,fill)}
export function toggle(label,get,set,o={}){const b=h('button.tog',{type:'button',tabIndex:-1,title:o.title||'',onclick:e=>{e.currentTarget.blur();set(!get());o.quiet?emit('change'):commit(label)}},label);return bind(b,()=>b.classList.toggle('on',!!get()))}
/* ---- menus, dialogs, toasts ---- */
let openM=null;export function closeMenu(){openM?.remove();openM=null;document.querySelectorAll('.mbar .on').forEach(x=>x.classList.remove('on'))}
export function menu(x,y,items){closeMenu();const m=h('div.menu',{onpointerdown:e=>e.stopPropagation(),oncontextmenu:e=>e.preventDefault()});const build=(m,items)=>{for(const i of items){if(!i)continue;if(i==='-'){m.append(h('hr'));continue}const e=h('div.mi',{class:(i.off?'dis ':'')+(i.head?'mh':'')},h('span.mc',i.on?'✓':''),h('span.mt',i.t),i.k?h('span.mk',i.k):null,i.sub?h('span.mk','▸'):null);
      if(i.sub){const s=h('div.menu.sub',{class:i.sub.length>16?'dense':''});build(s,i.sub);e.append(s);e.onpointerenter=()=>{const r=e.getBoundingClientRect(),w=s.offsetWidth,hh=s.offsetHeight;s.style.left=(r.right+w>innerWidth||m.classList.contains('cols')&&e.offsetLeft<m.offsetWidth/3&&r.left>w?-w:r.width)+'px';s.style.top=Math.min(-4,innerHeight-r.top-hh-6)+'px'}}else if(!i.off&&!i.head)e.onclick=ev=>{ev.stopPropagation();closeMenu();i.f?.()};m.append(e)}};
  build(m,items);document.body.append(m);/* Two columns only when one does not fit the window. */if(m.offsetHeight>innerHeight-8)m.classList.add('cols');const r=m.getBoundingClientRect();m.style.left=Math.max(4,Math.min(x,innerWidth-r.width-6))+'px';m.style.top=Math.max(4,Math.min(y,innerHeight-r.height-6))+'px';openM=m;return m}
addEventListener('pointerdown',e=>{if(openM&&!openM.contains(e.target)&&!e.target.closest?.('.mbar'))closeMenu()},true);addEventListener('blur',closeMenu);
export function modal(title,body,buttons=[],o={}){const close=()=>{d.remove();o.onclose?.()};const d=h('div.scrim',{onpointerdown:e=>{if(e.target===d&&!o.sticky)close()},onkeydown:e=>{e.stopPropagation();if(e.key==='Escape'&&!o.sticky)close();if(e.key==='Enter'&&e.target.tagName!=='TEXTAREA'&&e.target.tagName!=='BUTTON')d.querySelector('.primary')?.click()}},h('div.modal',{class:o.class||'',role:'dialog',ariaLabel:title},h('h2',title),body,buttons.length?h('div.mbtns',buttons.map(b=>h('button.pb',{class:b.primary?'primary':b.danger?'danger':'',onclick:async()=>{if(await b.f?.()!==false)close()}},b.t))):null));document.body.append(d);(d.querySelector('input,.primary')||d.querySelector('button'))?.focus();d.close=close;return d}
export function toast(t,ms=5000){const e=h('div.toast',{role:'status'},t);let w=document.querySelector('.toasts');if(w&&[...w.children].some(x=>x.textContent===t&&!x.classList.contains('bye')))return;if(!w)document.body.append(w=h('div.toasts'));w.append(e);setTimeout(()=>{e.classList.add('bye');setTimeout(()=>e.remove(),300)},ms)}on('toast',toast);
export function prompt(title,val,cb){const i=h('input.txt',{value:val,onfocus:e=>e.target.select()});modal(title,i,[{t:'Cancel'},{t:'OK',primary:true,f:()=>{cb(i.value.trim())}}])}
/** Canvas that tracks its element size at device resolution. */
export function canvas(parent,draw,cls=''){const c=h('canvas',{class:cls}),x=c.getContext('2d');parent.append(c);let w=0,hh=0,q=false;const o={c,x,get w(){return w},get h(){return hh},redraw(){if(!q){q=true;requestAnimationFrame(()=>{q=false;go()})}}};const go=()=>{if(!w||!hh)return;const d=devicePixelRatio||1;x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,hh);draw(x,w,hh)};
  new ResizeObserver(()=>{const r=parent.getBoundingClientRect(),d=devicePixelRatio||1;w=r.width;hh=r.height;c.width=Math.round(w*d);c.height=Math.round(hh*d);c.style.width=w+'px';c.style.height=hh+'px';go()}).observe(parent);return o}
export function rr(x,a,b,w,h,r){x.beginPath();x.roundRect(a,b,Math.max(0,w),h,Math.min(r,Math.max(0,w/2)))}
