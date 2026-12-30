// AudioWorklet processors. Loaded into both the live and the offline context.
const P=(name,defaultValue,minValue,maxValue)=>({name,defaultValue,minValue,maxValue,automationRate:'k-rate'});
class Rec extends AudioWorkletProcessor{
  constructor(){super();this.on=false;this.buf=[];this.n=0;this.port.onmessage=e=>{if(e.data==='stop'){this.flush();this.on=false;this.port.postMessage({done:true})}else if(e.data==='end')this.dead=true;else this.on=true}}
  flush(){if(!this.n)return;const c=this.buf[0].length,o=[];for(let k=0;k<c;k++){const a=new Float32Array(this.n);let i=0;for(const b of this.buf){a.set(b[k],i);i+=b[k].length}o.push(a)}this.port.postMessage({frame:this.f0,ch:o},o.map(a=>a.buffer));this.buf=[];this.n=0}
  process(ins){const i=ins[0];if(this.on){if(!this.n)this.f0=currentFrame;this.buf.push(i.length?i.map(c=>c.slice()):[new Float32Array(128)]);
    if(this.buf.length>1&&this.buf.at(-1).length!==this.buf[0].length){const c=this.buf[0].length,l=this.buf.pop();while(l.length<c)l.push(l[0]);l.length=c;this.buf.push(l)}
    this.n+=128;if(this.n>=4096)this.flush()}return!this.dead}
}
class Comp extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[P('thr',-20,-60,0),P('ratio',3,1,30),P('att',.008,.0005,.3),P('rel',.12,.01,2),P('gain',0,-12,30),P('key',0,0,1),P('low',0,0,1)]}
  constructor(){super();this.e=0;this.k=0;this.m=0;this.a=this.b=0}
  process(ins,outs,p){const i=ins[0],o=outs[0],key=p.key[0]>.5,K=ins[1]?.length?ins[1]:null,low=p.low[0]>.5,q=1-Math.exp(-2*Math.PI*110/sampleRate);if(!i.length&&!key)return true;const t=p.thr[0],R=1-1/p.ratio[0],a=Math.exp(-1/(sampleRate*p.att[0])),r=Math.exp(-1/(sampleRate*p.rel[0])),g=p.gain[0];let e=this.e;const L=i[0]||(this.z??=new Float32Array(1024)),Q=i[1]||L;
    for(let n=0,end=outs[0][0].length;n<end;n++){let x;if(!key)x=Math.max(Math.abs(L[n]),Math.abs(Q[n]));else if(!K)x=0;else if(low){this.a+=((K[1]?(K[0][n]+K[1][n])*.5:K[0][n])-this.a)*q;this.b+=(this.a-this.b)*q;x=Math.abs(this.b)*1.8}else x=Math.max(Math.abs(K[0][n]),Math.abs((K[1]||K[0])[n]));const db=x>1e-6?8.6859*Math.log(x):-120;const d=db-t;let gr=d<-3?0:d>3?d*R:R*(d+3)*(d+3)/12;e=gr>e?a*e+(1-a)*gr:r*e+(1-r)*gr;const m=Math.exp((g-e)*.115129);for(let c=0;c<o.length;c++)o[c][n]=(i[c]||L)[n]*m}
    this.e=e;if(++this.k%24===0)this.port.postMessage(e);return true}
}
/** An amp capture: a small network that was taught to answer like one real amp. It works at the rate it was taught at, so the sound is moved to that rate and back when needed. */
class Sinc{constructor(k){this.k=k;this.b=new Float32Array(4096);this.n=16;this.p=8;const w=this.w=Math.min(1,1/k),T=this.t=new Float32Array(129*16);for(let f=0;f<=128;f++){let s=0;for(let j=0;j<16;j++){const x=j-7-f/128,q=Math.PI*x*w;s+=T[f*16+j]=(Math.abs(q)<1e-9?1:Math.sin(q)/q)*(.5+.5*Math.cos(Math.PI*Math.max(-1,Math.min(1,x/8.5))))}for(let j=0;j<16;j++)T[f*16+j]/=s}}
  push(x,n){if(this.n+n>4096){const d=Math.floor(this.p)-8;this.b.copyWithin(0,d,this.n);this.n-=d;this.p-=d}this.b.set(n===x.length?x:x.subarray(0,n),this.n);this.n+=n}
  pull(o,max){let c=0;while(c<max&&this.p+9<this.n){const a=Math.floor(this.p),f=(this.p-a)*128|0;let s=0;for(let j=0;j<16;j++)s+=this.b[a-7+j]*this.t[f*16+j];o[c++]=s;this.p+=this.k}return c}}
const MODS=new WeakMap();
class Nam extends AudioWorkletProcessor{
  constructor(o){super();const q=o.processorOptions;let m=MODS.get(q.code);if(!m)MODS.set(q.code,m=new WebAssembly.Module(q.code));const x=this.x=new WebAssembly.Instance(m).exports,put=(T,p,d)=>new T(x.memory.buffer,p,d.length).set(d);put(Int32Array,x.dims(q.dims.length),q.dims);put(Float32Array,x.weights(q.w.length),q.w);this.ok=x.setup(q.kind)===1;this.g=q.gain;this.I=x.input();this.O=x.output();this.view();
    if(this.ok)for(let i=0;i<(q.kind===2?190:66);i++){this.a.fill(0);x.run(128)}this.view();if(Math.abs(q.rate-sampleRate)>1){this.up=new Sinc(sampleRate/q.rate);this.dn=new Sinc(q.rate/sampleRate);this.dn.push(new Float32Array(40),40);this.t=new Float32Array(1024)}}
  view(){const b=this.x.memory.buffer;this.a=new Float32Array(b,this.I,128);this.b=new Float32Array(b,this.O,128)}
  process(ins,outs){const i=ins[0][0],o=outs[0][0],n=o.length,g=this.g;if(!this.ok){if(i)o.set(i);return true}
    if(!this.up){for(let k=0;k<n;k+=128){const m=Math.min(128,n-k);if(i)this.a.set(m===n?i:i.subarray(k,k+m));else this.a.fill(0);this.x.run(m);for(let j=0;j<m;j++)o[k+j]=this.b[j]*g}}
    else{if(i)this.up.push(i,n);else this.up.push(this.t.fill(0),n);let c;while((c=this.up.pull(this.a,128))){this.x.run(c);this.dn.push(this.b,c)}const got=this.dn.pull(o,n);for(let j=0;j<got;j++)o[j]*=g}
    for(let k=1;k<outs[0].length;k++)outs[0][k].set(o);return true}
}
/** Hears when something is struck, to the sample: tells the time and how hard. */
class Ear extends AudioWorkletProcessor{constructor(){super();this.p=0;this.slow=1e-6;this.fast=0;this.last=-1}
  process(ins){const i=ins[0][0];if(!i)return true;for(let k=0;k<i.length;k+=32){let e=0;for(let j=k;j<k+32&&j<i.length;j++){const d=i[j]-this.p*.95;this.p=i[j];e+=d*d*1.5+i[j]*i[j]*.25}e/=32;this.fast+=(e-this.fast)*.35;const t=currentTime+k/sampleRate;
      if(this.fast>2.5e-5&&this.fast>this.slow*4.5&&t-this.last>.09){this.last=t;this.port.postMessage({t:t-.001,v:Math.min(1,Math.sqrt(this.fast)*4)});this.slow=this.fast*1.2}
      else this.slow+=(this.fast-this.slow)*(this.fast>this.slow?.012:.004)}return true}}
