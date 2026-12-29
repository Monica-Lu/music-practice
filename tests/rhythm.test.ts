import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT,DURATIONS,SIMPLE,COMPOUND,ODD,TUPLETS,generateExercise,frac,add,equal,meterFrom,timeline,evaluate,evaluateHeld,nextStreak,ratioId} from '../src/rhythm.ts';
function rng(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
test('all standard meters, both hands: exact measure sums, continuous starts, attack count',()=>{
 for(const m of [...SIMPLE,...COMPOUND,...ODD])for(let i=0;i<20;i++){
   const e=generateExercise({...DEFAULT,meters:[meterFrom(m)],bars:3,hands:'both',values:DURATIONS.map(d=>d.id),tuplets:TUPLETS,tupletBases:[8,16],ties:true,syncopation:true},rng(i));
   let expected=0;
   for(const bars of Object.values(e.parts)){
     const flat=bars.flatMap(b=>b.events);
     flat.forEach((a,j)=>{if(a.tieFrom){assert.ok(j>0&&!a.rest&&flat[j-1].tieTo&&!flat[j-1].rest);}if(!a.rest&&!a.tieFrom)expected++;});
     for(const b of bars){
       let t=frac(0);for(const a of b.events){assert.ok(equal(a.start,t));t=add(t,a.duration);}
       assert.ok(equal(t,frac(b.meter.n,b.meter.d)));
     }
   }
   const p=timeline(e,80,2);assert.equal(p.attacks.length,expected);assert.ok(p.attacks.every(a=>a.ms>=0&&a.ms<p.duration+1e-7));
 }
});
test('all 21 note/rest values have exact durations; only selected duration used when it fits',()=>{
 for(const d of DURATIONS){const m=meterFrom('4/4');if(256%d.ticks)continue;const e=generateExercise({...DEFAULT,meters:[m],values:[d.id],restProbability:0},rng(9));for(const a of e.parts.right!.flatMap(b=>b.events)){assert.equal(a.den,d.den);assert.equal(a.dots,d.dots);assert.equal(a.rest,false);}}
});
test('half and quarter rests use their matching selected duration',()=>{
 const e=generateExercise({...DEFAULT,values:['2:0','4:0'],bars:16,restProbability:.5},rng(123));
 const a=e.parts.right!.flatMap(b=>b.events);assert.ok(a.some(x=>x.rest&&x.den===2));assert.ok(a.some(x=>x.rest&&x.den===4));assert.ok(a.every(x=>[2,4].includes(x.den)));
});
test('custom 11:8 tuplets preserve exact time, notes and rests',()=>{
 const t={count:11,inTimeOf:8};const e=generateExercise({...DEFAULT,values:[],tuplets:[t],tupletBases:[8],bars:2},rng(4));
 for(const b of e.parts.right!){assert.equal(b.events.length,11);assert.ok(b.events.every(x=>x.tuplet&&ratioId(x.tuplet)==='11:8'&&equal(x.duration,frac(1,11))));}
});
test('incompatible selection is rejected rather than silently filling',()=>{
 assert.throws(()=>generateExercise({...DEFAULT,meters:[meterFrom('3/4')],values:['2:0']}),/cannot fill/);
 assert.throws(()=>meterFrom('7/8','2+2'),/adding up/);
});
test('compound and asymmetric meter timing and mixed meters',()=>{
 const e=generateExercise({...DEFAULT,meters:[meterFrom('6/8'),meterFrom('7/8','2+2+3')],bars:2,values:['8:0']},rng(10));
 const t=timeline(e,60,1);assert.equal(t.countInDuration,2000);assert.deepEqual(t.beats.map(b=>b.ms),[0,1000,2000,4000,6000]);assert.equal(t.duration,9000);
});
test('grading matches closest tap, rejects misses and extras and handles fast values',()=>{
 assert.equal(evaluate([0,500,1000],[10,480,1000],100).score,100);
 const r=evaluate([0,500,1000],[0,50,1000],100);assert.equal(r.missed,1);assert.equal(r.extra,1);assert.equal(r.score,50);
 assert.deepEqual(evaluate([0,100],[40,105],100).errors,[40,5]);assert.equal(evaluate([0,100],[50,100],100).missed,1);
});
test('mastery resets after an incorrect attempt and caps at goal',()=>{assert.equal(nextStreak(4,true,5),5);assert.equal(nextStreak(5,true,5),5);assert.equal(nextStreak(4,false,5),0);});

test('held notes distinguish correct, wrong duration, and missing',()=>{const a=[0,500,1000].map((ms,i)=>({id:String(i),ms,hand:'right' as const,durationMs:400}));const g=evaluateHeld(a,[{start:0,end:400},{start:500,end:550}],100,1500);assert.deepEqual(g.feedback.map(f=>f.status),['correct','wrong','missing']);assert.equal(g.result.score,33);});
test('held grading rejects wrong onset and counts extra taps',()=>{const a=[{id:'a',ms:0,hand:'right' as const,durationMs:500}];const g=evaluateHeld(a,[{start:150,end:650},{start:400,end:450}],100,1000);assert.equal(g.feedback[0].status,'wrong');assert.equal(g.result.extra,1);});
