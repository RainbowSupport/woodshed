// A bass player and a keyboard player that follow the song's chords. Original patterns, steered by a pad and a few switches like the drummers.
import {rng,clamp,NOTE,SCALES} from './util.js';
import {barLen,S,rEnd,rTotal} from './model.js';
import {drumNotes} from './drummer.js';
/* ---- chords: song.chords = [{b: beat, r: root 0-11, q: kind}] ---- */
export const KINDS={maj:[0,4,7],min:[0,3,7],'7':[0,4,7,10],maj7:[0,4,7,11],min7:[0,3,7,10],sus4:[0,5,7],sus2:[0,2,7],dim:[0,3,6],aug:[0,4,8],add9:[0,4,7,14],'5':[0,7]};
export const KIND_NAMES={maj:'',min:'m','7':'7',maj7:'maj7',min7:'m7',sus4:'sus4',sus2:'sus2',dim:'dim',aug:'aug',add9:'add9','5':'5'};
const KIND_LONG={maj:'Major',min:'Minor','7':'Seventh',maj7:'Major seventh',min7:'Minor seventh',sus4:'Suspended 4',sus2:'Suspended 2',dim:'Diminished',aug:'Augmented',add9:'Added 9','5':'Power chord'};export{KIND_LONG};
const FLAT=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
/** Whether a key is written with flats. */
const flats=(p=S.p)=>[5,10,3,8,1].includes(p.mode==='minor'?(p.key+3)%12:p.key);
export const chordName=(c,p=S.p)=>(flats(p)?FLAT:NOTE)[c.r]+KIND_NAMES[c.q];
/** The seven chords that belong to a key, first to seventh. */
export const keyChords=(p=S.p)=>SCALES[p.mode].map((s,i)=>({r:(p.key+s)%12,q:(p.mode==='minor'?['min','dim','maj','min','min','maj','maj']:['maj','min','min','maj','maj','min','dim'])[i]}));
export const ROMAN={major:['I','ii','iii','IV','V','vi','vii°'],minor:['i','ii°','III','iv','v','VI','VII']};
/** Chords that often come after another one, by step of the key: what the chord menu offers first. */
const NEXT={major:{0:[4,5,3],1:[4,3,0],2:[5,3,1],3:[0,4,1],4:[0,5,3],5:[3,4,1],6:[0,5,4]},minor:{0:[5,6,3],1:[4,6,0],2:[6,5,3],3:[0,4,6],4:[0,5,3],5:[6,2,0],6:[0,2,5]}};
export function likely(prev,p=S.p){const K=keyChords(p);if(!prev)return[K[0],K[5],K[3]];const i=K.findIndex(c=>c.r===prev.r);return(NEXT[p.mode][i<0?0:i]).map(k=>K[k])}
/** Until the song has chords of its own, the players use four that fit its key, one for each bar. */
export const stock=(p=S.p)=>{const K=keyChords(p),L=p.mode==='minor'?[0,5,2,6]:[0,4,5,3];return L.map(i=>K[i])};
export function chordAt(b,p=S.p){const C=p.chords;if(!C?.length){const L=stock(p);return L[((Math.floor(b/barLen(p)+1e-6)%4)+4)%4]}let c=C[0];for(const x of C)if(x.b<=b+1e-6)c=x;else break;return c}
/** Places where the chord changes between a and z. */
const changes=(a,z,p)=>{const C=p.chords,out=[a];if(C?.length){for(const c of C)if(c.b>a+1e-6&&c.b<z-1e-6)out.push(c.b)}else{const bl=barLen(p);for(let b=(Math.floor(a/bl+1e-6)+1)*bl;b<z-1e-6;b+=bl)out.push(b)}return out};

/* ---- the players ---- */
export const PLAYERS=[
 {id:'nell',name:'Nell',kind:'bass',tag:'Solid roots',patch:'b-finger',st:'root',cx:.35,ld:.7},
 {id:'cole',name:'Cole',kind:'bass',tag:'Picked and driving',patch:'b-pick',st:'drive',cx:.5,ld:.85},
 {id:'tess',name:'Tess',kind:'bass',tag:'Funky and busy',patch:'b-finger',st:'funk',cx:.55,ld:.7},
 {id:'abel',name:'Abel',kind:'bass',tag:'Walking lines',patch:'b-finger',st:'walk',cx:.4,ld:.6},
 {id:'rue',name:'Rue',kind:'bass',tag:'Synth pulse',patch:'b-moog',st:'pulse',cx:.45,ld:.75},
 {id:'ivy',name:'Ivy',kind:'keys',tag:'Held chords',patch:'k-tine',st:'hold',cx:.3,ld:.55},
 {id:'hugo',name:'Hugo',kind:'keys',tag:'Piano ballads',patch:'k-grand',st:'ballad',cx:.45,ld:.55},
 {id:'zara',name:'Zara',kind:'keys',tag:'Offbeat stabs',patch:'o-draw',st:'stab',cx:.4,ld:.65},
 {id:'milo',name:'Milo',kind:'keys',tag:'Rolling arpeggios',patch:'s-pluck',st:'arp',cx:.5,ld:.6},
 {id:'fern',name:'Fern',kind:'keys',tag:'Rhythm piano',patch:'k-grand',st:'comp',cx:.5,ld:.7}];
