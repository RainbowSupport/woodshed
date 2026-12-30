// Woodshed's own effect settings: presets for single effects, chains for any track, and channel strips for audio tracks.
// A chain entry is [effect, settings]. Settings left out use the effect's defaults.
export const FXPRE={
 comp:[['Gentle Glue',{thr:-18,ratio:2,att:.02,rel:.2,gain:2}],['Vocal Leveller',{thr:-26,ratio:3.5,att:.006,rel:.12,gain:6}],['Country Squish',{thr:-34,ratio:6,att:.003,rel:.18,gain:10}],['Drum Smash',{thr:-30,ratio:10,att:.002,rel:.06,gain:9}],['Bass Lock',{thr:-26,ratio:5,att:.012,rel:.16,gain:6}],['Endless Sustain',{thr:-44,ratio:9,att:.004,rel:.35,gain:16}]],
 gate:[['Hum Killer',{thr:-52,rel:.15}],['Tight Metal',{thr:-40,rel:.04}],['Soft Close',{thr:-58,rel:.5}]],
 limit:[['Safety Net',{gain:0,ceil:-1}],['Louder',{gain:5,ceil:-.5}],['Flat Out',{gain:11,ceil:-.3}]],
 exciter:[['Air',{freq:7500,amt:.35}],['Sparkle',{freq:5000,amt:.4}],['Bite',{freq:2500,amt:.35}]],
 deess:[['Light Touch',{freq:7000,thr:-30,amt:5}],['Sharp S',{freq:6000,thr:-38,amt:12}],['Bright Mic Tamer',{freq:4500,thr:-36,amt:8}]],
 trans:[['Snappy',{att:.6,sus:-.2,gain:-1}],['Tight Room',{att:.2,sus:-.7,gain:0}],['Long Ring',{att:-.2,sus:.7,gain:-1}],['Soft Attack',{att:-.7,sus:.2,gain:2}]],
 amp:[['Studio Clean',{model:0,gain:.25,bass:.45,mid:.5,treble:.55}],['Glass Clean',{model:6,gain:.25,bass:.45,mid:.45,treble:.6,pres:.6}],['Edge of Breakup',{model:1,gain:.3,bass:.45,mid:.55,treble:.55}],['Sixties Jangle',{model:2,gain:.4,bass:.4,mid:.5,treble:.65}],['Classic Rock Rhythm',{model:3,gain:.45,bass:.45,mid:.6,treble:.55}],['Singing Lead',{model:9,gain:.65,bass:.45,mid:.65,treble:.5}],['Tight Metal',{model:4,gain:.6,bass:.55,mid:.42,treble:.55}],['Tiny Speaker',{model:10,gain:.6}],['Round Bass',{model:5,gain:.3,bass:.6}]],
 cab:[['Open and Airy',{type:0,mic:.65}],['Big Closed Box',{type:4,mic:.5}],['Dark Corner',{type:4,mic:.2}],['Little Radio',{type:6,mic:.6}],['Bass Wall',{type:7,mic:.5}]],
 boost:[['Solo Lift',{gain:7}],['Push the Amp',{gain:14,tight:80}],['Tighten and Brighten',{gain:9,tight:220,tone:3}]],
 od:[['Just Warm',{drive:.15,tone:.5,level:.75}],['Blues Push',{drive:.4,tone:.55,level:.7}],['Lead Booster',{drive:.2,tone:.6,level:1}],['Thick and Dark',{drive:.7,tone:.3,level:.7}]],
 dist:[['Garage',{drive:.4,mid:2,tone:.5,level:.6}],['Scooped',{drive:.75,mid:-9,tone:.6,level:.6}],['Nasal Lead',{drive:.6,mid:8,tone:.45,level:.55}]],
 fuzz:[['Velvet',{drive:.4,tone:.35,level:.5}],['Broken Speaker',{drive:.95,tone:.6,level:.4}],['Doom',{drive:1,tone:.2,level:.5}]],
 octave:[['Bass From Guitar',{dry:0,down:1,up:0}],['Thicken',{dry:.9,down:.4,up:0}],['Organ-ish',{dry:.6,down:.5,up:.5}]],
 wah:[['Funky Quack',{sens:.6,base:420,res:6,mix:.8}],['Slow Bloom',{sens:.3,base:300,res:3,mix:.7}],['Sharp Peak',{sens:.8,base:600,res:9,mix:.8}]],
 wahp:[['Heel Down',{pos:.1}],['Parked Middle',{pos:.45,res:5}],['Toe Down',{pos:.9}]],
 swell:[['Quick Bow',{time:.2}],['Violin',{time:.6}],['Slow Tide',{time:1.8}]],
 chorus:[['Eighties Clean',{rate:.7,depth:.55,mix:.5}],['Barely There',{rate:.35,depth:.25,mix:.3}],['Seasick',{rate:3.5,depth:.7,mix:.5}]],
 flanger:[['Slow Jet',{rate:.08,depth:.9,fb:.7,mix:.5}],['Metallic',{rate:.3,depth:.4,fb:.88,mix:.5}],['Soft Move',{rate:.2,depth:.5,fb:.25,mix:.35}]],
 phaser:[['Slow Sweep',{rate:.15,depth:.8,fb:.4,mix:.5}],['Funk Phase',{rate:.8,depth:.6,fb:.3,mix:.5}],['Bubble',{rate:4,depth:.7,fb:.6,mix:.5}]],
 trem:[['Surf Pulse',{rate:6,depth:.6,pan:0}],['Slow Drift',{rate:1.2,depth:.4,pan:1}],['Chopper',{rate:8,depth:1,pan:0}]],
 rotary:[['Slow',{speed:.05,depth:.6,mix:.8}],['Fast',{speed:.9,depth:.7,mix:.8}]],
 vibe:[['Hazy',{rate:1.1,depth:.7,mix:.5}],['Deep Throb',{rate:.6,depth:1,mix:.5}],['Fast Shiver',{rate:5,depth:.7,mix:.6}]],
 vibrato:[['Gentle',{rate:4.5,depth:.2}],['Warped Record',{rate:.7,depth:.4}],['Wobble',{rate:6,depth:.7}]],
 echo:[['Dotted Eighth',{time:.75,fb:.35,tone:4500,mix:.3}],['Dub Trail',{time:.75,fb:.7,tone:1800,mix:.35}],['Quarter Repeats',{time:1,fb:.3,tone:5000,mix:.25}],['Runaway',{time:.5,fb:.92,tone:2200,mix:.3}]],
 delay:[['Slapback',{time:.11,fb:.08,tone:5000,mix:.35}],['Doubling',{time:.028,fb:0,tone:12000,mix:.45}],['Long Clear',{time:.52,fb:.35,tone:11000,mix:.28}]],
 ping:[['Wide Eighths',{time:.5,fb:.4,mix:.28}],['Dotted Bounce',{time:.75,fb:.45,mix:.3}],['Fast Scatter',{time:.25,fb:.6,mix:.3}]],
 reverb:[['Small Room',{size:.5,damp:.6,mix:.22}],['Wood Room',{size:.9,damp:.55,mix:.25}],['Chamber',{size:1.8,damp:.4,mix:.28}],['Concert Hall',{size:3.2,damp:.5,mix:.32}],['Endless',{size:9,damp:.35,mix:.5}]],
 plate:[['Bright Vocal Plate',{size:1.6,pre:.03,low:250,mix:.22}],['Snare Plate',{size:1,pre:0,low:200,mix:.3}],['Long Plate',{size:3.8,pre:.05,low:300,mix:.3}]],
 spring:[['Amp Spring',{size:1.8,tone:3000,mix:.22}],['Surf Tank',{size:2.8,tone:4200,mix:.5}],['Dub Spring',{size:3.4,tone:1800,mix:.45}]],
 shimmer:[['Halo',{size:4,shim:.4,mix:.35}],['Cathedral Light',{size:8,shim:.7,mix:.5}]],
 filt:[['Slow Sweep',{type:0,cut:900,res:4,rate:.1,depth:.6}],['Underwater',{type:0,cut:420,res:1,rate:.2,depth:.1}],['Thin Radio',{type:1,cut:1600,res:1.2,depth:0}]],
 vowel:[['Ah',{vowel:0}],['Oh to Ooh',{vowel:3,rate:.4,depth:.6}],['Robot Chatter',{vowel:1,rate:6,depth:1}]],
 crush:[['Early Sampler',{bits:12,rate:.55,mix:1}],['Game Console',{bits:4,rate:.2,mix:.9}],['Dust',{bits:9,rate:.6,mix:.4}]],
 tape:[['Fresh Reel',{drive:.25,wow:.05,age:.05}],['Old Cassette',{drive:.5,wow:.55,age:.65}],['Melted',{drive:.6,wow:1,age:.8}]],
 geq:[['Mid Push',{b400:2,b800:5,b1600:3}],['Scoop',{b100:4,b400:-5,b800:-6,b3200:4}],['Bass Clarity',{b200:-3,b800:4,b1600:3}],['Vocal Shine',{b200:-3,b3200:3,b6400:4}]],
 tune:[['Hard Snap',{amt:1,speed:1}],['Natural',{amt:.8,speed:.35}],['Octave Down Voice',{amt:1,speed:.8,shift:-12}]],
 pitch:[['Fifth Up',{semi:7,mix:.45}],['Octave Up',{semi:12,mix:.4}],['Fourth Down',{semi:-5,mix:.45}],['Wide Detune',{semi:0,fine:14,mix:.5}],['Drop Tune',{semi:-2,mix:1}]],
 doubler:[['Two Takes',{time:.024,det:.4,mix:.7}],['Wide Wall',{time:.035,det:.6,mix:.9}]],
 width:[['Narrow',{w:.5}],['Wide',{w:1.5}],['Mono',{w:0}]],
 ring:[['Bell',{freq:640,mix:.4}],['Growl',{freq:45,mix:.6}]],
};
const A=(model,gain,o={})=>['amp',{model,gain,...o}];
/** Effect chains for any track. They replace the effects and leave the instrument alone. */
export const CHAINS=[
 ['Instruments',[
  ['Tape Warmth',[['tape',{drive:.35,wow:.1,age:.2}],['comp',{thr:-20,ratio:2.5,gain:2}]]],
  ['Worn Cassette',[['tape',{drive:.55,wow:.6,age:.7}],['reverb',{size:1,damp:.7,mix:.15}]]],
  ['Bedroom Lo-fi',[['crush',{bits:11,rate:.5,mix:.5}],['tape',{drive:.4,wow:.5,age:.6}],['trem',{rate:.8,depth:.15,pan:0}]]],
  ['Dream Cloud',[['chorus',{rate:.5,depth:.5,mix:.45}],['echo',{time:.75,fb:.5,tone:3500,mix:.3}],['shimmer',{size:6,shim:.4,mix:.4}]]],
  ['Wide Chorus',[['chorus',{rate:.6,depth:.5,mix:.5}],['doubler',{time:.02,det:.4,mix:.5}]]],
  ['Slow Phase',[['phaser',{rate:.12,depth:.8,fb:.4,mix:.5}],['plate',{size:2,mix:.2}]]],
  ['Spinning Speaker',[['od',{drive:.2,tone:.5,level:.75}],['rotary',{speed:.75,depth:.7,mix:.8}],['spring',{size:1.6,mix:.12}]]],
  ['Through a Guitar Amp',[A(1,.35),['spring',{size:1.8,mix:.18}]]],
  ['Pumped and Punchy',[['trans',{att:.5,sus:-.1}],['comp',{thr:-24,ratio:4,att:.01,rel:.09,gain:5}]]],
  ['Bouncing Echo',[['ping',{time:.5,fb:.45,mix:.3}],['plate',{size:1.4,mix:.12}]]],
  ['Frozen Hall',[['swell',{time:.5}],['reverb',{size:8,damp:.35,mix:.6}]]],
  ['Old Radio',[['filt',{type:1,cut:1500,res:1.2,depth:0}],['od',{drive:.35,tone:.5,level:.7}],['crush',{bits:9,rate:.5,mix:.35}]]],
  ['Fifths Stack',[['pitch',{semi:7,mix:.4}],['chorus',{rate:.4,depth:.3,mix:.3}],['plate',{size:1.6,mix:.18}]]]]],
 ['Drums',[
  ['Punchy Kit',[['trans',{att:.5,sus:-.15}],['comp',{thr:-20,ratio:4,att:.015,rel:.1,gain:3}]]],
  ['Crushed Room',[['comp',{thr:-34,ratio:12,att:.001,rel:.05,gain:11}],['tape',{drive:.6,wow:0,age:.2}],['reverb',{size:.7,damp:.5,mix:.2}]]],
  ['Dry and Tight',[['trans',{att:.2,sus:-.8}],['geq',{b200:-2,b400:-3,b3200:2}]]],
  ['Vinyl Break',[['crush',{bits:11,rate:.45,mix:.6}],['tape',{drive:.5,wow:.25,age:.5}],['comp',{thr:-24,ratio:5,gain:4}]]],
  ['Dub Drums',[['spring',{size:2.6,tone:2400,mix:.22}],['echo',{time:.75,fb:.5,tone:2000,mix:.2}]]]]],
 ['Master',[
  ['Gentle Polish',[['comp',{thr:-16,ratio:1.8,att:.03,rel:.2,gain:1.5}],['exciter',{freq:7000,amt:.15}]]],
  ['Warm and Glued',[['tape',{drive:.2,wow:0,age:.05}],['comp',{thr:-18,ratio:2,att:.025,rel:.18,gain:2}]]],
  ['Loud and Wide',[['comp',{thr:-18,ratio:2.5,att:.02,rel:.12,gain:3}],['width',{w:1.25}],['limit',{gain:4,ceil:-.5}]]]]]];

