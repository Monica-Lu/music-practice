import {boundaries,tempoUnit,DURATIONS} from './rhythm.ts';
import type {Meter} from './rhythm.ts';
import type {AudioEvent} from './useRhythmAudio';
export type Pattern={id:string;label:string;slots:number;hits:number[];display?:{den:number;dots:number;rest:boolean}[]};
const equal=(slots:number,hits:number[],label:string,id:string=label):Pattern=>({id,label,slots,hits});
export const PATTERNS:Pattern[]=[
 equal(1,[0],'Beat','beat'),equal(2,[0,1],'Two','two'),equal(2,[1],'Offbeat','offbeat'),
 equal(3,[0,1,2],'Triplet','triplet'),equal(3,[1,2],'Triplet · first rest','triplet-first'),equal(3,[0,2],'Triplet · middle rest','triplet-mid'),equal(3,[0,1],'Triplet · last rest','triplet-last'),
 equal(4,[0,1,2,3],'Four','four'),equal(4,[0,2,3],'Eighth + two sixteenths','eighth-two'),equal(4,[0,1,2],'Two sixteenths + eighth','two-eighth'),
 {...equal(4,[0,3],'Dotted pair','dotted'),display:[{den:8,dots:1,rest:false},{den:16,dots:0,rest:false}]},
 {...equal(4,[0,1],'Scotch snap','snap'),display:[{den:16,dots:0,rest:false},{den:8,dots:1,rest:false}]},
 equal(4,[1,3],'Offbeat sixteenths','offbeat-four'),equal(5,[0,1,2,3,4],'Quintuplet','five'),equal(6,[0,1,2,3,4,5],'Sextuplet','six'),equal(7,[0,1,2,3,4,5,6],'Septuplet','seven'),equal(8,[0,1,2,3,4,5,6,7],'Eight','eight'),
];
export type Accent='strong'|'normal'|'mute';
export type Pulse={ms:number;row:0|1;index:number;sub:number;audible:boolean};
export type Cycle={duration:number;sounds:AudioEvent[];pulses:Pulse[]};
export function meterCycle(m:Meter,bpm:number,pattern:Pattern,accents:Accent[]):Cycle{
 const factor=60000/bpm/tempoUnit(m),edges=boundaries(m).map(x=>x/256*factor),sounds:AudioEvent[]=[],pulses:Pulse[]=[];
 for(let i=0;i<m.groups.length;i++){
  const len=edges[i+1]-edges[i],accent=accents[i]??(i===0?'strong':'normal');
  for(let j=0;j<pattern.slots;j++){
   const ms=edges[i]+j*len/pattern.slots;const hit=pattern.hits.includes(j),audible=accent!=='mute'&&hit;
   pulses.push({ms,row:0,index:i,sub:j,audible});
   if(audible)sounds.push({ms,sound:j===0&&accent==='strong'?'accent':'click',gain:j===0?1:.72});
  }
 }
 return {duration:edges[edges.length-1],sounds,pulses};
}
export const POLYS=[[2,3],[3,2],[3,4],[4,3],[3,5],[4,5],[5,4],[4,7],[5,7],[7,8]];
export function polyCycle(left:number,right:number,bpm:number,reference:'right'|'cycle'='right',muteLeft=false,muteRight=false):Cycle{
 if(![left,right].every(n=>Number.isInteger(n)&&n>=1&&n<=16))throw Error('Choose 1–16 pulses per line.');
 const duration=60000/bpm*(reference==='right'?right:1),sounds:AudioEvent[]=[],pulses:Pulse[]=[];
 ([left,right] as const).forEach((n,row)=>{for(let i=0;i<n;i++){const ms=i*duration/n,audible=row===0?!muteLeft:!muteRight;pulses.push({ms,row:row as 0|1,index:i,sub:0,audible});if(audible)sounds.push({ms,sound:row===0?'left':'right',gain:i===0?.8:.52});}});
 return {duration,sounds:sounds.sort((a,b)=>a.ms-b.ms),pulses:pulses.sort((a,b)=>a.ms-b.ms)};
}

// Engrave a relative pattern for the first beat group, not always a quarter.
export function patternNotation(p:Pattern,m:Meter):{events:{den:number;dots:number;rest:boolean}[];ratio?:string}{
 const spans=p.id==='eighth-two'?[2,1,1]:p.id==='two-eighth'?[1,1,2]:p.id==='dotted'?[3,1]:p.id==='snap'?[1,3]:Array(p.slots).fill(1);
 const beat=m.groups[0]/m.d;
 let offset=0;
 const atoms=spans.map(span=>{const rest=!p.hits.includes(offset);offset+=span;return {length:beat*span/p.slots,rest};});
 const durations=[...DURATIONS,{den:128,dots:0,ticks:2},{den:128,dots:1,ticks:3},{den:128,dots:2,ticks:3.5}];
 const exact=atoms.map(a=>durations.find(d=>Math.abs(d.ticks/256-a.length)<1e-10));
 if(exact.every(Boolean))return {events:atoms.map((a,i)=>({den:exact[i]!.den,dots:exact[i]!.dots,rest:a.rest}))};
 // Equal tuplets: choose a conventional written value and explicit ratio.
 let den=2**Math.floor(Math.log2(p.slots/beat));den=Math.min(128,Math.max(1,den));while(den<128&&!Number.isInteger(beat*den))den*=2;
 const normal=beat*den;
 if(spans.every(s=>s===1)&&Number.isInteger(normal))return {events:atoms.map(a=>({den,dots:0,rest:a.rest})),ratio:p.slots+':'+normal};
 // Irregular scaled pattern: use conventional relative notation; the timing
 // engine always uses the exact proportional pattern regardless of the icon.
 const fallback=p.display??spans.map((span,i)=>({den:span===1?16:8,dots:span===3?1:0,rest:atoms[i].rest}));
 return {events:fallback};
}