class Limit extends AudioWorkletProcessor{ // look-ahead brickwall
  static get parameterDescriptors(){return[P('ceil',-.3,-12,0),P('gain',0,0,24)]}
  constructor(){super();this.N=64;this.d=[new Float32Array(256),new Float32Array(256)];this.w=0;this.g=1;this.h=0}
  process(ins,outs,p){const i=ins[0],o=outs[0],c=10**(p.ceil[0]/20),g=10**(p.gain[0]/20),D=this.d,N=this.N;
    for(let n=0,end=outs[0][0].length;n<end;n++){let l=i.length?i[0][n]*g:0,r=i.length?(i[1]||i[0])[n]*g:0;if(!(l>-1e4&&l<1e4&&r>-1e4&&r<1e4)){l=r=0;if(!(this.told>currentTime)){this.told=currentTime+1;this.port.postMessage('bad')}}const pk=Math.max(Math.abs(l),Math.abs(r));const need=pk>c?c/pk:1;
      if(need<this.t||this.h<=0){this.t=need;this.h=N}else this.h--; if(this.t===undefined)this.t=1;
      this.g=this.t<this.g?this.g+(this.t-this.g)*.09:Math.min(this.t,this.g+(1-this.g)*.0004);
      const w=this.w,rd=(w+256-N)&255;D[0][w]=l;D[1][w]=r;this.w=(w+1)&255;
      o[0][n]=Math.max(-c,Math.min(c,D[0][rd]*this.g));if(o[1])o[1][n]=Math.max(-c,Math.min(c,D[1][rd]*this.g))}
    return true}
}
class Gate extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[P('thr',-50,-90,0),P('rel',.12,.01,1)]}
  constructor(){super();this.e=0;this.g=0;this.o=false;this.hold=0}
  process(ins,outs,p){const i=ins[0],o=outs[0];if(!i.length)return true;const t=10**(p.thr[0]/20),a=1-Math.exp(-1/(sampleRate*.001)),r=1-Math.exp(-1/(sampleRate*p.rel[0]));
    for(let n=0,end=outs[0][0].length;n<end;n++){let x=Math.abs(i[0][n]);if(i[1])x=Math.max(x,Math.abs(i[1][n]));this.e=Math.max(x,this.e*.9995);if(this.e>t){this.o=true;this.hold=sampleRate*.04}else if(this.e<t*.6&&--this.hold<0)this.o=false;const q=this.o?1:0;this.g+=(q-this.g)*(q?a:r);for(let c=0;c<o.length;c++)o[c][n]=(i[c]||i[0])[n]*this.g}return true}
}
class Crush extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[P('bits',8,1,16),P('rate',.5,.02,1)]}
  constructor(){super();this.p=0;this.h=[0,0]}
  process(ins,outs,p){const i=ins[0],o=outs[0];if(!i.length)return true;const q=2**(p.bits[0]-1),r=p.rate[0];
    for(let n=0,end=outs[0][0].length;n<end;n++){this.p+=r;if(this.p>=1){this.p-=1;for(let c=0;c<o.length;c++)this.h[c]=Math.round((i[c]||i[0])[n]*q)/q}for(let c=0;c<o.length;c++)o[c][n]=this.h[c]}return true}
}
/** Pitch correction: autocorrelation tracking + two-head delay-line shifter. */
class Tune extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[P('amt',1,0,1),P('speed',.8,0,1),P('shift',0,-24,24)]}
  constructor(o){super();this.scale=o.processorOptions?.scale||[0,1,2,3,4,5,6,7,8,9,10,11];this.port.onmessage=e=>this.scale=e.data;this.N=8192;this.b=new Float32Array(this.N);this.w=0;this.ph=0;this.r=1;this.tr=1;this.per=0;this.c=0;this.win=1024}
  detect(){const ds=4,L=512,x=new Float32Array(L);let e=0;for(let i=0;i<L;i++){let s=0;for(let k=0;k<ds;k++)s+=this.b[(this.w-1-(i*ds+k)+this.N*2)%this.N];x[i]=s/ds;e+=x[i]*x[i]}
    if(e/L<1e-6)return 0;const sr=sampleRate/ds,lo=Math.floor(sr/900),hi=Math.min(L/2,Math.floor(sr/70));const M=L-hi;let c=new Float32Array(hi+2),best=0;
    for(let t=lo-1;t<=hi+1&&t<c.length;t++){let s=0,a=0,b=0;for(let i=0;i<M-1;i++){s+=x[i]*x[i+t];a+=x[i]*x[i];b+=x[i+t]*x[i+t]}c[t]=s/Math.sqrt(a*b+1e-12);if(c[t]>best)best=c[t]}
    if(best<.75)return 0;for(let t=lo;t<=hi;t++)if(c[t]>best*.93&&c[t]>=c[t-1]&&c[t]>=c[t+1]){const d=(c[t-1]-c[t+1])/(2*(c[t-1]-2*c[t]+c[t+1])||1);return(t+d)*ds}return 0}
  process(ins,outs,p){const i=ins[0],o=outs[0];if(!i.length)return true;
    if((this.c+=outs[0][0].length)>=512){this.c=0;const per=this.detect();this.per=per;if(per){const m=69+12*Math.log2(sampleRate/per/440);let b=99;for(let q=Math.floor(m)-6;q<m+7;q++)if(this.scale.includes(((q%12)+12)%12)&&Math.abs(q-m)<Math.abs(b))b=q-m;this.tr=2**((b*p.amt[0]+p.shift[0])/12)}else this.tr=2**(p.shift[0]/12)}
    const k=1-Math.exp(-128/(sampleRate*(.002+.15*(1-p.speed[0])**2)));this.r+=(this.tr-this.r)*k;
    const per=this.per||256,W=Math.max(2,Math.round(700/per))*per;const D=1-this.r;
    for(let n=0,end=outs[0][0].length;n<end;n++){this.b[this.w]=i[1]?(i[0][n]+i[1][n])*.5:i[0][n];this.ph+=D/W;this.ph-=Math.floor(this.ph);
      const p2=(this.ph+.5)%1,rd=f=>{const q=this.w-f*W-2+this.N*2,a=Math.floor(q),fr=q-a;return this.b[a%this.N]*(1-fr)+this.b[(a+1)%this.N]*fr};
      const g=.5-.5*Math.cos(2*Math.PI*this.ph);const y=rd(this.ph)*g+rd(p2)*(1-g);this.w=(this.w+1)%this.N;for(const c of o)c[n]=y}
    return true}
}
/** One octave down: a flip-flop driven by the low-passed input, ring-modulated back onto it. */
class SubOct extends AudioWorkletProcessor{
  constructor(){super();this.a=this.b=this.y=this.z=0;this.s=1;this.up=false;this.e=0}
  process(ins,outs){const i=ins[0],o=outs[0][0];if(!i.length)return true;const k=1-Math.exp(-2*Math.PI*220/sampleRate),q=1-Math.exp(-2*Math.PI*380/sampleRate);
    for(let n=0,end=outs[0][0].length;n<end;n++){const x=i[1]?(i[0][n]+i[1][n])*.5:i[0][n];this.a+=(x-this.a)*k;this.b+=(this.a-this.b)*k;this.e=Math.max(Math.abs(this.b),this.e*.9997);const h=this.e*.25;if(!this.up&&this.b>h&&this.e>1e-4){this.up=true;this.s=-this.s}else if(this.up&&this.b<-h)this.up=false;
      const v=Math.abs(this.b)*this.s*1.6;this.y+=(v-this.y)*q;this.z+=(this.y-this.z)*q;o[n]=this.z}return true}
}
/** Fades each new note in, like rolling up a volume knob. */
class Swell extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[P('time',.6,.02,5),P('thr',-38,-80,0)]}
  constructor(){super();this.f=this.s=this.g=0;this.w=0}
  process(ins,outs,p){const i=ins[0],o=outs[0];if(!i.length)return true;const t=10**(p.thr[0]/20),st=1/(sampleRate*p.time[0]);
    for(let n=0,end=outs[0][0].length;n<end;n++){const x=Math.abs(i[0][n]);this.f=Math.max(x,this.f*.9992);this.s+=(this.f-this.s)*.0006;if(this.w>0)this.w--;if(this.f>t&&this.f>this.s*1.9&&!this.w){this.d=true;this.w=sampleRate*.12}if(this.f<t*.5)this.d=true;
      if(this.d){this.g*=.99;if(this.g<.01){this.g=0;this.d=false}}else if(this.f>t*.5)this.g=Math.min(1,this.g+st);const a=this.g*this.g;for(let c=0;c<o.length;c++)o[c][n]=(i[c]||i[0])[n]*a}return true}
}
/** Turns down only the band above freq when it gets loud. */
class DeEss extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[P('freq',6000,1000,14000),P('thr',-34,-80,0),P('amt',10,0,30)]}
  constructor(){super();this.l=[0,0];this.e=0;this.g=0}
  process(ins,outs,p){const i=ins[0],o=outs[0];if(!i.length)return true;const k=1-Math.exp(-2*Math.PI*p.freq[0]/sampleRate),r=Math.exp(-1/(sampleRate*.04)),H=[0,0];
    for(let n=0,end=outs[0][0].length;n<end;n++){let m=0;for(let c=0;c<o.length;c++){const x=(i[c]||i[0])[n];this.l[c]+=(x-this.l[c])*k;H[c]=x-this.l[c];m=Math.max(m,Math.abs(H[c]))}this.e=Math.max(m,this.e*r);const d=this.e>1e-6?8.6859*Math.log(this.e)-p.thr[0]:0,w=Math.min(p.amt[0],Math.max(0,d*.8));this.g+=(w-this.g)*(w>this.g?.02:.002);const a=Math.exp(-this.g*.115129);for(let c=0;c<o.length;c++)o[c][n]=this.l[c]+H[c]*a}return true}
}
/** Transient shaper: compares a fast and a slow envelope. */
class Trans extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[P('att',.4,-1,1),P('sus',0,-1,1),P('gain',0,-24,24)]}
  constructor(){super();this.f=this.s=this.l=0;this.g=1}
  process(ins,outs,p){const i=ins[0],o=outs[0];if(!i.length)return true;const S=sampleRate,fr=Math.exp(-1/(S*.02)),sa=1-Math.exp(-1/(S*.025)),lr=Math.exp(-1/(S*.35)),g0=p.gain[0];
    for(let n=0,end=outs[0][0].length;n<end;n++){let x=Math.abs(i[0][n]);if(i[1])x=Math.max(x,Math.abs(i[1][n]));this.f=Math.max(x,this.f*fr);this.s+=(this.f-this.s)*sa;this.l=Math.max(this.f,this.l*lr);let d=0;if(this.f>1e-5){const a=Math.max(0,Math.min(1,Math.log2((this.f+1e-6)/(this.s+1e-6))/2)),b=Math.max(0,Math.min(1,Math.log2((this.l+1e-6)/(this.f+1e-6))/3));d=a*p.att[0]*14+b*p.sus[0]*12}
      const t=Math.exp((d+g0)*.115129);this.g+=(t-this.g)*.02;for(let c=0;c<o.length;c++)o[c][n]=(i[c]||i[0])[n]*this.g}return true}
}
/** Two-head pitch shifter. Works on chords, with a short grain. */
class Shift extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[P('semi',12,-24,24),P('fine',0,-100,100)]}
  constructor(){super();this.N=16384;this.b=[new Float32Array(16384),new Float32Array(16384)];this.w=0;this.ph=0}
  process(ins,outs,p){const i=ins[0],o=outs[0];if(!i.length)return true;const N=this.N,M=N-1,W=sampleRate*.055,D=1-2**((p.semi[0]+p.fine[0]/100)/12);
    for(let n=0,end=outs[0][0].length;n<end;n++){this.ph+=D/W;this.ph-=Math.floor(this.ph);const g=.5-.5*Math.cos(2*Math.PI*this.ph),p1=this.w-this.ph*W-2+N*2,p2=this.w-((this.ph+.5)%1)*W-2+N*2,a=Math.floor(p1),fa=p1-a,b=Math.floor(p2),fb=p2-b;
      for(let c=0;c<o.length;c++){const B=this.b[c];B[this.w]=(i[c]||i[0])[n];o[c][n]=(B[a&M]*(1-fa)+B[(a+1)&M]*fa)*g+(B[b&M]*(1-fb)+B[(b+1)&M]*fb)*(1-g)}this.w=(this.w+1)&M}return true}
}
/** Waveshaper for amps and pedals, 4x oversampled. The browser's own one holds the sound back about 4 ms per stage; the all-pass half-band filters used here hold it back about 0.1 ms. */
const halfband=(n,tw)=>{const k0=Math.tan((1-tw*2)*Math.PI/4)**2,e=.5*(1-Math.sqrt(Math.sqrt(1-k0*k0)))/(1+Math.sqrt(Math.sqrt(1-k0*k0))),q=e*(1+e**4*(2+e**4*(15+150*e**4))),o=n*2+1,A=[];
  for(let i=0;i<n;i++){const c=i+1;let a=0,b=.5;for(let j=0,s=1;;j++,s=-s){const x=q**(j*(j+1))*Math.sin((2*j+1)*c*Math.PI/o)*s;a+=x;if(Math.abs(x)<1e-20)break}b=0;for(let j=1,s=-1;;j++,s=-s){const x=q**(j*j)*Math.cos(2*j*c*Math.PI/o)*s;b+=x;if(Math.abs(x)<1e-20)break}
    const w=a*q**.25/(b+.5),W=w*w,x=Math.sqrt((1-W*k0)*(1-W/k0))/(1+W);A.push((1-x)/(1+x))}return A};
