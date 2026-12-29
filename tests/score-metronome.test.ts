import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {zipSync,strToU8} from 'fflate';
import {parseMusicXML,decodeScore,toRhythm,toPitchGroups,type Selection} from '../src/scoreImport.ts';
import {meterFrom,timeline,frac,add,equal} from '../src/rhythm.ts';
import {PATTERNS,meterCycle,polyCycle,patternNotation} from '../src/metronome.ts';
const text=readFileSync(new URL('../examples/two-hand-demo.musicxml',import.meta.url),'utf8');
const sel:Selection={start:1,end:2,hands:'both',rightStaff:1,leftStaff:2};
test('MusicXML import preserves two staves, chords, pitch spelling and score order',()=>{
 const score=parseMusicXML(text);assert.equal(score.parts[0].measures.length,2);assert.deepEqual(score.parts[0].staffs,[1,2]);
 const groups=toPitchGroups(score.parts[0],sel);
 assert.deepEqual(groups[0].notes.right?.map(p=>p.midi),[72,76]);assert.equal(groups[0].notes.left?.[0].midi,48);
 assert.ok(groups.some(g=>g.notes.right?.some(p=>p.step==='F'&&p.alter===1)));
 assert.equal(groups.flatMap(g=>g.notes.right??[]).filter(p=>p.step==='F').length,1);
});
test('rhythm projection preserves durations, tuplet rests and a cross-bar tie, merging chord attacks',()=>{
 const e=toRhythm(parseMusicXML(text).parts[0],sel);for(const bars of Object.values(e.parts))for(let i=0;i<bars.length;i++){let sum=frac(0);for(const n of bars[i].events){assert.ok(equal(n.start,sum));sum=add(sum,n.duration);}assert.ok(equal(sum,e.measureLengths![i]));}
 const p=timeline(e,60,1);assert.equal(p.duration,8000);
 const rh=p.attacks.filter(a=>a.hand==='right');assert.equal(rh[0].ms,0);assert.equal(rh[0].durationMs,1000);assert.equal(rh.find(a=>a.ms===2000)?.durationMs,3000);
 assert.ok(e.parts.right![1].events.some(n=>n.rest&&n.tuplet?.count===3));
 assert.ok(!rh.some(a=>a.ms===4000));
});
test('compressed MXL reads rootfile from container',()=>{
 const bytes=zipSync({'META-INF/container.xml':strToU8('<container><rootfiles><rootfile full-path="score.musicxml"/></rootfiles></container>'),'score.musicxml':strToU8(text)});
 assert.equal(parseMusicXML(decodeScore(bytes,'demo.mxl')).title,'Two-hand practice example');
 assert.throws(()=>decodeScore(strToU8('not a score'),'photo.pdf'),/MusicXML/);
});
test('one-hand selection and unequal voice overlap handling',()=>{
 const part=parseMusicXML(text).parts[0];const left=toRhythm(part,{...sel,hands:'left'});assert.ok(left.parts.left);assert.equal(left.parts.right,undefined);
 const n=part.measures[0].notes[0];part.measures[0].notes.push({...n,duration:frac(1,2)});
 assert.throws(()=>toRhythm(part,sel),/overlapping/);
 assert.ok(toPitchGroups(part,sel).length>0);
});
test('meter subdivision respects uneven beat lengths, accents and silent slots',()=>{
 const p=meterCycle(meterFrom('7/8','2+2+3'),60,PATTERNS.find(p=>p.id==='offbeat')!,['strong','mute','normal']);
 assert.equal(p.duration,7000);assert.deepEqual(p.sounds.map(s=>s.ms),[1000,5500]);assert.equal(p.pulses.length,6);
 const q=meterCycle(meterFrom('6/8'),60,PATTERNS.find(p=>p.id==='triplet')!,['strong','normal']);assert.equal(q.duration,2000);assert.equal(q.sounds.length,6);assert.equal(q.sounds[0].sound,'accent');
});
test('polyrhythm lines share a cycle, custom ratios and mute are supported',()=>{
 const p=polyCycle(3,4,60);assert.equal(p.duration,4000);assert.equal(p.pulses.filter(a=>a.row===0).length,3);assert.equal(p.pulses.filter(a=>a.row===1).length,4);assert.equal(p.sounds.length,7);
 const q=polyCycle(7,11,60,'cycle',true,false);assert.equal(q.duration,1000);assert.equal(q.sounds.length,11);assert.ok(q.sounds.every(a=>a.sound==='right'));
 assert.throws(()=>polyCycle(0,4,60),/1–16/);
});
test('explicit overlap simplification truncates long held voices at the next attack',()=>{
 const part=parseMusicXML(text).parts[0];const n=part.measures[0].notes[0];part.measures[0].notes.push({...n,duration:frac(1,2),den:2});
 const e=toRhythm(part,{...sel,simplifyOverlaps:true}),t=timeline(e,60,0);
 assert.equal(t.attacks.find(a=>a.hand==='right'&&a.ms===0)?.durationMs,1000);
});
test('pickup measures retain actual length but count-in remains a complete meter',()=>{
 const xml='<score-partwise><part id="P1"><measure number="0" implicit="yes"><attributes><divisions>4</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>G</step><octave>4</octave></pitch><duration>4</duration><type>quarter</type></note></measure><measure number="1"><note><pitch><step>C</step><octave>5</octave></pitch><duration>16</duration><type>whole</type></note></measure></part></score-partwise>';
 const e=toRhythm(parseMusicXML(xml).parts[0],{...sel,hands:'right'}),t=timeline(e,60,1);
 assert.equal(t.duration,5000);assert.equal(t.countInDuration,4000);assert.equal(t.attacks[1].ms,1000);
});
test('pattern glyphs adapt to simple, cut and compound beat units',()=>{
 assert.equal(patternNotation(PATTERNS[0],meterFrom('2/2')).events[0].den,2);
 assert.deepEqual(patternNotation(PATTERNS[0],meterFrom('6/8')).events,[{den:4,dots:1,rest:false}]);
 const p=PATTERNS.find(p=>p.id==='triplet')!;
 assert.equal(patternNotation(p,meterFrom('4/4')).ratio,'3:2');
 assert.equal(patternNotation(p,meterFrom('6/8')).ratio,undefined);
 assert.equal(patternNotation(p,meterFrom('6/8')).events[0].den,8);
});
