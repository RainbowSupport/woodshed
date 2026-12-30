// The sound library. smp = sampled instrument, syn = synthesizer, drm = drum kit.
const smp=(z,o={})=>({e:'smp',z,p:{tone:1,a:0,r:1,vib:0,vr:5,gain:0,...o}});
const drm=(z,o={})=>({e:'drm',z,p:{tone:1,tune:0,dec:1,gain:0,kick:0,snare:0,hats:0,toms:0,cym:0,perc:0,...o}});
import {PACKS} from './packs.js';
import {GUITAR,VOICE,TREATED} from './rigs.js';
import {REPLACE,FRESH,SOFT,TRIM,arrange} from './library.js';
export const SYN_DEF={w1:2,w2:2,oct2:0,det:8,mix:.5,uni:1,spread:.5,sub:0,noise:0,cut:4000,res:1,fenv:1,fa:.005,fd:.3,fs:.3,fr:.3,a:.005,d:.3,s:.8,r:.25,lr:5,lp:0,lf:0,glide:0,mono:0,fm:0,fr2:2,fmd:.4,drv:0,gain:-6};
const syn=(o)=>({e:'syn',p:{...SYN_DEF,...o}});
const P=[];const add=(cat,sub,icon,list)=>{for(const [id,name,inst,o={}] of list)P.push({id,name,cat,sub,icon:o.icon||icon,inst,...o})};
add('Piano','Acoustic','piano',[
 ['k-grand','Concert Grand',smp('0-0'),{verb:.14}],
 ['k-bright','Bright Upright',smp('0-1',{tone:1}),{verb:.08,eq:{on:true,b:[60,0,-2,250,1.5,1000,3,3500,2,8000,20000]}}],
 ['k-felt','Felt Piano',smp('0-0',{tone:.42,a:.012}),{verb:.25,fx:[['comp',{thr:-28,ratio:3,gain:4}]]}],
 ['k-harpsi','Harpsichord',smp('0-6'),{verb:.15}],['k-celesta','Celesta',smp('0-8'),{verb:.25}]]);
add('Piano','Electric','epiano',[
 ['k-tine','Suitcase Tines',smp('0-4'),{verb:.12,fx:[['trem',{rate:4.2,depth:.35,pan:1}],['chorus',{rate:.6,depth:.3,mix:.25}]]}],
 ['k-reed','Reed Electric',smp('0-2'),{verb:.1,fx:[['od',{drive:.2,tone:.6,level:.8}],['trem',{rate:5.4,depth:.3,pan:0}]]}],
 ['k-fmep','Glass Keys',smp('0-5'),{verb:.2,fx:[['chorus',{rate:.8,depth:.4,mix:.4}]]}],
 ['k-clav','Funk Clav',smp('0-7'),{fx:[['wah',{sens:.6,base:500,res:5,mix:.7}],['comp',{thr:-24,ratio:4,gain:4}]]}]]);
add('Organ','','organ',[
 ['o-draw','Drawbar Jazz',smp('0-16'),{verb:.15,fx:[['rotary',{speed:.2,depth:.6,mix:.8}]]}],
 ['o-perc','Percussive Organ',smp('0-17'),{verb:.12,fx:[['rotary',{speed:.85,depth:.6,mix:.7}]]}],
 ['o-rock','Overdriven Organ',smp('0-18'),{verb:.12,fx:[['od',{drive:.45,tone:.5,level:.7}],['rotary',{speed:.9,depth:.7,mix:.8}]]}],
 ['o-church','Cathedral Pipes',smp('0-19'),{verb:.4}],['o-reed','Pump Organ',smp('0-20'),{verb:.18}],
 ['o-acc','Accordion',smp('0-21'),{verb:.12,icon:'accordion'}],['o-band','Bandoneon',smp('0-23'),{verb:.15,icon:'accordion'}]]);
