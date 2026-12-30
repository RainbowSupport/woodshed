// Earlier versions of the song, kept inside the project file, with a way to hear them and to bring back single tracks.
import {S,edit,track} from './model.js';
import {E,refreshLive} from './engine.js';
import {h,uid,emit,on} from './util.js';
import {icon,toast,prompt,bind} from './ui.js';
import {win,winOpen} from './win.js';
const MAX=20;
const strip=p=>{const q=structuredClone(p);delete q.punch;return q};
/** Remembers the song as it is now. Without a name it counts as automatic: the oldest of those make room. */
export function addVersion(name){const j=JSON.stringify(strip(S.p)),last=S.vers.at(-1);if(last&&JSON.stringify(last.p)===j){if(name&&!last.name)last.name=name;emit('vers');return last}const v={id:uid('v'),name:name||'',t:Date.now(),p:JSON.parse(j)};S.vers.push(v);const auto=S.vers.filter(x=>!x.name);if(auto.length>MAX)S.vers.splice(S.vers.indexOf(auto[0]),1);emit('vers');return v}
const pick=(o,K)=>JSON.stringify(K.map(k=>o[k]));
const clean=R=>R.map(({id,...r})=>r);
/** What is different about a track: 'played', 'sound', 'levels'. */
export function trackDiff(a,b){const o=[];if(JSON.stringify(clean(a.regions))!==JSON.stringify(clean(b.regions)))o.push('what is played');if(pick(a,['patch','inst','fx','eq','arp','mods'])!==pick(b,['patch','inst','fx','eq','arp','mods']))o.push('sound');if(pick(a,['vol','pan','mute','echo','verb','auto'])!==pick(b,['vol','pan','mute','echo','verb','auto']))o.push('levels');if(a.name!==b.name)o.push('name');return o}
/** The current song with some tracks as they were: ids of tracks, or 'all'. */
const mixed=(p,v,which)=>{if(which==='all')return{...v.p,tempo:p.tempo,sig:p.sig,trans:p.trans,cycle:p.cycle,end:p.end};const T=p.tracks.map(t=>which.has(t.id)?v.p.tracks.find(x=>x.id===t.id)||t:t);for(const id of which)if(!p.tracks.some(t=>t.id===id)){const t=v.p.tracks.find(x=>x.id===id);if(t)T.push(t)}return{...p,tracks:T}};
let hear=null;// {v, which}
export function listen(v,which){hear=v?{v,which}:null;E.alt=hear?p=>mixed(p,hear.v,hear.which):null;document.body.classList.toggle('hearing',!!hear);refreshLive();emit('vers')}
export function openVersion(v){listen(null);addVersion();edit('Go back to a version',()=>{const q=structuredClone(v.p);S.p=q});S.sel.clear();S.notes.clear();if(!track(S.selTrack))S.selTrack=S.p.tracks[0]?.id||null;emit('change');emit('sel');emit('rows');toast('This is the song as it was '+when(v)+'. Undo brings back what you had.')}
export function bringTrack(v,id){const t=v.p.tracks.find(x=>x.id===id);if(!t)return;edit('Bring back '+t.name,p=>{const c=structuredClone(t),i=p.tracks.findIndex(x=>x.id===id);if(i>=0)p.tracks[i]=c;else p.tracks.splice(Math.min(p.tracks.length,v.p.tracks.indexOf(t)),0,c);S.sel.clear()});emit('sel');emit('rows');toast(t.name+' is back to how it was '+when(v)+'.')}
export function bringBoth(v,id){const t=v.p.tracks.find(x=>x.id===id);if(!t)return;edit('Add old '+t.name,p=>{const c=structuredClone(t);c.id=uid('t');c.name+=' ('+(v.name||'earlier')+')';for(const r of c.regions)r.id=uid('r');for(const f of c.fx){const o=f.id;f.id=uid('f');for(const k of Object.keys(c.auto))if(k.startsWith('fx:'+o+':')){c.auto[k.replace(o,f.id)]=c.auto[k];delete c.auto[k]}for(const m of c.mods||[])m.k=m.k.replace('fx:'+o+':','fx:'+f.id+':')}const i=p.tracks.findIndex(x=>x.id===id);p.tracks.splice(i<0?p.tracks.length:i+1,0,c)});emit('rows')}
const when=v=>{const d=new Date(v.t),n=new Date(),tm=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});return d.toDateString()===n.toDateString()?'at '+tm:'on '+d.toLocaleDateString([],{month:'short',day:'numeric'})+' at '+tm};
export const versionsOpen=()=>winOpen('versions');
export function versionsWin(){let cur=S.vers.at(-1)||null;const L=h('div.vlist'),D=h('div.vdiff');
  const draw=()=>{if(!S.vers.includes(cur))cur=S.vers.at(-1)||null;L.replaceChildren(...[...S.vers].reverse().map(v=>h('button.vi',{class:v===cur?'on':'',onclick:()=>{cur=v;draw()},ondblclick:()=>prompt('Name this version',v.name,n=>{v.name=n;S.dirty=true;emit('dirty');draw()})},h('b',v.name||'Saved '+when(v)),h('small',v.name?when(v):v.p.tracks.length+(v.p.tracks.length===1?' track':' tracks')))));
    if(!S.vers.length)L.append(h('p.hint','A version is kept each time you save. You can also keep one now.'));if(!cur){D.replaceChildren();return}const v=cur,P=S.p,ids=[...new Set([...P.tracks.map(t=>t.id),...v.p.tracks.map(t=>t.id)])];
    const all=hear?.v===v&&hear.which==='all',row=id=>{const a=P.tracks.find(t=>t.id===id),b=v.p.tracks.find(t=>t.id===id),t=a||b,d=a&&b?trackDiff(a,b):null,same=d&&!d.length,on=hear?.v===v&&hear.which!=='all'&&hear.which.has(id);
        return h('div.vr',{class:same?'same':''},icon(t.icon),h('span',h('b',t.name),h('small',!b?'New since then':!a?'Deleted since then':same?'The same':'Different: '+d.join(', '))),same||!b?null:[h('button.pb',{class:on?'on':'',title:'Hear the old track in the current song',onclick:()=>{const w=new Set(hear?.v===v&&hear.which!=='all'?hear.which:[]);w.has(id)?w.delete(id):w.add(id);listen(w.size?v:null,w)}},on?'Hearing old':'Hear old'),h('button.pb',{onclick:()=>{listen(null);bringTrack(v,id)},title:'Replace the track with how it was'},'Use old'),a?h('button.pb',{onclick:()=>bringBoth(v,id),title:'Add the old track next to the current one'},'Add both'):null])};
    const tmp=JSON.stringify([v.p.tempo,v.p.key,v.p.mode,v.p.sig])!==JSON.stringify([P.tempo,P.key,P.mode,P.sig]);
    D.replaceChildren(...[h('div.vtop',h('button.pb',{class:all?'on':'',onclick:()=>listen(all?null:v,'all')},all?'Hearing the whole version':'Hear the whole version'),h('button.pb',{onclick:()=>openVersion(v)},'Go back to it'),h('button.pb',{onclick:()=>{if(hear?.v===v)listen(null);S.vers.splice(S.vers.indexOf(v),1);S.dirty=true;emit('dirty');draw()}},'Delete')),tmp?h('p.hint','The tempo, key or time signature were different then.'):null,...ids.map(row)].filter(Boolean))};
  const un=[on('vers',draw),on('change',()=>{clearTimeout(draw.t);draw.t=setTimeout(draw,150)})];
  win('versions','Versions of this song',()=>{draw();return h('div.versw',h('div.vleft',h('button.pb.primary',{onclick:()=>prompt('Name this version','',n=>{cur=addVersion(n||'Version '+(S.vers.length+1));S.dirty=true;emit('dirty');draw()})},'Keep a version now'),L),D)},{class:'wver',onclose:()=>{un.forEach(f=>f());if(hear)listen(null)}})}
