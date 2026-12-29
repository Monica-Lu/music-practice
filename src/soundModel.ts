import {getTheme,type ThemeId} from './themeModel.ts';
// Original synthetic one-shot percussion. No recorded samples or external
// music are used. Roles give the same instrument contrasting pitches.
export const SOUND_OPTIONS=[
 {id:'original',label:'Original',description:'V9 electronic click / tone'},
 {id:'woodblock',label:'Woodblock',description:'Dry wooden knock'},
 {id:'clave',label:'Claves',description:'Bright wooden click'},
 {id:'rimshot',label:'Rimshot',description:'Sharp stick strike'},
 {id:'snare',label:'Snare drum',description:'Crisp drum hit'},
 {id:'kick',label:'Bass drum',description:'Deep rounded thump'},
 {id:'tom',label:'Tom drum',description:'Resonant drum hit'},
 {id:'timpani',label:'Timpani',description:'Pitched orchestral drum'},
 {id:'cowbell',label:'Cowbell',description:'Metallic pulse'},
 {id:'hihat',label:'Closed hi-hat',description:'Short cymbal tick'},
 {id:'triangle',label:'Triangle',description:'Bright metal chime'},
 {id:'marimba',label:'Marimba',description:'Rounded mallet strike'},
 {id:'clap',label:'Handclap',description:'Short layered clap'},
 {id:'firecracker',label:'Party pop',description:'Short celebratory pop'},
 {id:'gong',label:'Festival gong',description:'Resonant gong strike'},
 {id:'party-horn',label:'Party horn',description:'Bright celebratory honk'},
 {id:'sleigh-bells',label:'Sleigh bells',description:'Festive metallic jingle'},
 {id:'bell',label:'Christmas bell',description:'Warm bell strike'},
 {id:'music-box',label:'Music box',description:'Delicate metallic pluck'},
 {id:'wind-chime',label:'Wind chime',description:'Airy ringing chime'},
 {id:'egg-shaker',label:'Egg shaker',description:'Soft granular percussion'},
 {id:'bird',label:'Bird chirp',description:'Short rising chirp'},
 {id:'gobble',label:'Turkey gobble',description:'Playful fluttering sound'},
 {id:'acorn',label:'Acorn knock',description:'Small wooden tap'},
 {id:'heartbeat',label:'Heartbeat',description:'Single low pulse'},
 {id:'ocean-shaker',label:'Ocean shaker',description:'Soft wave-like swish'},
 {id:'conga',label:'Conga',description:'Rounded hand drum'},
 {id:'leaf-rustle',label:'Leaf rustle',description:'Dry soft rustle'},
 {id:'ice-chime',label:'Ice chime',description:'Clear crystalline ping'},
] as const;
export type Instrument=typeof SOUND_OPTIONS[number]['id'];
export type Sound='click'|'accent'|'left'|'right';
export const SOUND_ROLES:Sound[]=['click','accent','left','right'];
export type AudioPreferences={sounds:Record<Sound,Instrument>;metronomeVolume:number;rhythmVolume:number;followTheme:boolean};
export const DEFAULT_AUDIO:AudioPreferences={sounds:{click:'original',accent:'original',left:'original',right:'original'},metronomeVolume:25,rhythmVolume:100,followTheme:false};
export const MIX={click:.18,accent:.25,left:1,right:1};
export const ORIGINAL_HZ={click:1250,accent:1700,left:420,right:780};
export function normalizeAudio(value:unknown):AudioPreferences{
 const v=value&&typeof value==='object'?value as Partial<AudioPreferences>:{};
 const sounds={...DEFAULT_AUDIO.sounds};
 for(const role of SOUND_ROLES){const sound=v.sounds?.[role];if(SOUND_OPTIONS.some(o=>o.id===sound))sounds[role]=sound!;}
 const volume=(n:unknown,fallback:number)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(100,Math.round(n))):fallback;
 return {sounds,metronomeVolume:volume(v.metronomeVolume,25),rhythmVolume:volume(v.rhythmVolume,100),followTheme:v.followTheme===true};
}
export function effectiveAudio(prefs:AudioPreferences,theme:ThemeId):AudioPreferences{return prefs.followTheme?{...prefs,sounds:{...getTheme(theme).sounds}}:prefs;}
export function audioLevel(role:Sound,prefs:AudioPreferences,gain=1,calibration=false){
 const volume=calibration?1:((role==='click'||role==='accent')?prefs.metronomeVolume/25:prefs.rhythmVolume/100);
 return Math.max(0,Math.min(1,(Number.isFinite(gain)?gain:1)*MIX[role]*volume));
}
const durations:Record<Instrument,number>={original:.045,woodblock:.105,clave:.105,rimshot:.13,snare:.18,kick:.25,tom:.27,timpani:.52,cowbell:.2,hihat:.11,triangle:.36,marimba:.32,clap:.16,'firecracker':0.16,'gong':0.55,'party-horn':0.22,'sleigh-bells':0.24,'bell':0.45,'music-box':0.34,'wind-chime':0.44,'egg-shaker':0.14,'bird':0.18,'gobble':0.24,'acorn':0.13,'heartbeat':0.19,'ocean-shaker':0.24,'conga':0.23,'leaf-rustle':0.16,'ice-chime':0.35};
const factors:Record<Sound,number>={click:1,accent:1.35,left:.82,right:1.12};
const sin=(p:number)=>Math.sin(2*Math.PI*p);
const decay=(t:number,tau:number)=>Math.exp(-t/tau);
// Deterministic, band-shaped noise and damped modal oscillators create
// recognizable instrument-like hits, normalized to the existing synth level.
export function renderHit(instrument:Instrument,role:Sound,voice=1,rate=44100):Float32Array{
 const seconds=durations[instrument],n=Math.ceil(seconds*rate),out=new Float32Array(n);
 const k=factors[role]*(voice===2?1.28:1);
 let seed=(0x6d2b79f5+SOUND_OPTIONS.findIndex(o=>o.id===instrument)*97+SOUND_ROLES.indexOf(role)*137+voice*83)>>>0;
 let lo=0,prev=0,peak=0;
 for(let i=0;i<n;i++){
  const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;
  lo+=.15*(noise-lo);const high=noise-lo,edge=noise-prev;prev=noise;
  const mode=(freq:number,tau:number,amplitude=1)=>amplitude*sin(freq*k*t)*decay(t,tau);
  let y=0;
  switch(instrument){
   case 'original':y=(role==='click'||role==='accent'?Math.sign(sin(ORIGINAL_HZ[role]*t)):sin(ORIGINAL_HZ[role]*(voice===2?1.5:1)*t))*decay(t,.012);break;
   case 'woodblock':y=mode(760,.021,.76)+mode(1190,.012,.42)+mode(1920,.007,.24)+high*.19*decay(t,.006);break;
   case 'clave':y=mode(1640,.023,.8)+mode(2500,.012,.32)+mode(3630,.005,.22)+edge*.08*decay(t,.004);break;
   case 'rimshot':y=mode(860,.012,.34)+mode(1760,.014,.6)+high*.62*decay(t,.013)+mode(235,.021,.22);break;
   case 'snare':y=high*.85*decay(t,.035)+lo*.35*decay(t,.045)+mode(184,.037,.34)+mode(332,.019,.17);break;
   case 'kick':y=sin(k*(51*t+3.5*(1-decay(t,.028))))*decay(t,.075)+high*.15*decay(t,.005)+mode(112,.02,.14);break;
   case 'tom':y=sin(k*(113*t+1.8*(1-decay(t,.035))))*decay(t,.082)+mode(194,.051,.37)+mode(294,.029,.19)+high*.13*decay(t,.008);break;
   case 'timpani':y=mode(112,.16,.48)+mode(168,.14,.73)+mode(223,.09,.34)+mode(281,.055,.19)+mode(373,.027,.15)+lo*.23*decay(t,.016);break;
   case 'cowbell':y=mode(552,.056,.65)+mode(843,.058,.5)+mode(1104,.025,.18)+mode(1686,.018,.16)+high*.08*decay(t,.008);break;
   case 'hihat':y=edge*.56*decay(t,.021)+high*.45*decay(t,.035)+mode(4777,.018,.15)+mode(6850,.012,.12);break;
   case 'triangle':y=mode(1720,.085,.45)+mode(2437,.1,.55)+mode(3540,.065,.38)+mode(5110,.037,.23)+mode(6750,.025,.12)+high*.09*decay(t,.006);break;
   case 'marimba':y=mode(396,.085,.9)+mode(1584,.026,.34)+mode(3960,.011,.12)+lo*.09*decay(t,.006);break;
   case 'firecracker':y=high*.8*decay(t,.013)+lo*.65*decay(t,.026)+mode(260,.027,.28);break;
   case 'gong':y=mode(181,.21,.8)+mode(278,.18,.43)+mode(410,.14,.35)+mode(781,.075,.19)+lo*.22*decay(t,.018);break;
   case 'party-horn':y=(sin(k*(310*t+55*t*t))+sin(k*(620*t+110*t*t))*.36+sin(k*930*t)*.18)*decay(t,.065);break;
   case 'sleigh-bells':y=mode(2250,.063,.55)+mode(3330,.041,.52)+mode(4510,.032,.35)+high*.32*decay(t,.036);break;
   case 'bell':y=mode(520,.14,.72)+mode(1043,.11,.42)+mode(1575,.075,.25)+mode(2330,.045,.15);break;
   case 'music-box':y=mode(1020,.085,.88)+mode(2040,.035,.25)+mode(3055,.025,.15);break;
   case 'wind-chime':y=mode(845,.13,.55)+mode(1322,.14,.69)+mode(2210,.09,.23);break;
   case 'egg-shaker':y=(high*.64+lo*.42)*decay(t,.029);break;
   case 'bird':y=sin(k*(1150*t+2900*t*t))*decay(t,.047)*(.8+.2*sin(35*t));break;
   case 'gobble':y=(mode(360,.075,.65)+mode(520,.065,.33)+lo*.18*decay(t,.055))*(.8+.2*sin(28*t));break;
   case 'acorn':y=mode(990,.022,.8)+mode(1490,.014,.37)+lo*.24*decay(t,.016);break;
   case 'heartbeat':y=mode(72,.045,.95)+mode(118,.024,.25)+lo*.22*decay(t,.035);break;
   case 'ocean-shaker':y=(lo*.8+high*.25)*decay(t,.057);break;
   case 'conga':y=sin(k*(190*t+1.7*(1-decay(t,.024))))*decay(t,.06)+mode(365,.035,.4)+high*.18*decay(t,.009);break;
   case 'leaf-rustle':y=(high*.55+lo*.4)*decay(t,.033)*(.8+.2*sin(77*t));break;
   case 'ice-chime':y=mode(1430,.095,.65)+mode(2864,.075,.33)+mode(4301,.039,.21);break;
   case 'clap':{
    const burst=(start:number,tau:number)=>t>=start?decay(t-start,tau):0;
    y=(high*.7+lo*.45)*(.7*burst(0,.008)+.75*burst(.011,.008)+.8*burst(.022,.009)+.4*burst(.031,.035));break;
   }
  }
  const attack=Math.min(1,t/.0015),release=Math.min(1,(seconds-t)/.006);
  out[i]=y*attack*release;peak=Math.max(peak,Math.abs(out[i]));
 }
 const gain=peak>0?.42/peak:0;for(let i=0;i<n;i++)out[i]*=gain;
 return out;
}
