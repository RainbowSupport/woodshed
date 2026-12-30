// How the sound library is laid out: instrument, then type, then sounds, best first.
// A sound that is not listed here is retired: songs that use it still open and play, but it is no longer offered.

/** Better recordings for sounds that already existed: id -> [samples, new name, other changes]. */
export const REPLACE={
 // The acoustic pianos are plain recordings: no effects, EQ or added reverb.
 'k-grand':['p-hall','Concert Grand',{verb:0}],'x-knight':['p-parl','Parlor Upright',{verb:0}],'k-bright':['p-warm','Studio Upright',{verb:0}],'k-felt':['p-soft','Felt Piano',{p:{tone:1,a:0},verb:0,fx:[]}],
 'k-harpsi':['x-harpen','English Harpsichord'],'k-reed':['z-gswu','Tremolo Reed Piano'],'k-fmep':['x-fmpiano','Eighties FM Piano'],
 'o-draw':['n-draw','Drawbar Jazz'],'o-rock':['n-full','Overdriven Organ'],'o-perc':['n-soft','Percussive Organ'],'o-church':['x-pipel','Cathedral Pipe Organ'],'o-acc':['n-acc','Button Accordion'],
 'g-nylon':['n-nylon','Spanish Nylon'],'g-steel':['n-martin','Steel String'],'g-12':['n-twelve','Twelve String'],'g-uke':['n-uke','Ukulele'],'g-mando':['n-mando','Mandolin'],'g-banjo':['n-banjo','Banjo'],'b-up':['n-upright','Upright Bass'],
 'st-trem':['n-trem','Tremolo Strings',{fx:[]}],'st-violin':['v-vln','Solo Violin'],'st-fiddle':['v-vln','Fiddle',{p:{r:.6}}],'st-cello':['n-cello','Solo Cello'],'st-bass':['v-cb','Solo Contrabass'],'st-harp':['v-harp','Concert Harp'],
 'br-tpt':['v-tpt','Trumpet'],'br-mute':['v-tptm','Muted Trumpet'],'br-tbn':['v-tbn','Trombone'],'br-horn':['v-horn','French Horn'],'br-tuba':['v-tuba','Tuba'],
 'w-alto':['n-alto','Alto Sax'],'w-tenor':['x-tsax','Tenor Sax'],'w-sop':['n-sop','Soprano Sax'],'w-bari':['n-bari','Baritone Sax'],'w-flute':['v-flute','Flute'],'w-picc':['v-picc','Piccolo'],'w-clar':['v-clar','Clarinet'],'w-oboe':['v-oboe','Oboe'],'w-bsn':['v-bsn','Bassoon'],'w-rec':['x-recs','Soprano Recorder'],'w-harm':['x-harmch','Chromatic Harmonica'],
 'm-vibes':['x-vibs','Vibraphone'],'m-mar':['x-marim','Marimba'],'m-xyl':['x-xyl','Xylophone'],'m-glock':['x-glock','Glockenspiel'],'m-tub':['x-tub2','Tubular Bells'],'m-kal':['x-kalt','Kalimba'],'m-steel':['z-steel','Steel Drum'],
 'v-ahh':['n-ahh','Concert Choir Ahh'],'v-ooh':['n-ooh','Concert Choir Ooh'],'x-sitar':['n-sitar','Sitar'],'x-pipe':['n-pipe','Highland Bagpipe'],'x-oca':['x-ocar','Ocarina']};

/** Sounds that are new: [id, name, icon, samples, options]. */
export const FRESH=[
 ['p-spl','Classic Grand','piano','p-yam',{verb:0}],['p-late','Late Night Grand','piano','p-dusk',{verb:0}],['p-saloon','Saloon Honky-Tonk','piano','p-tonk',{verb:0}],
 ['p-head','Headroom Piano','piano','p-hall',{verb:0}],['p-fb','Antique Player Piano','piano','p-tonk',{verb:0}], // retired: the same recordings as Concert Grand and Saloon Honky-Tonk
 ['p-gram','Gramophone Parlor','piano','p-tonk',{verb:.16,fx:[['tape',{drive:.35,wow:.3,age:.85}]],eq:[230,-4,2,700,4,1500,1,2600,-9,5000,5200]}],
 ['o-full','Gospel Full Organ','organ','n-full',{verb:.16,fx:[['rotary',{speed:.9,depth:.6,mix:.75}]]}],
 ['n-ohh','Concert Choir Ohh','voice','n-ohh',{verb:.35}],['n-men',"Men's Choir",'voice','n-men',{verb:.35}],['n-women',"Women's Choir",'voice','n-women',{verb:.35}],
 ['n-cpizz','Solo Cello Pizzicato','strings','n-cpizz',{verb:.2}],['n-erhu','Erhu','strings','n-erhu',{verb:.22}],['n-shehnai','Shehnai','wind','n-shehnai',{verb:.2}],['n-hang','Hang Drum','mallet','n-hang',{verb:.28}]];