add('Guitar','Acoustic','aguitar',[
 ['g-nylon','Nylon String',smp('0-24'),{verb:.14}],['g-steel','Steel String',smp('0-25'),{verb:.12}],
 ['g-12','Twelve String',smp('8-25'),{verb:.15}],['g-uke','Ukulele',smp('8-24'),{verb:.1}],['g-mando','Mandolin',smp('16-25'),{verb:.12}],['g-banjo','Banjo',smp('0-105'),{verb:.08}]]);
add('Guitar','Electric','eguitar',[
 ['g-clean','Clean Electric',smp('0-27'),{verb:.12,fx:[['comp',{thr:-22,ratio:3,gain:3}],['chorus',{rate:.7,depth:.35,mix:.3}]]}],
 ['g-jazz','Hollow Body Jazz',smp('0-26'),{verb:.14}],['g-mute','Palm Mutes',smp('0-28'),{fx:[['amp',{model:1,gain:.4}]]}],
 ['g-drive','Overdriven Lead',smp('0-29'),{verb:.12,echo:.12}],['g-dist','Distorted Rhythm',smp('0-30'),{verb:.08}],['g-funk','Funk Scratch',smp('8-28'),{verb:.06}],['g-harm','Harmonics',smp('0-31'),{verb:.3,echo:.2}]]);
add('Bass','Electric & Acoustic','bass',[
 ['b-finger','Fingerstyle Bass',smp('0-33'),{fx:[['comp',{thr:-20,ratio:4,gain:3}]]}],['b-pick','Picked Bass',smp('0-34'),{fx:[['comp',{thr:-20,ratio:4,gain:3}]]}],
 ['b-pop','Muted Pop Bass',smp('0-37')],['b-slap','Slap Bass',smp('0-36'),{fx:[['comp',{thr:-22,ratio:4,gain:3}]]}],['b-fret','Fretless Bass',smp('0-35'),{verb:.08}],['b-up','Upright Bass',smp('0-32'),{verb:.08}]]);
add('Bass','Synth','synth',[
 ['b-sub','Deep Sub',syn({w1:0,w2:1,mix:.25,oct2:0,det:0,cut:700,fenv:.6,s:.9,r:.12,mono:1,gain:0})],
 ['b-808','Long 808',syn({w1:0,w2:0,mix:0,cut:1800,fenv:2,fd:.08,fs:0,a:.002,d:1.8,s:0,r:.5,drv:.35,glide:.06,mono:1,gain:0})],
 ['b-acid','Acid Line',syn({w1:2,w2:3,mix:.1,cut:420,res:14,fenv:3.2,fd:.22,fs:.02,d:.35,s:.5,r:.08,glide:.05,mono:1,drv:.4})],
 ['b-reese','Rolling Reese',syn({w1:2,w2:2,det:26,uni:3,cut:900,res:2,fenv:.4,sub:.5,s:1,r:.15,lr:.35,lf:500,mono:1,gain:-4})],
 ['b-moog','Fat Analog Bass',syn({w1:2,w2:3,oct2:-12,det:6,cut:520,res:5,fenv:2.2,fd:.28,fs:.15,s:.7,r:.1,sub:.35,mono:1,gain:-3})],
 ['b-fm','FM Pluck Bass',syn({w1:0,w2:0,mix:0,fm:5,fr2:1,fmd:.18,cut:6000,fenv:0,d:.6,s:.25,r:.1,gain:-3})]]);
add('Synth','Leads','synth',[
 ['s-saw','Super Saw Lead',syn({uni:7,det:22,spread:.8,cut:7500,fenv:.5,s:.9,r:.35,gain:-9}),{verb:.2,echo:.18}],
 ['s-square','Pocket Square',syn({w1:3,w2:3,det:4,cut:5000,fenv:.3,s:.8,r:.08,lp:8,gain:-10}),{echo:.12}],
 ['s-mono','Portamento Lead',syn({w1:2,w2:3,det:10,cut:2600,res:4,fenv:1.4,glide:.09,mono:1,lp:7,gain:-6}),{echo:.2,verb:.12}],
 ['s-whistle','Whistle Lead',syn({w1:0,w2:1,mix:.2,det:2,cut:8000,fenv:0,a:.03,s:1,r:.15,glide:.08,mono:1,lp:14,gain:-5}),{verb:.25,echo:.2}],
 ['s-sync','Hard Edge',syn({w1:2,w2:2,oct2:19,det:3,mix:.45,cut:5200,res:3,fenv:1.6,fd:.6,drv:.5,gain:-10}),{verb:.12}]]);
