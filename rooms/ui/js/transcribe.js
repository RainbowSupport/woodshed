// Turns the note model's frame-by-frame guesses into notes, and finds drum hits. Pure functions: run in a worker and in tests.
import {onsets} from './stretch.js';
export const SR=22050,WIN=43844,HOP=WIN-30*256;const FR=172,CUT=15,KEEP=FR-2*CUT,LOW=21,N=88;

/** Runs `infer(window)` -> {note,onset} (each FR x 88) over the whole recording and stitches the middles together. */
export async function activations(x,infer,progress){
  const wins=Math.max(1,Math.ceil(x.length/HOP)),F=wins*KEEP,note=new Float32Array(F*N),onset=new Float32Array(F*N),w=new Float32Array(WIN),pre=CUT*256;
  for(let k=0;k<wins;k++){w.fill(0);const a=k*HOP-pre;for(let i=Math.max(0,-a);i<WIN&&a+i<x.length;i++)w[i]=x[a+i];const o=await infer(w);
    note.set(o.note.subarray(CUT*N,(CUT+KEEP)*N),k*KEEP*N);onset.set(o.onset.subarray(CUT*N,(CUT+KEEP)*N),k*KEEP*N);progress?.((k+1)/wins)}
  return{note,onset,F}}
/** Centre of output frame f, in seconds. */
export const frameSec=f=>{const k=Math.floor(f/KEEP);return Math.max(0,(k*HOP+(f-k*KEEP)*HOP/KEEP)/SR)};

/** Notes from activations. sens 0..1: higher keeps quieter notes. Follows the Basic Pitch decoder: start at onset peaks, hold while the note stays active. */
export function decode({note,onset,F},{sens=.5,lo=LOW,hi=LOW+N-1,min=.07}={}){
  const thO=.75-.5*sens,thF=.45-.3*sens,TOL=11,minF=Math.max(3,Math.round(min/(HOP/KEEP/SR))),a=lo-LOW,b=hi-LOW,on=new Float32Array(onset),rest=new Float32Array(note),out=[];
  let mo=0,md=0;const df=new Float32Array(F*N);for(let f=2;f<F;f++)for(let p=a;p<=b;p++){const i=f*N+p,d=Math.max(0,Math.min(note[i]-note[i-N],note[i]-note[i-2*N]));df[i]=d;if(d>md)md=d;if(onset[i]>mo)mo=onset[i]}
  if(md>0)for(let i=0;i<on.length;i++)on[i]=Math.max(on[i],df[i]*mo/md);
  const wipe=(f,p)=>{const i=f*N+p;rest[i]=0;if(p<N-1)rest[i+1]=0;if(p>0)rest[i-1]=0},avg=(s,e,p)=>{let v=0;for(let f=s;f<e;f++)v+=note[f*N+p];return v/(e-s)};
  for(let f=F-2;f>=0;f--)for(let p=b;p>=a;p--){const i=f*N+p,v=on[i];if(v<thO||(f&&on[i-N]>=v)||on[i+N]>v)continue;
    let e=f+1,k=0;while(e<F-1&&k<TOL){if(rest[e*N+p]<thF)k++;else k=0;e++}e-=k;if(e-f<=minF)continue;for(let q=f;q<e;q++)wipe(q,p);out.push({f0:f,f1:e,p:p+LOW,a:avg(f,e,p),on:v})}
  // What is still active had no clear start: soft or slurred notes.
  const L=[];for(let f=1;f<F-1;f++)for(let p=a;p<=b;p++)if(rest[f*N+p]>thF)L.push(f*N+p);L.sort((i,j)=>note[j]-note[i]);
  for(const i of L){if(rest[i]<=thF)continue;const f=i/N|0,p=i%N;wipe(f,p);let e=f+1,k=0;while(e<F-1&&k<TOL){if(rest[e*N+p]<thF)k++;else k=0;wipe(e,p);e++}const f1=e-k;let s=f-1;k=0;while(s>0&&k<TOL){if(rest[s*N+p]<thF)k++;else k=0;wipe(s,p);s--}const f0=s+1+k;if(f1-f0>minF)out.push({f0,f1,p:p+LOW,a:avg(f0,f1,p),on:0})}
  return out.map(n=>({p:n.p,s:frameSec(n.f0),e:frameSec(n.f1),a:n.a,on:n.on})).sort((x,y)=>x.s-y.s||y.a-x.a)}

/** Joins notes split by a flicker, and drops overtones and undertones of stronger notes. */
export function tidy(L){const O=[...L].sort((a,b)=>a.s-b.s),J=[];for(const n of O){const l=J.findLast(m=>m.p===n.p);if(l&&n.s-l.e<.06&&(n.on<.35&&n.a<l.a*1.1||n.s-l.s<.16&&n.on<.65&&n.on<l.on)){l.e=Math.max(l.e,n.e);continue}J.push({...n})}
  return J.filter(n=>{const d=n.e-n.s;if(!n.on&&d<.2)return false;if(J.some(m=>m.p===n.p&&m!==n&&n.on<.35&&n.a<m.a*.6&&n.s>=m.s&&n.s-m.e<.12))return false;
    return!J.some(m=>{if(m===n)return false;const k=n.p-m.p,ov=Math.min(m.e,n.e)-Math.max(m.s,n.s);return ov>.5*d&&([12,19,24,28,31,34,36].includes(k)&&(n.on<.5&&n.a<m.a*.62||n.a<m.a*.4)||[-12,-24].includes(k)&&n.on<.62&&n.a<m.a*.72)})})}

