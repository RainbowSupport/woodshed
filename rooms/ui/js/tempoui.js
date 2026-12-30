// The tempo finder: listens to the input and to the keys you play, and estimates the tempo, key and time signature. It can also listen to a
// recording and lay the song's bars over it.
import {S,edit,curTrack,selRegions,findRegion,assets,s2b,b2s,sortTrack} from './model.js';
import {h,on,NOTE} from './util.js';
import {modal,toast} from './ui.js';
import {E,openInput,inputAn,heardPos,play,stop} from './engine.js';
import {TempoEar,KeyEar,listenTo} from './tempo.js';
import {contentMap,beatToSrc,srcToBeat} from './clips.js';
import {maxLen} from './timeline.js';
const keyName=k=>NOTE[k.key]+' '+k.mode;
/** The quarter notes per minute that the song counts in: in 6/8 the beat that is heard is three eighths long. */
const quarters=(bpm,sig)=>sig?.[0]===6&&sig[1]===8?bpm*1.5:bpm;
const chosen=()=>{const L=selRegions().filter(x=>x[1].type==='audio');if(L.length)return L[0];const x=S.editRegion?findRegion(S.editRegion):[];return x[1]?.type==='audio'?x:null};
/** Moves a recording so that its first full bar starts on a bar line, plays it as it was recorded, and lets the song's tempo follow it (or not). */
function lineUp(id,R,o){edit('Line up with recording',p=>{const[t,g]=findRegion(id);if(!g)return;const sig=o.sig&&R.sig||p.sig;if(o.key&&R.key){p.key=R.key.key;p.mode=R.key.mode}p.sig=[...sig];
  const s0=beatToSrc(contentMap(g),g.off||0),secs=b2s(g.start+g.len)-b2s(g.start),nq=R.per*R.note,B=[];const f=((R.first+(o.shift||0))%R.per+R.per)%R.per;for(let i=f;i<R.beats.length;i+=R.per)if(R.beats[i]>=s0-.03)B.push(R.beats[i]);
  const round=v=>Math.max(20,Math.min(300,Math.round(v*100)/100)),q=round(quarters(R.bpm,R.sig));p.tempo=[{b:0,bpm:q}];const T=[],lead=Math.max(0,B[0]-s0),n=Math.ceil(lead/(nq*60/q)-1e-6)*nq;
  if(o.follow&&B.length>2){for(let i=0;i+1<B.length;i++)T.push({b:n+i*nq,bpm:round(nq*60/(B[i+1]-B[i]))});p.tempo=[{b:0,bpm:T[0].bpm},...T.filter(e=>e.b>0)]}
  g.follow=false;delete g.warp;g.bpm=q;g.off=s0*q/60;g.start=Math.max(0,s2b(Math.max(0,b2s(n,p)-lead),p));g.len=s2b(b2s(g.start,p)+secs,p)-g.start;g.len=Math.min(g.len,maxLen(g));sortTrack(t)})}
async function fromRecording(){const[t,g]=chosen()||[];if(!g)return toast('Click a recording in the timeline first.');const as=assets.get(g.asset);if(!as)return toast('This recording is missing from the project.');const b=as.buffer,x=new Float32Array(b.length);for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<x.length;i++)x[i]+=d[i]/b.numberOfChannels}
  const says=h('p.hint','Listening to '+g.name+'…'),wait=modal('Tempo finder',h('div.tuner.tempof',says),[]);let R=null;try{R=await listenTo(x,b.sampleRate,v=>says.textContent='Listening to '+g.name+'… '+Math.round(v*100)+'%')}finally{wait.close()}
  if(!R||R.beats.length<8)return toast('No steady beat was found in this recording.');
  const o={follow:true,sig:!!R.sig&&R.sure>.2,key:!!R.key&&R.key.sure>.2,shift:0};const ck=(k,label,on=true)=>h('label.ck',h('input',{type:'checkbox',checked:o[k],disabled:!on,onchange:e=>o[k]=e.target.checked}),label);const bpm=quarters(R.bpm,R.sig),L=R.beats.map((v,i)=>i?60/(v-R.beats[i-1])*R.note:0).slice(1),four=L.map((_,i)=>L.slice(i,i+8).reduce((a,v)=>a+v,0)/Math.min(8,L.length-i)).slice(0,Math.max(1,L.length-7)),lo=Math.min(...four),hi=Math.max(...four);
  modal('Tempo finder',h('div.tuner.tempof',h('div.tn',bpm.toFixed(1)),h('div.tc','BPM'),h('p.hint',hi-lo>1?'You play between about '+Math.round(lo)+' and '+Math.round(hi)+' BPM, as people do.':'Very steady.'),
    h('div.tfo',ck('sig','Time signature: '+(R.sig?R.sig.join('/')+(R.sure<.5?' (not sure)':''):'not found'),!!R.sig),ck('key','Key: '+(R.key?keyName(R.key)+' (or '+keyName(R.key.or)+')':'not found'),!!R.key),ck('follow','Let the song’s tempo follow my playing')),
    h('p.hint','Lining up moves the recording so its first full bar starts on a bar line, and keeps it at the speed you played it. It sets the tempo of the whole song. Ctrl+Z undoes it.')),
    [{t:'Close'},{t:'Line up the song with it',primary:true,f:()=>{lineUp(g.id,R,o);nudge(g.id,R,o)}}])}
