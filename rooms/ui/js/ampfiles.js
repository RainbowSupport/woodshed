// The user's own amp captures (.nam) and cabinet recordings (.wav): loading them, and a list of the ones used before, kept on this computer.
import {assets,edit} from './model.js';
import {E,refreshLive} from './engine.js';
import {caps,readNam} from './captures.js';
import {openFiles} from './host.js';
import {uid,emit} from './util.js';
import {menu,toast} from './ui.js';
const mine=new Map(); // id -> {id,kind,name,data}
const db=new Promise(ok=>{try{const q=indexedDB.open('woodshed-amps',1);q.onupgradeneeded=()=>q.result.createObjectStore('files',{keyPath:'id'});q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)}catch{ok(null)}});
const store=async(w,f)=>{const d=await db;if(!d)return null;return new Promise((ok,no)=>{const t=d.transaction('files',w?'readwrite':'readonly'),r=f(t.objectStore('files'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})};
const put=async x=>{if(x.kind==='nam')caps.set(x.id,{name:x.name,text:x.data});else if(!assets.has(x.id))assets.set(x.id,{id:x.id,name:x.name,buffer:await E.ctx.decodeAudioData(x.data.slice(0))})};
export async function initAmpFiles(){try{for(const x of await store(false,s=>s.getAll())||[]){try{await put(x);mine.set(x.id,x)}catch(e){console.warn(e)}}if(mine.size)emit('change')}catch(e){console.warn(e)}}
export const fileOf=f=>f.type==='nam'?f.cap?.name:f.ir?.name;
/** Reads files into the list. Returns the ones that worked. */
export async function addFiles(L,kind){const out=[];for(const{name,data}of L){const n=name.replace(/\.(nam|wav|json|aiff?|flac)$/i,'');try{let d=data;if(kind==='nam'){d=new TextDecoder().decode(data);readNam(d)}else if(data.byteLength>4e7)throw Error('This recording is too long for a cabinet.');const same=[...mine.values()].find(x=>x.kind===kind&&x.name===n&&(kind==='nam'?x.data===d:x.data.byteLength===d.byteLength)),x=same||{id:uid(kind==='nam'?'c':'a'),kind,name:n,data:kind==='nam'?d:d.slice(0)};await put(x);mine.set(x.id,x);store(true,s=>s.put(x)).catch(()=>{});out.push(x)}catch(e){toast(n+': '+(kind==='nam'?e.message:'this sound file could not be read.'))}}return out}
const use=(get,x)=>edit(x.kind==='nam'?'Amp capture':'Cabinet file',()=>{const f=get();if(x.kind==='nam')f.cap={sid:x.id,name:x.name};else f.ir={asset:x.id,name:x.name}});
export async function load(get){const kind=get().type,L=await openFiles(kind==='nam'?['nam']:['wav','aif','aiff','flac'],true,kind==='nam'?'Amp captures':'Cabinet recordings');if(!L?.length)return;const F=await addFiles(await Promise.all(L.map(async f=>({name:f.name,data:await bytes(f)}))),kind);if(F.length){use(get,F[0]);if(F.length>1)toast(F.length+' files added to the list.')}}
const bytes=async f=>{const d=typeof f.data==='function'?await f.data():f.data;return d instanceof ArrayBuffer?d:d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength)};
export function fileMenu(e,get){const f=get(),kind=f.type,L=[...mine.values()].filter(x=>x.kind===kind).sort((a,b)=>a.name.localeCompare(b.name)),on=f.cap?.sid||f.ir?.asset;menu(e.clientX,e.clientY,[{t:'Load a file…',f:()=>load(get)},L.length?'-':null,...L.slice(0,40).map(x=>({t:x.name,on:x.id===on,f:()=>use(get,x)})),L.length?'-':null,L.length?{t:'Take off this list',sub:L.slice(0,40).map(x=>({t:x.name,f:()=>{mine.delete(x.id);store(true,s=>s.delete(x.id)).catch(()=>{})}}))}:null,{t:kind==='nam'?'Players share free .nam files at tone3000.com':'Any .wav recording of a speaker (an “IR”) works',head:true}])}
