import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateHeld,holdToleranceMs,timeline,frac,equal,add} from '../src/rhythm.ts';
import {parseMusicXML,toRhythm} from '../src/scoreImport.ts';
const selection={start:1,end:1,hands:'both' as const,rightStaff:1,leftStaff:2,independentVoices:true};
const note=(voice:number,staff:number,d:number,type:string,pitch='C',chord=false,tie='')=>'<note>'+(chord?'<chord/>':'')+'<pitch><step>'+pitch+'</step><octave>4</octave></pitch><duration>'+d+'</duration><voice>'+voice+'</voice><staff>'+staff+'</staff><type>'+type+'</type>'+tie+'</note>';
const backup=(d:number)=>'<backup><duration>'+d+'</duration></backup>';
const doc=(bars:string[])=>'<score-partwise><part id="P">'+bars.map((b,i)=>'<measure number="'+(i+1)+'">'+(i===0?'<attributes><divisions>4</divisions><staves>2</staves><time><beats>4</beats><beat-type>4</beat-type></time></attributes>':'')+b+'</measure>').join('')+'</part></score-partwise>';
test('hold tolerance is independent from onset tolerance; short notes and long notes have proportional release allowance',()=>{
 const a=[{id:'short',ms:0,durationMs:200,hand:'right' as const},{id:'long',ms:400,durationMs:1000,hand:'right' as const}];
 const taps=[{start:8,end:167},{start:411,end:1201}];
 assert.equal(evaluateHeld(a,taps,30,1800,'hold','normal').result.score,100);
 assert.equal(evaluateHeld(a,taps,30,1800,'hold','strict').result.score,0);
 assert.equal(evaluateHeld(a,taps,30,1800,'tap').result.score,100);
 assert.equal(evaluateHeld(a,[{start:8},{start:411,end:1201}],30,1800,'hold','normal').feedback[0].status,'wrong');
 assert.ok(holdToleranceMs(200,'lenient')>holdToleranceMs(200,'strict'));
});
test('two independent voices on each staff retain overlapping durations and attacks',()=>{
 const p=parseMusicXML(doc([
 note(1,1,16,'whole')+backup(16)+Array.from({length:4},()=>note(2,1,4,'quarter','D')).join('')+backup(16)+note(3,2,16,'whole','E')+backup(16)+note(4,2,8,'half','F')+note(4,2,8,'half','G')
 ])).parts[0];
 const e=toRhythm(p,selection),t=timeline(e,60,0);
 assert.deepEqual(Object.keys(e.parts).sort(),['left','left2','right','right2']);
 assert.deepEqual(t.attacks.filter(a=>a.hand==='right').map(a=>[a.ms,a.durationMs]),[[0,4000]]);
 assert.deepEqual(t.attacks.filter(a=>a.hand==='right2').map(a=>[a.ms,a.durationMs]),[[0,1000],[1000,1000],[2000,1000],[3000,1000]]);
 for(const bars of Object.values(e.parts))for(const bar of bars){let pos=frac(0);for(const ev of bar.events){assert.ok(equal(ev.start,pos));pos=add(pos,ev.duration);}assert.ok(equal(pos,frac(1)));}
});
test('equal chord durations collapse while unequal chord lengths obtain independent lanes',()=>{
 const p=parseMusicXML(doc([note(1,1,16,'whole')+note(1,1,16,'whole','E',true)+note(1,1,4,'quarter','G',true)])).parts[0];
 const t=timeline(toRhythm(p,{...selection,hands:'right'}),60,0);
 assert.deepEqual(t.attacks.map(a=>a.durationMs),[4000,1000]);
});
test('third simultaneous independent duration is rejected explicitly rather than shortened',()=>{
 const p=parseMusicXML(doc([note(1,1,16,'whole')+backup(16)+note(2,1,8,'half')+backup(8)+note(3,1,4,'quarter')])).parts[0];
 assert.throws(()=>toRhythm(p,{...selection,hands:'right'}),/more than two simultaneous/);
 assert.ok(toRhythm(p,{...selection,hands:'right',independentVoices:false,simplifyOverlaps:true}).parts.right);
});
test('cross-measure ties stay in an independent lane and continue without a second attack',()=>{
 const p=parseMusicXML(doc([
 note(1,1,16,'whole','C',false,'<tie type="start"/>')+backup(16)+note(2,1,16,'whole','G'),
 note(1,1,16,'whole','C',false,'<tie type="stop"/>')+backup(16)+note(2,1,16,'whole','G')
 ])).parts[0];
 const t=timeline(toRhythm(p,{...selection,hands:'right',end:2}),60,0);
 assert.deepEqual(t.attacks.filter(a=>a.hand==='right').map(a=>a.durationMs),[8000]);
 assert.equal(t.attacks.filter(a=>a.hand==='right2').length,2);
});