const HB1=halfband(8,.04),HB2=halfband(4,.17);
class Half{ // one 2x stage, usable as up- or down-sampler
  constructor(A){this.A=A;this.x=new Float64Array(A.length);this.y=new Float64Array(A.length);this.a=this.b=0}
  run(even,odd){const A=this.A,X=this.x,Y=this.y;for(let k=0;k<A.length;k+=2){let t=(even-Y[k])*A[k]+X[k];X[k]=even;Y[k]=even=t;t=(odd-Y[k+1])*A[k+1]+X[k+1];X[k+1]=odd;Y[k+1]=odd=t}this.a=even;this.b=odd}
}
class Shape extends AudioWorkletProcessor{
  constructor(o){super();this.t=o.processorOptions.curve;this.c=[];this.quiet=0}
  process(ins,outs){const i=ins[0],o=outs[0];if(!i.length){if(this.quiet>40||!this.c.length){for(const c of this.c)for(const h of c){h.x.fill(0);h.y.fill(0)}return true}this.quiet++}else this.quiet=0;const T=this.t,M=T.length-1,H=M/2,f=v=>{const p=(v+1)*H;if(!(p>0))return T[0];if(p>=M)return T[M];const k=p|0;return T[k]+(T[k+1]-T[k])*(p-k)};
    for(let c=0;c<o.length;c++){const[u,v,w,d]=this.c[c]??=[new Half(HB1),new Half(HB2),new Half(HB2),new Half(HB1)],x=i.length?i[c]||i[0]:null,y=o[c];
      for(let n=0,end=outs[0][0].length;n<end;n++){const s=x?x[n]:0;u.run(s,s);const p=u.a,q=u.b;v.run(p,p);w.run(f(v.b),f(v.a));const e=(w.a+w.b)*.5;v.run(q,q);w.run(f(v.b),f(v.a));d.run((w.a+w.b)*.5,e);y[n]=(d.a+d.b)*.5}}
    return true}
}
/** Plays the input that the direct path sends over, each sample at a fixed distance behind the moment it was picked up. */
class Feed extends AudioWorkletProcessor{
  constructor(o){super();this.rt=o.processorOptions.rate;this.N=1<<15;this.b=[new Float32Array(this.N),new Float32Array(this.N)];this.end_=0;this.t0=null;this.p=-1;this.g=0;const T=this.tab=new Float32Array(65*16);for(let f=0;f<=64;f++){let s=0;for(let k=0;k<16;k++){const x=k-7-f/64,a=Math.PI*x,w=.5+.5*Math.cos(Math.PI*Math.max(-1,Math.min(1,x/8)));s+=T[f*16+k]=(Math.abs(a)<1e-9?1:Math.sin(a)/a)*w}for(let k=0;k<16;k++)T[f*16+k]/=s}
    this.port.onmessage=({data:m})=>{if(m.end)this.over=true;else if(m.lead!=null)this.lead=m.lead;else if(m.snap)this.snap=true;else{const M=this.N-1,n=m.l.length,r=m.r||m.l;for(let i=0;i<n;i++){this.b[0][m.idx+i&M]=m.l[i];this.b[1][m.idx+i&M]=r[i]}this.end_=m.idx+n;const z=m.t/1e3-m.idx/this.rt;this.t0=this.t0==null||Math.abs(z-this.t0)>.02?z:this.t0+(z-this.t0)*.02}}}
  process(_,outs){if(this.over)return false;const[L,R]=outs[0];if(this.t0==null||this.lead==null)return true;const want=(currentTime-this.lead-this.t0)*this.rt,M=this.N-1,T=this.tab;let e=want-this.p;const far=Math.abs(e);if(this.p<0||far>this.rt*.03||this.snap&&far>this.rt*.0005){this.p=want;this.g=0;e=0}this.snap=false;const inc=this.rt/sampleRate*(1+Math.max(-.004,Math.min(.004,e/this.rt*.5)));
    for(let n=0;n<L.length;n++){const p=this.p,k=Math.floor(p),ok=k>8&&k+9<this.end_&&k-8>this.end_-this.N;this.g+=((ok?1:0)-this.g)*.02;if(ok){const f=(p-k)*64,a=f|0,t=f-a,A=this.b[0],B=this.b[1];let l=0,r=0;for(let i=0;i<16;i++){const c=T[a*16+i]+(T[a*16+16+i]-T[a*16+i])*t,j=k+i-7&M;l+=A[j]*c;r+=B[j]*c}L[n]=l*this.g;R[n]=r*this.g}this.p+=inc}return true}
}
registerProcessor('feed',Feed);
// The browser keeps running a processor for as long as process() returns true, even after its effect is taken out, so each one is told when it is done with.
/** A track's pan. Follows the browser's own two pan laws, one for mono and one for stereo, but when an effect turns a playing mono track into
    stereo or back it glides from one to the other. Switching at once is a 3 dB jump, heard as a click. */
