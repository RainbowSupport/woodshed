// Time-stretch (WSOLA), onset detection. Pure functions: run in a worker and in tests.
/** ch: Float32Array[], map: [[srcSec,dstSec],...] ascending. Returns stretched channels. */
export function stretch(ch,sr,map){
  const n=ch[0].length,out=Math.max(1,Math.round(map.at(-1)[1]*sr)),W=2*Math.round(sr*.023),H=W/2,S0=Math.round(sr*.011),DS=4;
  const mono=new Float32Array(Math.ceil(n/DS)+1);for(let i=0;i<n;i++){let s=0;for(const c of ch)s+=c[i];mono[i/DS|0]+=s}
  const res=ch.map(()=>new Float32Array(out+W)),win=new Float32Array(W);for(let i=0;i<W;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/W);
  const on=onsets(ch,sr,.5).map(t=>t*sr);const dstOf=q=>{q/=sr;for(let i=1;i<map.length;i++)if(q<=map[i][0]||i===map.length-1){const a=map[i-1],b=map[i];return Math.round((a[1]+(b[1]-a[1])*(q-a[0])/((b[0]-a[0])||1))*sr)}},onD=on.map(dstOf);let oi=0;let k=0,prev=null;const src=t=>{while(k<map.length-2&&t>map[k+1][1])k++;const a=map[k],b=map[k+1];return b[1]===a[1]?a[0]:a[0]+(b[0]-a[0])*(t-a[1])/(b[1]-a[1])};
  for(let o=-H;o<out;o+=H){let want=Math.round(src(Math.max(0,o)/sr)*sr)+(o<0?o:0),S=S0;while(oi<on.length&&onD[oi]<o)oi++;
    if(oi<on.length){const a=Math.round(on[oi]);if(onD[oi]<o+W){want=a-(onD[oi]-o);S=0}else if(want+W>a){want=a-W;S=S0>>2}}let pos=want;
    if(prev!==null){const tgt=prev+H;if(S&&Math.abs(tgt-want)>1){let best=-1e9;const L=H/DS|0,t0=tgt/DS|0,sc=S/DS|0;
      const cand=(d,step)=>{const c0=(want/DS|0)+d;let s=0,e=1e-9;for(let i=0;i<L;i+=step){const x=mono[c0+i]||0,y=mono[t0+i]||0;s+=x*y;e+=x*x}return s/Math.sqrt(e)};
      let bd=0;for(let d=-sc;d<=sc;d+=2){const s=cand(d,2);if(s>best){best=s;bd=d}}for(const d of[bd-1,bd+1]){const s=cand(d,1);if(s>best){best=s;bd=d}}
      let fb=-1e9;const c0=want+bd*DS;for(let d=-DS;d<=DS;d++){let s=0,e=1e-9;for(let i=0;i<H;i+=6){const x=ch[0][c0+d+i]||0,y=ch[0][tgt+i]||0;s+=x*y;e+=x*x}s/=Math.sqrt(e);if(s>fb){fb=s;pos=c0+d}}}else if(S)pos=tgt}
    for(let c=0;c<ch.length;c++){const a=ch[c],r=res[c];for(let i=0;i<W;i++){const q=o+i;if(q>=0){const p=pos+i;if(p>=0&&p<n)r[q]+=a[p]*win[i]}}}
    prev=pos}
  return res.map(r=>r.subarray(0,out).slice());
}
/** Onset times in seconds. */
export function onsets(ch,sr,sens=.5){
  const H=Math.round(sr*.005),n=ch[0].length,F=Math.floor(n/H),e=new Float32Array(F);let hp=0,px=0;
  for(let f=0;f<F;f++){let s=0;for(let i=0;i<H;i++){const x=ch[0][f*H+i];hp=.7*(hp+x-px);px=x;s+=x*x*.3+hp*hp*2}e[f]=Math.log(1e-7+s/H)}
  const d=new Float32Array(F);for(let f=3;f<F;f++)d[f]=Math.max(0,e[f]-Math.max(e[f-1],e[f-2],e[f-3])*.6-Math.min(e[f-1],e[f-2],e[f-3])*.4);
  let pk=-99;for(const v of e)pk=Math.max(pk,v);const th=2.6-2*sens,out=[];let last=-99;
  for(let f=3;f<F-1;f++)if(d[f]>th&&d[f]>=d[f-1]&&d[f]>=d[f+1]&&e[Math.min(F-1,f+1)]>pk-7.5&&f-last>12){out.push(Math.max(0,(f-.5)*H/sr));last=f}
  return out;
}
/** Tempo estimate from onsets by autocorrelation. */
export function guessBpm(ch,sr){const o=onsets(ch,sr,.6);if(o.length<6)return null;let best=0,bb=null;for(let b=70;b<=170;b+=.5){const q=60/b/4;let s=0,n=0;for(let i=0;i<o.length;i++)for(let j=i+1;j<Math.min(o.length,i+9);j++){const r=(o[j]-o[i])/q,e=Math.abs(r-Math.round(r));s+=Math.exp(-e*e*60)*(Math.round(r)%4===0?1.5:1);n++}s/=n;s*=Math.exp(-(((b-115)/90)**2));if(s>best){best=s;bb=b}}return bb}