add('Synth','Pads','pad',[
 ['s-warm','Warm Analog Pad',syn({uni:3,det:14,cut:1500,res:1,fenv:.8,fa:.8,fd:2,fs:.6,a:.6,s:.9,r:1.4,lr:.3,lf:300,gain:-9}),{verb:.35}],
 ['s-air','Airy Choir Pad',smp('0-91',{a:.3,r:2}),{verb:.4}],['s-glass','Bowed Glass',smp('0-92',{r:2}),{verb:.4}],
 ['s-halo','Drift Pad',syn({w1:1,w2:2,oct2:12,mix:.3,uni:3,det:18,cut:2200,fenv:.5,a:1.2,r:2.5,s:1,lr:.12,lf:900,gain:-8}),{verb:.5,echo:.2}],
 ['s-metal','Metal Pad',smp('0-93',{r:2}),{verb:.35}],['s-fant','Fantasy Bells Pad',smp('0-88'),{verb:.3}],['s-atmo','Plucked Atmosphere',smp('0-99'),{verb:.35,echo:.15}],['s-star','Starfield',smp('0-103'),{verb:.4}]]);
add('Synth','Plucks & Keys','synth',[
 ['s-pluck','Dance Pluck',syn({uni:5,det:16,cut:900,res:2,fenv:3.2,fd:.18,fs:0,d:.35,s:0,r:.3,gain:-6}),{verb:.22,echo:.22}],
 ['s-poly','Eighties Poly',syn({uni:2,det:12,cut:2400,fenv:1.3,fd:.7,fs:.4,a:.01,s:.75,r:.45,gain:-8}),{verb:.2,fx:[['chorus',{rate:.5,depth:.5,mix:.5}]]}],
 ['s-bell','Digital Bell',syn({w1:0,w2:0,mix:0,fm:3.4,fr2:3.51,fmd:.9,cut:12000,fenv:0,d:2.2,s:0,r:1.4,gain:-6}),{verb:.35,echo:.15}],
 ['s-ep','FM Electric Piano',syn({w1:0,w2:0,mix:.0,fm:1.6,fr2:1,fmd:.5,cut:9000,fenv:0,d:2.4,s:.05,r:.4,gain:-4}),{verb:.15,fx:[['chorus',{rate:.7,depth:.4,mix:.4}]]}],
 ['s-chip','Chip Arcade',syn({w1:3,w2:3,oct2:12,mix:.25,det:0,cut:14000,fenv:0,d:.12,s:.45,r:.03,gain:-10}),{fx:[['crush',{bits:7,rate:.35,mix:.6}]]}],
 ['s-brass','Synth Brass',syn({uni:3,det:12,cut:1300,fenv:2,fa:.06,fd:.4,fs:.55,a:.03,s:.85,r:.2,gain:-8}),{verb:.18}],
 ['s-crystal','Crystal',smp('0-98'),{verb:.3,echo:.2}],['s-ice','Ice Rain',smp('0-96'),{verb:.35}]]);
add('Synth','Arpeggiated','synth',[
 ['s-arp1','Neon Runner',syn({uni:3,det:14,cut:1100,res:4,fenv:2.4,fd:.16,fs:.05,d:.25,s:.2,r:.15,gain:-6}),{echo:.3,verb:.18,arp:{on:true,mode:'up',rate:.25,oct:2,gate:.6}}],
 ['s-arp2','Slow Cascade',syn({w1:1,w2:0,fm:1.2,fr2:2,fmd:.4,cut:6000,fenv:0,d:.8,s:.1,r:.8,gain:-3}),{echo:.35,verb:.3,arp:{on:true,mode:'updown',rate:.5,oct:2,gate:.9}}]]);