class Pan extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[P('pan',0,-1,1)]}
  constructor(){super();this.m=1;this.quiet=true;this.k=1-Math.exp(-1/(.012*sampleRate))}
  process(ins,outs,p){const i=ins[0],[A,B]=outs[0],V=p.pan;if(!i.length){this.quiet=true;return true}const L=i[0],R=i[1]||L,want=i.length===1?1:0,H=Math.PI/2;if(this.quiet)this.m=want;let q=NaN,ml,mr,c,s;
    for(let n=0;n<L.length;n++){const v=V.length>1?V[n]:V[0];if(v!==q){q=v;const x=(v+1)/2*H,y=(v<=0?v+1:v)*H;ml=Math.cos(x);mr=Math.sin(x);c=Math.cos(y);s=Math.sin(y)}
      this.m+=(want-this.m)*this.k;const m=Math.abs(want-this.m)<1e-5?this.m=want:this.m,l=L[n],r=R[n];let a,b;if(v<=0){a=l+r*c;b=r*s}else{a=l*c;b=l*s+r}
      if(m){const x=(l+r)/2;a+=(x*ml-a)*m;b+=(x*mr-b)*m}A[n]=a;B[n]=b}
    this.quiet=!heard(ins,1e-6);return true}
}
const REST=sampleRate*2,heard=(L,min)=>{for(const a of L)for(const c of a)for(let k=0;k<c.length;k++)if(c[k]>min||c[k]<-min)return true;return false};
const ends=C=>class extends C{constructor(o){super(o);const f=this.port.onmessage;this.port.onmessage=e=>{if(e.data?.end)this.over=true;else f?.(e)}}
  // With nothing coming in and its own sound faded away, an effect rests until there is sound again.
  process(i,o,p){if(this.over)return false;if(!o.length)return super.process(i,o,p);if(heard(i,1e-7))this.calm=0;else if(this.calm>REST)return true;const r=super.process(i,o,p);if(this.calm>=0&&!heard(i,1e-7))this.calm=heard(o,1e-6)?0:this.calm+128;return r}calm=0};
