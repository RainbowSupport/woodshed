/** The words that go to the AI and the check on what comes back. Nothing here touches the song. */
import {FX,AMPS,CABS,EQ_DEF,fxDefaults,fxParams} from './effects.js';import {notesFor} from './tonenotes.js';import {clamp} from './util.js';
const names=q=>q[5]?.names;
/** Which effects are worth telling about for each kind of track. The rest still works if the AI names it. */
const FOR={guitar:'gate comp boost od dist fuzz amp wahp octave chorus flanger phaser vibe trem rotary echo delay ping spring plate reverb shimmer tape doubler swell pitch',bass:'gate comp octave od fuzz amp chorus trans tape limit doubler',voice:'tune gate deess comp od tape doubler chorus delay echo ping plate reverb width pitch exciter',keys:'comp tape chorus phaser trem rotary echo delay ping plate reverb shimmer width exciter filt crush',drums:'gate trans comp tape crush limit plate reverb exciter width filt'};
export const kindOf=t=>{const n=t.name||'',i=t.icon||'',a=t.fx?.find(f=>f.type==='amp');if(t.type==='drummer'||t.inst?.e==='drm')return'drums';if(t.type!=='audio')return/bass/i.test(n)?'bass':'keys';if(/bass/i.test(n)||i==='bass'||[5,13,14].includes(Math.round(a?.p?.model)))return'bass';if(/drum|beat|kick|snare/i.test(n))return'drums';if(/voc|voice|sing|rap/i.test(n)&&!a)return'voice';if(a||/guit|riff|solo|lead|rhythm/i.test(n))return'guitar';return/voc|voice|sing/i.test(t.patch||'')?'voice':'guitar'};
export const KIND={guitar:'guitar',bass:'bass guitar',voice:'vocals',keys:'keyboard or synth',drums:'drums'};
const isPct=q=>q[2]===0&&q[3]===1&&!names(q),r3=v=>+(+v).toPrecision(3),tidy=s=>String(s).toLowerCase().replace(/[^a-z0-9.]/g,'');
const shown=(q,v)=>names(q)?names(q)[Math.round(v)]:isPct(q)?Math.round(v*100)+'%':String(r3(v));
const sayFx=f=>{const p=fxParams(f);return(f.vst?.name||FX[f.type].name)+(f.on===false?' (off)':'')+(f.vst||f.type==='nam'||f.type==='ir'?'':': '+FX[f.type].ps.map(q=>q[1]+' '+shown(q,p[q[0]])).join(', '))};
export const sayEq=e=>{const b=e?.on?e.b||EQ_DEF:null;if(!b)return'flat';const o=[];if(b[0]>25)o.push('low cut '+Math.round(b[0]));if(b[1])o.push('100 Hz shelf '+sg(b[1]));for(let i=2;i<8;i+=2)if(b[i])o.push(Math.round(b[i+1])+' Hz '+sg(b[i]));if(b[8])o.push(Math.round(b[9])+' Hz shelf '+sg(b[8]));if(b[10]<19000)o.push('high cut '+Math.round(b[10]));return o.join(', ')||'flat'};
const sg=v=>(v>0?'+':'')+r3(v)+' dB';
/** What each knob usually wants, where that differs from its resting place. */
const USUAL={comp:{gain:3},tune:{amt:.8,speed:.5},doubler:{mix:.4},echo:{mix:.2,fb:.3},ping:{mix:.2,fb:.3},delay:{time:.35,mix:.2},plate:{mix:.15},spring:{mix:.18},reverb:{mix:.2},shimmer:{mix:.25},od:{drive:.3},pitch:{semi:12,mix:.3},tape:{wow:.1},crush:{bits:12,mix:.3},limit:{gain:3},exciter:{amt:.2}};
/** Limits that keep a small AI's numbers musical: [effect, knob, lowest, highest]. */
const SANE=[['echo','fb',0,.6],['echo','mix',0,.5],['ping','fb',0,.6],['ping','mix',0,.5],['delay','fb',0,.6],['delay','mix',0,.5],['plate','mix',0,.5],['spring','mix',0,.55],['reverb','mix',0,.6],['shimmer','mix',0,.6],['comp','thr',-40,-8],['comp','ratio',1.5,8],['comp','gain',0,9],['comp','att',.002,.06],['comp','rel',.05,.5],['gate','thr',-72,-38],['od','level',.4,1],['dist','level',.35,.9],['fuzz','level',.35,.9],['od','tone',.25,.8],['dist','tone',.25,.8],['fuzz','tone',.25,.8],['dist','drive',.1,.9],['dist','mid',-8,8],['boost','gain',0,14],['boost','tone',-6,6],['boost','tight',20,220],['amp','out',.4,.85],['amp','bass',.2,.8],['amp','mid',.15,.85],['amp','treble',.2,.8],['amp','pres',.15,.8],['amp','mic',.2,.8],['tune','shift',0,0],['deess','freq',4500,9000],['deess','thr',-42,-18],['deess','amt',3,14],['chorus','rate',.1,3],['chorus','depth',0,.7],['chorus','mix',0,.6],['flanger','mix',0,.6],['phaser','mix',0,.7],['exciter','amt',0,.45],['trans','att',-.7,.7],['trans','sus',-.7,.7],['trans','gain',-4,6],['tape','drive',0,.7],['tape','wow',0,.5],['limit','gain',0,8],['limit','ceil',-3,-.3],['octave','up',0,.6],['crush','mix',0,.6],['crush','bits',6,16],['width','w',.8,1.7]];
const NOOP={amt:0,mix:0};
/** The part that stays the same for a kind of track, so an AI on this computer reads it only once. */
export function rules(kind){const amps=kind==='bass'?['Bass Rig','Bass Modern','Bass Tube Stack']:AMPS.filter(a=>!/^Bass/.test(a)&&a!=='Acoustic Preamp');
  const list=FOR[kind].split(' ').map(k=>{const f=FX[k];return'- '+f.name+': '+f.ps.map(q=>k==='amp'&&q[0]==='model'?'Model ('+amps.join(' | ')+')':k==='amp'&&q[0]==='cab'?null:names(q)?q[1]+' ('+names(q).join(' | ')+')':q[1]+' '+shown(q,USUAL[k]?.[q[0]]??q[4])+(isPct(q)?'':' ('+q[2]+' to '+q[3]+')')).filter(Boolean).join(', ')}).join('\n');
  return`You give advice on tone inside Woodshed, a home recording program. The person has selected one track: ${KIND[kind]}. Answer in plain, friendly words, at most 70 words, no lists and no markup. You cannot hear the track. When someone asks for the sound of a record, get as near as these effects allow and call it a starting point. Never invent gear, plugins or facts: when you are not sure, say so.

You can also build the sound. Effects run in the order you list them. The value shown for each setting is the usual one, so stay near it unless there is a reason. A % goes from 0% to 100%, other ranges are in brackets. Only these effects and settings exist:
${list}
EQ comes after the effects. Write only the parts you need, such as "low cut 90" or "400 Hz -2", with commas between them. It knows: low cut, high cut, and up to three bands within 12 dB.

Reply as JSON:
sound: "none" when the person only asks what something is or does, "adjust" to change only what you list and keep everything else, "new" to replace the whole chain. Use "new" for the sound of a record or player, "adjust" for fixing or adding something.
name: a short name for the sound, or "".
effects: one entry for each effect you set, with settings written like "Model Tweed, Gain 45%, Bass 50%". With "adjust", list only effects that change or are added, and only the settings that change.
remove: names of effects to take out, only with "adjust".
eq: the whole EQ line, "" to leave it alone, or "flat".
answer: what you say to the person. When you change something, name the most important changes and why. Mention only what you really set above.
Use no more effects than needed, usually one to four, and one Amp at most.${kind==='guitar'?' Usual order: Noise Gate, Compressor, drive pedals, Amp, modulation, echo, reverb.':''} If the person asks how to get a sound or to improve something, build it. When a note with the question gives settings, use them.
Example, for "a bit thin": {"sound":"adjust","name":"Fuller","effects":[${kind==='guitar'||kind==='bass'?'{"effect":"Amp","settings":"Bass 60%, Mids 60%"}':'{"effect":"Compressor","settings":"Ratio 3, Threshold -22"}'}],"remove":[],"eq":"200 Hz +2.5","answer":"I lifted the low mids, which is where the body of the sound is."}`}
export function question(q,t,{kind,web='',bpm,key}={}){const notes=notesFor(q,kind);
  return`Track "${t.name}". Effects now: ${(t.fx||[]).map(sayFx).join('; ')||'none'}. EQ now: ${sayEq(t.eq)}. Song tempo ${Math.round(bpm||120)}${key?', key '+key:''}.
${notes.length?'\nNotes that may help:\n'+notes.map(n=>'- '+n).join('\n')+'\n':''}${web?'\nFrom an encyclopedia (it may be about something else, use only what fits):\n'+web+'\n':''}
Question: ${q}`}
export const SCHEMA={type:'object',properties:{sound:{type:'string',enum:['none','adjust','new']},name:{type:'string'},effects:{type:'array',items:{type:'object',properties:{effect:{type:'string'},settings:{type:'string'}},required:['effect','settings'],additionalProperties:false}},remove:{type:'array',items:{type:'string'}},eq:{type:'string'},answer:{type:'string'}},required:['sound','name','effects','remove','eq','answer'],additionalProperties:false};
/** For an AI on this computer the effect names can be held to the ones that exist. */
export const schemaFor=kind=>{const s=structuredClone(SCHEMA),L=FOR[kind].split(' ').map(k=>FX[k].name);s.properties.effects.items.properties.effect.enum=L;s.properties.effects.maxItems=5;s.properties.remove.maxItems=5;s.properties.answer.maxLength=700;s.properties.name.maxLength=40;return s};
/* ---- reading what came back ---- */
const byName=n=>{const w=tidy(n);const E=Object.entries(FX).filter(([k])=>!['vst','nam','ir'].includes(k));return(E.find(([k,f])=>tidy(f.name)===w||k===w)||E.find(([,f])=>w.length>3&&w.includes(tidy(f.name)))||E.find(([,f])=>w.length>5&&tidy(f.name).includes(w)))?.[0]};
/** What to take out: a plain word such as "reverb" means every kind of it. */
const GROUP={reverb:['reverb','plate','spring','shimmer'],echo:['echo','delay','ping'],delay:['echo','delay','ping']},outOf=n=>GROUP[tidy(n)]||[byName(n)].filter(Boolean);
const near=(L,v)=>{const w=tidy(v);let i=L.findIndex(n=>tidy(n)===w);if(i<0&&w.length>2)i=L.findIndex(n=>tidy(n).includes(w)||w.includes(tidy(n)));return i};
/** "Gain 45%, Mids 60%" to numbers inside each knob's range. Unknown words are skipped and counted. */
export function readSettings(type,text){const p={};let odd=0;for(let part of String(text||'').split(/[,;\n]+/)){part=part.trim();if(!part)continue;const Q=FX[type].ps.map(q=>[q,q[1].toLowerCase()]).sort((a,b)=>b[1].length-a[1].length),low=part.toLowerCase();
    let hit=Q.find(([,n])=>low.startsWith(n))||Q.find(([q])=>low.startsWith(q[0]+' ')||low.startsWith(q[0]+':')||low.startsWith(q[0]+'='))||(/^mid\b/.test(low)&&Q.find(([q])=>q[0]==='mid'))||(/^(mix|level|volume)\b/.test(low)&&Q.find(([q])=>['mix','level','out'].includes(q[0])))||(type==='amp'&&near(AMPS,part)>=0?[FX.amp.ps[0],'']:null);
    if(!hit){odd++;continue}const[q,n]=hit;let v=part.slice(low.startsWith(n)?n.length:low.startsWith(q[0])?q[0].length:part.search(/[\d-]|$/)).replace(/^[\s:=]+|^\s*(to|at|of)\s+/g,'').trim();
    if(names(q)){const i=near(names(q),v||part);if(i<0){odd++;continue}p[q[0]]=i;continue}
    const m=/([-+]?\d*\.?\d+)\s*(%|ms|khz|k\b|s\b)?/i.exec(v);if(!m){odd++;continue}let x=+m[1];const u=(m[2]||'').toLowerCase();if(isPct(q)){if(u==='%'||x>1)x/=100}else if(u==='ms')x/=1000;else if(u==='khz'||u==='k')x*=1000;else if(u==='%'&&q[2]>=0&&q[3]<=1)x/=100;else if(u==='%'&&q[2]>=0)x=q[2]+(q[3]-q[2])*x/100;else if((q[0]==='time'||q[0]==='att'||q[0]==='rel')&&x>q[3]*3)x/=1000;
    x=clamp(x,q[2],q[3]);if(q[6])x=q[6].reduce((a,b)=>Math.abs(b-x)<Math.abs(a-x)?b:a);if(q[0]==='shift'||q[0]==='semi')x=Math.round(x);p[q[0]]=+x.toFixed(4)}
  return{p,odd}}
