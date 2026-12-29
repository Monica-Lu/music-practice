import test from 'node:test';
import assert from 'node:assert/strict';
import {journalMatches,journalChoices,type JournalNote} from '../src/practiceModel.ts';
import {midiForLetter,parsePitchInput} from '../src/pitchInput.ts';
import {parseMusicXML,toRhythm,planPracticeSections} from '../src/scoreImport.ts';
import {timeline,frac,num} from '../src/rhythm.ts';
const teacher:JournalNote={id:'a',kind:'teacher',piece:'Sonata Pathétique',movement:'III',composer:'Beethoven',genre:'Sonata',teacher:'Zach sensei',tags:'rhythm, even scales',date:'2026-12-28',text:'Count each subdivision.',updatedAt:1};
const general:JournalNote={id:'b',kind:'practice',piece:'',date:'2026-12-28',text:'Relax shoulders',updatedAt:2};
test('journal search matches optional metadata, accent-folded words and teacher names',()=>{
 assert.equal(journalMatches(teacher,'pathetique BEETHOVEN zach'),true);
 assert.equal(journalMatches(teacher,'sonata rhythm'),true);
 assert.equal(journalMatches(teacher,'zach','practice'),false);
 assert.equal(journalMatches(general,'relax','all'),true);
 assert.equal(journalMatches(general,'sonata'),false);
 assert.deepEqual(journalChoices([teacher,general],'genre',['Waltz','sonata']),['sonata','Waltz']);
});
test('letter and typed pitch input supports accidentals, octave crossings and chords',()=>{
 assert.equal(midiForLetter('A',4),69);
 assert.equal(midiForLetter('B',3,1),60);
 assert.deepEqual(parsePitchInput('C#4 E G, Bb3 C#4',4),[58,61,64,67]);
 assert.deepEqual(parsePitchInput('C♭4, F𝄪4',4),[59,67]);
 assert.throws(()=>parsePitchInput('H4',4),/Invalid pitch/);
 assert.throws(()=>parsePitchInput('C99',4),/range/);
});
const note='<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>quarter</type></note>';
test('long score range produces continuous chunks that never include invalid measures',()=>{
 const xml='<score-partwise><part id="P">'+Array.from({length:45},(_,i)=>'<measure number="'+(101+i)+'">'+(i===0?'<attributes><divisions>4</divisions></attributes>':'')+(i===15?'<note><rest measure="yes"/><duration>0</duration></note>':note)+'</measure>').join('')+'</part></score-partwise>';
 const p=parseMusicXML(xml).parts[0],sel={start:1,end:45,hands:'right' as const,rightStaff:1,leftStaff:2};
 const result=planPracticeSections(p,sel,'rhythm',16);
 assert.deepEqual(result.excluded.map(x=>x.label),['116']);
 assert.equal(result.sections.reduce((a,b)=>a+b.end-b.start+1,0),44);
 for(const section of result.sections){assert.ok(section.end-section.start<16);assert.ok(section.end<16||section.start>16);assert.ok(toRhythm(p,{...sel,...section}).measureLabels?.[0]===section.firstLabel);}
});
test('exact fractional gap is engraved as a tuplet without rounding playback',()=>{
 const xml='<score-partwise><part id="P"><measure number="1"><attributes><divisions>12</divisions></attributes><forward><duration>4</duration></forward><note><pitch><step>C</step><octave>4</octave></pitch><duration>12</duration><type>quarter</type></note></measure></part></score-partwise>';
 const p=parseMusicXML(xml).parts[0],e=toRhythm(p,{start:1,end:1,hands:'right',rightStaff:1,leftStaff:2});
 const first=e.parts.right![0].events[0];assert.equal(first.rest,true);assert.deepEqual(first.duration,frac(1,12));assert.ok(first.tuplet);assert.ok(Math.abs(timeline(e,60,0).attacks[0].ms-1000/3)<1e-8);
});
test('timeline measure boundaries honor pickup length, variable meter and rests',()=>{
 const xml='<score-partwise><part id="P"><measure number="0" implicit="yes"><attributes><divisions>4</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>'+note+'</measure><measure number="1"><attributes><time><beats>3</beats><beat-type>4</beat-type></time></attributes>'+note+'</measure><measure number="2"><note><rest measure="yes"/><duration>12</duration></note></measure></part></score-partwise>';
 const e=toRhythm(parseMusicXML(xml).parts[0],{start:1,end:3,hands:'right',rightStaff:1,leftStaff:2});assert.deepEqual(timeline(e,60,1).measureStarts,[0,1000,4000]);assert.deepEqual(e.measureLabels,['0','1','2']);assert.equal(num(e.measureLengths![0]),.25);
});
