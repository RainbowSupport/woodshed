// Captured amps and pedals (.nam files) and recorded speaker cabinets (.wav). The files are the user's own; a song keeps a copy of the ones it uses.
/** Capture files by id: {name, text}. */
export const caps=new Map();
/** What the sound code needs of a file, by id. The direct path runs elsewhere and is handed these. */
const given=new Map();export const give=(id,d)=>given.set(id,d);
/** Set by the engine: finds a recording in the song. */
export const link={asset:null};
export const packCap=f=>f.type==='nam'&&f.cap?{cap:{sid:f.cap.sid}}:f.type==='ir'&&f.ir?{ir:{asset:f.ir.asset}}:{};
/** Files a list of effects points at, as [id, data]. */
export const filesOf=fx=>fx.flatMap(f=>f.cap?[[f.cap.sid,model(f.cap.sid)]]:f.ir?[[f.ir.asset,cabinetOf(f.ir.asset)]]:[]).filter(x=>x[1]);
const irs=new WeakMap();
/** A recorded cabinet or room as {sr, ch}, evened out in level, at most four seconds of it. */
export function cabinetOf(id){if(given.has(id))return given.get(id);const b=link.asset?.(id)?.buffer;if(!b)return null;let d=irs.get(b);if(!d){const L=Math.min(b.length,Math.round(b.sampleRate*4)),ch=[...Array(Math.min(2,b.numberOfChannels))].map((_,i)=>b.getChannelData(i).slice(0,L));let e=0;for(const c of ch)for(const v of c)e+=v*v;const g=.9/Math.sqrt(e/ch.length||1);for(const c of ch)for(let i=0;i<L;i++)c[i]*=g;irs.set(b,d={sr:b.sampleRate,ch})}return d}
/** The file at another sample rate. */
export function atRate(d,sr){if(d.sr===sr)return d.ch;const k=d.sr/sr,n=Math.floor(d.ch[0].length/k),w=Math.min(1,1/k);return d.ch.map(c=>{const o=new Float32Array(n);for(let i=0;i<n;i++){const x=i*k,a=Math.floor(x);let s=0;for(let j=a-15;j<=a+16;j++){const t=x-j,q=Math.PI*t*w,h=.5+.5*Math.cos(Math.PI*t/17);s+=(c[j]||0)*(Math.abs(q)<1e-9?1:Math.sin(q)/q)*h}o[i]=s*w*k}return o})}
const parsed=new Map();
const NEW='This is a newer kind of capture that Woodshed can’t play yet. Look for another version of the same amp.';
/** A .nam file as the flat numbers the sound code reads: {kind, rate, gain, dims, w}. Throws a plain message when the kind is not known. */
export function readNam(text){let j;try{j=typeof text==='string'?JSON.parse(text):text}catch{throw Error('This is not an amp capture.')}const c=j.config;
  // Newer files hold the same amp in several sizes, smallest first. The largest sounds best.
  if(j.architecture==='SlimmableContainer'&&c?.submodels?.length){const m=c.submodels.at(-1).model;return readNam({sample_rate:j.sample_rate,...m,metadata:{...j.metadata,...m.metadata}})}
  if(!j.architecture||!c||!Array.isArray(j.weights))throw Error('This is not an amp capture.');const w=Float32Array.from(j.weights),loud=j.metadata?.loudness,out={rate:+j.sample_rate||48000,gain:typeof loud==='number'?Math.min(8,Math.max(.05,10**((-18-loud)/20))):1,w,name:String(j.metadata?.name||'')};
  const act=a=>{const n=typeof a==='string'?a:a?.type||a?.name,k={Tanh:0,ReLU:1,Hardtanh:2,Sigmoid:3,LeakyReLU:4}[n];if(k==null||k===4&&a.negative_slope!=null&&Math.abs(a.negative_slope-.01)>1e-6)throw Error(NEW);return k},one=L=>{if(Array.isArray(L)){const s=new Set(L.map(x=>JSON.stringify(x)));if(s.size>1)throw Error(NEW);return L[0]}return L};
  if(j.architecture==='WaveNet'){if(c.head||c.condition_dsp)throw Error(NEW);const d=[c.layers.length];for(const L of c.layers){for(const[k,v]of Object.entries(L))if((/film$/.test(k)||k==='head1x1')&&v&&v.active!==false||/^groups/.test(k)&&v>1||k==='layer1x1'&&v?.active===false)throw Error(NEW);
        const n=L.dilations.length,ks=L.kernel_sizes||new Array(n).fill(L.kernel_size),g=L.gating_mode?one(L.gating_mode):L.gated?'gated':'none',H=L.head||{out_channels:L.head_size,kernel_size:1,bias:L.head_bias};if(L.bottleneck&&L.bottleneck!==L.channels||!['none','gated'].includes(g)||g==='gated'&&L.secondary_activation&&![null,'Sigmoid'].includes(one(L.secondary_activation)?.type??one(L.secondary_activation)))throw Error(NEW);
        d.push(L.input_size,L.condition_size,H.out_channels,L.channels,act(one(L.activation)),g==='gated'?1:0,H.kernel_size||1,H.bias?1:0,n,...L.dilations.flatMap((x,i)=>[ks[i],x]))}return{...out,kind:1,dims:Int32Array.from(d)}}
  if(j.architecture==='LSTM')return{...out,kind:2,dims:Int32Array.from([c.num_layers,c.input_size,c.hidden_size])};throw Error(NEW)}
/** The parsed form of a stored capture, or null when the song has lost it. */
export function model(sid){if(given.has(sid))return given.get(sid);if(!parsed.has(sid)){const c=caps.get(sid);if(!c)return null;try{parsed.set(sid,readNam(c.text))}catch{return null}}return parsed.get(sid)}
