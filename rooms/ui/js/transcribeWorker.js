import * as ort from '../lib/ort/ort.wasm.min.mjs';import {activations,decode,tidy,mono,velocities,drums,SR} from './transcribe.js';
ort.env.wasm.wasmPaths=new URL('../lib/ort/',import.meta.url).href;ort.env.wasm.numThreads=1;let ses=null,act=null;
// {x} loads a recording; {opt} reads it with the given settings, so changing a setting does not listen again.
onmessage=async({data:d})=>{try{if(d.x){act={x:d.x,a:null}}const{kind,sens}=d.opt;let L;
  if(kind==='drums')L=drums(act.x,SR,sens);
  else{if(!act.a){ses??=await ort.InferenceSession.create(new URL('../lib/notes/notes.onnx',import.meta.url).href,{executionProviders:['wasm']});const[i]=ses.inputNames;
      // Outputs: :1 is the held notes, :2 the note starts.
      const N=ses.outputNames.find(n=>n.endsWith(':1')),O=ses.outputNames.find(n=>n.endsWith(':2'));act.a=await activations(act.x,async w=>{const r=await ses.run({[i]:new ort.Tensor('float32',w.slice(),[1,w.length,1])},[N,O]);return{note:r[N].data,onset:r[O].data}},v=>postMessage({progress:v}))}
    L=tidy(decode(act.a,{sens}));if(kind==='melody')L=mono(L);L=velocities(act.x,SR,L)}
  postMessage({notes:L})}catch(e){postMessage({error:e.message||String(e)})}};