/** Only the player knows for certain where one is. */
function nudge(id,R,o){const go=d=>()=>{const on=E.playing;if(on)stop();o.shift+=d;lineUp(id,R,o);tell();if(on)play(0)},says=h('p.hint'),tell=()=>says.textContent=o.shift%R.per?'Beat 1 moved by '+(((o.shift%R.per)+R.per)%R.per)+(R.note===.5?' eighths':(((o.shift%R.per)+R.per)%R.per)===1?' beat':' beats')+'.':'Play the song with the metronome on. If the count of one comes in the wrong place, move it here.';tell();
  modal('Lined up',h('div.tuner.tempof',says,h('div.tfb',h('button.pb',{onclick:()=>{if(E.playing)stop();else{edit('Metronome',p=>{p.metro=true});play(0)}}},'Play or stop'),h('button.pb',{onclick:go(-1)},'One comes earlier'),h('button.pb',{onclick:go(1)},'One comes later'))),[{t:'Done',primary:true}],{onclose:()=>{if(E.playing)stop()}})}
export async function tempoFinder(){if(E.recording)return toast('Stop recording first.');
  // A song playing through speakers would be taken for your own playing.
  if(E.playing)stop();const heard=await openInput(),c=E.ctx;await c.resume();
  const t=curTrack(),src=heard&&((t?.type==='audio'&&inputAn(t.id))||E.inAn)||null,ear=new TempoEar(c.sampleRate),K=new KeyEar(c.sampleRate);let keysAt=-9;const n=src&&new AudioWorkletNode(c,'rec',{numberOfOutputs:0,channelCount:1,channelCountMode:'explicit'});
  if(n){n.port.onmessage=e=>{if(e.data.ch){ear.push(e.data.ch[0],e.data.frame/c.sampleRate);if(c.currentTime>keysAt+4)K.push(e.data.ch[0])}};src.connect(n);n.port.postMessage('start')}
  const big=h('div.tn.dim','–'),unit=h('div.tc','BPM'),bar=h('i'),says=h('p.hint');let G={sig:null,sure:0},Y=null,tick=0,stale=0;const use2={sig:null,key:null},chip=(k,name)=>{const v=h('b','–'),s=h('small'),e=h('button.tfc',{title:'Click to include it or leave it out',disabled:true,onclick:()=>{use2[k]=!e.classList.contains('on');chips()}},h('span',name),v,s);return{e,v,s}},cs=chip('sig','Time signature'),ck=chip('key','Key');
  const wants=(k,sure)=>use2[k]??sure>.3,chips=()=>{const a=G.sig,b=Y;cs.v.textContent=a?a.join('/'):'–';cs.s.textContent=a?(G.sure<.35?'not sure yet':''):'';cs.e.disabled=!a;cs.e.classList.toggle('on',!!a&&wants('sig',G.sure));ck.v.textContent=b?keyName(b):'–';ck.s.textContent=b?(b.sure<.25?'not sure yet, ':'')+'or '+keyName(b.or):'';ck.e.disabled=!b;ck.e.classList.toggle('on',!!b&&wants('key',b.sure))};
  let shown=null,seen=[],away=0,hits=0,beatAt=0;
  const show=()=>{big.textContent=shown?shown.toFixed(1).replace(/\.0$/,''):'–';half.disabled=shown==null||shown<50;twice.disabled=shown==null||shown>150;if(use)use.disabled=shown==null};
  const scale=k=>{shown*=k;seen=[];away=0;show()};
  const half=h('button.pb',{title:'If it counted twice as fast as you do',onclick:()=>scale(.5)},'Half'),twice=h('button.pb',{title:'If it counted half as fast as you do',onclick:()=>scale(2)},'Double'),again=h('button.pb',{onclick:()=>{ear.clear();K.clear();G={sig:null,sure:0};Y=null;use2.sig=use2.key=null;chips();shown=null;seen=[];hits=0;big.classList.add('dim');bar.style.width='0';show();tell()}},'Start over');
  const tell=(s='')=>says.textContent=s||(heard?'Play something with a steady beat, on your instrument or your keyboard. You can also tap any letter key.':'No input could be opened. Play your keyboard, or tap any letter key.');
  const d=modal('Tempo finder',h('div.tuner.tempof',big,unit,h('div.sure',{title:'How sure it is'},bar),h('div.tfb',half,twice,again),h('div.tfcs',cs.e,ck.e),says),[...(chosen()?[{t:'Check the selected recording',f:()=>{setTimeout(fromRecording)}}]:[]),{t:'Close'},{t:'Use these',primary:true,f:()=>{const sg=G.sig&&wants('sig',G.sure)?G.sig:null,ky=Y&&wants('key',Y.sure)?Y:null,v=Math.round(quarters(shown,G.sig)*10)/10;edit('Tempo',p=>{if(sg)p.sig=[...sg];if(ky){p.key=ky.key;p.mode=ky.mode}const b=heardPos();let i=0;p.tempo.forEach((q,k)=>{if(q.b<=b+1e-6)i=k});p.tempo[i].bpm=Math.max(20,Math.min(300,v))});toast('Tempo set to '+v+' BPM'+(sg?', '+sg.join('/'):'')+(ky?', '+keyName(ky):'')+'.')}}],{onclose:()=>{clearInterval(tm);off();removeEventListener('keydown',tap,true);if(n){n.port.postMessage('stop');n.port.postMessage('end');src.disconnect(n)}}});
  const use=d.querySelector('.mbtns .primary');
  // Letter keys tap along, for anyone without an instrument plugged in.
  const tap=e=>{if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&/^Key/.test(e.code))ear.hit(c.currentTime)};addEventListener('keydown',tap,true);const off=on('key',(p,down)=>{if(down){ear.hit(c.currentTime);if(typeof p==='number'){keysAt=c.currentTime;K.note(p)}}});tell();show();chips();
  const tm=setInterval(()=>{const now=Math.max(ear.now,c.currentTime-.2),r=ear.estimate(now),idle=r.idle==null?99:r.idle;
    if(idle>4&&r.hits){ear.clear();K.clear();if(shown)tell('Holding the last tempo. Play again to update it.');big.classList.add('dim');return}
    if(!r.hits||idle>4)return;if(!r.bpm){if(!shown)tell('Listening. Keep going for a few more beats…');return}
    // Stays with the count that is showing, so that it doesn't jump between a tempo and its double.
    let b=r.bpm;if(shown){const k=Math.round(Math.log2(shown/b));if(Math.abs(b*2**k/shown-1)<.06)b*=2**k;if(Math.abs(b/shown-1)>.06){if(++away<4)return;seen=[]}}
    away=0;seen.push(b);if(seen.length>7)seen.shift();shown=[...seen].sort((x,y)=>x-y)[seen.length>>1];big.classList.toggle('dim',r.sure<.25);bar.style.width=Math.round(r.sure*100)+'%';
    if(++tick%4===0){const g=ear.bars(r.bpm,now);if(g.sig){G=g;stale=0;const f=g.bpm*2**Math.round(Math.log2(shown/g.bpm));if(g.sure>.4&&Math.abs(f/shown-1)<.02)shown=f}else if(++stale>5)G=g;const y=K.estimate();if(y)Y=y;chips()}
    tell(r.sure<.25?'Not sure yet. A steadier rhythm helps.':r.sure<.6?'Getting there. Keep playing…':'Steady. If it counts too fast or too slow, use Half or Double.');show()},400)}
