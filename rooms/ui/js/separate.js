// Splits a stereo recording into drums, bass, other and vocals. Pure function: `infer` runs the SCNet network on one segment's spectrum.
export const STEMS=['drums','bass','other','vocals'],RATE=44100;
const N=4096,HOP=1024,BINS=2049,FR=476,SEG=485100,PADDED=(FR-1)*HOP;
const tw=new Float64Array(N);for(let i=0;i<N/2;i++){tw[2*i]=Math.cos(2*Math.PI*i/N);tw[2*i+1]=-Math.sin(2*Math.PI*i/N)}
const rev=new Uint16Array(N);for(let i=0;i<N;i++){let r=0;for(let b=0;b<12;b++)r|=(i>>b&1)<<(11-b);rev[i]=r}
function fft(re,im){for(let i=0;i<N;i++){const j=rev[i];if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let L=2;L<=N;L<<=1){const h=L>>1,st=N/L;for(let i=0;i<N;i+=L)for(let k=0,t=0;k<h;k++,t+=2*st){const p=i+k,q=p+h,c=tw[t],s=tw[t+1],x=re[q]*c-im[q]*s,y=re[q]*s+im[q]*c;re[q]=re[p]-x;im[q]=im[p]-y;re[p]+=x;im[p]+=y}}}
const re=new Float64Array(N),im=new Float64Array(N);
/** Spectrum of one stereo segment, [L re, L im, R re, R im] x bins x frames. Both channels go through one transform. */
function stft(l,r){const X=new Float32Array(4*BINS*FR),q=BINS*FR,at=(a,i)=>{if(i<0)i=-i;if(i>=PADDED)i=2*PADDED-2-i;return i<SEG?a[i]:0},g=1/64;
  for(let t=0;t<FR;t++){const o=t*HOP-N/2;for(let i=0;i<N;i++){re[i]=at(l,o+i);im[i]=at(r,o+i)}fft(re,im);
    for(let f=0;f<BINS;f++){const m=(N-f)%N,a=re[f],b=im[f],c=re[m],d=im[m],k=f*FR+t;X[k]=(a+c)/2*g;X[q+k]=(b-d)/2*g;X[2*q+k]=(b+d)/2*g;X[3*q+k]=(c-a)/2*g}}return X}
/** The inverse for one source: writes left and right. */
function istft(Y,s,l,r){const q=BINS*FR,b0=s*4*q,W=PADDED+N,L=new Float64Array(W),R=new Float64Array(W),g=64/N;
  for(let t=0;t<FR;t++){for(let f=0;f<BINS;f++){const k=b0+f*FR+t,edge=f===0||f===N/2,a=Y[k],b=edge?0:Y[q+k],c=Y[2*q+k],d=edge?0:Y[3*q+k];
      // conjugate of L + iR, so that a forward transform gives the inverse
      re[f]=a-d;im[f]=-(b+c);if(!edge){re[N-f]=a+d;im[N-f]=-(c-b)}}
    fft(re,im);const o=t*HOP;for(let i=0;i<N;i++){L[o+i]+=re[i];R[o+i]-=im[i]}}
  for(let i=0;i<SEG;i++){const p=i+N/2,n=Math.min(FR-1,p/HOP|0)-Math.max(0,((p-N)/HOP|0)+(p>=N?1:0))+1;l[i]=L[p]*g/n;r[i]=R[p]*g/n}}
/** infer(spectrum) -> Float32Array of 4 sources x 4 x bins x frames. emit(stem, start, left, right) delivers finished audio in order. */
export async function separate(L,R,{infer,overlap=.5,emit,progress,stopped}){
  const n=L.length,hop=Math.round(SEG*(1-overlap));let m=0;for(let i=0;i<n;i++)m+=(L[i]+R[i])/2;m/=n||1;let v=0;for(let i=0;i<n;i++)v+=((L[i]+R[i])/2-m)**2;const sd=Math.sqrt(v/Math.max(1,n-1))+1e-8;
  const segs=n<=SEG?1:Math.ceil((n-SEG)/hop)+1,F=SEG/10,win=new Float32Array(SEG);for(let i=0;i<SEG;i++)win[i]=Math.min(1,(i+1)/F,(SEG-i)/F);
  const acc=STEMS.map(()=>[new Float32Array(SEG),new Float32Array(SEG)]),ws=new Float32Array(SEG),l=new Float32Array(SEG),r=new Float32Array(SEG),yl=new Float32Array(SEG),yr=new Float32Array(SEG);
  for(let k=0;k<segs;k++){if(stopped?.())return false;const a=k*hop;for(let i=0;i<SEG;i++){const p=a+i;l[i]=p<n?(L[p]-m)/sd:0;r[i]=p<n?(R[p]-m)/sd:0}
    const Y=await infer(stft(l,r),[1,4,BINS,FR]),first=k===0,last=k===segs-1,w=i=>first&&i<SEG/2||last&&i>=SEG/2?1:win[i];
    for(let s=0;s<4;s++){istft(Y,s,yl,yr);const[A,B]=acc[s];for(let i=0;i<SEG;i++){const g=w(i)*sd;A[i]+=yl[i]*g;B[i]+=yr[i]*g}}for(let i=0;i<SEG;i++)ws[i]+=w(i);
    const done=last?Math.min(SEG,n-a):hop;
    for(let s=0;s<4;s++){const o=acc[s].map(x=>{const c=x.slice(0,done);for(let i=0;i<done;i++)c[i]/=ws[i];x.copyWithin(0,hop);x.fill(0,SEG-hop);return c});emit(s,a,o[0],o[1])}ws.copyWithin(0,hop);ws.fill(0,SEG-hop);progress?.((k+1)/segs)}
  return true}
