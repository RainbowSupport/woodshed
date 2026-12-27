const L=require(process.argv[2]);const [,,,i,o,second]=process.argv,l=new Float32Array(4096),q=new Float32Array(4096),a=new Float32Array(1);
try{L.open('nope','',true,0)}catch(e){console.log('missing:',e.message)}
let t=Date.now(),info;try{info=L.open(i,o,true,0)}catch(e){console.log('open failed',e.message);process.exit()}console.log(info,'opened in',Date.now()-t);if(second)L.second(second,1);
// The virtual device sends what it is given straight back, so a click written here returns after the whole way out and in.
let n=0,at=-1,trips=[],zero=0,peak=0;const end=Date.now()+9000;while(Date.now()<end){const k=L.wait(l,q,a);if(k<0){console.log('lost');break}if(!k){zero++;continue}
 for(let j=0;j<k;j++){const v=Math.abs(l[j]);peak=Math.max(peak,v);if(at>=0&&v>.3){trips.push(((n+j-at)/info.rate*1e3).toFixed(1));at=-1}}l.fill(0,0,k);q.fill(0,0,k);if(n%48000<k&&n>48000){l[0]=q[0]=l[1]=q[1]=.9;at=n}L.write(l,q,k);n+=k}
console.log({rate:Math.round(n/9),zero,peak,trips:trips.join(' ')});console.log(L.stats());L.close()
