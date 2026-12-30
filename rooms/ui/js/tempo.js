// Works out the tempo, time signature and key of what is being played: from the sound of an input, from keys being struck, or both.
const N=1024,KEEP=14,LONG=40,BACK=3;
function fft(re,im,N=1024){for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let l=2;l<=N;l<<=1){const a=-2*Math.PI/l,H=l>>1;for(let k=0;k<H;k++){const c=Math.cos(a*k),s=Math.sin(a*k);for(let i=k;i<N;i+=l){const q=i+H,x=re[q]*c-im[q]*s,y=re[q]*s+im[q]*c;re[q]=re[i]-x;im[q]=im[i]-y;re[i]+=x;im[i]+=y}}}}
export class TempoEar{
  constructor(sr,long=LONG){this.long=long;this.sr=sr;this.hop=Math.round(sr/200);this.rate=sr/this.hop;this.win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
    // Bands a third of an octave wide, from 60 Hz up.
    this.edge=[];for(let f=60;f<Math.min(14000,sr/2);f*=1.26){const k=Math.max(1,Math.round(f*N/sr));if(k!==this.edge.at(-1))this.edge.push(k)}this.clear()}
  clear(){this.rise=new Map();this.hits=[];this.past=[];this.tail=new Float32Array(0);this.t=null;this.now=0}
  /** Samples of one channel; time is that of the first one, in seconds on the audio clock. */
  push(x,time){if(this.t!=null&&Math.abs(this.t+this.tail.length/this.sr-time)>.02){this.tail=new Float32Array(0);this.t=null;this.past=[]}
    this.t??=time;const b=new Float32Array(this.tail.length+x.length);b.set(this.tail);b.set(x,this.tail.length);let o=0;const re=new Float32Array(N),im=new Float32Array(N);
    for(;o+N<=b.length;o+=this.hop){let e=0;for(let i=0;i<N;i++){const v=b[o+i];e+=v*v;re[i]=v*this.win[i];im[i]=0}fft(re,im);
      const m=[];for(let k=0;k+1<this.edge.length;k++){let s=0;for(let q=this.edge[k];q<this.edge[k+1];q++)s+=re[q]*re[q]+im[q]*im[q];m.push(Math.log1p(300*Math.sqrt(s/(this.edge[k+1]-this.edge[k]))/N*4))}
      const old=this.past.length>=BACK?this.past[this.past.length-BACK]:null;let up=0;if(old&&e/N>2e-7)for(let k=0;k<m.length;k++)up+=Math.max(0,m[k]-old[k]);this.past.push(m);if(this.past.length>BACK)this.past.shift();
      this.rise.set(Math.round((this.t+(o+N/2)/this.sr)*this.rate),up)}
    this.tail=b.slice(o);this.t+=o/this.sr;this.now=Math.max(this.now,this.t);const old=(this.now-this.long)*this.rate;for(const k of this.rise.keys()){if(k>=old)break;this.rise.delete(k)}}
  /** A key struck at this time. */
  hit(time,v=.8){this.hits.push([time,v]);this.now=Math.max(this.now,time)}
  /** One value per step of the grid: how strongly something starts there. */
  curve(now,KEEP=14){const R=this.rate,a=Math.round((now-KEEP)*R),n=Math.round(KEEP*R)+1,o=new Float32Array(n),x=new Float32Array(n);let top=0;for(const[k,v]of this.rise)if(k>=a&&k-a<n)x[k-a]=v;
    let run=0;const W=Math.round(.12*R);const sum=new Float64Array(n+1);for(let i=0;i<n;i++)sum[i+1]=sum[i]+x[i];for(let i=0;i<n;i++){const l=Math.max(0,i-W),r=Math.min(n,i+W+1);run=Math.max(0,x[i]-1.15*(sum[r]-sum[l])/(r-l));o[i]=run;top=Math.max(top,run)}
    // Only the peaks matter, and a loud one should not drown the rest.
    const c=new Float32Array(n);const add=(p,v)=>{for(let d=-6;d<=6;d++){const i=Math.round(p)+d;if(i>=0&&i<n)c[i]+=v*Math.exp(-((i-p)**2)/8)}};let count=0,first=null,last=null;const mark=i=>{count++;first=first==null?i:Math.min(first,i);last=Math.max(last??i,i)};
    if(top>1.2){let prev=-99;for(let i=2;i<n-2;i++)if(o[i]>top*.12&&o[i]>.5&&o[i]>=o[i-1]&&o[i]>o[i+1]&&i-prev>.045*R){prev=i;add(i,(o[i]/top)**1.2);mark(i)}}
    this.hits=this.hits.filter(h=>h[0]>now-this.long);let g=-9;for(const[t,v]of this.hits.filter(h=>h[0]>now-KEEP).sort((p,q)=>p[0]-q[0])){const i=t*R-a;add(i,.05+.95*v**1.6);if(i-g>.045*R){g=i;mark(i)}}
    return{c,count,first,last}}
  /** {bpm, sure 0..1, hits, idle: seconds since the last one}, with bpm null while there is too little to go on. */
  estimate(now=this.now){const{c,count,first,last}=this.curve(now),R=this.rate;const idle=last==null?null:KEEP-last/R;if(count<5||last-first<2.2*R)return{bpm:null,sure:0,hits:count,idle};
    const s=c.subarray(Math.max(0,Math.floor(first)-8),Math.min(c.length,Math.ceil(last)+9)),n=s.length;let mean=0;for(const v of s)mean+=v;mean/=n;const M=Math.min(n-1,Math.ceil(R*6.2)),ac=new Float32Array(M+2);let zero=0;for(let i=0;i<n;i++)zero+=(s[i]-mean)**2;
    for(let l=0;l<=M;l++){let q=0;for(let i=0;i+l<n;i++)q+=(s[i]-mean)*(s[i+l]-mean);ac[l]=q/zero*(n/(n-l))**.5}
    const at=l=>{const i=Math.floor(l),f=l-i;return i+1>M?null:ac[i]*(1-f)+ac[i+1]*f};
    const score=(b,K,fine)=>{const T=R*60/b;let q=0,w=0;for(let k=1;k<=K;k++){const v=at(k*T);if(v==null)break;const g=fine?1:[1,.9,.5,.8][k-1];q+=g*v;w+=g}return w?q/w:0};
    // Notes that split a beat in three but not in two usually mean that the beat was taken half as long again as it is.
    const thirds=b=>{const T=R*60/b;return Math.min(Math.max(0,(at(T/3)+at(2*T/3))/2-at(T/2)),Math.max(0,at(2*T/3)-at(T)+.08))};
    // Nothing repeats after a length that falls between the notes, as five quarters taken for four beats would.
    const off=b=>{const T=R*60/b;return Math.max(0,-.01-at(T))+Math.max(0,-.01-at(2*T))};
    let best=0,B=null;for(let b=50;b<=200;b*=1.004){const q=Math.max(0,score(b,4)-2*thirds(b)-off(b))*Math.exp(-.5*(Math.log2(b/108)/.62)**2);if(q>best){best=q;B=b}}if(!B)return{bpm:null,sure:0,hits:count,idle};
    let f=-1,F=B;for(let b=B*.975;b<=B*1.025;b+=.05){const q=score(b,8,true);if(q>f){f=q;F=b}}
    return{bpm:F,sure:Math.max(0,Math.min(1,(score(F,4)-.08)/.45))*Math.min(1,(last-first)/R/5),hits:count,idle}}
  /** Looks further back than the tempo needs, for what only shows over many bars: {bpm (finer), sig:[n,d]|null, sure 0..1}. In 6/8 the beat is three eighths long. Slower, so for now and then. */
  bars(bpm,now=this.now){const none={bpm,sig:null,sure:0},{c,count,first,last}=this.curve(now,this.long),R=this.rate;if(!bpm||count<8||(last-first)/R<9*60/bpm)return none;
    const s=c.subarray(Math.max(0,Math.floor(first)-8),Math.min(c.length,Math.ceil(last)+9)),n=s.length;let mean=0,zero=0;for(const v of s)mean+=v;mean/=n;for(let i=0;i<n;i++)zero+=(s[i]-mean)**2;const got=new Map();
    const one=l=>{let q=got.get(l);if(q===undefined){q=0;if(l<n)for(let i=0;i+l<n;i++)q+=(s[i]-mean)*(s[i+l]-mean);q=q/zero*(n/(n-l))**.8;got.set(l,q)}return q},at=l=>{if(l>n*.72)return null;const i=Math.floor(l),f=l-i;return one(i)*(1-f)+one(i+1)*f};
    // A little to either side of each count, since nobody plays like a clock.
    const near=l=>{const v=at(l);if(v==null)return null;const w=Math.max(2,l*.008);let m=v;for(const d of[-2*w,-w,w,2*w])m=Math.max(m,(at(l+d)??-1)*(Math.abs(d)>w?.85:.95));return m};
    // The bar first: the sound of a bar comes back after one bar and after two, and not as much in between.
    let T=R*60/bpm;const S=[];for(let k=1;k<=16;k++)S[k]=near(k*T);const have=k=>S[k]!=null,rate=k=>{let q=0,w=0,o=0,u=0;for(let j=2;j<=Math.min(16,k*3+1);j++)if(have(j)){if(j%k===0){q+=S[j];w++}else if(!(k===4&&j%2===0)){o+=S[j];u++}}return w&&u?q/w-o/u:-1};
    const L=[[4,1.12],[3,1],[5,.85],[7,.8]].map(([k,g])=>[k,rate(k)*g]).sort((a,b)=>b[1]-a[1]);let[k,q]=L[0],sig=null;
    // Seven eighths: the bar comes back in the middle of a beat.
    const half=(near(3.5*T)??-1)+(near(7*T)??-1),even=Math.max((near(3*T)??-1)+(near(6*T)??-1),(near(4*T)??-1)+(near(8*T)??-1));
    const t3=((at(T/3)??0)+(at(2*T/3)??0))/2,t2=at(T/2)??0,three=t3>.1&&t3>t2+.12;let sure=Math.max(0,Math.min(1,(q-.03)/.22))*Math.max(.25,Math.min(1,(q-L[1][1])/.08));
    if(half>even+.12&&half>.3){sig=[7,8];sure=Math.min(1,(half-even)/.4);k=3.5}else if(q>.03){sig=three&&(k===4||k===2)?[6,8]:[k,4]}else sure=0;
    // Three quarters and six eighths have the same notes. It is six eighths only when the middle of the bar is the stronger place.
    if(sig&&sig[1]===8&&sig[0]===6&&((at(2*T/3)??0)+(at(4*T/3)??0))/2>(at(T)??0)-.04&&bpm*1.5<200){sig=[3,4];k=3;T*=2/3;bpm*=1.5}
    // Is the bar cut the way that count says? Its pieces must fall on notes. If another cut fits clearly better, the bar was right and the beat was not.
    if(sig){const bars=k*T,cut=(B,m)=>{let q=0;for(let i=1;i<m;i++)q+=at(i*B/m)??0;return q/(m-1)};let W=null;
      for(const B of k===4?[bars,bars/2]:[bars]){if(B<R*1.1||B>R*4.5||(at(B)??0)<.75*(at(bars)??0))continue;const own=Math.max(cut(B,B===bars?2*k:k),cut(B,B===bars?4*k:2*k));for(const[m,g]of[[5,'5/8'],[6,'6'],[7,'7/8'],[8,'4/4'],[10,'5/4']]){const e=60*R*m/B;if(e<130||e>420||g==='5/8')continue;const v=cut(B,m)-own;if(v>.07&&(!W||v>W.v))W={v,m,B}}}
      if(W&&!(sig[1]===4&&k===3&&W.m===6)){const{m,B}=W;if(m===6){const by3=at(B/2)??0,by2=((at(B/3)??0)+(at(2*B/3)??0))/2;if(by3>by2+.04){sig=[6,8];k=2;T=B/2}else{sig=[3,4];k=3;T=B/3}}else if(m===7){sig=[7,8];k=3.5;T=B/3.5}else{sig=[m/2,4];k=m/2;T=B/k}bpm=R*60/T;sure=Math.min(.8,.35+W.v*2)}}
    sure*=Math.min(1,(last-first)/T/(k*4));
    // Then the tempo, from bars that lie further and further apart.
    let F=bpm;for(const[K,w]of[[2,.012],[4,.005],[8,.0025]]){const l=k*K*T;if(at(l)==null)break;let b=-9,B=F;for(let d=-w;d<=w;d+=w/16){let v=0;for(let m=Math.ceil(K/2);m<=K;m++)v+=at(k*m*R*60/(F*(1+d)))??0;if(v>b){b=v;B=F*(1+d)}}if(b/(K-Math.ceil(K/2)+1)<.05)break;F=B}
    return{bpm:F,sig,sure}}
  /** Where the beats fell, in seconds, for a tempo and a bar of k beats: {beats, first: which of them starts a bar}. Follows a player who speeds up and slows down. */
  beats(bpm,k,now=this.now){const{c,first,last}=this.curve(now,this.long),R=this.rate,n=c.length,T=R*60/bpm,o0=now-this.long;if(first==null||last-first<T*4)return null;let sd=0;for(const v of c)sd+=v*v;sd=Math.sqrt(sd/n)||1;
    // What sounds halfway between two beats supports them too, but less.
    const h=T/2,x=new Float32Array(n);for(let i=0;i<n;i++){const q=Math.round(i+h);x[i]=(Math.min(c[i],sd*6)+.3*Math.min(q<n?c[q]:0,sd*6))/sd}
    const S=new Float32Array(n),P=new Int32Array(n).fill(-1),a=Math.round(T*.85),b=Math.round(T*1.17),cost=new Float32Array(b+1);for(let l=a;l<=b;l++)cost[l]=900*Math.log(l/T)**2;const from=Math.max(0,Math.floor(first)-4),to=Math.min(n-1,Math.ceil(last)+4);
    for(let i=from;i<=to;i++){let m=0,w=-1;for(let l=a;l<=b&&i-l>=from;l++){const v=S[i-l]-cost[l];if(v>m){m=v;w=i-l}}S[i]=x[i]+m;P[i]=w}
    let e=to;for(let i=Math.max(from,Math.floor(to-T));i<=to;i++)if(S[i]>S[e])e=i;const B=[];for(;e>=0;e=P[e])B.unshift(e);
    // Beat one: where the most starts, bar after bar.
    const q=new Float64Array(k),u=new Float64Array(k),top=p=>{let m=0;for(let d=-3;d<=3;d++)m=Math.max(m,c[Math.round(p)+d]||0);return Math.min(m,sd*6)};B.forEach((p,i)=>{q[i%k]+=top(p)+.35*top(p+h);u[i%k]++});let f=0;for(let i=1;i<k;i++)if(q[i]/u[i]>q[f]/u[f])f=i;
    return{beats:B.map(p=>o0+p/R),first:f}}
}
/** Everything about a finished recording: {bpm, sig, sure, key, beats, first} or null. x is one channel. */
export async function listenTo(x,sr,prog){const L=Math.min(x.length,sr*240),D=L/sr,ear=new TempoEar(sr,D+1),K=new KeyEar(sr),N=sr;const all=[];
  for(let o=0,i=0;o<L;o+=N,i++){const w=x.subarray(o,Math.min(L,o+N));ear.push(w,o/sr);K.push(w);if(i%2===1&&i>4){const r=ear.estimate();if(r.bpm&&r.sure>.05)all.push([r.bpm,r.sure])}if(i%4===0){prog?.(o/L);await new Promise(r=>setTimeout(r))}}
  if(!all.length)return null;// the tempo that most of the recording agrees on
  let B=null,q=0;for(const[b]of all){let v=0;for(const[c,s]of all)if(Math.abs(c/b-1)<.03)v+=s;if(v>q){q=v;B=b}}const near=all.filter(([c])=>Math.abs(c/B-1)<.03).map(a=>a[0]).sort((a,b)=>a-b);B=near[near.length>>1];
  const g=ear.bars(B),k=g.sig?(g.sig[0]===6?2:g.sig[1]===8?3.5:g.sig[0]):4,six=g.sig?.[0]===6,sev=k===3.5;const t=ear.beats(sev?g.bpm*2:g.bpm,sev?7:k);return{...g,key:K.estimate(),...(t||{beats:[],first:0}),per:sev?7:k,note:six?1.5:sev?.5:1}}