/** Softer starts for recordings that begin with a tick. */
export const SOFT={'x-dulc':.006,'s-glass':.03,'x-mbmav':.005,'x-nyun':.005,'x-kalk':.004,'x-tglock':.005,'m-music':.004,'x-harpfr':.004};

/** Level changes in dB that make every sound about equally loud, measured by playing each one. */
export const TRIM={'k-grand':-4.5,'p-late':-2.5,'k-felt':-6,'p-saloon':-.5,'ke-tape':-4.5,'ke-dream':-6.5,'ke-house':-3.5,'p-gram':-5.5,'x-harpfl':1,'z-gswu':1,'k-fmep':5.5,'ke-phase':-7,'o-perc':-3.5,'oe-dub':-4.5,'x-ren8':-1.5,'o-reed':-1.5,'z-shinya':3,'ge-roots':-4.5,'g-dist':-8.5,'b-fret':-5,'b-up':2.5,'be-dirt':-5.5,'b-moog':-2.5,'b-reese':-2,'s-mono':1.5,'s-warm':5,'s-metal':-7,'s-poly':1,'s-crystal':3.5,'st-sec':-1,'st-violin':-2,'st-bass':-1,'v-vcstr':3,'v-vcspz':6,'v-vlasp':4,'x-fharp':1.5,'v-tpts':2,'v-hornm':-2,'v-tbns':2,'w-sop':-6,'x-saxello':-2,'w-pan':-4,'w-bsn':-3.5,'x-rect':-3,'x-harmc':4,'x-vibh':4.5,'x-balas':-1,'m-tub':3.5,'x-glass':2.5,'x-mbnya':3,'v-ahh':-1.5,'x-koto':4,'x-dulc':5.5,'x-pipe':-4,'k-808':-5.5,'k-pulse':-6.5,'f-forge':1.5,'x-harplu':3,'k-clav':2.5,'ke-lofi':-7,'x-pipeq':-1.5,'o-acc':-3.5,'g-nylon':1,'z-shiny':4,'g-jazz':-1.5,'g-harm':-6,'g-uke':4,'b-slap':-1.5,'z-swag':2,'be-chor':-5.5,'b-808':-9.5,'s-saw':2.5,'s-air':-2.5,'s-atmo':-4,'s-pluck':11,'s-arp1':6,'st-viola':-1.5,'v-vlnpz':3.5,'n-cpizz':4,'v-vlnsp1':3,'v-tpth':-2,'br-tbn':-1.5,'w-alto':-5,'v-flutes':6,'x-reca':3,'x-recst':6.5,'m-mar':1.5,'x-xylh':2,'m-glock':4,'x-kalk':3,'m-steel':-1,'n-ohh':-1.5,'v-solo':-4.5,'x-tranh':6,'n-erhu':-2,'x-shaku':-5,'k-studio':3,'f-rusty':6,'z-virt':6,'f-x0xproc2':-2,'f-pi':-1,'v-hand':6,'x-harpfr':-1,'s-ep':-4,'o-church':-1,'x-renf':-2.5,'g-clean':3,'g-mute':6,'g-mando':3.5,'z-growlc':3.5,'v-cbpz':1,'be-fuzz':-6,'b-sub':-6.5,'s-whistle':-1,'s-halo':3.5,'s-fant':1,'s-brass':2,'s-ice':-2,'st-fiddle':-5,'st-trem':-1,'st-pizz':1,'v-vlnpz1':4.5,'v-vcssp':3.5,'br-sec':-2,'v-horns':5,'br-tuba':-4,'w-bari':-2,'w-rec':4,'x-recb':-5,'x-harmcv':6,'m-xyl':2,'k-celesta':1.5,'m-kal':2,'x-nyun':2.5,'v-ooh':-1,'v-syn':-1,'x-sham':6,'x-psalp':2.5,'n-shehnai':-1,'x-ocars':6,'h-rumpf':7,'k-elec':1,'v-perc':2,'k-harpsi':2.5,'k-tine':-5,'x-fmclav':5,'o-draw':-1.5,'oe-vibe':-6,'o-band':1,'g-12':1,'z-emily':5,'g-drive':-3.5,'g-funk':2,'x-strum':4,'b-pop':1,'z-swagsh':1.5,'be-tube':-5.5,'be-funk':4.5,'b-acid':-3.5,'s-square':1.5,'s-chip':2.5,'s-glass':-5,'s-star':-2,'s-arp2':3.5,'st-cello':-1,'v-vlatr':4.5,'v-vlapz':3.5,'v-vlnsp':1.5,'v-tptv':-2,'br-horn':-3.5,'w-tenor':-2.5,'x-tsaxs':4.5,'w-picc':2,'w-eng':-2.5,'x-recav':2,'w-harm':5,'m-vibes':2.5,'x-bala':-1.5,'m-music':2,'x-mbmav':1.5,'n-hang':-2,'x-sitar':2,'x-tranhv':6,'x-psalb':5.5,'x-oca':-1.5,'k-room':2,'z-gogo':6.5,'k-brush':4,'k-trap':-4,'h-audio':3,'f-tabla':6};