for(const[n,C]of Object.entries({shape:Shape,suboct:SubOct,swell:Swell,deess:DeEss,trans:Trans,shift:Shift,rec:Rec,comp:Comp,limit:Limit,gate:Gate,crush:Crush,tune:Tune,pan:Pan,nam:Nam,ear:Ear}))registerProcessor(n,ends(C));

/* ---- instrument voices: every note of a track is mixed inside one processor ---- */
const SM=globalThis.__samples??=new Map(),CR=16,TAB=new Float32Array(2049);for(let i=0;i<2049;i++)TAB[i]=Math.sin(2*Math.PI*i/2048);
const sine=p=>{const x=p*2048,i=x|0;return TAB[i]+(TAB[i+1]-TAB[i])*(x-i)};
const blep=(t,d)=>{if(t<d){t/=d;return t+t-t*t-1}if(t>1-d){t=(t-1)/d;return t*t+t+t+1}return 0};
const famOf=p=>p===35||p===36?'kick':p===37||p===38||p===40?'snare':p===42||p===44||p===46?'hats':[41,43,45,47,48,50].includes(p)?'toms':[49,51,52,53,55,57,59].includes(p)?'cym':'perc';
// What stands in for a drum that a kit was recorded without.
const ALT={35:[36],36:[35],37:[38,40],38:[40,37],40:[38,37],42:[44,46],44:[42,46],46:[42,44],49:[57,52,55,51,59],57:[49,52,55,51,59],52:[49,57,55],55:[49,57,52],51:[59,53,57,49,52],59:[51,53,57,49,52],53:[51,59,57,49]};
const altOf=(p,has)=>has(p)?p:famOf(p)==='toms'?[41,43,45,47,48,50].filter(has).sort((a,b)=>Math.abs(a-p)-Math.abs(b-p))[0]:ALT[p]?.find(has);
const clampN=(v,a,b)=>v<a?a:v>b?b:v,WGAIN=[1,1.3,1.3,1];
class Inst extends AudioWorkletProcessor{
  constructor(o){super();const q=o.processorOptions;this.kind=q.kind;this.P=q.p;this.Z=q.zones||[];this.lo=127;this.hi=0;for(const z of this.Z){this.lo=Math.min(this.lo,z.kl);this.hi=Math.max(this.hi,z.kh);if(z.pd)this.pd=true}
    this.q=[];this.v=[];this.ex=new Map();this.bend=0;this.bendT=0;this.mod=0;this.lph=0;this.cut=Math.log2(q.p.cut||1000);this.cutT=this.cut;this.max=q.kind==='syn'?32:this.kind==='drm'?72:96;this.dead=false;this.port.onmessage=e=>this.msg(e.data)}
  msg(m){if(m.s){for(const s of m.s)SM.set(s.id,s);return}if(m.drop){for(const f of m.drop)SM.delete(f);return}if(m.ping!=null){this.port.postMessage({pong:m.ping,n:this.v.length});return}if(m.end){this.dead=true;return}
    if(m.k==='all'){this.q=this.q.filter(e=>e.k==='set');for(const v of this.v)this.rel(v,.006);return}
    if(m.t<=currentTime){this.ev(m);return}let i=this.q.length;while(i>0&&this.q[i-1].t>m.t)i--;this.q.splice(i,0,m)}
  rel(v,tau){if(v.rel&&v.tau<=tau)return;v.rel=true;v.tau=tau;v.rk=Math.exp(-CR/(sampleRate*tau));for(const x of v.parts||[]){x.rel=true;x.rk=Math.exp(-CR/(sampleRate*(tau<.01?tau:x.rt)))}}
  ev(m){switch(m.k){case'on':this.kind==='syn'?this.synOn(m):this.smpOn(m);break;case'off':if(this.kind!=='drm')for(const v of this.v)if(v.id===m.id)this.rel(v,v.rt||.1);if(this.last?.id===m.id)this.lastOff=currentTime;break;case'kill':for(const v of this.v)if(v.id===m.id)this.rel(v,.006);break;
      case'bend':this.bendT=m.v;break;case'mod':this.mod=m.v;break;case'set':this.P[m.n]=m.v;if(m.v&&this.kind==='drm'&&m.n[0]==='x')for(const v of this.v)if('x'+v.fm===m.n)this.rel(v,.012);if(m.n==='cut')this.cutT=Math.log2(m.v)}
    if(this.v.length>this.max)this.rel(this.v.find(v=>!v.rel)||this.v[0],.004)}
  smpOn(m){const P=this.P,V=Math.round(clampN(m.v,.01,1)*127),dr=this.kind==='drm',fm=dr?m.f||famOf(m.p):'';if(dr){if(P['x'+fm])return;const q=altOf(m.p,k=>this.Z.some(z=>k>=z.kl&&k<=z.kh));if(q!=null&&q!==m.p)m={...m,p:q}}const p=dr?m.p:clampN(m.p,this.lo,this.hi),parts=[],rr=this.rr=(this.rr??-1)+1;let ex=0;
    for(const z of this.Z){if(p<z.kl||p>z.kh||V<z.vl||V>z.vh||z.rn&&rr%z.rn!==z.rr||this.pd&&!!z.pd!==(m.f==='ped'))continue;const s=SM.get(z.f);if(!s)continue;const fam=dr?P[fm]||0:0,pk=(V/127)**1.7*10**((fam-(z.at||0))/20)*.9/32767,a=dr?.0005:Math.max(.002,z.a||0,P.a||0),S=z.s??1;let h=a+(z.h||0),dk=1,tg=1;
      if(dr&&P.dec<.99){h=a+.01;tg=0;dk=Math.exp(-CR/(sampleRate*(.02+P.dec**2*1.2)))}else if(S<.999){tg=Math.max(S,.0004);const dt=Math.max(.001,(z.d||0)*Math.min(1,-20*Math.log10(tg)/100));dk=tg**(CR/(sampleRate*dt))}
      const pan=z.pan||0,st=s.ch.length>1,ang=(pan+1)*Math.PI/4;ex=ex||z.ex||0;
      parts.push({L:s.ch[0],R:st?s.ch[1]:null,n:s.ch[0].length,pos:0,inc:s.sr/sampleRate*2**(((m.p-z.root)*(z.sc??100)+(z.tune||0)+(dr?P.tune*100:0))/1200),ls:z.le?z.ls*s.sr:0,le:z.le?Math.min(z.le*s.sr,s.ch[0].length-1):0,gl:st?(pan>0?1-pan:1):Math.cos(ang),gr:st?(pan<0?1+pan:1):Math.sin(ang),pk,a,h,dk,tg,flr:dr&&P.dec<.99?0:tg,t:0,e:0,d:1,rel:false,rk:1,rt:Math.max(.02,(z.r||.1)/9)*(P.r||1),fc:(z.fc||2e4)<14000?z.fc:0,me:z.me||0,ma:z.ma||0,md:z.md||0,ms:z.ms??1,z1:0,z2:0,y1:0,y2:0,ft:-1})}
    if(!parts.length)return;if(dr){ex=ex||([42,44,46].includes(m.p)?1:0);if(ex){const o=this.ex.get(ex);if(o)this.rel(o,.006)}}const v={id:m.id,p:m.p,fm,parts,rel:false,tau:9};if(ex)this.ex.set(ex,v);this.v.push(v)}
  synOn(m){const P=this.P,f=440*2**((m.p-69)/12),U=Math.round(P.uni),un=1/Math.sqrt(U),o=[];let from=f;if(P.mono){if(this.last){if(P.glide>.001&&(!this.last.rel||currentTime-this.lastOff<.12))from=440*2**((this.last.p-69)/12);this.rel(this.last,.006)}}
    const add=(w,r,det,g,pan,fm)=>{const a=(pan+1)*Math.PI/4;o.push({w,r:r*2**(det/1200),l:g*(pan?Math.cos(a)*1.414:1),rr:g*(pan?Math.sin(a)*1.414:1),ph:U>1?(o.length*.61803)%1:0,fm,mp:0})};
    for(let u=0;u<U;u++){const k=U>1?u/(U-1)*2-1:0,w1=Math.round(P.w1),w2=Math.round(P.w2);if(P.mix<.99)add(w1,1,k*P.det-(U===1?P.det/2:0),(1-P.mix)*WGAIN[w1]*un,k*P.spread,P.fm>.01);if(P.mix>.01)add(w2,2**(P.oct2/12),-k*P.det*.8+(U===1?P.det/2:0),P.mix*WGAIN[w2]*un,-k*P.spread,false)}if(P.sub>.01)add(0,.5,0,P.sub*.8,0,false);
    const v={id:m.id,p:m.p,f,from,o,rel:false,tau:9,rt:P.r/4,t:0,e:0,a:P.a,pk:.15+.85*m.v**1.3,s:P.s,dk:Math.exp(-CR*3/(sampleRate*P.d)),fe:P.fenv*(.5+.5*m.v),fv:0,fa:P.fa,fs:P.fs,fk:Math.exp(-CR*3/(sampleRate*P.fd)),kt:(m.p-60)/36,k:10**(-P.res/20),gl:P.glide,fm:P.fm*f*P.fr2*(.4+.6*m.v)/sampleRate,fr:P.fr2,md:P.fmd,nz:P.noise*.4,st:U>1&&P.spread>.01,a1:0,a2:0,b1:0,b2:0};this.v.push(v);this.last=v;this.lastOff=1e9}
  smp(v,L,R,i0,n,pm){let alive=false;for(const x of v.parts){if(x.done)continue;const e0=x.e,dt=n/sampleRate;x.t+=dt;let e;if(x.rel){e=x.d===0?0:e0*x.rk**(n/CR);if(e<1e-9)x.done=true}else if(x.t<x.a)e=x.pk*x.t/x.a;else{if(x.t>x.h&&x.d>x.flr)x.d=Math.max(x.flr,x.d*x.dk**(n/CR));e=x.pk*x.d;if(x.d<2e-4)x.done=true}
      x.e=e;const de=(e-e0)/n;let g=e0;const inc=x.inc*pm,A=x.L,B=x.R,N=x.n,le=x.le,ll=le-x.ls;let pos=x.pos;
      let b0=1,b1=0,a1=0,a2=0;const F=x.fc;if(F){let c=0;if(x.me){const q=x.t;c=x.ma&&q<x.ma?x.me*q/x.ma:x.ms<1?x.me*(1-(1-x.ms)*Math.min(1,(q-x.ma)/(x.md+.001))):x.me}if(c!==x.ft){x.ft=c;const w=Math.tan(Math.PI*Math.min(F*2**(c/1200),sampleRate*.45)/sampleRate),q=1/(1+w+w*w);x.c0=w*w*q;x.c1=2*(w*w-1)*q;x.c2=(1-w+w*w)*q}b0=x.c0;a1=x.c1;a2=x.c2}
      for(let i=i0;i<i0+n;i++){if(le){while(pos>=le)pos-=ll}else if(pos>=N-1){x.done=true;break}const k=pos|0,f=pos-k,k1=le&&k+1>=le?k+1-ll|0:k+1;let l=A[k]+(A[k1]-A[k])*f,r=B?B[k]+(B[k1]-B[k])*f:l;pos+=inc;
        if(F){const y=b0*l+x.z1;x.z1=2*b0*l-a1*y+x.z2;x.z2=b0*l-a2*y;l=y;if(B){const u=b0*r+x.y1;x.y1=2*b0*r-a1*u+x.y2;x.y2=b0*r-a2*u;r=u}else r=y}
        L[i]+=l*g*x.gl;R[i]+=r*g*x.gr;g+=de}x.pos=pos;if(!x.done)alive=true}return alive}
  syn(v,L,R,i0,n,pm,cu){const dt=n/sampleRate,r=n/CR,e0=v.e;v.t+=dt;if(v.rel){v.e*=v.rk**r;if(v.e<1e-4)return false}else if(v.t<v.a)v.e=v.pk*v.t/v.a;else{v.e=v.pk*v.s+(Math.max(v.e,v.on?0:v.pk)-v.pk*v.s)*v.dk**r;v.on=true;if(v.s<.001&&v.e<2e-5)return false}
    if(v.t<v.fa)v.fv=v.fe*v.t/v.fa;else{if(!v.fo){v.fo=true;v.fv=v.fe}v.fv=v.fe*v.fs+(v.fv-v.fe*v.fs)*v.fk**r}
    const g=Math.tan(Math.PI*Math.min(2**(cu+v.kt+v.fv),sampleRate*.45)/sampleRate),k=v.k,c1=1/(1+g*(g+k)),c2=g*c1,c3=g*c2;let f=v.f*pm;if(v.from!==v.f&&v.t<v.gl)f*=(v.from/v.f)**(1-v.t/v.gl);const de=(v.e-e0)/n,X=this.bl??=new Float32Array(CR),Y=this.br??=new Float32Array(CR);X.fill(0);Y.fill(0);const st=v.st,fd=v.fm*(.12+.88*Math.exp(-v.t/v.md));
    for(const o of v.o){const d=Math.min(.49,f*o.r/sampleRate),gl=o.l,gr=o.rr,w=o.w;let p=o.ph;const md=v.f*v.fr/sampleRate;for(let i=0;i<n;i++){let y;if(w===2){y=2*p-1;if(p<d){const t=p/d;y-=t+t-t*t-1}else if(p>1-d){const t=(p-1)/d;y-=t*t+t+t+1}}else if(w===0)y=sine(p);else if(w===3)y=(p<.5?1:-1)+blep(p,d)-blep(p<.5?p+.5:p-.5,d);else y=p<.25?4*p:p<.75?2-4*p:4*p-4;X[i]+=y*gl;if(st)Y[i]+=y*gr;if(o.fm){p+=d+fd*sine(o.mp);o.mp+=md;o.mp-=Math.floor(o.mp);p-=Math.floor(p)}else{p+=d;if(p>=1)p-=1}}o.ph=p}
    let a1=v.a1,a2=v.a2,b1=v.b1,b2=v.b2,e=e0;for(let i=0;i<n;i++){let x=X[i];if(v.nz){const z=(Math.random()*2-1)*v.nz;x+=z;Y[i]+=z}let q=x-a2,y1=c1*a1+c2*q,y2=a2+c2*a1+c3*q;a1=2*y1-a1;a2=2*y2-a2;L[i0+i]+=y2*e;if(st){q=Y[i]-b2;y1=c1*b1+c2*q;const z2=b2+c2*b1+c3*q;b1=2*y1-b1;b2=2*z2-b2;R[i0+i]+=z2*e}else R[i0+i]+=y2*e;e+=de}
    v.a1=Math.abs(a1)<1e-15?0:a1;v.a2=Math.abs(a2)<1e-15?0:a2;v.b1=b1;v.b2=b2;return true}
  process(_,outs){const L=outs[0][0],R=outs[0][1];if(this.dead)return false;const syn=this.kind==='syn',P=this.P;let i=0;
    while(i<128){const t=currentTime+i/sampleRate;while(this.q.length&&this.q[0].t<=t+.5/sampleRate)this.ev(this.q.shift());let n=Math.min(CR-i%CR,128-i);if(this.q.length){const k=Math.round((this.q[0].t-t)*sampleRate);if(k>0&&k<n)n=k}
      const r=n/CR,lf=syn?P.lr:P.vr||5;this.lph=(this.lph+lf*n/sampleRate)%1;this.bend+=(this.bendT-this.bend)*(1-Math.exp(-n/(sampleRate*.005)));this.cut+=(this.cutT-this.cut)*(1-Math.exp(-n/(sampleRate*.012)));
      if(this.v.length){const l=sine(this.lph),pm=2**((this.bend+l*(syn?P.lp+this.mod*40:this.kind==='drm'?0:(P.vib||0)+this.mod*35))/1200),cu=this.cut+(syn?l*P.lf/1200:0);let w=0;for(let j=0;j<this.v.length;j++){const v=this.v[j];if(syn?this.syn(v,L,R,i,n,pm,cu):this.smp(v,L,R,i,n,pm))this.v[w++]=v}this.v.length=w}i+=n}
    return true}
}
registerProcessor('inst',Inst);