add('Strings','','strings',[
 ['st-sec','Studio Strings',smp('0-48'),{verb:.25}],['st-slow','Slow Strings',smp('0-49',{a:.15}),{verb:.32}],['st-trem','Tremolo Strings',smp('0-44'),{verb:.28}],['st-pizz','Pizzicato Section',smp('0-45'),{verb:.25}],
 ['st-violin','Solo Violin',smp('0-40',{vib:6}),{verb:.22}],['st-viola','Solo Viola',smp('0-41',{vib:5}),{verb:.22}],['st-cello','Solo Cello',smp('0-42',{vib:5}),{verb:.22}],['st-bass','Contrabass',smp('0-43'),{verb:.2}],['st-harp','Concert Harp',smp('0-46'),{verb:.28}],['st-fiddle','Fiddle',smp('0-110'),{verb:.12}]]);
add('Brass & Woodwind','Brass','brass',[
 ['br-sec','Brass Section',smp('0-61'),{verb:.18}],['br-tpt','Trumpet',smp('0-56',{vib:4}),{verb:.2}],['br-mute','Muted Trumpet',smp('0-59'),{verb:.2}],['br-tbn','Trombone',smp('0-57'),{verb:.2}],['br-horn','French Horns',smp('0-60'),{verb:.3}],['br-tuba','Tuba',smp('0-58'),{verb:.15}]]);
add('Brass & Woodwind','Woodwind','wind',[
 ['w-alto','Alto Sax',smp('0-65',{vib:4}),{verb:.18,icon:'sax'}],['w-tenor','Tenor Sax',smp('0-66',{vib:4}),{verb:.18,icon:'sax'}],['w-sop','Soprano Sax',smp('0-64'),{verb:.2,icon:'sax'}],['w-bari','Baritone Sax',smp('0-67'),{verb:.15,icon:'sax'}],
 ['w-flute','Flute',smp('0-73',{vib:4}),{verb:.25}],['w-picc','Piccolo',smp('0-72'),{verb:.25}],['w-clar','Clarinet',smp('0-71'),{verb:.2}],['w-oboe','Oboe',smp('0-68'),{verb:.2}],['w-eng','English Horn',smp('0-69'),{verb:.2}],['w-bsn','Bassoon',smp('0-70'),{verb:.18}],['w-rec','Recorder',smp('0-74'),{verb:.2}],['w-pan','Pan Flute',smp('0-75'),{verb:.3}],['w-harm','Harmonica',smp('0-22',{vib:5}),{verb:.12}]]);
add('Mallets & Bells','','mallet',[
 ['m-vibes','Vibraphone',smp('0-11'),{verb:.22,fx:[['trem',{rate:4.5,depth:.3,pan:0}]]}],['m-mar','Marimba',smp('0-12'),{verb:.18}],['m-xyl','Xylophone',smp('0-13'),{verb:.15}],['m-glock','Glockenspiel',smp('0-9'),{verb:.25}],['m-music','Music Box',smp('0-10'),{verb:.25}],['m-tub','Tubular Bells',smp('0-14'),{verb:.35}],['m-kal','Kalimba',smp('0-108'),{verb:.2}],['m-steel','Steel Drums',smp('0-114'),{verb:.2}]]);