const S=s=>s.split(' ');
export const TREE=[
 ['Piano',[
  ['Grand Piano',S('k-grand p-spl p-late')],['Upright Piano',S('k-bright x-knight k-felt')],['Honky-Tonk',S('p-saloon')],['Effected Piano',S('ke-tape ke-dream ke-house p-gram')],
  ['Harpsichord',S('k-harpsi x-harpfl x-harpfr x-harplu')]]],
 ['Electric Piano',[
  ['Tine & Reed',S('k-tine z-gswu k-reed z-gspi z-gscp')],['FM & Digital',S('k-fmep s-ep')],['Clav',S('k-clav x-fmclav')],['Effected',S('ke-phase ke-amp ke-lofi')]]],
 ['Organ',[['Drawbar',S('o-draw o-perc o-full')],['Overdriven & Effected',S('o-rock oe-vibe oe-dub')],['Pipe',S('o-church x-pipeq x-pipep x-ren8 x-renf')],['Accordion & Reed',S('o-acc o-band o-reed')]]],
 ['Guitar',[
  ['Acoustic Guitar',S('g-steel g-nylon g-12 z-shinya ge-nyl')],['Clean Guitar',S('z-shiny z-emily ge-glass g-clean g-jazz ge-jangle ge-surf ge-trem g-harm')],['Crunch Guitar',S('ge-crunch ge-roots g-mute')],
  ['Distorted Guitar',S('ge-stack ge-high ge-lead ge-heavy ge-fuzz g-drive g-dist')],['Effected Guitar',S('ge-amb ge-wah g-funk')],['Banjo, Mandolin & Ukulele',S('g-banjo g-mando g-uke x-strum')]]],
 ['Bass',[
  ['Electric Bass',S('b-finger b-pick b-slap b-pop b-fret z-growlc z-swag z-swagsh')],['Upright Bass',S('b-up v-cbpz')],['Driven & Effected Bass',S('z-growl be-tube be-dirt be-fuzz be-chor be-funk')],['Synth Bass',S('b-moog b-sub b-808 b-acid b-reese b-fm')]]],
 ['Synthesizer',[
  ['Lead',S('s-saw s-square s-mono s-whistle s-sync s-chip')],['Pad',S('s-warm s-halo s-air s-glass s-metal s-fant s-atmo s-star')],['Keys & Brass',S('s-poly s-brass')],['Pluck & Bell',S('s-pluck s-bell s-crystal s-ice')],['Arpeggiator',S('s-arp1 s-arp2')]]],
 ['Strings',[
  ['String Section',S('st-sec v-vlnsec v-vla v-vcs')],['Solo Strings',S('st-violin st-fiddle st-viola st-cello st-bass')],['Tremolo',S('st-trem v-vlntr v-vlatr v-vcstr')],['Pizzicato',S('st-pizz v-vlnpz v-vlapz v-vcspz v-vlnpz1 n-cpizz')],['Spiccato',S('v-vlnsp v-vlasp v-vcssp v-vlnsp1')],['Harp',S('st-harp x-fharp')]]],
 ['Brass',[['Brass Section',S('br-sec')],['Trumpet',S('br-tpt v-tptv v-tpts br-mute v-tpth')],['French Horn',S('br-horn v-hornm v-horns')],['Trombone & Tuba',S('br-tbn v-btbn v-tbns br-tuba')]]],
 ['Woodwind',[
  ['Saxophone',S('w-alto w-tenor w-sop w-bari x-tsaxv x-tsaxs x-saxello')],['Flute',S('w-flute v-flutes w-picc w-pan')],['Clarinet, Oboe & Bassoon',S('w-clar w-oboe w-eng w-bsn')],['Recorder',S('w-rec x-reca x-recav x-rect x-recb x-recst')],['Harmonica',S('w-harm x-harmc x-harmcv')]]],
 ['Mallet & Bell',[['Mallet',S('m-mar m-vibes x-vibh m-xyl x-xylh x-bala x-balas')],['Bell',S('k-celesta m-glock x-tglock m-tub x-tub1 x-hchim m-music x-glass')],['Kalimba & Mbira',S('m-kal x-kalk x-mbmav x-mbnya x-nyun')],['Steel Drum & Hang',S('m-steel n-hang')]]],
 ['Choir & Voice',[['Choir',S('v-ahh v-ooh n-ohh n-men n-women')],['Synth Voice',S('v-syn v-solo')]]],
 ['World',[['Plucked',S('x-sitar x-koto x-sham x-tranh x-tranhv x-dulc x-psalp')],['Bowed',S('n-erhu x-psalb')],['Wind',S('x-pipe n-shehnai x-shaku x-oca x-ocarv x-ocars')]]],
 ['Drum Kit',[
  ['Acoustic Kit',S('k-studio k-room k-power h-rumpf f-rusty z-gogo k-dust')],['Jazz & Brush Kit',S('k-jazz z-virt k-brush')],['Electronic Kit',S('k-808 k-elec k-neon k-trap k-pulse f-x0xproc1 f-x0xproc2 f-distkit f-sdbkit f-synthkit f-pi h-audio')],['Percussion',S('k-orch v-perc v-hand f-tabla f-forge')]]],
 ['Voice',[
  ['Natural',S('a-clean a-vox a-narr')],['Lead Vocal',S('a-bright a-warm a-rock a-rap a-airy a-folk a-soul a-tune')],['Backing Vocal',S('a-wide a-choir a-fifth')],['Echo & Space',S('a-dub a-slap a-pingv a-heaven')],['Creative',S('a-tele a-robot a-mega a-deep a-chip a-under')]]],
 ['Electric Guitar',[
  ['Clean Guitar',S('p-clean p-glass p-chime p-jazz p-stereo p-chick p-funk p-surf p-pure')],['Crunch Guitar',S('p-edge p-tweed p-blues p-roots p-brit p-crank p-stack p-seven p-indie p-box p-garage p-rocka')],
  ['Distorted Guitar',S('p-lead p-arena p-high p-chug p-thrash p-punk p-fuzz p-doom p-octf')],['Effected Guitar',S('p-space p-shim p-vibe p-wah p-jet p-trem p-dotted p-harm p-lofi p-tobass')]]],
 ['Bass Guitar',[['Clean Bass',S('p-bass p-bclean p-bdi p-bmoto p-bslap')],['Driven Bass',S('p-bdirt p-bfuzz')],['Effected Bass',S('p-bchor p-bsyn')]]],
 ['Acoustic & Studio',[['Acoustic Guitar',S('p-acous a-agtr')],['Studio Instruments',S('a-piano a-drum a-horn a-amp')]]]];

