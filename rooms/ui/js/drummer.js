// Virtual drummers: original pattern generator steered by an XY pad and a few switches.
import {rng,clamp} from './util.js';
import {barLen,S} from './model.js';
// 'X' strong, 'x' medium, 'o' only when busy, '.' rest; 16 steps per bar
const K={
 rock:['X.......X.......','X.....x.X.......','X.......X.x.....','X..x..x.X.......','X.x...x.X..o..x.','X..x.ox.X.xo..x.'],
 pop:['X.......X.......','X...X...X...X...','X.....X...X.....','X.....x.X.....o.','X..x....X.x...o.','X..x..x.x.X..o..'],
 funk:['X.....x...X.....','X.x.......x..x..','X..x..x...X..o..','X.x....x..x..x.o','X..x..x..xX..x..','X.xo..x.ox.X.x.o'],
 dance:['X...X...X...X...','X...X...X...X..o','X...X...X..xX...','X...X..xX...X.x.','X..xX...X.x.X..x','X..xX.o.X..xX.xo'],
 hip:['X.........X.....','X..x......X.....','X......x..X..o..','X..x...x..X.....','X.x....x.xX...o.','X..x.o.x.xX..x.o'],
 trap:['X...............','X.........x.....','X......x..x.....','X..x......X...x.','X..x..x...X..x..','X..x..x.o.X..x.x'],
 jazz:['x...o...x...o...','x.......x..o....','x..o....x.....o.','x......o..x..o..','x..o..x...o..x..','x.o..x..o..x..o.'],
 latin:['X.....x.X.....x.','X..x..X.X..x..X.','X.....X...X...X.','X..x..x.X..x..x.','X.xx..X.X.xx..X.','X..x.oX.X..xo.X.'],
 metal:['X.......X.......','X.X.....X.X.....','X.X.X.X.X.X.X.X.','X.xxX.xxX.xxX.xx','XxxxX.x.XxxxX.x.','XxxxXxxxXxxxXxxx']};
const N={
 rock:['....X.......X...','....X.......X...','....X.......X..o','....X..o....X...','....X..o.o..X..o'],
 half:['........X.......','........X.......','........X.....o.','........X..o....','......o.X..o..o.'],
 funk:['....X.......X...','....X..o....X...','....X..o.o..X..o','....X..x.x..X..o','.o..X..x.o.xX..o'],
 dance:['....X.......X...','....X.......X...','....X.......X..o','....X.......X.o.','....X..o....X..x'],
 jazz:['....o.......o...','......o.....x...','...o....o...x..o','..o..o..x..o..o.','.o.o..x..o.x..o.'],
 latin:['X..x..x...x.x...','..x...X..x..X...','X..X..X...X.X...','....X..x....X.x.','X..X..X.o.X.X..o']};
export const DRUMMERS=[
 {id:'mara',name:'Mara',tag:'Straight-ahead rock',kit:'k-studio',k:'rock',n:'rock',cx:.4,ld:.65,hat:'hats'},
 {id:'otis',name:'Otis',tag:'Loose pocket soul',kit:'k-room',k:'funk',n:'funk',cx:.45,ld:.5,hat:'hats',swing:.2},
 {id:'bex',name:'Bex',tag:'Bright indie pop',kit:'k-studio',k:'pop',n:'rock',cx:.35,ld:.55,hat:'hats',perc:'tamb'},
 {id:'dov',name:'Dov',tag:'Stadium half-time',kit:'k-power',k:'rock',n:'half',cx:.4,ld:.85,hat:'toms'},
 {id:'ines',name:'Inés',tag:'Brushes and ballads',kit:'k-brush',k:'jazz',n:'jazz',cx:.3,ld:.3,hat:'ride',swing:.6},
 {id:'walt',name:'Walt',tag:'Small-room swing',kit:'k-jazz',k:'jazz',n:'jazz',cx:.5,ld:.45,hat:'ride',swing:.66},
 {id:'rafa',name:'Rafa',tag:'Latin percussion',kit:'k-room',k:'latin',n:'latin',cx:.5,ld:.55,hat:'hats',perc:'shaker'},
 {id:'grim',name:'Grim',tag:'Double-kick metal',kit:'k-power',k:'metal',n:'rock',cx:.65,ld:.95,hat:'ride'},
 {id:'juno',name:'Juno',tag:'Four-on-the-floor club',kit:'k-neon',k:'dance',n:'dance',cx:.35,ld:.7,hat:'hats',perc:'clap'},
 {id:'pax',name:'Pax',tag:'Dusty boom bap',kit:'k-dust',k:'hip',n:'rock',cx:.4,ld:.6,hat:'hats',swing:.45},
 {id:'koda',name:'Koda',tag:'Trap and drill',kit:'k-trap',k:'trap',n:'half',cx:.6,ld:.7,hat:'hats',trap:1},
 {id:'lux',name:'Lux',tag:'Retro drum machine',kit:'k-808',k:'pop',n:'dance',cx:.4,ld:.6,hat:'hats',perc:'clap'},
 {id:'vex',name:'Vex',tag:'Warehouse techno',kit:'k-pulse',k:'dance',n:'dance',cx:.55,ld:.8,hat:'hats',nosn:1}];