const gate=(thr=-56)=>['gate',{thr}];
const G=(sub,list)=>list.map(([id,name,fx,o={}])=>({id,name,sub,cat:'Guitar Amps',icon:'amp',fx,...o}));
/** Channel strips for guitar and bass. */
export const GUITAR=[
 ...G('Clean',[
  ['p-clean','Clean Combo',[['comp',{thr:-22,ratio:2,gain:2}],A(0,.25,{bass:.45,treble:.52})],{verb:.12}],
  ['p-pure','Straight In, Speaker Only',[['cab',{type:0,mic:.5,level:-4}]],{verb:.08}],
  ['p-glass','Glass Clean',[A(6,.15,{bass:.55,mid:.3,treble:.66}),['spring',{size:1.8,mix:.16}]]],
  ['p-jazz','Late Night Jazz',[A(7,.35,{bass:.55,mid:.55,treble:.32,mic:.3})],{verb:.14}],
  ['p-stereo','Wide Stereo Clean',[['comp',{thr:-24,ratio:3,gain:3}],A(7,.4),['chorus',{rate:.6,depth:.5,mix:.5}]],{verb:.16}],
  ['p-chick','Country Snap',[['comp',{thr:-34,ratio:6,att:.003,rel:.16,gain:9}],A(6,.5,{bass:.3,mid:.6,treble:.72,cab:1}),['delay',{time:.11,fb:.08,tone:5000,mix:.28}]],{verb:.08}],
  ['p-funk','Funk Rhythm',[['comp',{thr:-28,ratio:5,att:.004,rel:.1,gain:6}],A(7,.3,{bass:.22,mid:.42,treble:.7,cab:3}),['phaser',{rate:.25,depth:.4,fb:.2,mix:.22}]],{verb:.06}],
  ['p-chime','Chime & Jangle',[['comp',{thr:-24,ratio:3,gain:3}],A(2,.35,{bass:.42,treble:.6}),['chorus',{rate:.6,depth:.35,mix:.3}]],{verb:.16,echo:.08}],
  ['p-surf','Surf Tank',[A(6,.35,{treble:.62}),['trem',{rate:6,depth:.4,pan:0}],['spring',{size:2.8,tone:4200,mix:.42}]]],
  ['p-acous','Acoustic Pickup',[['comp',{thr:-22,ratio:2.5,gain:3}],A(12,.4,{mid:.4,treble:.55}),['plate',{size:1.6,mix:.14}]],{icon:'aguitar'}]]),
 ...G('Crunch',[
  ['p-edge','Edge of Breakup',[A(6,.95,{bass:.45,mid:.68,treble:.5,cab:1}),['spring',{size:1.8,mix:.14}]]],
  ['p-tweed','Smoky Tweed',[A(1,.6,{bass:.48,mid:.55})],{verb:.14}],
  ['p-blues','Blues Club',[['od',{drive:.42,tone:.62,level:.95}],A(1,.42,{bass:.42,mid:.66,cab:2,out:.4}),['spring',{size:1.8,mix:.16}]]],
  ['p-roots','Roots Rhythm',[gate(-60),A(1,.82,{bass:.4,mid:.6,treble:.6,cab:5,out:.36})],{verb:.08}],
  ['p-brit','British Crunch',[gate(-60),A(8,.5,{bass:.4,mid:.72,treble:.5,mic:.6})],{verb:.08}],
  ['p-crank','Cranked Head',[gate(-54),['boost',{gain:5,tight:140}],A(8,.88,{bass:.34,mid:.82,treble:.36,pres:.4,cab:3})],{verb:.06}],
  ['p-stack','Classic Stack',[gate(-58),A(3,.55,{bass:.62,mid:.38,treble:.56,cab:6})],{verb:.12}],
  ['p-seven','Seventies Rhythm',[gate(-58),A(3,.3,{bass:.36,mid:.78,treble:.4}),['doubler',{time:.022,det:.3,mix:.55}]],{verb:.12}],
  ['p-indie','Indie Jangle Drive',[A(2,.82,{treble:.55,out:.46}),['delay',{time:.028,fb:0,mix:.35}]],{verb:.18}],
  ['p-box','Little Practice Amp',[A(10,.62)],{verb:.06}],
  ['p-garage','Garage Grind',[gate(-54),['dist',{drive:.3,mid:4,tone:.6,level:.75}],A(10,.38,{bass:.62,cab:3})],{verb:.12}],
  ['p-rocka','Rockabilly Slap',[A(1,.45,{treble:.6}),['delay',{time:.12,fb:.1,tone:4500,mix:.4}],['spring',{size:1.5,mix:.12}]]]]),
 ...G('Lead & Heavy',[
  ['p-lead','Singing Lead',[gate(-54),A(9,.65,{mid:.62,treble:.62}),['echo',{time:.75,fb:.3,tone:3800,mix:.2}]],{verb:.12}],
  ['p-arena','Arena Solo',[gate(-52),['boost',{gain:7,tight:120}],A(9,.7,{bass:.6,mid:.7,treble:.74,cab:5,out:.42}),['ping',{time:.75,fb:.35,mix:.22}],['plate',{size:2.4,mix:.18}]]],
  ['p-high','Modern High Gain',[gate(-46),['od',{drive:.12,tone:.65,level:.85}],A(4,.55,{bass:.55,mid:.45,treble:.55})],{verb:.05}],
  ['p-chug','Tight Chug',[gate(-42),['boost',{gain:8,tight:320,tone:2}],A(4,.45,{bass:.82,mid:.5,treble:.4})]],
  ['p-thrash','Scooped Thrash',[gate(-44),['dist',{drive:.5,mid:-6,tone:.6,level:.6}],A(4,.3,{mid:.25,treble:.6})],{verb:.05}],
  ['p-punk','Punk Wall',[gate(-50),A(8,.75,{treble:.6}),['doubler',{time:.024,det:.4,mix:.6}]]],
  ['p-fuzz','Fuzz Garage',[gate(-48),['fuzz',{drive:.7,tone:.5,level:.45}],A(1,.25)],{verb:.12}],
  ['p-doom','Doom Wall',[gate(-50),A(11,.6,{bass:.55,treble:.45})],{verb:.12}],
  ['p-octf','Octave Fuzz',[gate(-48),['octave',{dry:.7,down:.3,up:.7}],['fuzz',{drive:.6,tone:.5,level:.45}],A(8,.2)],{verb:.1}]]),
 ...G('Effects',[
  ['p-space','Ambient Swells',[['comp',{thr:-30,ratio:4,gain:6}],['swell',{time:.7}],A(2,.25),['echo',{time:.75,fb:.55,tone:3000,mix:.4}],['reverb',{size:6,damp:.4,mix:.5}]]],
  ['p-shim','Shimmer Pad',[['comp',{thr:-30,ratio:4,gain:5}],['swell',{time:.4}],A(7,.4),['shimmer',{size:7,shim:.6,mix:.55}]]],
  ['p-vibe','Hazy Swirl',[['od',{drive:.3,tone:.5,level:.7}],['vibe',{rate:1.2,depth:.8,mix:.5}],A(8,.25)],{verb:.14}],
  ['p-wah','Auto Wah Funk',[['comp',{thr:-26,ratio:4,gain:4}],['wah',{sens:.6,base:420,res:6,mix:.8}],A(6,.25)],{verb:.06}],
  ['p-jet','Jet Flange',[A(3,.35),['flanger',{rate:.08,depth:.9,fb:.7,mix:.5}]],{verb:.12}],
  ['p-trem','Slow Tremolo',[A(6,.35),['trem',{rate:3.2,depth:.65,pan:0}],['spring',{size:2.2,mix:.25}]]],
  ['p-dotted','Dotted Eighth Echo',[['comp',{thr:-24,ratio:3,gain:3}],A(2,.35),['ping',{time:.75,fb:.45,tone:4500,mix:.38}],['plate',{size:2.2,mix:.18}]]],
  ['p-harm','Twin Lead in Fifths',[gate(-52),['pitch',{semi:7,mix:.45}],A(9,.5)],{verb:.14,echo:.1}],
  ['p-lofi','Bedroom Tape Guitar',[A(0,.3,{treble:.4}),['tape',{drive:.5,wow:.55,age:.65}]],{verb:.14}],
  ['p-tobass','Guitar as Bass',[['octave',{dry:0,down:1,up:0}],['comp',{thr:-26,ratio:5,gain:5}],A(5,.3)],{icon:'bass'}]]),
 ...G('Bass',[
  ['p-bass','Bass Rig',[['comp',{thr:-24,ratio:4,gain:4}],A(5,.3,{bass:.52})],{icon:'bass'}],
  ['p-bclean','Modern Clean Bass',[['comp',{thr:-24,ratio:4,att:.012,rel:.14,gain:4}],A(13,.35,{bass:.6,mid:.3,treble:.66,cab:10})],{icon:'bass'}],
  ['p-bdi','Studio Direct Bass',[['comp',{thr:-26,ratio:4,gain:5}],['geq',{b100:2,b200:-2,b800:2,b1600:2}]],{icon:'bass'}],
  ['p-bmoto','Vintage Thump',[['comp',{thr:-28,ratio:5,gain:5}],A(5,.4,{bass:.6,treble:.25,cab:9})],{icon:'bass'}],
  ['p-bslap','Slap and Pop',[['comp',{thr:-30,ratio:5,att:.004,rel:.1,gain:6}],A(13,.4,{bass:.62,mid:.18,treble:.8})],{icon:'bass'}],
  ['p-bdirt','Driven Bass Rig',[['comp',{thr:-24,ratio:4,gain:4}],['od',{drive:.35,tone:.6,level:.9}],A(14,.78,{mid:.62,treble:.6,out:.34})],{icon:'bass'}],
  ['p-bfuzz','Fuzz Bass',[gate(-50),['fuzz',{drive:.5,tone:.4,level:.45}],A(14,.2,{bass:.6})],{icon:'bass'}],
  ['p-bchor','Fretless Chorus Bass',[['comp',{thr:-24,ratio:4,gain:4}],A(13,.3),['chorus',{rate:.5,depth:.4,mix:.35}]],{icon:'bass',verb:.08}],
  ['p-bsyn','Synth Bass Pedal',[['octave',{dry:.3,down:1,up:0}],['fuzz',{drive:.3,tone:.3,level:.45}],['wah',{sens:.7,base:260,res:7,mix:.8}],['cab',{type:7,level:0}]],{icon:'bass'}]])];