/** Keeps one note at a time: the strongest line. */
export function mono(L){
  const O=[...L].sort((x,y)=>x.s-y.s);
  // Overtones of a stronger note that sounds at the same time are not separate notes.
  const G=O.filter(n=>!O.some(m=>m!==n&&[12,19,24,28,31,36].includes(n.p-m.p)&&m.a>n.a*.65&&Math.min(m.e,n.e)-Math.max(m.s,n.s)>.6*(n.e-n.s)));const out=[];
  for(const n of G){let c={...n},drop=false;while(out.length){const l=out.at(-1);if(l.e<=c.s+.005)break;const ov=Math.min(l.e,c.e)-c.s;
      if(c.a<l.a*.6&&ov>.5*(c.e-c.s)){drop=true;break}
      if(c.s-l.s<.045){if((c.e-c.s)*c.a>(l.e-l.s)*l.a){out.pop();continue}drop=true;break}l.e=c.s;break}if(!drop)out.push(c)}
  return out.filter(n=>n.e-n.s>.05)}

/** Loudness of each note's attack, 0.25..1. */
export function velocities(x,sr,L){const R=L.map(n=>{const a=Math.max(0,Math.round((n.s-.01)*sr)),b=Math.min(x.length,a+Math.round(.09*sr));let s=0;for(let i=a;i<b;i++)s+=x[i]*x[i];return 10*Math.log10(s/Math.max(1,b-a)+1e-9)}),top=Math.max(...R);
  // The model levels every stretch of audio, so near-silence can turn up faint tails as full notes.
  return L.map((n,i)=>({...n,db:R[i]-top,v:Math.max(.25,Math.min(1,.95+(R[i]-top)/32))})).filter(n=>n.db>-38)}

function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
  for(let L=2;L<=n;L<<=1){const a=-2*Math.PI/L;for(let i=0;i<n;i+=L)for(let k=0;k<L/2;k++){const c=Math.cos(a*k),s=Math.sin(a*k),p=i+k,q=p+L/2,x=re[q]*c-im[q]*s,y=re[q]*s+im[q]*c;re[q]=re[p]-x;im[q]=im[p]-y;re[p]+=x;im[p]+=y}}}

/** Drum hits: every attack becomes a kick, snare or hi-hat by where its energy sits. x at 22050 Hz. */
export function drums(x,sr,sens=.5){
  const PAD=Math.round(.1*sr),y=new Float32Array(x.length+PAD);y.set(x,PAD);const n=1024,T=onsets([y],sr,.35+sens*.5).map(t=>t-PAD/sr);
  const H=T.map(t=>{const a=Math.round(t*sr)-20,re=new Float64Array(n),im=new Float64Array(n);for(let i=0;i<n;i++)re[i]=(x[a+i]||0)*(.5+.5*Math.cos(Math.PI*i/n));fft(re,im);const P=[0,0,0];for(let j=1;j<n/2;j++){const f=j*sr/n;P[f<120?0:f<2000?1:2]+=re[j]**2+im[j]**2}const s=P[0]+P[1]+P[2]+1e-12;return{t:Math.max(0,t),lo:P[0]/s,hi:P[2]/s,H:P[2],s}});
  if(!H.length)return[];const top=Math.max(...H.map(h=>h.s)),K=[];
  for(const h of H){h.db=10*Math.log10(h.s/top);if(h.db<-20-sens*20)continue;h.k=h.hi>.62?42:h.lo>.24?36:38;K.push(h)}
  const hats=K.filter(h=>h.k===42),med=L=>[...L].sort((a,b)=>a-b)[L.length>>1],ref=hats.length?med(hats.map(h=>h.H)):0,out=[],hit=(h,p,v)=>out.push({p,s:h.t,e:h.t+.1,a:v,v}),vel=db=>Math.max(.3,Math.min(1,.95+db/34));
  for(const h of K){hit(h,h.k,h.k===42?Math.min(.8,vel(h.db)+.25):vel(h.db));if(h.k===36&&ref&&h.H>ref*.45){hit(h,42,.6);h.hat=true}}
  // A hi-hat under a snare can't be heard apart, but a steady pattern gives it away: hats evenly before and after.
  if(hats.length>3){const G=K.filter(h=>h.k===42||h.hat),d=med(G.slice(1).map((h,i)=>h.t-G[i].t));for(const h of K)if(h.k===38||h.k===36&&!h.hat){const near=t=>G.some(g=>Math.abs(g.t-t)<.03);for(const q of[d,d/2])if(near(h.t-q)&&near(h.t+q)){hit(h,42,.55);break}}}
  return out.sort((a,b)=>a.s-b.s)}
