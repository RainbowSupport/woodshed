import {S,edit,applyPatch,curTrack,commit,assets,touch,rTotal} from './model.js';
import {drop,h,on,emit,uid,NOTE} from './util.js';
import {icon,btn,select,toast} from './ui.js';
import {PATCHES,patchById} from './patches.js';
import {FX} from './effects.js';
import {LOOPS,LOOP_CATS,loopNotes} from './loops.js';
import {DRUMMERS,drumDefaults} from './drummer.js';
import {SOUNDS} from './packs.js';
import {preview,previewSound,stopPreview,E} from './engine.js';
import * as A from './actions.js';
import {showWhenReady} from './plugui.js';
import {makerWin} from './maker.js';import {dropOwn} from './ownsounds.js';
/* ---- sound library ---- */
export function mountLibrary(root){let q='',cat=null,sub='',forT=null;const search=h('input.search',{placeholder:'Search sounds',type:'search',oninput:e=>{q=e.target.value.toLowerCase().trim();draw()}}),head=h('div.libhead'),tree=h('div.cats',{role:'tree'}),list=h('div.plist');root.append(h('div.ptitle','Library'),head,search,h('div.libcols',tree,list));
  const own=JSON.parse(localStorage.getItem('ws-patches')||'[]');const kinds=t=>t.type==='audio'?p=>p.type==='audio':t.type==='drummer'?p=>p.cat==='Drum Kit':p=>p.type!=='audio';
  const MINE='My Sounds',go=(c,s='')=>{cat=c;sub=s;q=search.value='';draw()};
  const sound=(p,t)=>h('div.pi',{class:p.id===t.patch?'on':'','data-id':p.id,onclick:()=>{edit('Change sound',()=>applyPatch(t,p.id));if(p.inst?.e==='vst')showWhenReady('i'+t.id,p.name)}},p.name);
  /** Instruments on the left; the open one shows its types underneath. */
  function branches(P){const C=new Map();for(const p of P){if(!C.has(p.cat))C.set(p.cat,new Set());if(p.sub)C.get(p.cat).add(p.sub)}C.set(MINE,new Set());
    if(!C.has(cat)){cat=C.keys().next().value;sub=''}if(sub&&!C.get(cat).has(sub))sub='';
    tree.replaceChildren(...[...C].flatMap(([c,subs])=>{const open=c===cat&&!q;return[h('div.cat',{class:open?(sub?'open':'open on'):'',role:'treeitem','aria-expanded':String(open),onclick:()=>open&&!sub?go(c,[...subs][0]||''):go(c)},h('span',c),subs.size?h('i.chev'):null),...(open?[...subs].map(s=>h('div.cat.sub',{class:s===sub?'on':'',role:'treeitem',onclick:()=>go(c,s)},s)):[])]}))}
  /** Adds the sounds in a file ({woodshedSounds:[{name,type,data}]}) to My Sounds. */
  async function addFile(f){try{const L=JSON.parse(await f.text()).woodshedSounds.filter(o=>o&&typeof o.name==='string'&&['audio','inst','drummer'].includes(o.type)&&Array.isArray(o.data?.fx)&&o.data.fx.every(x=>FX[x.type]));if(!L.length)throw 0;
    for(const o of L){const i=own.findIndex(x=>x.name===o.name&&x.type===o.type),n={id:uid('o'),name:o.name.slice(0,80),type:o.type,data:o.data};i<0?own.push(n):own[i]=n}save();draw();toast('Added '+L.map(o=>o.name).join(', ')+' to My Sounds.')}catch{toast('That file holds no Woodshed sounds.')}}
  on('ownsound',o=>{own.push({id:uid('o'),...o});save();draw()});
  const pick=()=>h('input',{type:'file',accept:'.woodsounds',onchange:e=>e.target.files[0]&&addFile(e.target.files[0])}).click();
  function mine(t){const L=own.filter(o=>o.type===t.type||o.type!=='audio'&&t.type==='inst');list.replaceChildren(h('button.pb.wide',{onclick:()=>{own.push({id:uid('o'),name:t.name,type:t.type,data:JSON.parse(JSON.stringify({patch:t.patch,inst:t.inst,fx:t.fx,eq:t.eq,echo:t.echo,verb:t.verb,arp:t.arp,icon:t.icon}))});save();draw()}},'Save this track’s sound'),h('button.pb.wide',{onclick:pick},'Add sounds from a file…'),t.type==='inst'?h('button.pb.wide',{onclick:makerWin},'Make an instrument…'):'',...(L.length?L.map(o=>h('div.pi',{onclick:()=>edit('Load sound',()=>{Object.assign(t,structuredClone(o.data));t.fx.forEach(f=>f.id=uid('f'));t.name=o.name})},h('span',o.name),h('button.mini',{title:'Delete saved sound',onclick:e=>{e.stopPropagation();drop(own,o);save();if(o.data.inst?.own)dropOwn(o.data.inst,own.map(x=>x.data.inst));draw()}},'×'))):[h('div.empty','Sounds you save appear here.')]))}
  function draw(){const t=curTrack();head.replaceChildren();if(!t){tree.replaceChildren();list.replaceChildren(h('div.empty','Select a track to choose its sound.'));return}
    const now=patchById(t.patch);head.append(h('div.bigic',icon(t.icon)),h('div',h('b',now?.name||t.name),h('small',now?.old?'From an earlier version':now?.sub||(t.type==='audio'?'Audio channel strip':t.type==='drummer'?'Drummer kit':'Instrument'))));
    const P=PATCHES.filter(p=>!p.old&&kinds(t)(p));if(forT!==t.id+t.type){forT=t.id+t.type;cat=now?.cat;sub=now?.sub||''}branches(P);if(cat===MINE&&!q)return mine(t);
    const words=q.split(/\s+/),V=P.filter(p=>q?words.every(w=>(p.name+' '+p.cat+' '+p.sub).toLowerCase().includes(w)):p.cat===cat&&(!sub||p.sub===sub)),o=[];let last='';for(const p of V){const s=q?p.cat+(p.sub?' · '+p.sub:''):sub?'':p.sub;if(s&&s!==last){last=s;o.push(h('div.psub',s))}o.push(sound(p,t))}
    list.replaceChildren(...(o.length?o:[h('div.empty','No sounds match.')]))}
  const save=()=>localStorage.setItem('ws-patches',JSON.stringify(own));let s='';
  const up=()=>{const t=curTrack(),k=t?t.id+t.patch+t.name+t.type:'';if(k!==s){s=k;const y=[tree.scrollTop,list.scrollTop];draw();tree.scrollTop=y[0];list.scrollTop=y[1];list.querySelector('.pi.on')?.scrollIntoView({block:'nearest'})}};on('change',up);on('sel',up);on('library',()=>{forT=null;draw()});draw()}