/* ---- VST3 plugins: hands each block to the plugin host through shared memory and waits for the answer ---- */
class Vst extends AudioWorkletProcessor{
  constructor(o){super();const{sab,slot,offline,inst}=o.processorOptions,b=slot*8192;this.I=new Int32Array(sab,b,2048);this.F=new Float32Array(sab,b,2048);this.D=new Float64Array(sab,b,64);this.off=offline;this.inst=inst;this.q=[];this.seq=this.I[0];this.tp=[];this.alive=true;this.miss=0;
    this.port.onmessage=({data:m})=>{if(m.end)this.alive=false;else if(m.all){this.q=this.q.filter(e=>e.k===6);this.q.unshift({k:3,a:0,v:0,t:0})}else if(m.ping)this.port.postMessage({pong:1});else if(m.tp)this.tp=m.tp;else{const L=this.q;let i=L.length;while(i&&L[i-1].t>m.t)i--;L.splice(i,0,m)}}}
  process(ins,outs){if(!this.alive)return false;const I=this.I,F=this.F,out=outs[0],n=out[0].length,i=ins[0],t0=currentTime,sr=sampleRate;
    const dry=()=>{if(!this.inst&&i.length)for(let c=0;c<2;c++)out[c].set(i[c]||i[0]);return true};
    if(I[1]!==this.seq){if(Atomics.load(I,1)!==this.seq)return dry()} // still busy with an earlier block
    // An effect with silence going in and coming out is not asked for more until there is sound, or a setting changes.
    if(!this.inst){if(this.q.length||heard(ins,1e-7))this.calm=0;else if(this.calm>sr*5&&!this.off)return true}
    let k=0;while(this.q.length&&k<128&&this.q[0].t<t0+n/sr-1e-9){const e=this.q.shift(),w=32+k*4;I[w]=e.k;I[w+1]=Math.max(0,Math.round((e.t-t0)*sr));I[w+2]=e.a;F[w+3]=e.v;k++}
    let a=null;for(const x of this.tp)if(x.t<=t0+1e-6)a=x;const play=!!a&&a.on;I[3]=n;I[4]=k;I[5]=play?1:0;I[6]=a?.num||4;I[7]=a?.den||4;this.D[4]=a?play?a.b+(t0-a.t)*a.bpm/60:a.b:0;F[10]=a?.bpm||120;this.D[7]=a?play?a.s+t0-a.t:a.s:0;
    if(i.length){for(let c=0;c<2;c++)for(let k=0,x=i[c]||i[0];k<n;k++){const v=x[k];F[1024+c*128+k]=v>-64&&v<64?v:0}}else F.fill(0,1024,1280);
    const r=this.seq=this.seq+1|0;Atomics.store(I,0,r);let g=0,end=0;
    while(Atomics.load(I,1)!==r)if((++g&511)===0){const d=Date.now();if(!end)end=d+(this.off?6000:14);else if(d>end)return dry()}
    if(I[13]===3)return dry();for(let c=0;c<2;c++)for(let k=0,b=1280+c*128,o=out[c];k<n;k++){const v=F[b+k];o[k]=v>-64&&v<64?v:0} // a plugin's mistake must not reach the mix, where it would stay
    if(!this.inst)this.calm=heard(outs,1e-6)?0:(this.calm||0)+n;return true}
}
registerProcessor('vst',Vst);

