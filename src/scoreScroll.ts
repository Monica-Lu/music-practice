export type ScoreClock={origin:number;rate:number};
export const clockMs=(clock:ScoreClock,now:number)=>Math.max(0,(now-clock.origin)*clock.rate);
export function clampScroll(x:number,content:number,viewport:number){
 return Math.max(0,Math.min(Math.max(0,content-viewport),x));
}
// Keep the moving cursor within the visible portion, with room to read ahead.
// Manual browsing remains possible; a cursor outside the viewport is brought back.
export function followScoreX(cursor:number,current:number,content:number,viewport:number){
 if(viewport<=0||content<=viewport)return 0;
 const x=clampScroll(current,content,viewport);
 if(cursor<x+8||cursor>x+viewport*.58)return clampScroll(cursor-viewport*.38,content,viewport);
 return x;
}
