// The looper: press, play, press again, and what you played goes round. Each time after that adds a layer. Layers are ordinary tracks.
import {S,assets,edit,track,curTrack,barLen,bpmAt,newTrack,songEnd} from './model.js';
import {E,play,stop,position,heardPos,openInput,inputNode,recLatency,refreshLive,render} from './engine.js';
import {grab,hold} from './capture.js';
import {drumRegion,grow} from './actions.js';
import {h,uid,on,emit} from './util.js';
import {toast} from './ui.js';
import {win,winOpen} from './win.js';
const L={state:'off',tid:null,len:0,layers:[],free:true,drums:false,over:null,t0:0,b0:0};export const looper=L;
const src=()=>track(L.tid),k=()=>bpmAt(0)/60,now=()=>E.ctx.currentTime,out=()=>E.ctx.outputLatency||0;
const lat=()=>src()?.type==='audio'?recLatency(src()):0;
const wait=s=>new Promise(r=>setTimeout(r,Math.max(0,s*1000)));
/** The one button. */
export async function press(){if(L.busy)return;const t=curTrack(),t0=now();
  if(L.state==='off'){if(!t||t.type==='drummer'){toast('Select a guitar, microphone or keyboard track for the looper first.');return}L.tid=t.id;if(t.type==='audio'){const was=!!inputNode(t.id);if(!await openInput(t))return;if(!was){await wait(.05);L.late=true}}if(E.playing)stop();if(!L.free)return startInTime();L.t0=L.late?now():t0;L.late=false;L.state='first';emit('looper');return}
  if(L.state==='first'){if(L.free){const t1=now();if(t1-L.t0<.6)return;await closeFree(t1)}else{const bl=barLen(),b=position(now()-out());L.len=Math.max(bl,Math.round(b/bl)*bl);L.state='closing';emit('looper');if(b>=L.len-.05)firstInTime()}return}
  if(L.state==='loop'){const b=position(now()-out()),pass=Math.floor(b/L.len);L.over={from:now()-out(),pass};L.state='over';emit('looper');return}
  if(L.state==='over'){L.over.to=now()-out();L.state='loop';emit('looper')}}
const temp=new Set(),region=(g,len)=>g.as?(assets.set(g.as.id,g.as),temp.add(g.as.id),0)||{id:uid('r'),type:'audio',name:'Loop',start:0,len,off:0,loop:0,asset:g.as.id,bpm:bpmAt(0),follow:true,gain:0,fi:0,fo:0}:{id:uid('r'),type:'midi',name:'Loop',start:0,len,off:0,loop:0,...g};
/** First loop without a click: its length sets the tempo. The part that matters first is its beginning, which is in hand; the last tenth of a second follows for the second time round. */
async function closeFree(t1){L.busy=true;const T=t1-L.t0;let n=1;while(n*barLen()*60/T<76&&n<64)n*=2;const bpm=Math.round(n*barLen()*60/T*1000)/1000;edit('Looper tempo',p=>{p.tempo=[{b:0,bpm}]});L.len=n*barLen();const la=src()?.type==='audio'?(E.inLat||0)+(E.ctx.baseLatency||0):null;
  const early=grab(L.tid,L.t0,t1,la,k());if(!early||early.quiet){toast('Nothing was heard. Check the input of the track, then try again.');L.state='off';L.busy=false;emit('looper');return}
  E.still=new Set(S.p.tracks.map(t=>t.id));E.free=true;E.far=0;E.cells=[{tid:L.tid,r:region(early,L.len),from:0}];const at=now()+.06;await play((at+out()-t1)*k(),{free:true,at});L.state='loop';L.busy=false;emit('looper');await wait(.16);const g=grab(L.tid,L.t0,t1,la,k());addLayer(g,L.len)}
