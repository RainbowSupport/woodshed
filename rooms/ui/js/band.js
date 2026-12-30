// Opens GarageBand (10 and later) and Logic Pro projects. Apple does not document the format. The layout used here follows
// the published notes of LogicProFormatWriter (Jon Kubis, MIT) and logic2ableton (Evilander, MIT); see ABOUT in app.js.
import {S,assets,newProject,newTrack,b2s,s2b} from './model.js';
import {drumDefaults} from './drummer.js';
import {matchPatch,isDrummer} from './bandmap.js';
import {decodeAny} from './applaudio.js';
import {uid,clamp} from './util.js';
const PPQ=960,BAR1=38400,REGION0=34560,NOEND=0x3fffffff,NONE=0xffffffff;

/* ---- containers: a zip made on the Mac, or the .band folder itself ---- */
async function inflate(u){return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
export function openZip(ab){const v=new DataView(ab),n=ab.byteLength,out=[],de=new TextDecoder();let e=n-22;const lo=Math.max(0,n-65600);while(e>=lo&&v.getUint32(e,true)!==0x06054b50)e--;if(e<lo)throw Error('This zip is damaged or incomplete.');
  let o=v.getUint32(e+16,true),k=v.getUint16(e+10,true);if(o===NONE)throw Error('This zip is over 4 GB. Open the project folder instead.');
  while(k--&&o+46<=n&&v.getUint32(o,true)===0x02014b50){const m=v.getUint16(o+10,true),cs=v.getUint32(o+20,true),nl=v.getUint16(o+28,true),at=v.getUint32(o+42,true),name=de.decode(new Uint8Array(ab,o+46,nl));
    if(!name.endsWith('/'))out.push({path:name,data:async()=>{const dp=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true),u=new Uint8Array(ab,dp,cs);if(m===0)return u.slice().buffer;if(m!==8)throw Error('This zip uses a compression method Woodshed cannot read.');return(await inflate(u)).buffer}});
    o+=46+nl+v.getUint16(o+30,true)+v.getUint16(o+32,true)}
  return out}
/** Groups files by project bundle. Every group has a name and its files with paths relative to the bundle. */
export function findProjects(files){const G=new Map();for(const f of files){const p=f.path.replace(/\\/g,'/').normalize('NFC');if(/(^|\/)(__MACOSX|\.DS_Store|\._[^/]*)(\/|$)/.test(p))continue;
    const m=/^(.*?\.(?:band|logicx?))\/(.*)$/i.exec(p)||/^(.*?)\/?((?:Alternatives|Media|Resources)\/.*|projectData)$/i.exec(p);if(!m)continue;const k=m[1];if(!G.has(k))G.set(k,{name:(k.split('/').pop()||'').replace(/\.(band|logicx?)$/i,'')||'GarageBand project',files:[]});G.get(k).files.push({path:m[2],data:f.data})}
  return[...G.values()].filter(g=>g.files.some(f=>/(^|\/)projectdata$/i.test(f.path)||AUDIO.test(f.path)))}
const AUDIO=/\.(wav|aiff?|aifc|caf|m4a|mp3|aac|flac)$/i;

/* ---- property lists, binary and XML ---- */
export function plist(ab){const u=new Uint8Array(ab);if(String.fromCharCode(...u.slice(0,6))!=='bplist')return xmlPlist(new TextDecoder().decode(u));
  const v=new DataView(ab),t=ab.byteLength-32,os=v.getUint8(t+6),rs=v.getUint8(t+7),n=v.getUint32(t+12),top=v.getUint32(t+20),tab=v.getUint32(t+28),I=(o,s)=>{let x=0;for(let i=0;i<s;i++)x=x*256+v.getUint8(o+i);return x};
  const get=(i,d=0)=>{if(i>=n||d>40)return null;let o=I(tab+i*os,os);const m=v.getUint8(o),h=m>>4;let c=m&15;o++;const len=()=>{if(c===15){const s=1<<(v.getUint8(o)&15);c=I(o+1,s);o+=1+s}return c};
    switch(h){case 0:return m===9?true:m===8?false:null;case 1:return c===3?Number(v.getBigInt64(o)):I(o,1<<c);case 2:return c===2?v.getFloat32(o):v.getFloat64(o);case 3:return v.getFloat64(o);case 4:len();return ab.slice(o,o+c);case 5:len();return String.fromCharCode(...u.subarray(o,o+c));case 6:{len();let s='';for(let k=0;k<c;k++)s+=String.fromCharCode(v.getUint16(o+k*2));return s}
      case 10:case 12:len();return Array.from({length:c},(_,k)=>get(I(o+k*rs,rs),d+1));case 13:{len();const r={};for(let k=0;k<c;k++)r[get(I(o+k*rs,rs),d+1)]=get(I(o+(c+k)*rs,rs),d+1);return r}}return null};
  return get(top)}
