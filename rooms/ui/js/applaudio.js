// Audio containers from a Mac that Chromium cannot open: CAF, with PCM, Apple Lossless or AAC inside.
import {decode} from './io.js';
import {E} from './engine.js';
export async function decodeAny(ab,name=''){const u=new Uint8Array(ab,0,Math.min(4,ab.byteLength));return String.fromCharCode(...u)==='caff'?caf(ab):decode(ab)}
async function caf(ab){const v=new DataView(ab),t=o=>String.fromCharCode(...new Uint8Array(ab,o,4));let o=8,d=null,dat=null,len=0,kuki=null,pk=null;
  while(o+12<=ab.byteLength){const id=t(o),z=Number(v.getBigInt64(o+4)),b=o+12;if(id==='desc')d={sr:v.getFloat64(b),fmt:t(b+8),fl:v.getUint32(b+12),bpp:v.getUint32(b+16),fpp:v.getUint32(b+20),ch:v.getUint32(b+24),bits:v.getUint32(b+28)};else if(id==='kuki')kuki=new Uint8Array(ab,b,z);else if(id==='pakt')pk={n:Number(v.getBigInt64(b)),valid:Number(v.getBigInt64(b+8)),prime:v.getInt32(b+16),at:b+24};else if(id==='data'){dat=b+4;len=z<0?ab.byteLength-dat:z-4}if(z<0)break;o=b+z}
  if(!d||dat==null)throw Error('Damaged CAF file');
  if(d.fmt==='lpcm'){const B=d.bits/8,fr=d.bpp||B*d.ch,n=Math.floor(Math.min(len,ab.byteLength-dat)/fr),le=!!(d.fl&2),fl=!!(d.fl&1),b=mk(d,n);for(let c=0;c<b.numberOfChannels;c++){const x=b.getChannelData(c);for(let i=0;i<n;i++){const p=dat+i*fr+c*B;x[i]=fl?(B===8?v.getFloat64(p,le):v.getFloat32(p,le)):B===2?v.getInt16(p,le)/32768:B===3?(le?v.getInt8(p+2)*65536+v.getUint8(p+1)*256+v.getUint8(p):v.getInt8(p)*65536+v.getUint8(p+1)*256+v.getUint8(p+2))/8388608:B===4?v.getInt32(p,le)/2147483648:v.getInt8(p)/128}}return b}
  const sizes=[];if(pk){let q=pk.at;const vl=()=>{let x=0,c;do{c=v.getUint8(q++);x=x*128+(c&127)}while(c&128);return x};for(let i=0;i<pk.n;i++){sizes.push(d.bpp||vl());if(!d.fpp)vl()}}
  if(d.fmt==='alac'&&kuki&&pk)return alac(new Uint8Array(ab,dat,Math.min(len,ab.byteLength-dat)),sizes,kuki,d,pk.valid);
  if(d.fmt==='aac '&&pk){const si=[96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000].indexOf(d.sr);if(si<0)throw Error('Unusual AAC sample rate');const tot=sizes.reduce((a,s)=>a+s+7,0),out=new Uint8Array(tot),src=new Uint8Array(ab);let i=dat,k=0;for(const s of sizes){const f=s+7;out.set([255,241,64|si<<2|d.ch>>2,(d.ch&3)<<6|f>>11,f>>3&255,(f&7)<<5|31,252],k);out.set(src.subarray(i,i+s),k+7);i+=s;k+=f}
    const r=await E.ctx.decodeAudioData(out.buffer),q=r.sampleRate/d.sr,a=Math.round(pk.prime*q),n=Math.max(1,Math.min(r.length-a,Math.round(pk.valid*q))),b=new AudioBuffer({length:n,numberOfChannels:r.numberOfChannels,sampleRate:r.sampleRate});for(let c=0;c<r.numberOfChannels;c++)b.copyToChannel(r.getChannelData(c).subarray(a,a+n),c);return b}
  throw Error('This CAF file uses the '+d.fmt.trim()+' codec, which is not supported')}
const mk=(d,n)=>new AudioBuffer({length:Math.max(1,n),numberOfChannels:Math.min(2,d.ch),sampleRate:Math.round(d.sr)});