export const playerById=id=>PLAYERS.find(x=>x.id===id)||PLAYERS[0];
export const playerDefaults=id=>{const d=playerById(id);return{who:d.id,cx:d.cx,ld:d.ld,lock:d.kind==='bass'&&['root','drive','funk'].includes(d.st),fills:.3,oct:0,human:.4,seed:1}};
// R root, 5 fifth, 8 octave, 3 third, 7 seventh or octave, A step into the next chord; capital letters and figures only. '.' rest, '-' keep ringing. 16 steps.
const BASS={
 root:['R---------------','R-------R-------','R-------R---R---','R-----R-R---5---','R---R-R-R---5-8-'],
 drive:['R---R---R---R---','R-R-R-R-R-R-R-R-','R-R-R-R-R-R-R-A-','R-R-R-R-R-R-5-A-','R-RRR-R-R-R-8-A-'],
 funk:['R-----R---------','R--R--8-----R---','R--R..8.--R--5A.','R..R.R8...R..58A','R.RR..8R..5R.78A'],
 walk:['R-------5-------','R---3---5---A---','R---3---5---A---','R---5---8---A---','R--R3---5--57-A-'],
 pulse:['R-------R-------','R---R---R---R---','R.R.R.R.R.R.R.R.','R.R.8.R.R.R.8.R.','RR8RRR8RRR8RRR8R']};