const V=(sub,list)=>list.map(([id,name,fx,o={}])=>({id,name,sub,cat:o.cat||'Voice & Mic',icon:'mic',fx,...o}));
const eq=(...b)=>({on:true,b});
/** Extra channel strips for voices and miked instruments. */
export const VOICE=[
 ...V('Lead vocal',[
  ['a-warm','Warm Ballad',[gate(-58),['comp',{thr:-24,ratio:3,gain:4}],['tape',{drive:.25,wow:0,age:.05}],['deess',{thr:-34,amt:6}],['plate',{size:2.2,pre:.03,mix:.2}]],{eq:eq(80,1.5,-1.5,320,0,1000,1.5,3000,2,10000,20000)}],
  ['a-rock','Rock Vocal',[gate(-52),['comp',{thr:-28,ratio:6,att:.003,rel:.09,gain:7}],['od',{drive:.12,tone:.75,level:.75}],['delay',{time:.11,fb:.1,tone:5000,mix:.18}]],{verb:.12,eq:eq(110,0,-2,350,0,1000,3,3500,2,9000,20000)}],
  ['a-rap','Up-front Rap',[gate(-50),['comp',{thr:-28,ratio:5,att:.004,rel:.08,gain:7}],['deess',{thr:-34,amt:9}],['exciter',{freq:6000,amt:.25}]],{verb:.04,eq:eq(95,0,-3,280,0,1000,2,3500,2,9000,20000)}],
  ['a-airy','Airy Indie',[['comp',{thr:-28,ratio:4,gain:6}],['deess',{thr:-34,amt:8}],['doubler',{time:.02,det:.3,mix:.4}],['plate',{size:3,pre:.04,mix:.28}]],{eq:eq(130,0,-3,300,0,1000,0,3500,5,9500,20000)}],
  ['a-folk','Close Folk',[['comp',{thr:-22,ratio:2.5,gain:3}],['reverb',{size:.9,damp:.55,mix:.14}]],{eq:eq(75,1,-1,300,0,1000,1,3000,1.5,9000,20000)}],
  ['a-soul','Vintage Soul',[['comp',{thr:-24,ratio:4,gain:4}],['tape',{drive:.5,wow:.05,age:.35}],['spring',{size:2,mix:.18}]]]]),
 ...V('Backing vocal',[
  ['a-wide','Wide Backing',[gate(-52),['comp',{thr:-28,ratio:5,gain:6}],['doubler',{time:.03,det:.6,mix:.9}]],{verb:.22,eq:eq(160,0,-3,400,0,1000,0,3500,3,9000,20000)}],
  ['a-choir','Instant Trio',[gate(-52),['pitch',{semi:12,mix:.22}],['pitch',{semi:-12,mix:.25}],['chorus',{rate:.4,depth:.4,mix:.4}]],{verb:.25}],
  ['a-fifth','Fifth Above',[gate(-52),['tune',{amt:1,speed:.7}],['pitch',{semi:7,mix:.35}]],{verb:.2}]]),
 ...V('Creative',[
  ['a-slap','Fifties Slapback',[['comp',{thr:-22,ratio:3,gain:3}],['delay',{time:.12,fb:.12,tone:4000,mix:.4}],['tape',{drive:.35,wow:.05,age:.3}]]],
  ['a-pingv','Bouncing Echo Vocal',[['comp',{thr:-24,ratio:4,gain:4}],['ping',{time:.5,fb:.4,mix:.28}]],{verb:.14}],
  ['a-mega','Megaphone',[['filt',{type:1,cut:1900,res:1.6,depth:0}],['dist',{drive:.35,mid:6,tone:.5,level:.55}]]],
  ['a-deep','Deep Giant',[['pitch',{semi:-5,mix:1}],['comp',{thr:-22,ratio:3,gain:3}],['reverb',{size:2.4,mix:.25}]]],
  ['a-chip','Helium',[['pitch',{semi:7,mix:1}],['comp',{thr:-22,ratio:3,gain:3}]]],
  ['a-heaven','Heaven Reverb',[['comp',{thr:-26,ratio:4,gain:5}],['shimmer',{size:6,shim:.5,mix:.42}]]],
  ['a-under','Underwater',[['filt',{type:0,cut:480,res:1.2,rate:.2,depth:.12}],['vibrato',{rate:1.2,depth:.4}]],{verb:.2}]]),
 ...V('Instrument mics',[
  ['a-agtr','Miked Acoustic Guitar',[['comp',{thr:-22,ratio:2.5,att:.015,gain:3}],['exciter',{freq:6500,amt:.15}]],{icon:'aguitar',verb:.1,eq:eq(80,-1,-2.5,220,0,1000,1.5,4500,2,10000,20000)}],
  ['a-amp','Miked Guitar Amp',[['comp',{thr:-18,ratio:2,gain:1}]],{icon:'amp',verb:.1,eq:eq(75,0,-1.5,350,0,1000,1.5,3200,0,8000,14000)}],
  ['a-piano','Miked Piano',[['comp',{thr:-20,ratio:2,att:.02,gain:2}]],{icon:'piano',verb:.14,eq:eq(40,0,-1.5,300,0,1000,1,3500,1.5,9000,20000)}],
  ['a-drum','Miked Drums',[['trans',{att:.35,sus:-.1}],['comp',{thr:-22,ratio:4,att:.012,rel:.09,gain:4}]],{icon:'drums',verb:.08,eq:eq(35,2,-3,380,0,1000,2,4000,2,9000,20000)}],
  ['a-horn','Miked Horns and Strings',[['comp',{thr:-22,ratio:2.5,gain:3}],['plate',{size:1.8,mix:.16}]],{eq:eq(90,0,-1,400,0,1000,1,3000,1,8000,20000)}]])];