/* ---- loop browser ---- */
const PAGE=250;
export function mountLoops(root){let q='',cat='All',tag='',cur=null,rec=false,show=PAGE;const fav=new Set(JSON.parse(localStorage.getItem('ws-fav')||'[]'));const list=h('div.llist'),cats=h('div.chips'),tags=h('div.chips.small'),seg=h('div.segm');
  const search=h('input.search',{placeholder:'Search loops',type:'search',oninput:e=>{q=e.target.value.toLowerCase();draw()}}),foot=h('div.lfoot');root.append(h('div.ptitle','Loops'),seg,search,cats,tags,list,foot);
  const SC=[...new Set(SOUNDS.map(s=>s.cat))],isFav=l=>fav.has(l.snd?l.id:l.name);
  const start=l=>{if(cur===l.id)stopPreview();else if(l.snd)previewSound(l).catch(()=>toast('Could not play '+l.name+'.'));else preview(l.patch,loopNotes(l,S.p.key),l.len,l.id)},put=l=>{stopPreview();const at=Math.floor(E.pos/4)*4,len=l.beats||l.len||4,t=curTrack(),busy=t?.regions.some(r=>r.start<at+len-.01&&r.start+rTotal(r)>at+.01);(l.snd?A.dropSound:A.dropLoop)(l,at,busy?null:t?.id)};
  const info=l=>!l.snd?l.tags.join(', ')+' · '+l.len/4+(l.len>4?' bars':' bar')+(l.drum?'':' · '+(l.mode==='minor'?'minor':'major')):[l.tags.join(', '),l.bpm?l.bpm+' BPM':l.dur<10?l.dur.toFixed(1)+' s':Math.round(l.dur)+' s',l.key!=null?NOTE[l.key]+(l.mode?' '+l.mode:''):''].filter(Boolean).join(' · ');
  const row=l=>h('div.li',{draggable:true,class:cur===l.id?'on':'','data-id':l.id,ondragstart:e=>{window.dragLoop=l;e.dataTransfer.setData('text/plain',l.name);e.dataTransfer.effectAllowed='copy'},ondragend:()=>window.dragLoop=null,onclick:()=>start(l),ondblclick:()=>put(l)},icon(l.snd?'wave':patchById(l.patch).icon),h('div.ln',l.name,h('small',info(l))),h('button.mini.fv',{class:isFav(l)?'on':'',title:'Favourite',onclick:e=>{e.stopPropagation();const k=l.snd?l.id:l.name;fav.has(k)?fav.delete(k):fav.add(k);localStorage.setItem('ws-fav',JSON.stringify([...fav]));e.currentTarget.classList.toggle('on',fav.has(k));if(cat==='Favourites')draw()}},icon('fav')));
  function draw(more){if(more!==true)show=PAGE;const all=rec?SOUNDS:LOOPS,C=['All','Favourites',...(rec?SC:LOOP_CATS)];if(!C.includes(cat))cat='All';
    const inCat=all.filter(l=>cat==='All'||cat==='Favourites'&&isFav(l)||l.cat===cat),TG=rec&&(cat==='All'||cat==='Favourites')?[]:[...new Set((rec?inCat:all).flatMap(l=>l.tags))].sort();if(!TG.includes(tag))tag='';
    seg.replaceChildren(...[['Pattern loops',false],['Recorded sounds',true]].map(([t,v])=>h('button',{class:rec===v?'on':'',onclick:()=>{rec=v;tag='';draw()}},t)));search.placeholder=rec?'Search '+SOUNDS.length+' sounds':'Search loops';
    cats.replaceChildren(...C.map(c=>h('button.chip',{class:c===cat?'on':'',onclick:()=>{cat=c;draw()}},c)));tags.replaceChildren(...TG.map(c=>h('button.chip',{class:c===tag?'on':'',onclick:()=>{tag=c===tag?'':c;draw()}},c)));
    const L=inCat.filter(l=>(!tag||l.tags.includes(tag))&&(!q||(l.name+' '+l.cat+' '+l.tags.join(' ')+(l.snd?'':patchById(l.patch).name)).toLowerCase().includes(q)));
    list.replaceChildren(...(L.length?L.slice(0,show).map(row):[h('div.empty','Nothing matches these filters.')]),...(L.length>show?[h('button.pb.wide',{onclick:()=>{show+=PAGE;draw(true)}},'Show more ('+(L.length-show)+' left)')]:[]));
    foot.textContent='Click to listen. Drag to the timeline, or double-click to add at the playhead.'+(rec?' Loops follow the song’s tempo and key.':'')}
  on('preview',id=>{cur=id;for(const e of list.querySelectorAll('.li'))e.classList.toggle('on',e.dataset.id===id)});draw()}
export function mountNotes(root){const t=h('textarea.npad',{placeholder:'Lyrics, chords, ideas. Saved with the project.',onkeydown:e=>e.stopPropagation(),oninput:()=>{S.p.notes=t.value},onchange:()=>commit('Notes')});root.append(h('div.ptitle','Notepad'),t);on('change',()=>{if(document.activeElement!==t)t.value=S.p.notes||''});t.value=S.p.notes||''}
/* ---- track effects, smart controls ---- */
