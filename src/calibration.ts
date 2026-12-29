// A predictable, non-musical pulse train. Leave a generous count-in and match
// taps independently to each target. Median rejects isolated human timing errors.
export const CAL_BEAT=750;
export const CAL_TARGETS=Array.from({length:16},(_,i)=>(i+4)*CAL_BEAT);
export type Calibration={offset:number;spread:number;matched:number;total:number;measuredAt:number};
function median(a:number[]){const sorted=[...a].sort((x,y)=>x-y),i=Math.floor(sorted.length/2);return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2;}
export function estimateCalibration(taps:number[],targets=CAL_TARGETS):Calibration|null{
 const used=new Set<number>(),errors:number[]=[];
 for(const t of targets){let best=-1,d=Infinity;for(let i=0;i<taps.length;i++){const delta=Math.abs(taps[i]-t);if(!used.has(i)&&delta<d&&delta<=CAL_BEAT*.48){d=delta;best=i;}}if(best>=0){used.add(best);errors.push(taps[best]-t);}}
 if(errors.length<Math.ceil(targets.length*.75))return null;
 const center=median(errors),mad=median(errors.map(e=>Math.abs(e-center)));
 if(mad>55||Math.abs(center)>300)return null;
 const filtered=errors.filter(e=>Math.abs(e-center)<=Math.max(45,3*mad));
 if(filtered.length<Math.ceil(targets.length*.75))return null;
 return {offset:Math.round(median(filtered)),spread:Math.round(mad),matched:filtered.length,total:targets.length,measuredAt:Date.now()};
}