/** Puts every sound in its place, in order, and marks the ones that are no longer offered. */
export function arrange(P){const M=new Map(P.map(p=>[p.id,p])),out=[];if(M.size!==P.length)throw Error("Library: two sounds share an id");
  for(const[cat,subs]of TREE)for(const[sub,ids]of subs)for(const id of ids){const p=M.get(id);if(!p)throw Error('Library: no sound '+id);if(p.done)throw Error('Library: listed twice '+id);p.cat=cat;p.sub=sub;p.done=true;out.push(p)}
  for(const p of P)if(!p.done){p.old=true;out.push(p)}for(const p of P)delete p.done;P.splice(0,P.length,...out)}
/** Piano samples that earlier versions used, and the recordings that took their place. */
export const OLD_PIANOS={'0-0':'p-hall','0-1':'p-warm','p-sal':'p-yam','p-spl':'p-yam','p-head':'p-hall','p-kw':'p-parl','p-knight':'p-parl','p-fb':'p-tonk','p-felt':'p-soft'};
/** What those pianos came with. A song that still has exactly this gets the plain recording instead. */
export const OLD_EXTRAS={
 'k-grand':{verb:.12},'x-knight':{verb:.12},'k-bright':{verb:.1},'p-spl':{verb:.12,gain:-5},'p-head':{verb:.12,gain:-3.5},'p-fb':{verb:.1},
 'k-felt':{verb:.22,tone:.62,gain:4.5,fx:[['comp',{thr:-28,ratio:2.5,gain:4}]]},
 'p-late':{verb:.2,tone:.72,gain:-5,eq:[30,1.5,1,200,0,900,-2,3000,-3,8000,18000]},
 'p-saloon':{verb:.08,gain:4.5,fx:[['doubler',{time:.012,det:.32,mix:.75}],['comp',{thr:-22,ratio:3,gain:2}]],eq:[90,-2,-2,260,2,1400,3,3200,0,9000,16000]}};

