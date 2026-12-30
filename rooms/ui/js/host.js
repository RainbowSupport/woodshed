// File access: the desktop shell provides window.host; a plain browser falls back to pickers and downloads.
import {h} from './util.js';
const w=window.host;
export const desktop=!!w;
export async function openFiles(exts,multi=false,label){if(w)return w.open(exts,multi,label);return new Promise(res=>{const i=h('input',{type:'file',accept:exts.map(e=>'.'+e).join(),multiple:multi,onchange:async()=>res(await Promise.all([...i.files].map(async f=>({name:f.name,path:null,data:await f.arrayBuffer()}))))});i.addEventListener('cancel',()=>res([]));i.click()})}
export async function saveFile(name,data,ext,label,path){if(w)return w.save({name,ext,label,path},data);const a=h('a',{download:name,href:URL.createObjectURL(new Blob([data]))});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000);return name}
export const readPath=p=>w?.read(p);
export const autosave=d=>w?w.autosave(d):Promise.resolve();
export const recovered=()=>w?w.recovered():Promise.resolve(null);
export const clearAutosave=()=>w?.clearAutosave();
export const onClose=f=>w?.onClose(f);export const reallyClose=()=>w?.close();export const onOpenPath=f=>w?.onOpenPath(f);
export const reveal=p=>w?.reveal(p);
/** Picks a folder and returns {name, files:[{path, data()}]}, or null. */
export async function openFolder(){if(w){const r=await w.openFolder();return r&&{name:r.name,files:r.files.map(f=>({path:r.name+'/'+f,data:()=>w.readFolder(r.id,f)}))}}
  return new Promise(res=>{const i=h('input',{type:'file',webkitdirectory:true,onchange:()=>{const L=[...i.files];res(L.length?{name:L[0].webkitRelativePath.split('/')[0],files:L.map(f=>({path:f.webkitRelativePath,data:()=>f.arrayBuffer()}))}:null)}});i.addEventListener('cancel',()=>res(null));i.click()})}