export function readEq(s){s=String(s||'').toLowerCase().replace(/khz|(?<=\d)k\b/g,'k');if(!s.trim())return null;if(/^\W*(flat|none|off)\W*$/.test(s))return{on:false};const b=[...EQ_DEF],pts=[];let any=false;
  for(const part of s.split(/[,;\n]+/)){const N=[...part.matchAll(/([-+]?)\s*(\d*\.?\d+)\s*(k?)\s*(hz|db)?/g)].map(m=>({sign:m[1],v:+m[2]*(m[3]?1000:1),k:!!m[3],u:m[4]}));if(!N.length)continue;const hz=N.find(n=>n.u==='hz'||n.k||(!n.sign&&n.v>=20)),g=N.find(n=>n!==hz&&(n.sign||n.u==='db'));
    if(/low.?cut|high.?pass/.test(part)){if(hz){b[0]=clamp(hz.v,20,1000);any=true}}else if(/high.?cut|low.?pass/.test(part)){if(hz){b[10]=clamp(hz.v,1000,20000);any=true}}else if(hz&&g){pts.push([hz.v,clamp((g.sign==='-'?-1:1)*g.v,-12,12)]);any=true}}
  if(!any)return null;const mid=[];for(const[f,g]of pts.sort((a,b)=>a[0]-b[0])){if(f<=110&&!b[1])b[1]=g;else if(f>=7500&&!b[8]){b[8]=g;b[9]=clamp(f,3000,16000)}else mid.push([f,g])}
  while(mid.length>3)mid.splice(mid.reduce((m,x,i)=>Math.abs(x[1])<Math.abs(mid[m][1])?i:m,0),1);mid.forEach(([f,g],i)=>{b[2+i*2]=g;b[3+i*2]=clamp(f,40,16000)});return{on:true,b}}