export const MORE_CREDITS=[
 {"name": "Salamander Grand Piano", "by": "Alexander Holm. Four of the sixteen strengths, trimmed and converted", "lic": "Creative Commons Attribution 3.0, https://creativecommons.org/licenses/by/3.0/", "url": "https://github.com/sfzinstruments/SalamanderGrandPiano"},
 {"name": "Headroom Piano", "by": "Bengt Nilsson. Room microphones, samples trimmed and converted", "lic": "Creative Commons Attribution 4.0, https://creativecommons.org/licenses/by/4.0/", "url": "https://github.com/sfzinstruments/BengtNilsson.HeadroomPiano"},
 {"name": "Osiris Piano", "by": "Karoryfer Samples. Samples trimmed and converted", "lic": "CC0 1.0 (public domain)", "url": "https://github.com/sfzinstruments/Osiris_Piano"},
 {"name": "Meta open sound piano", "by": "Meta. Samples trimmed and converted", "lic": "CC0 1.0 (public domain)", "url": "https://github.com/facebookincubator/Meta-open-sound"},
 {"name": "Upright Piano KW, Old Piano FB, Spanish classical guitar, Ukulele, Button accordion, Bagpipe and Hang", "by": "The FreePats project: Gonzalo and Roberto, Piotr Barcz, Mateusz Dąbrowski, Jeff Stauffer and contributors", "lic": "CC0 1.0 (public domain)", "url": "https://freepats.zenvoid.org"},
 {"name": "MTG Solo Saxophones", "by": "Music Technology Group, Universitat Pompeu Fabra, SFZ version by kinwie. Samples looped, tuned and converted", "lic": "Creative Commons Attribution 4.0, https://creativecommons.org/licenses/by/4.0/", "url": "https://github.com/sfzinstruments/MTG.SoloSax"},
 {"name": "Choir samples derived from VocalSet (Wilkins, Seetharaman, Wahl, Pardo 2018)", "by": "epic-choir by thepok. Samples looped, reduced and converted", "lic": "Creative Commons Attribution 4.0, https://creativecommons.org/licenses/by/4.0/", "url": "https://doi.org/10.5281/zenodo.1442513"},
 {"name": "Discord SFZ GM Bank: Martin steel string, sitar, shehnai, tremolo strings", "by": "Jeff Learman, Dr. Narayan Bhagawan Raikar and Versilian Studios", "lic": "CC0 1.0 (public domain)", "url": "https://github.com/sfzinstruments/Discord-SFZ-GM-Bank"},
 {"name": "Karoryfer x bigcat cello and Meatbass", "by": "Karoryfer Samples and bigcat", "lic": "CC0 1.0 (public domain)", "url": "https://github.com/sfzinstruments"},
 {"name": "Ganjo", "by": "itsclipping", "lic": "CC0 1.0 (public domain)", "url": "https://github.com/sfzinstruments/ganjo"},
 {"name": "Aliexpress Erhu", "by": "SFZ Instruments contributors", "lic": "CC0 1.0 (public domain)", "url": "https://github.com/sfzinstruments/aliexpress-erhu"}];

/** General MIDI programs that no sound was made for, and the closest one. */
export const GM_NEAR={49:'st-sec',3:'p-saloon',38:'b-moog',39:'b-acid',47:'m-mar',50:'s-poly',51:'s-poly',55:'br-sec',62:'s-brass',63:'s-brass',76:'x-oca',78:'s-whistle',80:'s-square',81:'s-saw',82:'s-whistle',83:'s-pluck',84:'s-sync',86:'s-saw',87:'s-mono',89:'s-warm',90:'s-poly',94:'s-halo',95:'s-halo',97:'s-halo',100:'s-bell',101:'s-halo',102:'s-halo',111:'n-shehnai',112:'x-hchim'};