/* ---- second output: hands the finished mix to another device's own audio context through a short shared ring ---- */
const RING=16384;
class Tap extends AudioWorkletProcessor{
  constructor(o){super();const s=o.processorOptions.sab;this.I=new Int32Array(s,0,4);this.F=new Float32Array(s,16);this.w=0;this.on=true;this.port.onmessage=()=>this.on=false}
  process(ins){const a=ins[0][0],b=ins[0][1]||a,F=this.F;let w=this.w;for(let i=0;i<128;i++){const k=(w+i&RING-1)*2;F[k]=a?a[i]:0;F[k+1]=a?b[i]:0}this.w=w=w+128|0;Atomics.store(this.I,0,w);return this.on}
}
registerProcessor('tap',Tap);
class Untap extends AudioWorkletProcessor{
  constructor(o){super();const s=o.processorOptions.sab;this.I=new Int32Array(s,0,4);this.F=new Float32Array(s,16);this.r=Atomics.load(this.I,0);this.f=0;this.keep=sampleRate*.007;this.low=1e9;this.lows=[];this.n=0;this.rate=1;this.run=false;this.g=0;this.late=0;this.on=true;this.port.onmessage=()=>this.on=false}
  process(_,outs){const L=outs[0][0],R=outs[0][1],F=this.F,w=Atomics.load(this.I,0);let have=w-this.r|0;
    if(!this.run){if(have<this.keep+sampleRate*.012)return this.on;this.run=true;this.r=w-(this.keep+sampleRate*.012|0)|0;have=w-this.r|0;this.g=0;this.low=1e9;this.lows=[];this.n=0}
    if(have<134){ // ran dry: wait for a little more than last time
      this.run=false;this.late++;this.keep=Math.min(sampleRate*.06,this.keep+sampleRate*.004);return this.on}
    if(have>RING*.6){this.run=false;return this.on}
    let r=this.r,f=this.f,g=this.g;for(let i=0;i<128;i++){const a=(r-1&RING-1)*2,b=(r&RING-1)*2,c=(r+1&RING-1)*2,d=(r+2&RING-1)*2;if(g<1)g=Math.min(1,g+1/128);
      for(let q=0;q<2;q++){const y0=F[a+q],y1=F[b+q],y2=F[c+q],y3=F[d+q],k1=.5*(y2-y0),k2=y0-2.5*y1+2*y2-.5*y3,k3=.5*(y3-y0)+1.5*(y1-y2);(q?R:L)[i]=(((k3*f+k2)*f+k1)*f+y1)*g}
      f+=this.rate;const s=f|0;r=r+s|0;f-=s}
    this.r=r;this.f=f;this.g=g;
    // The two devices run on their own clocks. The least that was ever waiting says how much spare there is; a tiny change of speed trims it.
    this.low=Math.min(this.low,w-r|0);if(++this.n*128>=sampleRate*.3){this.lows.push(this.low);if(this.lows.length>5)this.lows.shift();const low=Math.min(...this.lows);this.rate=1+Math.max(-.002,Math.min(.002,(low-this.keep)/sampleRate*.25));this.port.postMessage({wait:low/sampleRate,late:this.late});this.low=1e9;this.n=0}
    return this.on}
}
registerProcessor('untap',Untap);