function xmlPlist(s){const d=new DOMParser().parseFromString(s,'text/xml'),P=e=>{switch(e?.tagName){case'dict':{const r={},c=[...e.children];for(let i=0;i<c.length;i+=2)r[c[i].textContent]=P(c[i+1]);return r}case'array':return[...e.children].map(P);case'integer':case'real':return+e.textContent;case'true':return true;case'false':return false;default:return e?.textContent??null}};return P(d.documentElement.firstElementChild)||{}}

/* ---- ProjectData: a 24-byte header, then tagged records ---- */
const latin=new TextDecoder('latin1'),utf8=new TextDecoder(),utf16=new TextDecoder('utf-16le');
const text=(u,o,n)=>{const b=u.subarray(o,o+n);const z=b.indexOf(0),c=z<0?b:b.subarray(0,z),s=utf8.decode(c);return s.includes('\ufffd')?latin.decode(c):s};
export function records(ab){const v=new DataView(ab),n=ab.byteLength;if(n<60||v.getUint32(0)!==0x2347c0ab)throw Error('unrecognised project data');const L=[];let o=24,songs=0;
  while(o+36<=n){let tag='';for(let i=3;i>=0;i--)tag+=String.fromCharCode(v.getUint8(o+i));if(!/^[A-Za-z0-9 ]{4}$/.test(tag))break;const z=v.getUint32(o+28,true);if(o+36+z>n)break;
    // A second Song starts the undo history: older copies of the same project.
    if(tag==='Song'&&songs++)break;L.push({tag,o,cls:v.getUint16(o+6,true),idx:v.getUint32(o+8,true),ord:v.getUint32(o+12,true),size:z,v:new DataView(ab,o,36+z),u:new Uint8Array(ab,o,36+z)});o+=36+z}
  return L}
const U16=(r,o)=>o+2<=r.v.byteLength?r.v.getUint16(o,true):0,U32=(r,o)=>o+4<=r.v.byteLength?r.v.getUint32(o,true):0,U8=(r,o)=>o<r.u.length?r.u[o]:0,S8=(r,o)=>U8(r,o)<<24>>24;
/** Events of an event list. One 16-byte word, plus each following word whose byte 7 has its top bit set. */
function*events(r){let i=36;const n=r.u.length;while(i+16<=n&&U32(r,i+4)!==NOEND){let j=i+16;while(j+16<=n&&r.u[j+7]&128)j+=16;yield{at:i,len:j-i};i=j}}
const tick=(r,o)=>U32(r,o+4)+U16(r,o+2)/65536;