add('Vocal','','voice',[['v-ahh','Ahh Choir',smp('0-52'),{verb:.35}],['v-ooh','Ooh Voices',smp('0-53'),{verb:.35}],['v-syn','Synth Voice',smp('0-54'),{verb:.3}],['v-solo','Solo Vox',smp('0-85'),{verb:.3}]]);
add('World','','world',[['x-sitar','Sitar',smp('0-104'),{verb:.18}],['x-koto','Koto',smp('0-107'),{verb:.2}],['x-sham','Shamisen',smp('0-106'),{verb:.15}],['x-pipe','Bagpipe',smp('0-109'),{verb:.15}],['x-shaku','Shakuhachi',smp('0-77'),{verb:.35}],['x-oca','Ocarina',smp('0-79'),{verb:.25}],['x-dulc','Dulcimer',smp('0-15'),{verb:.2}]]);
add('Drum Kit','Acoustic','drums',[
 ['k-studio','Studio Kit',drm('128-0'),{verb:.07,fx:[['comp',{thr:-16,ratio:3,att:.012,rel:.12,gain:2}]]}],['k-room','Big Room Kit',drm('128-8'),{verb:.2,fx:[['comp',{thr:-20,ratio:4,att:.015,rel:.14,gain:4}]]}],['k-power','Arena Kit',drm('128-16'),{verb:.16,fx:[['comp',{thr:-20,ratio:5,att:.01,rel:.1,gain:4}]]}],
 ['k-jazz','Jazz Kit',drm('128-32'),{verb:.14}],['k-brush','Brush Kit',drm('128-40'),{verb:.16}],['k-orch','Orchestral Percussion',drm('128-48'),{verb:.3}],['k-dust','Dusty Tape Kit',drm('128-0',{tone:.55,tune:-2,dec:.5}),{verb:.05,fx:[['crush',{bits:10,rate:.45,mix:.55}],['od',{drive:.25,tone:.4,level:.8}],['comp',{thr:-24,ratio:5,gain:5}]]}]]);
add('Drum Kit','Electronic','drummachine',[
 ['k-808','Boom Machine',drm('128-25'),{verb:.05}],['k-elec','Electronic Kit',drm('128-24'),{verb:.08}],['k-neon','Neon Club',drm('syn:club'),{verb:.05}],['k-trap','Night Drive',drm('syn:trap'),{verb:.05}],['k-pulse','Warehouse',drm('syn:tech'),{verb:.1,fx:[['od',{drive:.3,tone:.6,level:.7}]]}]]);