/** The checked answer: {answer, sound:null|{mode,name,fx:[[type,p]],remove:[type],eq}}. */
export function readReply(raw,{gentle=false,q='',now=[],said=''}={}){let o=raw;if(typeof raw==='string'){const t=raw.replace(/<think>[\s\S]*?<\/think>/g,''),a=t.indexOf('{'),z=t.lastIndexOf('}');try{o=JSON.parse(t.slice(a,z+1))}catch{const m=/"answer"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(t);o={answer:/^\W*(null)?\W*$/.test(t)?'':m?JSON.parse('"'+m[1].replace(/\\?$/,'')+'"'):t.trim(),sound:'none'}}}
  if(!o||typeof o!=='object'||Array.isArray(o))o={};const text=typeof o.answer==='string'?o.answer.replace(/[*_#`]{1,3}/g,'').trim():'';let mode=['adjust','new'].includes(o.sound)?o.sound:null;const fx=[];
  for(const e of Array.isArray(o.effects)?o.effects:[]){const type=byName(e?.effect||e?.name||'');if(!type||fx.length>=10)continue;const s=e.settings;const{p}=readSettings(type,s&&typeof s==='object'?Object.entries(s).map(x=>x.join(' ')).join(', '):s);if(type==='amp'&&fx.some(f=>f[0]==='amp'))continue;
    if(gentle&&!/extreme|crazy|insane|wild|maximum/i.test(q))for(const[t,k,lo,hi]of SANE)if(t===type&&k in p)p[k]=clamp(p[k],lo,hi);
    // A small AI likes to list effects it then turns all the way down, or repeats what is already set.
    if(gentle&&Object.entries(NOOP).some(([k,v])=>p[k]===v))continue;const was=now.find(f=>f.type===type&&f.on!==false);if(was&&mode==='adjust'){const old=fxParams(was);for(const k in p)if(Math.abs(p[k]-old[k])<1e-3*(1+Math.abs(old[k])))delete p[k];if(!Object.keys(p).length)continue}
    // Everything at its usual place and never asked for: copied from the list rather than chosen.
    if(gentle&&!was&&type!=='amp'&&!said.toLowerCase().includes(FX[type].name.toLowerCase())&&Object.entries(p).every(([k,v])=>Math.abs(v-(USUAL[type]?.[k]??fxDefaults(type)[k]))<1e-3*(1+Math.abs(v))))continue;fx.push([type,p])}
  const eq=o.eq&&/^\W*flat\W*$/i.test(o.eq)&&mode==='adjust'&&gentle&&!/\beq\b|flat/i.test(q)?null:readEq(o.eq),remove=(Array.isArray(o.remove)?o.remove:[]).flatMap(outOf);if(gentle&&mode==='new')fx.sort((a,b)=>rank(a[0])-rank(b[0]));if(remove.length&&mode==='adjust')for(let i=fx.length-1;i>=0;i--)if(remove.includes(fx[i][0]))fx.splice(i,1);if(gentle&&mode&&/^\s*(what|why|which|who|when|where|explain|is|are|does|do i)\b/i.test(q)&&!/\b(make|fix|build|set|add|give|change|sound like)\b/i.test(q))mode=null;if(mode==='new'&&!fx.length&&!eq)mode=null;if(mode==='adjust'&&!fx.length&&!eq&&!remove.length)mode=null;
  return{answer:text||(mode?'Here is a sound to try.':'No answer came back. Please ask again.'),sound:mode?{mode,name:String(o.name||'').slice(0,40).trim(),fx,remove,eq}:null}}
/** The track's own chain with the change in it. Knobs the answer didn't name keep their place, or start at the usual one. */
export function apply(t,s,uid,defaults){const own=(t.fx||[]).map(f=>structuredClone(f));let fx;const make=([type,p])=>({id:uid('f'),type,on:true,p:{...defaults(type),...p}});
  if(s.mode==='new')fx=s.fx.map(make);else{fx=own.filter(f=>!s.remove.includes(f.type));const used=new Set();for(const c of s.fx){const at=fx.findIndex(f=>f.type===c[0]&&!f.vst&&!used.has(f));if(at>=0){used.add(fx[at]);fx[at].p={...fx[at].p,...c[1]};fx[at].on=true}else fx.splice(place(fx,c[0]),0,make(c))}}
  return{fx,eq:s.eq?structuredClone(s.eq):s.mode==='new'?{on:false}:structuredClone(t.eq||{on:false})}}
/** Where an added effect belongs in a chain. */
const ORDER='gate tune wahp octave comp deess trans swell boost od dist fuzz amp nam cab ir geq exciter tape chorus flanger phaser vibe vibrato trem rotary doubler width pitch echo delay ping spring plate reverb shimmer limit'.split(' ');
const rank=x=>{const i=ORDER.indexOf(x);return i<0?14:i};
const place=(fx,k)=>{const r=rank;let at=0;fx.forEach((f,i)=>{if(r(f.type)<=r(k))at=i+1});return at};
export const sayChain=fx=>fx.map(f=>f.vst?.name||(f.type==='amp'?AMPS[Math.round(fxParams(f).model)]+' amp, gain '+Math.round(fxParams(f).gain*100)+'%':FX[f.type].name)).join(' → ');