async function startInTime(){L.busy=true;E.still=new Set(S.p.tracks.map(t=>t.id));E.free=true;E.far=0;E.cells=[];const d=S.p.tracks.find(t=>t.type==='drummer');if(L.drums&&d){const q=structuredClone(d.regions[0]||drumRegion(d.who||'mara',0,8*barLen()));q.off=0;E.cells=[{tid:d.id,r:q,from:0}]}await play(0,{free:true,countIn:1});L.state='first';L.t0=now();L.busy=false;emit('looper')}
/** Song time to the audio clock: when beat b goes, or went, out to the speakers (recLatency adds the way there and back). */
const when=b=>{const t=now(),p=position(t);return t+(b-p)/k()};
async function firstInTime(){const a=when(0),z=when(L.len);L.state='loop';const early=grab(L.tid,a,Math.min(z,now()),lat(),k(),0,z-a);if(early&&!early.quiet){E.cells.push({tid:L.tid,r:region(early,L.len),from:L.len,to:L.len*2});refreshLive()}emit('looper');await wait(z+lat()-now()+.12);const g=grab(L.tid,a,z,lat(),k());if(!g||g.quiet){toast('Nothing was heard. Check the input of the track.');return}addLayer(g,L.len*2)}
/** The finished layer gets a track of its own. Sound goes through the effects once and is kept that way, so many layers cost next to nothing; until that is ready the source track plays it. */
async function addLayer(g,from,early=null){const s=src();if(!s)return;const n=L.layers.length+1,r=region(g,L.len),t=structuredClone(s);Object.assign(t,{id:uid('t'),name:'Loop '+n,regions:[],cells:[],auto:{},mods:[],arm:false,monitor:false,solo:false,mute:false});delete t.frozen;for(const f of t.fx)f.id=uid('f');const wet=g.as&&(t.fx.some(f=>f.on)||t.eq?.on);const lay={id:t.id,r};L.layers.push(lay);
  let first=null;if(early){first=early}else{first={tid:L.tid,r,from};E.cells=E.cells.filter(c=>!(c.tid===L.tid&&c.from>=from-1e-6));if(wet||!g.as){for(const c of E.cells)if(c.tid===L.tid&&c.lay===undefined&&c.from<from&&c.to==null)c.to=from;E.cells.push(first)}}
  first.lay=t.id;if(wet){t.fx=[];t.eq={on:false}}t.color=null;edit('Loop layer',p=>{const i=p.tracks.findIndex(x=>x.id===(L.layers.at(-2)?.id||L.tid));t.color=s.color;p.tracks.splice(i+1,0,t)});E.still?.add(t.id);refreshLive();emit('looper');
  if(wet){const p=structuredClone(S.p),q=structuredClone(s);q.id='lp';Object.assign(q,{vol:-12,pan:0,echo:0,verb:0,mute:false,solo:false,auto:{},mods:[],regions:[{...r,start:0,loop:L.len*2}]});p.tracks=[q];p.cycle.on=false;p.master={...p.master,vol:0,pan:0,fx:[],eq:null,auto:{},mods:[]};let b;try{b=await render({from:0,to:L.len*2,p,sr:E.ctx.sampleRate,tail:false})}catch(e){console.error(e)}
    // The second time round is kept: it already has the echo of the first one's end in it.
    if(b){const sr=b.sampleRate,m=Math.round(L.len/k()*sr),o=Math.round(.01*sr)+64+m,as={id:uid('a'),name:t.name,buffer:new AudioBuffer({length:m,numberOfChannels:2,sampleRate:sr})};for(let c=0;c<2;c++){const d=new Float32Array(m);d.set(b.getChannelData(c).subarray(o,o+m));as.buffer.copyToChannel(d,c)}assets.set(as.id,as);lay.r=r2(r,as.id)}else{const T=track(t.id);if(T){T.fx=structuredClone(s.fx).map(f=>({...f,id:uid('f')}));T.eq=structuredClone(s.eq)}}}
  if(!E.playing||L.state==='off'||!track(t.id))return;if(!first.r)return;await E.g.ch.get(t.id)?.ready;if(!E.playing)return;
  // From the next time round the layer plays on its own track.
  const pos=position(),at=(Math.floor((pos+.4*k())/L.len)+1)*L.len;if(E.cells.includes(first))first.to=Math.max(first.from,at);E.cells.push({tid:t.id,r:lay.r,from:Math.max(at,first.from),lay:t.id});refreshLive()}
const r2=(r,asset)=>({...r,asset,gain:12});
/** While adding: at the end of each time round, what was played in it becomes a layer. */
function watch(){if(L.state==='closing'){const b=position();if(b>=L.len-.36*k())firstInTime();return}if(!L.over||!E.playing)return;const o=L.over,end=(o.pass+1)*L.len,b=position();if(b<end-.4*k())return;const a=o.pass*L.len;L.over=o.to?null:{from:when(end),pass:o.pass+1};pass(a,end,o)}
async function pass(a,end,o){const A=when(a),Z=when(end),s=Math.max(o.from,A),pad=s-A,early=grab(L.tid,s,Math.min(o.to||now(),now()-.02),lat(),k(),pad,Z-A);let e=null;if(early&&!early.quiet){e={tid:L.tid,r:region(early,L.len),from:end,to:end+L.len};E.cells.push(e);refreshLive()}
  await wait(Z+lat()-now()+.12);if(L.state==='off'||!src())return;const g=grab(L.tid,s,Math.min(o.to||Z,Z),lat(),k(),pad,Z-A);if(!g||g.quiet)return;if(e){const w=g.as&&(src().fx.some(f=>f.on)||src().eq?.on);if(w||!g.as){delete e.to;e.to=undefined}addLayer(g,end,e)}else addLayer(g,end)}