export const drummerById=i=>DRUMMERS.find(d=>d.id===i)||DRUMMERS[0];
export const drumDefaults=id=>{const d=drummerById(id);return{who:d.id,cx:d.cx,ld:d.ld,kick:Math.round(d.cx*4),snare:d.nosn?0:Math.round(d.cx*3),kon:true,son:!d.nosn,hat:d.hat,perc:d.perc||'off',fills:.35,swing:d.swing||0,half:false,human:d.kit.match(/neon|808|pulse|trap/)?0:.5,seed:1}};
const cache=new Map();
/** Notes (beats, relative to region content) for a drummer region. */
export function drumNotes(r){
  const bl=barLen(),key=JSON.stringify(r.drum)+r.len+'/'+(r.off||0)+'/'+bl;let c=cache.get(key);if(c)return c;
  const d=r.drum,D=drummerById(d.who),out=[];const total=r.len+(r.off||0),bars=Math.ceil(total/bl-1e-6),st=Math.round(bl*4);
  // Each part rolls its own dice, so switching one part on or off leaves the others exactly as they were.
  const dice=n=>rng(d.seed*7919+D.id.length*31+D.id.charCodeAt(0)+n*104729),RK=dice(1),RS=dice(2),RH=dice(3),RP=dice(4),RF=dice(5),RC=dice(6);
  const V=.42+d.ld*.55,hu=d.human,hit=(R,p,s,v,f)=>{const six=Math.round(s*4);let t=s;if(six%2&&Math.abs(s*4-six)<.01)t+=d.swing*.11;t+=(R()-.5)*.022*hu;const q=clamp(v*V*(1+(R()-.5)*.16*(hu+.15)),.05,1);if(t<total)out.push({p,s:Math.max(0,t),l:.2,v:q,...(f?{f}:{})})};
  const KP=K[D.k][clamp(d.kick,0,5)],NP=N[d.half?'half':D.n][clamp(d.snare,0,4)],lvl={X:1,x:.78,o:.4};
  for(let b=0;b<bars;b++){const o=b*bl,ph=(b%4===3),end8=(b%8===7)||b===bars-1&&bars>1,f1=RF(),f2=RF();const fl=(end8||ph&&d.fills>.6)&&f1<d.fills*1.4;const fs=fl?st-(d.fills>.65&&f2<.5?8:4):st;
    const on=(c,R)=>c!=='.'&&(c!=='o'||R()<d.cx*1.15);
    for(let i=0;i<fs;i++){const s=o+i/4,j=i%16,bt=i%4===0,e8=i%2===0;
      if(d.kon){if(on(KP[j],RK))hit(RK,36,s,lvl[KP[j]]);if(b%2&&D.k!=='dance'&&i===st-2&&RK()<d.cx*.5)hit(RK,36,s,.7)}
      if(d.son&&on(NP[j],RS)){const c=NP[j];if(D.n==='jazz'&&d.ld<.55&&c!=='X')hit(RS,RS()<.3?37:38,s,c==='x'?.6:.35);else if(D.n==='latin'&&d.ld<.7)hit(RS,37,s,lvl[c]*.9);else hit(RS,D.trap?(RS()<.85?39:38):38,s,c==='o'?.3:lvl[c],'snare')}
      if(d.hat==='hats'){const open=d.ld>.82;
        if(D.trap){if(e8||RH()<d.cx*.55)hit(RH,42,s,bt?.8:.6);if(RH()<d.cx*.13){for(let q=1;q<3;q++)hit(RH,42,s+q/12,.45)}}
        else if(D.k==='dance'){if(i%4===2)hit(RH,46,s,.75);else if(d.cx>.3&&(e8||d.cx>.6))hit(RH,42,s,.5)}
        else if(e8||d.cx>.62&&RH()<(d.cx-.35)*1.4){const op=open&&e8?46:(i===st-2&&RH()<d.cx*.6)?46:42;hit(RH,op,s,bt?.85:e8?.62:.4)}}
      else if(d.hat==='ride'){if(D.k==='jazz'){if(bt||(i%8===6||d.cx>.7&&i%8===2&&RH()<.4))hit(RH,51,s,bt?.7:.55);if(i%8===4)hit(RH,44,s,.6)}else if(e8)hit(RH,d.ld>.85&&bt?53:51,s,bt?.85:.6)}
      // The lowest tom stays out of the groove: played on the beat it passes for a second kick.
      else if(d.hat==='toms'){if(e8&&(bt||RH()<.35+d.cx*.6))hit(RH,KP[j]==='X'?47:bt?43:(RH()<.5?45:47),s,bt?.8:.55)}
      if(d.perc==='tamb'){if(i%8===4||d.cx>.6&&e8)hit(RP,54,s,i%8===4?.75:.4)}else if(d.perc==='shaker')hit(RP,70,s,bt?.7:e8?.5:.35);else if(d.perc==='clap'){if(d.half?i%16===8:i%8===4)hit(RP,39,s,.8)}else if(d.perc==='bongo'){if('X.xoX.xxX.xoX.x.'[j]!=='.'&&RP()<.5+d.cx*.5)hit(RP,RP()<.6?61:60,s,.6)}}
    if(fl){const T=[d.son?38:48,48,47,45,43,41],L=st-fs,kk=RK();for(let i=0;i<L;i++)if(RF()<.55+d.cx*.4||i===0){const x=RF();if(D.k==='dance'||D.trap){if(d.son)hit(RF,x<.7?38:39,o+(fs+i)/4,.6+.4*i/L,'snare')}else hit(RF,T[Math.min(5,Math.floor(i/L*6*(.6+x*.5)))],o+(fs+i)/4,.6+.4*i/L)}if(d.kon&&kk<.7)hit(RK,36,o+fs/4,.8)}
    if(b%8===0&&b>0&&d.fills>.1||b===0&&d.ld>.6){hit(RC,D.k==='jazz'?51:49,o,.8)}}
  out.sort((a,b)=>a.s-b.s);if(cache.size>200)cache.clear();cache.set(key,out);return out;
}
