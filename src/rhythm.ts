// Exact fractions are in whole-note units. Blocks tile an integer 1/256 grid;
// the events within a tuplet retain their exact rational duration and onset.
export type Fraction = { n: number; d: number };
function gcd(a:number,b:number):number {return b?gcd(b,a%b):Math.abs(a);}
export function frac(n:number,d=1):Fraction {if(!Number.isSafeInteger(n)||!Number.isSafeInteger(d)||d<=0)throw Error('Invalid fraction'); const g=gcd(n,d);return {n:n/g,d:d/g};}
export const add=(a:Fraction,b:Fraction)=>frac(a.n*b.d+a.d*b.n,a.d*b.d);
export const num=(a:Fraction)=>a.n/a.d;
export const equal=(a:Fraction,b:Fraction)=>a.n===b.n&&a.d===b.d;
export type Duration={id:string;label:string;den:number;dots:number; ticks:number};
export const DURATIONS:Duration[]=[0,1,2].flatMap(dots=>[1,2,4,8,16,32,64].map((den,i)=>({
  id:`${den}:${dots}`,label:(dots===1?'Dotted ':dots===2?'Double-dotted ':'')+['Whole','Half','Quarter','Eighth','16th','32nd','64th'][i],
  den,dots,ticks:256/den*(dots===0?1:dots===1?1.5:1.75)
})));
export const SIMPLE=['2/2','3/2','4/2','2/4','3/4','4/4','2/8','3/8','4/8'];
export const COMPOUND=['6/4','9/4','12/4','6/8','9/8','12/8','6/16','9/16','12/16'];
export const ODD=['5/4','7/4','5/8','7/8','8/8','10/8','11/8','13/8','15/8'];
export type Meter={n:number;d:number;groups:number[]};
export function meterFrom(s:string,grouping?:string):Meter {
  const [n,d]=s.split('/').map(Number);
  if(!Number.isInteger(n)||n<1||n>16||![2,4,8,16].includes(d))throw Error('Meter must be 1–16 over 2, 4, 8 or 16.');
  let groups:number[];
  if(grouping?.trim()){groups=grouping.split('+').map(Number);if(groups.some(x=>!Number.isInteger(x)||x<=0)||groups.reduce((a,b)=>a+b,0)!==n)throw Error('Beat groups must be positive integers adding up to the numerator.');}
  else if(n>=6&&n%3===0)groups=Array(n/3).fill(3);
  else if(n===5||n===7||n>=8){groups=Array(Math.floor(n/2)-(n%2)).fill(2);if(n%2)groups.push(3);}
  else groups=Array(n).fill(1);
  return {n,d,groups};
}
export type Tuplet={count:number;inTimeOf:number};
export const TUPLETS:Tuplet[]=[{count:2,inTimeOf:3},{count:3,inTimeOf:2},{count:4,inTimeOf:3},{count:5,inTimeOf:4},{count:6,inTimeOf:4},{count:7,inTimeOf:4},{count:8,inTimeOf:6},{count:9,inTimeOf:8}];
export const ratioId=(t:Tuplet)=>`${t.count}:${t.inTimeOf}`;
export type Hand='left'|'right';
export type Lane=Hand|'left2'|'right2';
export const LANES:Lane[]=['left','left2','right','right2'];
export const laneHand=(l:Lane):Hand=>l.startsWith('left')?'left':'right';
export const laneKey=(l:Lane)=>({left:'S',left2:'D',right:'J',right2:'K'}[l]);
export const laneLabel=(l:Lane,split=false)=> (laneHand(l)==='left'?'LH':'RH')+(split?' '+(l.endsWith('2')?'2':'1'):'');
export type HandMode='right'|'left'|'both';
export type RhythmSettings={meters:Meter[];bars:number;values:string[];restProbability:number;tuplets:Tuplet[];tupletBases:number[];tupletWeight:number;syncopation:boolean;ties:boolean;scotch:boolean;mixed:boolean;hands:HandMode};
export const DEFAULT:RhythmSettings={meters:[meterFrom('4/4')],bars:2,values:['4:0','8:0','16:0','4:1','8:1'],restProbability:.2,tuplets:[],tupletBases:[8],tupletWeight:.35,syncopation:false,ties:false,scotch:false,mixed:false,hands:'right'};
export type Event={id:string;start:Fraction;duration:Fraction;den:number;dots:number;rest:boolean;tieFrom?:boolean;tieTo?:boolean;tuplet?:Tuplet&{id:string;index:number}};
export type Bar={meter:Meter;events:Event[]};
export type Exercise={parts:Partial<Record<Lane,Bar[]>>;meters:Meter[];measureLengths?:Fraction[];measureLabels?:string[];independentVoices?:boolean};
type Atom={den:number;dots:number;duration:Fraction;tuplet?:Tuplet&{index:number}};
type Block={ticks:number;atoms:Atom[];kind:'regular'|'tuplet'|'pattern'};
const weighted=<T,>(items:T[],weights:number[],rand:()=>number)=>{let r=rand()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<items.length;i++){r-=weights[i];if(r<0)return items[i];}return items[items.length-1];};
export const barTicks=(m:Meter)=>m.n*256/m.d;
export function boundaries(m:Meter){let x=0;return [0,...m.groups.map(g=>x+=g*256/m.d)];}
function blocks(s:RhythmSettings):Block[]{
  const out:Block[]=DURATIONS.filter(d=>s.values.includes(d.id)).map(d=>({ticks:d.ticks,atoms:[{den:d.den,dots:d.dots,duration:frac(d.ticks,256)}],kind:'regular'}));
  for(const t of s.tuplets){
    if(!Number.isInteger(t.count)||!Number.isInteger(t.inTimeOf)||t.count<2||t.count>16||t.inTimeOf<1||t.inTimeOf>16||t.count===t.inTimeOf)throw Error('Custom tuplet needs different integers: 2–16 notes in the time of 1–16.');
    for(const den of s.tupletBases){
      if(![1,2,4,8,16,32,64].includes(den))continue;
      out.push({ticks:256*t.inTimeOf/den,kind:'tuplet',atoms:Array.from({length:t.count},(_,index)=>({den,dots:0,duration:frac(t.inTimeOf,den*t.count),tuplet:{...t,index}}))});
    }
  }
  // Explicit patterns may introduce their component values; the setting labels explain that.
  const pattern=(ids:string[])=>{const ds=ids.map(id=>DURATIONS.find(d=>d.id===id)!);out.push({ticks:ds.reduce((a,d)=>a+d.ticks,0),kind:'pattern',atoms:ds.map(d=>({den:d.den,dots:d.dots,duration:frac(d.ticks,256)}))});};
  if(s.scotch){pattern(['16:0','8:1']);pattern(['8:1','16:0']);}
  if(s.mixed){pattern(['8:0','16:0','16:0']);pattern(['16:0','8:0','16:0']);pattern(['16:0','16:0','8:0']);}
  return out;
}
function generateBar(m:Meter,choices:Block[],s:RhythmSettings,prefix:string,rand:()=>number):Bar{
  const end=barTicks(m),edges=boundaries(m);
  const fits=(p:number,b:Block)=> {
    const q=p+b.ticks;if(q>end)return false;
    const crossing=edges.some(e=>e>p&&e<q);
    // Longer notes / complete tuplets can span beats when aligned. Offbeat crossing
    // is opt-in, as it is a syncopated rhythmic reading exercise.
    return !crossing||edges.includes(p)||s.syncopation;
  };
  const reachable=new Array<boolean>(end+1).fill(false);reachable[end]=true;
  for(let p=end-1;p>=0;p--)reachable[p]=choices.some(b=>fits(p,b)&&reachable[p+b.ticks]);
  if(!reachable[0])throw Error(`Selected values cannot fill ${m.n}/${m.d} exactly. Add a shorter duration, adjust tuplets, or enable syncopation.`);
  const events:Event[]=[];let p=0,blockIndex=0;
  while(p<end){
    const options=choices.filter(b=>fits(p,b)&&reachable[p+b.ticks]);
    const byKind=(kind:Block['kind'])=>options.filter(b=>b.kind===kind);
    const types=(['regular','tuplet','pattern'] as const).filter(k=>byKind(k).length);
    const kind=weighted([...types],types.map(k=>k==='tuplet'?Math.max(.01,s.tupletWeight):k==='pattern'?.35:Math.max(.01,1-s.tupletWeight)),rand);
    const b=weighted(byKind(kind),byKind(kind).map(()=>1),rand);
    let onset=frac(p,256);
    for(const atom of b.atoms){
      events.push({id:`${prefix}-${events.length}`,start:onset,duration:atom.duration,den:atom.den,dots:atom.dots,rest:rand()<s.restProbability,tuplet:atom.tuplet?{...atom.tuplet,id:`${prefix}-t${blockIndex}`}:undefined});
      onset=add(onset,atom.duration);
    }
    p+=b.ticks;blockIndex++;
  }
  return {meter:m,events};
}
export function generateExercise(s:RhythmSettings,rand=Math.random):Exercise {
  if(!s.meters.length||s.bars<1||s.bars>16||!Number.isInteger(s.bars))throw Error('Choose 1–16 measures.');
  const choices=blocks(s);if(!choices.length)throw Error('Select at least one rhythm value or tuplet.');
  const meters=Array.from({length:s.bars},(_,i)=>s.meters[i%s.meters.length]);
  const parts:Exercise['parts']={};
  const hands:Hand[]=s.hands==='both'?['left','right']:[s.hands];
  for(const hand of hands){
    const bars=meters.map((m,i)=>generateBar(m,choices,s,`${hand}-${i}`,rand));
    const flat=bars.flatMap(b=>b.events);
    if(flat.every(e=>e.rest))flat[0].rest=false;
    if(s.ties)for(let i=1;i<flat.length;i++){
      const a=flat[i-1],b=flat[i];
      if(!a.rest&&!b.rest&&!a.tieFrom&&rand()<.22){a.tieTo=true;b.tieFrom=true;}
    }
    parts[hand]=bars;
  }
  return {parts,meters};
}
// Compound meters use dotted beat; additive meters use denominator-note BPM,
// with metronome attacks on the selected uneven beat group boundaries.
export function tempoUnit(m:Meter){return m.groups.every(g=>g===3)?3/m.d:1/m.d;}
export type Attack={id:string;ms:number;hand:Lane;durationMs:number};
export type Beat={ms:number;number:number;accent:boolean};
export type Timeline={attacks:Attack[];beats:Beat[];duration:number;countIn:Beat[];countInDuration:number;measureStarts:number[]};
export function timeline(e:Exercise,bpm:number,countMeasures:number):Timeline{
  const attacks:Attack[]=[],beats:Beat[]=[],measureStarts:number[]=[];let offset=0;
  e.meters.forEach((m,i)=>{
    measureStarts.push(offset);
    const factor=60000/bpm/tempoUnit(m);
    const bounds=boundaries(m),measureLength=e.measureLengths?.[i]?num(e.measureLengths[i]):m.n/m.d;
    bounds.slice(0,-1).filter(b=>b/256<measureLength-1e-10).forEach((b,j)=>beats.push({ms:offset+b/256*factor,number:j+1,accent:j===0}));
    for(const hand of LANES)for(const event of e.parts[hand]?.[i].events??[]){
      if(!event.rest&&!event.tieFrom)attacks.push({id:event.id,ms:offset+num(event.start)*factor,hand,durationMs:num(event.duration)*factor});
      else if(event.tieFrom&&!event.rest){const prior=attacks.filter(a=>a.hand===hand);const previous=prior[prior.length-1];if(previous)previous.durationMs+=num(event.duration)*factor;}
    }
    offset+=measureLength*factor;
  });
  const first=e.meters[0],factor=60000/bpm/tempoUnit(first),length=first.n/first.d*factor;
  const countIn:Beat[]=[];
  for(let i=0;i<countMeasures;i++)boundaries(first).slice(0,-1).forEach((b,j)=>countIn.push({ms:i*length+b/256*factor,number:j+1,accent:j===0}));
  return {attacks:attacks.sort((a,b)=>a.ms-b.ms),beats,duration:offset,countIn,countInDuration:countMeasures*length,measureStarts};
}
export type Result={score:number;matched:number;missed:number;extra:number;mean:number|null;bias:number|null;errors:number[]};
export function evaluate(expected:number[],actual:number[],tolerance=100):Result{
  const taps=[...actual].sort((a,b)=>a-b),errors:number[]=[];let j=0,missed=0;
  expected.forEach((t,i)=>{
    // Non-overlapping windows prevent matching neighboring fast subdivisions.
    const lim=Math.min(tolerance,i? .49*(t-expected[i-1]):Infinity,i+1<expected.length?.49*(expected[i+1]-t):Infinity);
    while(j<taps.length&&taps[j]<t-lim){j++;}
    let best=-1;
    while(j<taps.length&&taps[j]<=t+lim){if(best<0||Math.abs(taps[j]-t)<Math.abs(taps[best]-t))best=j;j++;}
    if(best<0)missed++;else errors.push(taps[best]-t);
  });
  // Every tap is either matched or extra; independent of windows.
  const extra=taps.length-errors.length;
  return {score:expected.length+extra?Math.floor(100*errors.length/(expected.length+extra)):100,matched:errors.length,missed,extra,mean:errors.length?Math.round(errors.reduce((a,b)=>a+Math.abs(b),0)/errors.length):null,bias:errors.length?Math.round(errors.reduce((a,b)=>a+b,0)/errors.length):null,errors};
}
export function nextStreak(streak:number,pass:boolean,target:number){return pass?Math.min(target,streak+1):0;}