const COMP=[['X---------------'],['X-------X-------'],['X-----X---------','X---X---X---X---'],['X-----X---X-----','X---X-X---X-X---'],['X--X--X---X--X--','X-X-X--X--X-X-X-']];
const STAB=['....X.......X...','..X...X...X...X.','..X...X...X..XX.','..X.X.X...X.X.X.','.XX..XX..XX..XX.'];
const cache=new Map();
/** Close positions for each chord, moving as little as possible from one to the next. */
function voice(c,prev,lo=55,hi=76){const K=KINDS[c.q].map(x=>(c.r+x)%12);let best=null,bs=1e9;for(let base=lo;base<lo+12;base++){const v=[];let at=base;for(let i=0;i<K.length;i++){let q=1e9;for(const k of K)if(!v.some(n=>n%12===k)){const n=at+(((k-at)%12)+12)%12;if(n<q)q=n}v.push(q);at=q+1}if(v.at(-1)>hi)continue;const s=prev?v.reduce((a,n)=>a+Math.min(...prev.map(m=>Math.abs(m-n))),0)+Math.abs(v[0]-prev[0])*.3:Math.abs(v[0]-60);if(s<bs){bs=s;best=v}}return best||K.map(k=>60+k)}
/** Where the drummer's kick falls between beats a and z of the song. */
function kicks(a,z,p){const out=[];for(const t of p.tracks){if(t.mute||t.type!=='drummer'&&t.inst?.e!=='drm')continue;for(const r of t.regions){if(r.mute||rEnd(r)<=a||r.start>=z||r.type==='audio'||r.type==='band')continue;const N=r.type==='drum'?drumNotes(r):r.notes||[],off=r.off||0;for(let k=0;k*r.len<rTotal(r)-1e-6;k++){const o=r.start+k*r.len;if(o>=z||o+r.len<=a)continue;for(const n of N)if((n.p===36||n.p===35)&&n.s>=off-1e-6&&n.s<off+r.len){const b=o+n.s-off;if(b>=a-.03&&b<z-.03&&b<rEnd(r))out.push(b)}}}}return[...new Set(out.map(b=>Math.round(b*8)/8))].sort((x,y)=>x-y)}
/** Notes of a player's region, in beats from the start of its content. */
export function bandNotes(r,p=S.p){const d=r.band,off=r.off||0,len=off+rTotal(r),org=r.start-off,who=playerById(d.who),lock=who.kind==='bass'&&d.lock;
  const K=lock?kicks(org,org+len,p):[],key=JSON.stringify([d,org,len,p.chords,p.key,p.mode,p.sig,K]);let hit=cache.get(key);if(hit)return hit;
  const bl=barLen(p),st=Math.round(bl*4),out=[],V=.42+d.ld*.5,dice=rng(d.seed*7919+who.id.charCodeAt(0)*31+who.id.charCodeAt(1)),hu=d.human,L=clamp(Math.floor(d.cx*5),0,4);
  const put=(n,s,l,v=1,tight)=>{if(s>=len-1e-6||s<-1e-6)return;out.push({p:clamp(n,0,127),s:Math.max(0,s+(dice()-.5)*.03*hu*(tight?.4:1)),l:Math.max(.08,Math.min(l,len-s)),v:clamp(v*V*(1+(dice()-.5)*.2*hu),.08,1)})};
  const b0=Math.floor(org/bl+1e-6),b1=Math.ceil((org+len)/bl-1e-6);
  if(who.kind==='bass'){const low=r=>{let n=24+r+12*d.oct;while(n<28+12*d.oct)n+=12;return n>39+12*d.oct?n-12:n};
    for(let k=b0;k<b1;k++){const o=k*bl,rep=(k%4===3)&&dice()<d.fills,row=BASS[who.st][clamp(L+(rep?1:0),0,4)];
      let N=[];if(lock){const H=K.filter(b=>b>=o-1e-6&&b<o+bl-1e-6);if(H.length){N=H.map((b,i)=>({s:b-o,c:i&&L>2&&dice()<.3?'5':'R'}));if(!N.some(n=>n.s<.05))N.unshift({s:0,c:'R'});if(L>1&&N.at(-1).s<bl-1)N.push({s:bl-(L>2?.5:1),c:'A'});if(L===4)N.push({s:bl/2+.75,c:'8'});if(who.st==='drive')for(let i=0;i<st;i+=2)if(!N.some(n=>Math.abs(n.s-i/4)<.2))N.push({s:i/4,c:'R'});N.sort((a,b)=>a.s-b.s)}}
      if(!N.length)for(let i=0;i<st;i++){const c=row[i%16];if(c!=='.'&&c!=='-')N.push({s:i/4,c,end:(()=>{let j=i+1;while(j<st&&row[j%16]==='-')j++;return j/4})()})}
      // A chord that starts where the pattern has nothing still gets its root.
      for(const b of changes(o,o+bl,p))if(!N.some(n=>Math.abs(n.s-(b-o))<.13)&&b-o>1e-6)N.push({s:b-o,c:'R'});N.sort((a,b)=>a.s-b.s);
      N.forEach((n,i)=>{const at=o+n.s,c=chordAt(at,p),I=KINDS[c.q],root=low(c.r),nx=chordAt(o+(N[i+1]?.s??bl),p);let q=root;if(n.c==='5')q=root+(I.find(x=>x>=6&&x<=8)||7);else if(n.c==='8')q=root+12;else if(n.c==='3')q=root+I[1];else if(n.c==='7')q=root+(I[3]||12);else if(n.c==='A'){const t=low(nx.r);q=t===root?root+(dice()<.5?7:-1):t+(root<t?-1:1);if(q<24)q+=12}
        const l=Math.min((n.end??N[i+1]?.s??bl)-n.s,(N[i+1]?.s??bl)-n.s)*(who.st==='pulse'?.8:who.st==='funk'?.75:.94);put(q,at-org,l,n.s<.05?1:n.c==='A'?.78:.88,1)})}}
  else{let prev=null;for(let k=b0;k<b1;k++){const o=k*bl,C=changes(o,o+bl,p),seg=C.map((b,i)=>({b,z:C[i+1]??o+bl,c:chordAt(b,p)}));for(const s of seg){s.v=voice(s.c,prev,55+12*d.oct,79+12*d.oct);prev=s.v}
      const at=b=>seg.findLast(s=>s.b<=b+1e-6)||seg[0],full=(s,b,l,v,q=s.v)=>q.forEach((n,i)=>put(n,b-org+i*.012*hu,l,v*(i===q.length-1?1:.9)));
      if(who.st==='hold')for(const s of seg){full(s,s.b,(s.z-s.b)*.97,.85);if(L>1)put(s.c.r+36+12*d.oct,s.b-org,(s.z-s.b)*.97,.75);if(L>2&&s.z-s.b>=2)put(s.v.at(-1)+(dice()<.5?0:12),s.z-1-org,.9,.6)}
      else if(who.st==='ballad')for(const s of seg){put(s.c.r+36+12*d.oct,s.b-org,(s.z-s.b)*.97,.9);if(L>2)put(s.c.r+24+12*d.oct,s.b-org,(s.z-s.b)*.97,.7);const step=L>2?.5:1;for(let b=s.b,i=0;b<s.z-1e-6;b+=step,i++){if(L<1&&i)break;if(L<4)full(s,b,step*.92,i?.62:.85);else put([...s.v,s.v[0]+12][i%(s.v.length+1)],b-org,1,.7)}}
      else if(who.st==='arp'){const step=L>2?.25:L>0?.5:1;for(let b=o,i=0;b<o+bl-1e-6;b+=step,i++){const s=at(b),q=[...s.v,s.v[0]+12],m=q.length*2-2,j=i%m;put(q[j<q.length?j:m-j],b-org,step*.9,i%4?.68:.9)}}
      else{const R=who.st==='stab'?STAB[L]:COMP[L][k%COMP[L].length],on=[];for(let i=0;i<st;i++)if(R[i%16]==='X')on.push(o+i/4);if(who.st==='comp')for(const s of seg)if(!on.some(b=>Math.abs(b-s.b)<.13))on.push(s.b);on.sort((a,b)=>a-b);on.forEach((b,i)=>{const s=at(b);full(s,b,who.st==='stab'?.22:Math.min((on[i+1]??o+bl)-b,s.z-b)*.85,i?.8:.95)});if(who.st==='comp')for(const s of seg)put(s.c.r+36+12*d.oct,s.b-org,(s.z-s.b)*.9,.8)}}}
  out.sort((a,b)=>a.s-b.s);if(cache.size>120)cache.clear();cache.set(key,out);return out}