const NK=4096,RATE=11025,MAJ=[5,2,3.5,2,4.5,4,2,4.5,2,3.5,1.5,4],MIN=[5,2,3.5,4.5,2,4,2,4.5,3.5,2,3,2];
const norm=a=>{const m=a.reduce((x,y)=>x+y)/12,d=Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0))||1;return a.map(v=>(v-m)/d)},PM=norm(MAJ),PN=norm(MIN);
/** Listens for the notes themselves and tells which key they fit. */
export class KeyEar{
  constructor(sr){this.step=Math.max(1,Math.round(sr/RATE));this.sr=sr/this.step;this.win=Float32Array.from({length:NK},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/NK));const f=4200/sr,w=Math.tan(Math.PI*f),q=1/(1+Math.SQRT2*w+w*w);this.k=[w*w*q,2*(w*w-1)*q,(1-Math.SQRT2*w+w*w)*q];this.clear()}
  clear(){this.start=null;this.sum=new Float64Array(12);this.low=new Float64Array(12);this.total=0;this.buf=[];this.z=[0,0,0,0];this.n=0}
  push(x){const[b,a1,a2]=this.k,z=this.z;for(const v of x){const y=b*(v+2*z[0]+z[1])-a1*z[2]-a2*z[3];z[1]=z[0];z[0]=v;z[3]=z[2];z[2]=y;if(this.n++%this.step===0)this.buf.push(y)}while(this.buf.length>=NK){this.look();this.buf.splice(0,NK>>1)}}
  look(){const re=new Float32Array(NK),im=new Float32Array(NK);let e=0;for(let i=0;i<NK;i++){const v=this.buf[i];e+=v*v;re[i]=v*this.win[i]}if(e/NK<1e-6)return;fft(re,im,NK);const m=new Float32Array(NK/2);let top=0;const lo=Math.ceil(38*NK/this.sr),hi=Math.min(NK/2-2,Math.floor(1500*NK/this.sr));for(let i=lo-1;i<=hi+1;i++){m[i]=Math.hypot(re[i],im[i]);top=Math.max(top,m[i])}
    const c=new Float64Array(12),P=[];let first=null,s=0;for(let i=lo;i<=hi;i++)if(m[i]>top*.03&&m[i]>m[i-1]&&m[i]>=m[i+1]){const d=.5*(m[i-1]-m[i+1])/(m[i-1]-2*m[i]+m[i+1]),f=(i+d)*this.sr/NK;
      // What a lower note's overtones explain is not a note of its own. The fifth overtone would otherwise turn every minor chord into a major one.
      let v=m[i];for(const[g,A]of P){const h=Math.round(f/g);if(h>1&&h<12&&Math.abs(1200*Math.log2(f/g/h))<35)v-=A*1.1/h**.6}P.push([f,m[i]]);const p=69+12*Math.log2(f/440),r=Math.round(p),k=((r%12)+12)%12;if(first==null&&f<170&&m[i]>top*.22)first=k;if(v<=top*.02||Math.abs(p-r)>.42)continue;v=Math.sqrt(v/top)*Math.min(1,(500/f)**.6);c[k]+=v;s+=v}
    if(!s)return;const fade=.985;for(let i=0;i<12;i++){this.sum[i]=this.sum[i]*fade+c[i]/s;this.low[i]*=fade}if(first!=null){this.low[first]++;this.start??=first}this.total=this.total*fade+1}
  /** A key held on a keyboard: counts at once. */
  note(p,v=.8){const k=((p%12)+12)%12,w=.3+.7*v;this.sum[k]+=w;if(p<55)this.low[k]+=w;this.start??=k;this.total+=.7}
  /** {key 0-11, mode, sure 0..1, or: the runner-up}, or null while too little was heard. */
  estimate(){if(this.total<8)return null;const c=norm([...this.sum].map((v,i)=>v/this.total+.25*this.low[i]/this.total)),L=[],lows=this.low.reduce((x,y)=>x+y)||1;for(let k=0;k<12;k++)for(const[mode,P]of[['major',PM],['minor',PN]]){let q=0;for(let i=0;i<12;i++)q+=P[i]*c[(i+k)%12];q+=.6*this.low[k]/lows+(k===this.start?.08:0);L.push({key:k,mode,q})}
    L.sort((a,b)=>b.q-a.q);const[a,b]=L;return{key:a.key,mode:a.mode,or:{key:b.key,mode:b.mode},sure:Math.max(0,Math.min(1,(a.q-.5)/.35))*Math.max(.2,Math.min(1,(a.q-b.q)/.1))*Math.min(1,this.total/30)}}
}