export type HeldTap={start:number;end?:number};
export type Feedback={id:string;status:'correct'|'wrong'|'missing'};
export type GradingMode='tap'|'hold';
export type TimingDetail={id:string;onsetError:number|null;holdError:number|null;holdLimit?:number;holdEarlyLimit?:number;holdLateLimit?:number;timing:'perfect'|'on-time'|'early-late'|'missed';holdCorrect:boolean|null};
export type HoldTolerance='strict'|'normal'|'lenient'|'custom';
export type CustomHoldTolerance={early:number;late:number};
export const MAX_CUSTOM_HOLD_MS=1000;
export const DEFAULT_CUSTOM_HOLD:CustomHoldTolerance={early:100,late:150};
export function normalizeCustomHold(value:unknown):CustomHoldTolerance{
 const o=value&&typeof value==='object'?value as Partial<CustomHoldTolerance>:{};
 const ms=(v:unknown,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(MAX_CUSTOM_HOLD_MS,Math.max(0,Math.round(v))):fallback;
 return {early:ms(o.early,DEFAULT_CUSTOM_HOLD.early),late:ms(o.late,DEFAULT_CUSTOM_HOLD.late)};
}
// Independent of onset matching. Relative tolerance makes long notes playable,
// and a modest absolute allowance accounts for release jitter on touch screens.
export function holdToleranceBounds(duration:number,preset:HoldTolerance='normal',custom:CustomHoldTolerance=DEFAULT_CUSTOM_HOLD){
  if(preset==='custom')return normalizeCustomHold(custom);

  const [floor,ratio,cap]=preset==='strict'?[35,.15,150]:preset==='lenient'?[100,.40,450]:[65,.28,300];
  const limit=Math.min(duration*.6,cap,Math.max(floor,duration*ratio));return {early:limit,late:limit};
}
// The longer-release allowance determines when grading can safely finish.
export function holdToleranceMs(duration:number,preset:HoldTolerance='normal',custom:CustomHoldTolerance=DEFAULT_CUSTOM_HOLD){return holdToleranceBounds(duration,preset,custom).late;}
export function evaluateHeld(expected:Attack[],actual:HeldTap[],tolerance:number,finish:number,mode:GradingMode='hold',holdPreset:HoldTolerance='normal',custom:CustomHoldTolerance=DEFAULT_CUSTOM_HOLD){
  const remaining=[...actual].sort((a,b)=>a.start-b.start),feedback:Feedback[]=[],extras:HeldTap[]=[],errors:number[]=[];
  const details:TimingDetail[]=[];let matched=0,missed=0,wrong=0;
  expected.forEach((a,i)=>{
    const lo=i?(expected[i-1].ms+a.ms)/2:a.ms-Math.max(tolerance,a.durationMs/2);
    const hi=i+1<expected.length?(a.ms+expected[i+1].ms)/2:a.ms+Math.max(tolerance,a.durationMs/2);
    while(remaining.length&&remaining[0].start<lo)extras.push(remaining.shift()!);
    const candidates:HeldTap[]=[];while(remaining.length&&remaining[0].start<hi)candidates.push(remaining.shift()!);
    candidates.sort((x,y)=>Math.abs(x.start-a.ms)-Math.abs(y.start-a.ms));const t=candidates.shift();extras.push(...candidates);
    if(!t){missed++;feedback.push({id:a.id,status:'missing'});details.push({id:a.id,onsetError:null,holdError:null,timing:'missed',holdCorrect:null});return;}
    const error=t.start-a.ms;errors.push(error);
    const onsetLimit=Math.min(tolerance,i?.49*(a.ms-expected[i-1].ms):Infinity,i+1<expected.length?.49*(expected[i+1].ms-a.ms):Infinity);
    const bounds=holdToleranceBounds(a.durationMs,holdPreset,custom);
    const holdLimit=Math.max(bounds.early,bounds.late);
    const holdError=t.end===undefined?null:t.end-t.start-a.durationMs;
    const holdCorrect=holdError!==null&&t.end!==undefined&&t.end>t.start&&holdError>=-bounds.early-1e-7&&holdError<=bounds.late+1e-7;
    const timing=Math.abs(error)<=Math.min(30,onsetLimit/2)?'perfect':Math.abs(error)<=onsetLimit?'on-time':'early-late';
    details.push({id:a.id,onsetError:error,holdError,holdLimit,holdEarlyLimit:bounds.early,holdLateLimit:bounds.late,timing,holdCorrect:mode==='hold'?holdCorrect:null});
    const correct=timing!=='early-late'&&(mode==='tap'||holdCorrect);
    if(correct)matched++;else wrong++;feedback.push({id:a.id,status:correct?'correct':'wrong'});
  });extras.push(...remaining);
  const result:Result={score:expected.length+extras.length?Math.floor(100*matched/(expected.length+extras.length)):100,matched,missed,extra:extras.length,mean:errors.length?Math.round(errors.reduce((a,b)=>a+Math.abs(b),0)/errors.length):null,bias:errors.length?Math.round(errors.reduce((a,b)=>a+b,0)/errors.length):null,errors};
  return {result,feedback,extras,wrong,details};
}