/** Instrument patches with a full effect chain: [id, name, base patch, chain, extra]. */
export const TREATED=[
 ['Guitar','Amped & Effected','eguitar',[
  ['ge-glass','Glass Clean Electric','z-shiny',[A(6,.25,{out:.45}),['spring',{size:1.8,mix:.18}]]],['ge-crunch','Crunch Electric','z-shiny',[['boost',{gain:10}],A(8,.55,{bass:.42,mid:.72,out:.8}),['reverb',{size:.9,mix:.1}]]],['ge-roots','Roots Rock Electric','z-emily',[['boost',{gain:9}],A(1,.8,{bass:.4,mid:.6,treble:.6,cab:5}),['reverb',{size:.8,mix:.1}]]],['ge-jangle','Jangle Electric','z-shiny',[['boost',{gain:8}],A(2,.75,{treble:.55}),['doubler',{time:.02,det:.3,mix:.5}],['plate',{size:1.4,mix:.12}]]],['ge-stack','Wide Rock Rhythm','z-shiny',[['boost',{gain:12,tight:110}],A(3,.55,{bass:.66,mid:.4,out:.85,cab:6}),['doubler',{time:.026,det:.4,mix:.8}]]],['ge-high','High Gain Electric','z-shiny',[['boost',{gain:14,tight:200}],A(4,.5,{bass:.6,mid:.36,out:.9}),['doubler',{time:.022,det:.3,mix:.7}]]],
  ['ge-lead','Singing Lead Electric','z-shiny',[['boost',{gain:10}],A(9,.75,{mid:.62,treble:.62}),['echo',{time:.75,fb:.35,mix:.25}]]],['ge-heavy','Heavy Palm Mutes','g-mute',[['boost',{gain:12,tight:160,tone:6}],A(4,.6,{bass:.7,treble:.66,out:.85})]],
  ['ge-amb','Ambient Electric','g-clean',[['swell',{time:.4}],A(2,.3),['ping',{time:.75,fb:.5,mix:.35}],['shimmer',{size:6,shim:.45,mix:.4}]]],['ge-surf','Surf Electric','z-emily',[['boost',{gain:6}],A(6,.45,{treble:.66}),['trem',{rate:6,depth:.4}],['spring',{size:2.8,tone:4200,mix:.42}]]],['ge-trem','Smoky Jazz Tremolo','g-jazz',[A(7,.4,{treble:.4}),['trem',{rate:4,depth:.45}]]],['ge-wah','Wah Scratch','g-funk',[['wah',{sens:.7,base:450,res:6,mix:.8}],A(6,.25)]],['ge-nyl','Dream Nylon','g-nylon',[['chorus',{rate:.4,depth:.3,mix:.3}],['shimmer',{size:4,shim:.3,mix:.3}]]],['ge-fuzz','Desert Fuzz','z-shiny',[['boost',{gain:8}],['fuzz',{drive:.6,tone:.4,level:.45}],A(11,.25)]]]],
 ['Bass','Amped & Effected','bass',[
  ['be-tube','Tube Amp Bass','b-finger',[['comp',{thr:-24,ratio:4,gain:3}],A(5,.4)]],['be-dirt','Gritty Pick Bass','b-pick',[A(14,.6)]],['be-fuzz','Fuzzy Pick Bass','b-pick',[['fuzz',{drive:.5,tone:.4,level:.45}],A(14,.2)]],['be-funk','Envelope Funk Bass','b-slap',[['wah',{sens:.7,base:280,res:6,mix:.7}],['comp',{thr:-24,ratio:4,gain:4}]]],['be-chor','Chorus Fretless','b-fret',[['chorus',{rate:.5,depth:.4,mix:.4}],['plate',{size:1.6,mix:.12}]]]]],
 ['Piano','Effected','epiano',[
  ['ke-dream','Dream Piano','k-grand',[['chorus',{rate:.4,depth:.4,mix:.35}],['shimmer',{size:6,shim:.45,mix:.42}]]],['ke-tape','Tape Piano','k-felt',[['tape',{drive:.5,wow:.55,age:.65}],['reverb',{size:1.4,mix:.2}]]],['ke-lofi','Lo-fi Keys','k-tine',[['crush',{bits:10,rate:.5,mix:.5}],['tape',{drive:.4,wow:.5,age:.55}]]],['ke-phase','Phased Suitcase','k-tine',[['od',{drive:.2,tone:.5,level:.8}],['phaser',{rate:.3,depth:.7,fb:.4,mix:.5}],['spring',{size:1.8,mix:.15}]]],['ke-amp','Amped Reed Piano','k-reed',[A(1,.45),['trem',{rate:5,depth:.4}]]],['ke-house','House Stack Piano','k-bright',[['comp',{thr:-26,ratio:5,gain:6}],['doubler',{time:.018,det:.3,mix:.6}],['plate',{size:1.3,mix:.2}]]]]],
 ['Organ','','organ',[['oe-dub','Dub Organ','o-perc',[['spring',{size:2.6,tone:2200,mix:.3}],['echo',{time:.75,fb:.6,tone:1900,mix:.35}]]],['oe-vibe','Swirling Organ','o-draw',[['vibe',{rate:1.6,depth:.8,mix:.5}],['od',{drive:.25,tone:.5,level:.75}]]]]]];

/** A compressor that another track's kick drum pushes down. */
export const DUCK={thr:-34,ratio:6,att:.003,rel:.14,gain:0};
