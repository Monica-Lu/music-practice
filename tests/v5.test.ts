import test from 'node:test';
import assert from 'node:assert/strict';
import {estimateCalibration,CAL_TARGETS} from '../src/calibration.ts';
import {evaluateHeld} from '../src/rhythm.ts';
import {parseMusicXML,toPitchGroups,toRhythm} from '../src/scoreImport.ts';
import {dayKey,splitDays,addDays,report,EMPTY} from '../src/practiceModel.ts';
test('calibration corrects consistent latency with jitter and a missing sample',()=>{
 const taps=CAL_TARGETS.map((t,i)=>t+117+(i%3-1)*8).filter((_,i)=>i!==3);
 taps.push(CAL_TARGETS[6]+300);
 const r=estimateCalibration(taps);assert.ok(r);assert.ok(Math.abs(r.offset-117)<=8);assert.equal(r.matched,15);
 const expected=CAL_TARGETS.map((ms,i)=>({id:String(i),ms,durationMs:750,hand:'right' as const}));
 const grade=evaluateHeld(expected,CAL_TARGETS.map(t=>({start:t+117-r.offset})),30,15000,'tap');assert.equal(grade.result.score,100);
});
test('calibration rejects sparse or inconsistent samples',()=>{
 assert.equal(estimateCalibration(CAL_TARGETS.slice(0,5)),null);
 assert.equal(estimateCalibration(CAL_TARGETS.map((t,i)=>t+(i%2?180:-180))),null);
});
test('tap mode ignores release; hold requires correct release',()=>{
 const a=[0,500,1000].map((ms,i)=>({id:String(i),ms,durationMs:400,hand:'right' as const}));
 const taps=[{start:10,end:70},{start:550,end:950},{start:1180,end:1580}];
 const tap=evaluateHeld(a,taps,100,1600,'tap'),hold=evaluateHeld(a,taps,100,1600,'hold');
 assert.deepEqual(tap.details.map(d=>d.timing),['perfect','on-time','early-late']);
 assert.deepEqual(tap.feedback.map(d=>d.status),['correct','correct','wrong']);
 assert.deepEqual(hold.feedback.map(d=>d.status),['wrong','correct','wrong']);assert.equal(hold.details[0].holdCorrect,false);
});
test('bad full-measure rest, empty measure and negative cursor are isolated; valid neighboring measure remains usable',()=>{
 const xml='<score-partwise><part id="P"><measure number="298"><attributes><divisions>4</divisions></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>16</duration><type>whole</type></note></measure><measure number="299"><note><rest measure="yes"/><duration>0</duration></note></measure><measure number="300"><backup><duration>99</duration></backup></measure><measure number="301"/><measure number="302"><note><pitch><step>D</step><octave>4</octave></pitch><duration>16</duration><type>whole</type></note></measure></part></score-partwise>';
 const s=parseMusicXML(xml),p=s.parts[0],selection={start:1,end:1,hands:'right' as const,rightStaff:1,leftStaff:2};
 assert.deepEqual(p.measures.filter(m=>m.issue).map(m=>m.number),['299','300','301']);
 assert.ok(toRhythm(p,selection).parts.right);assert.equal(toPitchGroups(p,{...selection,start:5,end:5}).length,1);
 assert.throws(()=>toRhythm(p,{...selection,end:2}),/299/);assert.throws(()=>toPitchGroups(p,{...selection,start:3,end:3}),/300/);
});
test('practice time splits at local midnight and aggregates daily, monthly and yearly',()=>{
 const start=new Date(2026,11,31,23,59,58).getTime(),end=new Date(2027,0,1,0,0,3).getTime();
 const days=splitDays(start,end,'piece','Example');assert.equal(days.length,2);assert.equal(days[0].ms,2000);assert.equal(days[1].ms,3000);
 const records=addDays(days,splitDays(end,end+10000,'rhythm'));
 const d={...EMPTY,days:records};assert.equal(report(d,'2026').total,2000);assert.equal(report(d,'2027-01').total,13000);assert.equal(report(d,dayKey(end)).pieces.Example,3000);assert.equal(report(d,'2027').totals.rhythm,10000);
});
test('same date totals combine separate device sources without collapsing source records',()=>{
 const rows=addDays([{day:'2026-12-27',category:'rhythm',source:'phone',ms:1000}],[{day:'2026-12-27',category:'rhythm',source:'mac',ms:2000},{day:'2026-12-27',category:'rhythm',source:'phone',ms:3000}]);
 assert.equal(rows.length,2);assert.equal(report({...EMPTY,days:rows},'2026-12-27').total,6000);
});