/* ---- working chords out from notes ---- */
/** The chord that fits a weight for each of the twelve notes best, or null. */
export function nameChord(W,bass=-1){let sum=0;for(const w of W)sum+=w;if(sum<=0)return null;let best=null,bs=-1e9;for(let r=0;r<12;r++)for(const q of['maj','min','7','min7','maj7','sus4','dim','5']){const I=KINDS[q];let s=0;for(let k=0;k<12;k++)s+=I.includes(((k-r)%12+12)%12)?W[k]/sum:-W[k]/sum*1.1;s-=I.filter(x=>W[(r+x)%12]/sum<.04).length*.22;s+=(W[r]/sum)*.25+(bass===r?.18:0);s-=I.length>3?.09:0;if(q==='5')s-=.12;if(q==='sus4'||q==='dim')s-=.07;if(s>bs){bs=s;best={r,q}}}return bs>.15?{...best,sure:bs}:null}
/** Chords from played notes [{p, b, l, v}] in song beats: one for each half bar, joined where they stay the same. */
export function findChords(N,a,z,p=S.p){const bl=barLen(p),half=bl/2,out=[],hearing=(b,e)=>{const W=new Array(12).fill(0);let low=999,at=9;for(const n of N){const o=Math.min(n.b+n.l,e)-Math.max(n.b,b);if(o<=.05)continue;W[n.p%12]+=Math.min(o,2)*(n.v??.8)*(n.p<48?1.3:1);if(o>.2&&(n.p<low-2||n.p<low&&n.b<=at)){low=n.p;at=n.b}}return{W,bass:low<999?low%12:-1,c:nameChord(W,low<999?low%12:-1)}},fit=(c,W)=>{const s=W.reduce((x,y)=>x+y,0);return s?KINDS[c.q].reduce((x,k)=>x+W[(c.r+k)%12],0)/s:1};
  for(let b=Math.floor(a/bl+1e-6)*bl;b<z-1e-6;b+=bl){const all=hearing(b,b+bl),x=hearing(b,b+half),y=hearing(b+half,b+bl);
    // One chord for the bar, unless its second half clearly has another: other notes, over another bass.
    if(all.c&&!(x.c&&y.c&&x.c.r!==y.c.r&&(fit(x.c,y.W)<.62||fit(y.c,x.W)<.62)&&x.bass!==y.bass))out.push({b,r:all.c.r,q:all.c.q});else{if(x.c)out.push({b,r:x.c.r,q:x.c.q});if(y.c)out.push({b:b+half,r:y.c.r,q:y.c.q})}}
  return out.filter((c,i)=>{const q=out[i-1];return!(q&&q.r===c.r&&q.q===c.q)})}
