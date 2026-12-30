import {stretch} from './stretch.js';
onmessage=e=>{const{id,ch,sr,map}=e.data;const r=stretch(ch,sr,map);postMessage({id,ch:r},r.map(a=>a.buffer))};