/** Everything Woodshed can use from ProjectData, in ticks and samples, free of any app state. */
export function readProjectData(ab){const R=records(ab),out={tempo:[],meter:[],markers:[],tracks:[],start:0};
  const seq=new Map(),chan=new Map(),pool=new Map(),plugs=new Map(),files=new Map(),cuts=new Map(),marks=[],names=new Map();let cur=null;
  for(const r of R){const slot=r.idx/262144;switch(r.tag){
    case'MSeq':cur=null;if(r.cls===0x17){const n=U16(r,0x34),e=0x36+n+(n&1);let q=seq.get(slot);if(!q)seq.set(slot,q={rows:[],items:[],notes:[],cc:[],bend:[]});if(!q.name){q.name=text(r.u,0x36,n);q.len=U32(r,e+0x3c);q.start=e+0xe4<=r.u.length?r.v.getInt32(e+0xe0,true):0}cur=q}break;
    case'Trak':if(cur&&U32(r,0x12)<0x7fffffff&&r.u.length>=0x4c)cur.rows.push({n:U32(r,0x12)+1,kind:U8(r,0x24),chan:U32(r,0x2c)});break;
    case'EvSq':{const b=U32(r,0x24);if(b===0x60&&!out.tempo.length){for(const e of events(r))if(U8(r,e.at)===0x60)out.tempo.push([tick(r,e.at)-BAR1,U32(r,e.at+16)/1e4]);break}
      if(b===0x30&&!out.meter.length&&r.u.length>0x74){out.meter.push([0,U8(r,0x24+12),1<<U8(r,0x24+11)]);for(let o=0x24+80;o+48<=r.u.length&&U32(r,o)===0x30;o+=48)out.meter.push([U32(r,o+4)-BAR1,U8(r,o+12),1<<U8(r,o+11)]);break}
      if(b===0x12&&!marks.length){for(const e of events(r))if(U8(r,e.at)===0x12)marks.push([U32(r,e.at+4)-BAR1,U32(r,e.at+16)]);break}
      if(r.cls!==0x17)break;let q=seq.get(slot);if(!q)seq.set(slot,q={name:'',rows:[],items:[],notes:[],cc:[],bend:[]});for(const e of events(r)){const a=e.at,s=U8(r,a);
        if((s===0x24||s===0x20)&&U8(r,a+1)===0&&e.len>=0x50)q.items.push({audio:s===0x24,t:tick(r,a)-REGION0,flags:U32(r,a+12),chan:U32(r,a+16),row:U16(r,a+20),loop:U32(r,a+28),child:U32(r,a+32),k:U32(r,a+40),file:U32(r,a+44)/4,tenth:(U8(r,a+48)&31)<<27>>27,fine:S8(r,a+50),gain:S8(r,a+52),semi:S8(r,a+53),xf:U8(r,a+67),fo:U32(r,a+72)&0xffffff,fi:U32(r,a+76)&0xffffff});
        else if((s&0xf0)===0x90&&e.len>=32){const p=U8(r,a+12),vel=U8(r,a+11);if(p<128)q.notes.push({t:tick(r,a)-BAR1,p,v:vel&127||1,l:U32(r,a+28)+U16(r,a+26)/65536,mute:!!(U8(r,a+15)&16)})}
        else if((s&0xf0)===0xb0)q.cc.push({t:tick(r,a)-BAR1,n:U8(r,a+12),v:U8(r,a+11)});
        else if((s&0xf0)===0xe0)q.bend.push({t:tick(r,a)-BAR1,lsb:U8(r,a+12),msb:U8(r,a+11)})}break}
    case'TxSq':{const s=latin.decode(r.u),i=s.indexOf('{\\rtf');if(i>=0)names.set(U16(r,10),rtf(s.slice(i)));break}
    case'AuFl':if(!files.has(slot)){const n=U16(r,0x2c);let d=-1;for(let i=0x2e+2*n;i<r.u.length-0x1c&&d<0;i++){const t=U32(r,i);if(t===0x57415645||t===0x63616666||t===0x41494646||t===0x4d344120)d=i}files.set(slot,{name:utf16.decode(r.u.subarray(0x2e,0x2e+2*n)).replace(/\0.*$/,''),sr:d>0?U32(r,d+20):0,frames:d>0?U32(r,d+12):0})}break;
    case'AuRg':{const n=U16(r,0x6e);cuts.set(slot+':'+(r.ord>>>16),{off:U32(r,0x2a),len:U32(r,0x3a),name:text(r.u,0x70,n)});break}
    case'Envi':if(U8(r,117)===0x11){const n=U16(r,194);if(n&&n<128)chan.set(r.idx>>>16,{name:text(r.u,196,n),strip:U16(r,196+n+(n&1))-1})}break;
    case'AuCO':if(r.size>=124&&U16(r,0x2e)===0x1235){const k=U16(r,40),n=U16(r,42),own=U32(r,8);if(!pool.has(own))pool.set(own,new Map());const m=pool.get(own),f=U8(r,121),q=r.v.byteLength>=156?U32(r,152)/0x1000000:0;if(!m.has(k*65536+n))m.set(k*65536+n,{kind:k,n,id:r.ord>>>16,fader:Math.floor(q)===f?q:f,pan:U8(r,125),mute:!!(U8(r,126)&1),solo:!!(U8(r,124)&1)})}break;
    case'AuCU':{const k=U16(r,40);if(k!==1&&k!==2)break;const s=latin.decode(r.u.subarray(0x32,0x32+300)),g=s.indexOf('GAME'),id=r.ord>>>16;if(!plugs.has(id))plugs.set(id,[]);const pre=s.split('\0')[0].replace(/\.(pst|def|patch|cst)$/i,'');const w=(g>0?s.slice(0,g):s).slice(pre.length).match(/[A-Za-z][A-Za-z0-9 .&'()+-]{2,40}/g)||[];plugs.get(id).push({slot:U16(r,0x12),name:(w.at(-1)||'').trim(),preset:/^[#.]?default/i.test(pre)?'':pre});break}}}
  // Channel numbers count through the strip types in order.
  const main=[...pool.values()].sort((a,b)=>b.size-a.size)[0]||new Map(),top={},first={};for(const s of main.values())top[s.kind]=Math.max(top[s.kind]||0,s.n+1);let acc=0;for(const k of Object.keys(top).map(Number).sort((a,b)=>a-b)){first[k]=acc;acc+=top[k]}
  const strips=new Map();for(const s of main.values())strips.set(first[s.kind]+s.n,s);const master=[...main.values()].find(s=>s.kind===0x4c&&s.n===0);
  const strip=c=>strips.get(chan.get(c)?.strip);
  const arr=seq.get(1);if(!arr)throw Error('no arrangement in project data');out.start=arr.start||0;if(Math.abs(out.start)>3840000)out.start=0;
  out.markers=marks.map(([t,l])=>[t,names.get(l&0xffff)||'']);out.master=master||null;
  const T=new Map();for(const r of arr.rows){if(r.kind!==1||!r.chan)continue;const s=strip(r.chan);T.set(r.n,{row:r.n,chan:r.chan,name:chan.get(r.chan)?.name||'',strip:s||null,plugins:s?plugs.get(s.id)||[]:[],audio:[],midi:[]})}
  const byChan=new Map();for(const t of T.values())if(!byChan.has(t.chan))byChan.set(t.chan,t);
  const midi=(q,it,t,limit)=>{const len=Math.min(q.len||Infinity,limit??Infinity);return{t,len,name:q.name,mute:!!(it.flags&1),loop:it.flags&0x200?(it.loop===NOEND?-1:it.loop):0,semi:it.semi,vel:it.gain,notes:q.notes.filter(n=>!n.mute&&n.t>=0&&n.t<len),cc:q.cc,bend:q.bend}};
  const audio=(it,t,limit)=>{const c=cuts.get(it.file+':'+it.k)||{},f=files.get(it.file)||{};return{t,file:f.name||'',sr:f.sr||44100,off:c.off||0,frames:c.len||f.frames||0,limit,name:c.name||(f.name||'').replace(/\.[^.]+$/,''),mute:!!(it.flags&1),loop:it.flags&0x200?(it.loop===NOEND?-1:it.loop):0,gain:it.gain+it.tenth/10,semi:it.semi,fine:it.fine,fi:it.fi,fo:it.xf>=4&&it.xf<=6?0:it.fo}};
  const place=(tr,it,base,mute,seen)=>{const t=base+it.t;if(mute)it={...it,flags:it.flags|1};if(it.audio){tr?.audio.push(audio(it,t));return}const id=it.child/4,q=it.child===NONE?null:seq.get(id);if(!q||q.name.startsWith('*Automation')||seen.has(id))return;
    if(!q.rows.length){tr?.midi.push(midi(q,it,t));return}
    const next=new Set(seen).add(id),mu=!!(it.flags&1);
    if(q.rows.some(r=>r.kind===6)||q.rows.every(r=>r.chan===it.chan)){ // take folder: only the chosen take or comp plays
      if(!tr)return;const comp=new Set(q.rows.filter(r=>r.kind===6).map(r=>r.n)),on=q.items.filter(x=>!(x.flags&16)),use=on.some(x=>comp.has(x.row))?on.filter(x=>comp.has(x.row)):on.filter(x=>x.row===Math.min(...on.map(y=>y.row)));tr.folders=(tr.folders||0)+1;
      for(const x of use){const left=q.len?q.len-x.t:Infinity;if(left<=2)continue;const y=mu?{...x,flags:x.flags|1}:x;if(x.audio)tr.audio.push(audio(y,t+x.t,left));else{const c=seq.get(x.child/4);if(c)tr.midi.push(midi(c,y,t+x.t,left))}}return}
    const rows=new Map(q.rows.map(r=>[r.n,r.chan]));for(const x of q.items)place(byChan.get(rows.get(x.row))||tr,x,t,mu,next)};
  for(const it of arr.items)place(T.get(it.row),it,0,false,new Set());
  out.tracks=[...T.values()];return out}
function rtf(s){const i=s.lastIndexOf('\\cf');let b=i>=0?s.slice(i):s;return b.slice(0,b.lastIndexOf('}')).replace(/\\'([0-9a-f]{2})/gi,(m,h)=>new TextDecoder('windows-1252').decode(new Uint8Array([parseInt(h,16)]))).replace(/\\u(-?\d+)\??/g,(m,n)=>String.fromCharCode(+n&65535)).replace(/\\[a-zA-Z]+-?\d* ?/g,'').replace(/\\([\\{}])/g,'$1').replace(/[{}]/g,'').replace(/\s+/g,' ').trim()}

/* ---- building the Woodshed project ---- */
export const faderDb=v=>v<=0?-60:clamp(40*Math.log10(v/90),-60,6);
const KEYS={C:0,'B#':0,'C#':1,DB:1,D:2,'D#':3,EB:3,E:4,FB:4,F:5,'E#':5,'F#':6,GB:6,G:7,'G#':8,AB:8,A:9,'A#':10,BB:10,B:11,CB:11};
/** Reads one project bundle. Returns the new project and a plain account of what did and did not come across. */
export async function readBand(g,prog=()=>{}){
  const F=new Map(g.files.map(f=>[f.path.toLowerCase(),f])),json=async p=>{try{return plist(await F.get(p)?.data())||{}}catch{return{}}};
  const pds=g.files.filter(f=>/(^|\/)projectdata$/i.test(f.path)&&!/backups?\//i.test(f.path)), // GarageBand keeps older saves in Project File Backups
    info=await json('resources/projectinformation.plist');
  const act=String(info.ActiveVariant??0).padStart(3,'0'),pd=pds.find(f=>f.path.toLowerCase().includes('alternatives/'+act+'/'))||pds.sort((a,b)=>a.path<b.path?-1:1)[0];
  const meta=pd?await json(pd.path.toLowerCase().replace(/projectdata$/,'metadata.plist')):{};
  const media=g.files.filter(f=>AUDIO.test(f.path)&&!/freeze files|\/(audio )?fades?\//i.test(f.path)),byName=new Map(media.map(f=>[f.path.split('/').pop().toLowerCase(),f]));
  const rep={tracks:0,audio:0,midi:0,notes:0,swaps:[],missing:[],failed:[],notesOut:[],raw:false,empty:[]};let D=null;
  if(pd)try{D=readProjectData(await pd.data())}catch(e){console.warn('ProjectData:',e)}
  const p=newProject();p.name=g.name;const bpm0=+meta.BeatsPerMinute;if(bpm0>=20&&bpm0<=400)p.tempo=[{b:0,bpm:bpm0}];if(meta.SongSignatureNumerator&&meta.SongSignatureDenominator)p.sig=[+meta.SongSignatureNumerator,+meta.SongSignatureDenominator];
  const key=KEYS[String(meta.SongKey||'').trim().toUpperCase().replace('♯','#').replace('♭','B')];if(key!=null)p.key=key;if(/min/i.test(meta.SongGenderKey||''))p.mode='minor';
  const load=async(f,name)=>{const id=uid('a');const buffer=await decodeAny(await f.data(),name);assets.set(id,{id,name:name.replace(/\.[^.]+$/,''),buffer});return id},prev=S.p,done=new Map();
  const asset=async name=>{const k=name.normalize('NFC').toLowerCase();if(done.has(k))return done.get(k);let id=null;const f=byName.get(k)||byName.get(k.split('/').pop());if(!f)rep.missing.push(name);else try{id=await load(f,name)}catch(e){console.warn(name,e);rep.failed.push(name)}done.set(k,id);return id};
  S.p=p;try{ // the model helpers read the current project's tempo
    if(!D){rep.raw=true;for(let i=0;i<media.length;i++){const n=media[i].path.split('/').pop();prog(i/media.length,'Reading '+n);const id=await asset(n);if(!id)continue;const nm=n.replace(/\.[^.]+$/,''),t=newTrack('audio','a-clean',{name:nm}),d=assets.get(id).buffer.duration;t.regions.push({id:uid('r'),type:'audio',name:nm,start:0,len:s2b(d),off:0,loop:0,asset:id,bpm:p.tempo[0].bpm,follow:false,gain:0,fi:0,fo:0});p.tracks.push(t);rep.audio++;rep.tracks++}
      if(!p.tracks.length)throw Error(pd?'This project uses a layout Woodshed does not know, and it holds no recordings.':'No GarageBand project was found in there.')}
    else{const st=D.start/PPQ,B=t=>t/PPQ,M=D.tempo.map(([t,b])=>({b:t/PPQ-st,bpm:+b.toFixed(3)})).filter(e=>e.bpm>=5&&e.bpm<=990).sort((a,b)=>a.b-b.b);
      if(M.length){const z=[];for(const e of M){if(e.b<=1e-6)z[0]={b:0,bpm:e.bpm};else{z[0]??={b:0,bpm:e.bpm};if(z.at(-1).b===e.b)z.at(-1).bpm=e.bpm;else z.push(e)}}p.tempo=z.filter((e,i)=>!i||e.bpm!==z[i-1].bpm)}
      const m0=D.meter[0];if(m0&&m0[1]>0&&m0[1]<33)p.sig=[m0[1],m0[2]];if(D.meter.length>1)rep.notesOut.push('time signature changes after the first');
      const nA=D.tracks.reduce((a,t)=>a+t.audio.length,0);let ia=0;
      for(const t of D.tracks){const isInst=t.strip?t.strip.kind===0x43:!t.audio.length&&t.midi.length>0;if(!isInst&&!t.audio.length&&t.midi.length&&!t.strip)continue;
        const drummer=isInst&&isDrummer(t),bare=drummer&&t.midi.length>0&&t.midi.every(r=>!r.notes.length),m=matchPatch(t,isInst?'inst':'audio'),name=t.name||(isInst?'Instrument':'Audio');
        const n=newTrack(bare?'drummer':isInst?'inst':'audio',m.id,{name,color:undefined});n.color=['#d9713c','#3f9e93','#7a78d1','#c9a13b','#b9577f','#5b8fc4','#7fa650','#a56bc2'][p.tracks.length%8];
        if(t.strip){n.vol=+faderDb(t.strip.fader).toFixed(2);n.pan=+clamp((t.strip.pan-64)/(t.strip.pan<64?64:63),-1,1).toFixed(3);n.mute=t.strip.mute;n.solo=t.strip.solo}
        rep.swaps.push({track:name,from:m.from,to:m.id,sure:m.sure,inst:isInst});if(t.folders)rep.takes=(rep.takes||0)+t.folders;
        for(const r of t.midi){const start=B(r.t),len=isFinite(r.len)&&r.len>0?r.len/PPQ:Math.max(p.sig[0]*4/p.sig[1],...r.notes.map(x=>(x.t+x.l)/PPQ));if(start<-1e-6){if(start+len<=0)continue}
          const base={id:uid('r'),name:r.name||name,start,len,off:0,loop:r.loop?r.loop<0?-1:r.loop/PPQ:0,...(r.mute?{mute:true}:{})};
          if(bare){n.who='mara';n.regions.push({...base,type:'drum',drum:drumDefaults('mara')});rep.midi++;continue}
          const ped=r.cc.filter(c=>c.n===64).sort((a,b)=>a.t-b.t),up=x=>{let dn=false,end=null;for(const c of ped){if(c.t<=x)dn=c.v>=64;else if(dn&&c.v<64){end=c.t;break}}return dn?end??(isFinite(r.len)?r.len:x):x};
          n.regions.push({...base,type:'midi',notes:r.notes.map(x=>({id:uid('n'),p:clamp(x.p+r.semi,0,127),s:x.t/PPQ,l:Math.max(.02,(up(x.t+x.l)-x.t)/PPQ),v:clamp(x.v+r.vel,1,127)/127})).sort((a,b)=>a.s-b.s),...curve('mod',r.cc.filter(c=>c.n===1).map(c=>({s:c.t/PPQ,v:c.v/127}))),...curve('bend',r.bend.map(c=>({s:c.t/PPQ,v:clamp(((c.msb<<7|c.lsb)-8192)/8192,-1,1)})))});rep.midi++;rep.notes+=r.notes.length}
        for(const r of t.audio){prog(ia++/nA,'Reading '+(r.file||r.name));const id=await asset(r.file);if(!id)continue;const start=B(r.t),t0=b2s(Math.max(0,start)),bpm=p.tempo.reduce((v,e)=>e.b<=start+1e-9?e.bpm:v,p.tempo[0].bpm),d=assets.get(id).buffer.duration,off=Math.min(r.off/r.sr,d);let sec=Math.min(r.frames?r.frames/r.sr:d,d-off);if(sec<=0)continue;let len=s2b(t0+sec)-Math.max(0,start);if(r.limit)len=Math.min(len,r.limit/PPQ);const f=ms=>Math.min(len,ms/1000*bpm/60);
          n.regions.push({id:uid('r'),type:'audio',name:r.name||name,start,len,off:off*bpm/60,loop:r.loop?r.loop<0?-1:r.loop/PPQ:0,asset:id,bpm,follow:false,semi:0,gain:+clamp(r.gain,-30,30).toFixed(1),fi:f(r.fi),fo:f(r.fo),...(r.mute?{mute:true}:{})});rep.audio++;if(r.semi||r.fine)rep.pitch=(rep.pitch||0)+1}
        n.regions.sort((a,b)=>a.start-b.start);
        n.regions=n.regions.filter((r,i)=>{if(r.start<0){if(r.type==='audio'||r.type==='midi')r.off-=r.start;r.len+=r.start;r.start=0}if(r.loop<0){const nx=n.regions[i+1]?.start;r.loop=(nx??(p.loopEnd??=Math.max(...n.regions.map(x=>x.start+x.len),...D.tracks.flatMap(q=>q.midi.map(x=>B(x.t+(isFinite(x.len)?x.len:0)))))))-r.start}if(r.loop<=r.len+1e-6)r.loop=0;return r.len>1e-4});delete p.loopEnd;
        if(!n.regions.length)rep.empty.push(name);p.tracks.push(n);rep.tracks++}
      const end=Math.max(16,...p.tracks.flatMap(t=>t.regions.map(r=>r.start+Math.max(r.len,r.loop))));
      const mk=D.markers.map(([t,n])=>({b:Math.max(0,t/PPQ-st),n})).sort((a,b)=>a.b-b.b);mk.forEach((m,i)=>{const len=(mk[i+1]?.b??Math.max(end,m.b+4))-m.b;if(len>0)p.markers.push({id:uid('m'),name:m.n||'Section '+(i+1),start:m.b,len,c:i%5})});
      p.end=Math.max(128,Math.ceil(end/16)*16+16);if(D.master){p.master.vol=+faderDb(D.master.fader).toFixed(2)}
      if(!p.tracks.length)throw Error('This project has no tracks Woodshed can read.')}
  }finally{S.p=prev}
  return{p,rep}}
const curve=(k,L)=>L.length?{[k]:L.sort((a,b)=>a.s-b.s)}:{};