export function undoLayer(){const x=L.layers.pop();if(!x)return;E.cells=E.cells.filter(c=>c.lay!==x.id);edit('Remove loop layer',p=>{p.tracks=p.tracks.filter(t=>t.id!==x.id)});refreshLive();emit('looper');if(!L.layers.length)halt()}
export function halt(){L.over=null;if(L.state!=='off'){L.state='off';if(E.playing)stop();else clean()}emit('looper')}
function clean(){Object.assign(E,{free:false,still:null,cells:[],far:0});refreshLive()}
/** The track being looped was deleted, perhaps by someone else in the room. */
on('change',()=>{if(L.state!=='off'&&L.tid&&!src()){halt();toast('The looper stopped because its track was deleted.')}});
on('transport',()=>{if(E.free&&!E.playing&&!L.busy){L.passes=Math.max(2,Math.ceil(E.pos/L.len||0));L.state='off';L.over=null;clean();emit('looper')}});
/** Plays the layers again after a stop. */
export function again(){if(!L.layers.length)return;if(E.playing)stop();E.still=new Set(S.p.tracks.map(t=>t.id));E.free=true;E.far=0;E.cells=L.layers.map(x=>({tid:x.id,r:x.r,from:0,lay:x.id}));L.state='loop';play(0,{free:true});emit('looper')}
export function keepLoops(){if(!L.layers.length)return;const T=[...L.layers];halt();const bl=barLen(),e=songEnd(),at=e?Math.ceil(e/bl-1e-6)*bl:0,len=L.len*Math.max(4,L.passes||4);edit('Loops to timeline',p=>{S.sel.clear();for(const x of T){const t=track(x.id);if(!t)continue;const r={...structuredClone(x.r),id:uid('r'),start:at,loop:len};t.regions.push(r);S.sel.add(r.id)}grow(p)});tidy(T);L.layers=[];emit('looper');toast('The loops are in the timeline'+(at?', after bar '+Math.round(at/bl):'')+'.')}
export function clearLoops(){const ids=new Set(L.layers.map(x=>x.id));halt();if(ids.size)edit('Clear loops',p=>{p.tracks=p.tracks.filter(t=>!ids.has(t.id))});if(ids.has(S.selTrack)||!track(S.selTrack)){S.selTrack=track(L.tid)?L.tid:S.p.tracks[0]?.id;emit('sel')}tidy([]);L.layers=[];emit('looper')}
/** Lets go of the unfinished recordings that no layer uses. */
const tidy=T=>{const use=new Set(T.map(x=>x.r.asset));for(const id of temp)if(!use.has(id))assets.delete(id);temp.clear()};
const SAYS={off:['Press and play','Press the button (or Space) and start playing. Press again when your loop is done.'],first:['Playing… press to loop','Recording the first loop.'],closing:['Finishing the bar','The loop closes at the end of the bar.'],loop:['Press to add a layer','Going round. Press to play something on top.'],over:['Adding… press to stop adding','Everything you play is added, each time round as a layer of its own.']};
export function looperWin(){const big=h('button.loopb',{onclick:e=>{e.currentTarget.blur();press()}}),ring=h('div.lring',big),say=h('p.fsay'),list=h('div.llay'),row=h('div.row');let timer,alive=true;
  const see=()=>{const s=SAYS[L.state];big.textContent=L.state==='off'&&L.layers.length?'New loop':s[0];big.className='loopb s-'+L.state;say.textContent=(L.state==='off'&&L.layers.length?'Stopped. Play the layers again, put them in the timeline, or start over.':s[1])+(L.state==='off'?' Track: '+(curTrack()?.name||'none')+'.':L.len&&L.state!=='first'?' '+Math.round(L.len/barLen())+(Math.round(L.len/barLen())===1?' bar at ':' bars at ')+bpmAt(0).toFixed(1).replace(/\.0$/,'')+' BPM.':'');
    list.replaceChildren(...L.layers.map(x=>{const t=track(x.id);return t?h('div.lvl',h('b',t.name),h('button.pb',{class:t.mute?'on':'',onclick:()=>edit('Mute',()=>t.mute=!t.mute)},'Mute')):null}).filter(Boolean));const has=L.layers.length>0;row.replaceChildren(...[L.state!=='off'?h('button.pb',{onclick:halt},'Stop'):has?h('button.pb',{onclick:again},'Play again'):null,has?h('button.pb',{onclick:undoLayer},'Remove last layer'):null,has?h('button.pb.primary',{onclick:keepLoops},'Put in the timeline'):null,has?h('button.pb',{onclick:clearLoops},'Clear'):null].filter(Boolean))};
  const un=[on('looper',see),on('sel',see),on('change',see)];
  win('looper','Looper',()=>{hold(1);timer=setInterval(watch,25);setTimeout(see);(function f(){if(!alive)return;ring.style.setProperty('--p',(L.len&&E.playing&&L.state!=='first'?((heardPos()%L.len)/L.len*100):0)+'%');requestAnimationFrame(f)})();return h('div.prac',ring,say,list,row,h('label.ck',h('input',{type:'checkbox',checked:L.free,onchange:e=>{L.free=e.target.checked}}),'The first loop sets the tempo (no click)'),h('label.ck',h('input',{type:'checkbox',checked:L.drums,onchange:e=>{L.drums=e.target.checked}}),'Drummer plays along when the tempo is set beforehand'))},{class:'wloop',onclose:()=>{alive=false;clearInterval(timer);un.forEach(f=>f());halt();hold(-1)}})}
export const looperOpen=()=>winOpen('looper');