const voc=(id,name,fx,o={})=>P.push({id,name,cat:o.cat||'Voice & Mic',sub:'',icon:o.icon||'mic',inst:null,fx,type:'audio',...o});
voc('a-clean','Clean Input',[]);
voc('a-vox','Natural Vocal',[['gate',{thr:-55}],['comp',{thr:-22,ratio:3,att:.006,rel:.12,gain:4}]],{verb:.14,eq:{on:true,b:[90,0,-2,280,0,1000,2,3000,3,9000,20000]}});
voc('a-bright','Bright Pop Vocal',[['gate',{thr:-52}],['comp',{thr:-26,ratio:4,att:.004,rel:.1,gain:6}],['exciter',{freq:4500,amt:.35}]],{verb:.18,echo:.1,eq:{on:true,b:[110,0,-3,300,0,1000,3,3500,4,10000,20000]}});
voc('a-tune','Tuned Vocal',[['gate',{thr:-52}],['tune',{amt:1,speed:.9}],['comp',{thr:-24,ratio:4,gain:5}]],{verb:.18,echo:.14});
voc('a-dub','Dub Echo Vocal',[['comp',{thr:-24,ratio:4,gain:4}],['echo',{time:.75,fb:.5,tone:2600,mix:.35}]],{verb:.25});
voc('a-tele','Telephone',[['filt',{type:1,cut:1500,res:1.4,rate:0,depth:0}],['od',{drive:.35,tone:.6,level:.8}]]);
voc('a-robot','Robot',[['tune',{amt:1,speed:1}],['ring',{freq:55,mix:.5}],['chorus',{rate:.3,depth:.6,mix:.4}]]);
voc('a-narr','Spoken Narration',[['gate',{thr:-50}],['comp',{thr:-26,ratio:4,att:.004,rel:.15,gain:7}]],{eq:{on:true,b:[80,2,-1,250,0,1000,2,2500,2,8000,20000]}});
for(const q of VOICE)voc(q.id,q.name,q.fx,q);
for(const q of GUITAR)voc(q.id,q.name,q.fx,q);
for(const q of PACKS)P.push({id:q.id,name:q.name,cat:q.cat,sub:q.sub,icon:q.icon,inst:q.e==='drm'?drm(q.z,q.p):smp(q.z,q.p),verb:q.verb??.12,...q.o});
// The General MIDI number of each sound, for opening MIDI files, taken before the better recordings move in.
{const seen=new Set();for(const p of P){const g=/^0-(\d+)$/.exec(p.inst?.z)?.[1];if(g&&!seen.has(g)){seen.add(g);p.gm=+g}}}
const eqOf=b=>({on:true,b});
for(const[id,[z,name,{p,...o}={}]]of Object.entries(REPLACE)){const x=P.find(q=>q.id===id),src=P.find(q=>q.id===z)?.inst?.p;Object.assign(x,{name,inst:smp(z,{...src,...p}),...o});if(o.fx)x.fx=o.fx}
delete P.find(p=>p.id==='k-bright').eq;
for(const[id,name,icon,z,{p,eq,...o}]of FRESH)P.push({id,name,cat:'',sub:'',icon,inst:smp(z,p),...o,...(eq?{eq:eqOf(eq)}:{})});
for(const[id,a]of Object.entries(SOFT)){const x=P.find(p=>p.id===id);x.inst=smp(x.inst.z,{...x.inst.p,a})}
for(const[cat,sub,icon,L]of TREATED)add(cat,sub,icon,L.map(([id,name,base,fx,o])=>{const b=P.find(p=>p.id===base);return[id,name,structuredClone(b.inst),{fx,...o}]}));
// Sounds that measured nearly the same as a neighbour get a character of their own, and very quiet or loud ones are levelled.
{const by=id=>P.find(p=>p.id===id),up=(id,o)=>{const p=by(id);if(p)Object.assign(p,o)};
 up('z-growl',{fx:[['od',{drive:.5,tone:.5,level:.85}],['amp',{model:14,gain:.62,bass:.55,mid:.62,treble:.55,out:.4}]]});
 up('st-fiddle',{fx:[['exciter',{freq:3000,amt:.4}],['reverb',{size:.5,mix:.14}]],eq:{on:true,b:[180,-4,-3,350,3,1300,4,3200,3,8000,20000]}});
 up('be-chor',{fx:[['chorus',{rate:.9,depth:.75,mix:.6}],['echo',{time:.75,fb:.3,tone:3000,mix:.18}],['plate',{size:2.2,mix:.2}]]});
 up('be-funk',{fx:[['wah',{sens:.9,base:240,res:9,mix:1}],['od',{drive:.3,tone:.6,level:.8}]]});
 up('be-tube',{fx:[['comp',{thr:-26,ratio:5,gain:5}],['amp',{model:14,gain:.6,bass:.62,mid:.6,treble:.4}]]});
 up('ke-house',{fx:[['comp',{thr:-34,ratio:8,att:.002,rel:.08,gain:21}],['geq',{b100:-5,b1600:3,b3200:5}],['doubler',{time:.02,det:.5,mix:.9}],['plate',{size:1.6,mix:.26}]]});
 up('k-room',{fx:[['comp',{thr:-30,ratio:8,att:.004,rel:.07,gain:8}],['reverb',{size:1.6,damp:.4,mix:.34}]]});
 up('k-brush',{eq:{on:true,b:[60,-5,-2,350,1,1500,4,5500,4,10000,20000]}});up('k-jazz',{eq:{on:true,b:[35,2,1.5,220,0,900,-2,4000,-4,9000,16000]}});
 for(const[id,db]of Object.entries(TRIM)){const p=by(id);if(p?.inst?.p)p.inst={...p.inst,p:{...p.inst.p,gain:(p.inst.p.gain||0)+db}}}}
arrange(P);
export const PATCHES=P;
const M=new Map(P.map(p=>[p.id,p]));
export const patchById=id=>M.get(id);
/** Plugin instruments join the library once they have been found. */
export function addPatches(L){for(let i=P.length-1;i>=0;i--)if(P[i].cat==='Plugins')M.delete(P.splice(i,1)[0].id);for(const p of L){P.push(p);M.set(p.id,p)}}