/* ---- Apple Lossless, following Apple's published reference (Apache 2.0) ---- */
function alac(u,sizes,kuki,d,valid){let k=0;const kt=String.fromCharCode(...kuki.subarray(4,8));if(kt==='frma')k=24;const kv=new DataView(kuki.buffer,kuki.byteOffset+k),FL=kv.getUint32(0),depth=kv.getUint8(5),pb0=kv.getUint8(6),mb0=kv.getUint8(7),kb=kv.getUint8(8),N=valid>0?valid:sizes.length*FL,b=mk(d,N),C=b.numberOfChannels,ch=[...Array(C)].map((_,c)=>b.getChannelData(c)),scale=2**(1-depth);
  const A=new Int32Array(FL),V=new Int32Array(FL),P=new Int32Array(FL),wb=(1<<kb)-1;let bit=0,pos=0,at=0;
  const get=n=>{let x=0;while(n>0){const o=bit&7,t=Math.min(8-o,n);x=x*(1<<t)+(u[bit>>3]>>(8-o-t)&(1<<t)-1);bit+=t;n-=t}return x},sg=(x,n)=>x>=2**(n-1)?x-2**n:x;
  const code=(m,k,max)=>{let p=0;while(p<9&&get(1))p++;if(p>=9)return get(max);if(k===1)return p;let r=p*m;const v=get(k);if(v>=2)r+=v-1;else bit--;return r};
  const residual=(out,n,pb,bits)=>{let mb=mb0,z=0,c=0;while(c<n){let k=Math.min(31-Math.clz32((mb>>>9)+3),kb);const x=code((1<<k)-1,k,bits),y=x+z;out[c++]=y&1?-((y+1)/2):y/2;mb=pb*y+mb-Math.floor(pb*mb/512);if(x>65535)mb=65535;z=0;if(mb*4<512&&c<n){z=1;k=Math.clz32(mb)-24+(mb+16>>6);const r=code((1<<k)-1&wb,k,16);for(let i=0;i<r&&c<n;i++)out[c++]=0;if(r>=65535)z=0;mb=0}}};
  const predict=(pc,out,n,co,na,bits,den)=>{const sh=32-bits,half=den?1<<den-1:0;out[0]=pc[0];if(!na){for(let j=1;j<n;j++)out[j]=pc[j];return}if(na===31){for(let j=1;j<n;j++)out[j]=pc[j]+out[j-1]<<sh>>sh;return}for(let j=1;j<=na&&j<n;j++)out[j]=pc[j]+out[j-1]<<sh>>sh;
    for(let j=na+1;j<n;j++){const top=out[j-na-1];let s=0;for(let i=0;i<na;i++)s=s+Math.imul(co[i],out[j-1-i]-top)|0;let e=pc[j];const g=Math.sign(e);out[j]=e+top+(s+half>>den)<<sh>>sh;if(g>0)for(let i=na-1;i>=0;i--){const x=top-out[j-1-i],q=Math.sign(x);co[i]-=q;e-=(na-i)*(q*x>>den);if(e<=0)break}else if(g<0)for(let i=na-1;i>=0;i--){const x=top-out[j-1-i],q=Math.sign(x);co[i]+=q;e-=(na-i)*(-q*x>>den);if(e>=0)break}}};
  for(const size of sizes){if(at>=N)break;bit=pos*8;const end=(pos+size)*8;let c=0,n=FL;
    while(bit<end){const tag=get(3);if(tag===7)break;if(tag===6){let k=get(4);if(k===15)k+=get(8)-1;bit+=k*8;continue}if(tag===4){get(4);const al=get(1);let k=get(8);if(k===255)k+=get(8);if(al)bit=bit+7&~7;bit+=k*8;continue}if(tag!==0&&tag!==1&&tag!==3)throw Error('Damaged Apple Lossless audio');
      const two=tag===1;get(16);const part=get(1),sb=get(2)*8,raw=get(1);n=part?get(32):FL;let mixB=0,mixR=0,sp=0;
      if(raw){for(let i=0;i<n;i++){A[i]=sg(get(depth),depth);if(two)V[i]=sg(get(depth),depth)}}
      else{const bits=depth-sb+(two?1:0);mixB=get(8);mixR=sg(get(8),8);const H=[];for(let q=0;q<(two?2:1);q++){const mode=get(4),den=get(4),pf=get(3),na=get(5),co=new Int16Array(na);for(let i=0;i<na;i++)co[i]=sg(get(16),16);H.push({mode,den,pf,na,co})}if(sb){sp=bit;bit+=sb*n*(two?2:1)}H.forEach((h,q)=>{residual(P,n,pb0*h.pf>>2,bits);if(h.mode)predict(P,P,n,null,31,bits,0);predict(P,q?V:A,n,h.co,h.na,bits,h.den)})}
      const save=bit;if(sp)bit=sp;const m=Math.min(n,N-at);for(let i=0;i<n;i++){let l=A[i],r=V[i];if(two&&mixR){l=A[i]+V[i]-(mixR*V[i]>>mixB);r=l-V[i]}if(sp){l=l*2**sb+get(sb);if(two)r=r*2**sb+get(sb)}if(i<m){if(c<C)ch[c][at+i]=l*scale;if(two&&c+1<C)ch[c+1][at+i]=r*scale}}bit=save;c+=two?2:1}
    at+=n;pos+=size}
  return b}
