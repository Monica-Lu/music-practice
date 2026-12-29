import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateHeld,holdToleranceBounds,holdToleranceMs,normalizeCustomHold} from '../src/rhythm.ts';
import {SOUND_OPTIONS,SOUND_ROLES,DEFAULT_AUDIO,MIX,normalizeAudio,renderHit,audioLevel} from '../src/soundModel.ts';
const attack=(ms:number,durationMs:number,id='a')=>({id,ms,durationMs,hand:'right' as const});
test('custom duration tolerance is fixed across short and long notes, and asymmetric',()=>{
 const custom={early:75,late:180};
 assert.deepEqual(holdToleranceBounds(100,'custom',custom),custom);
 assert.deepEqual(holdToleranceBounds(3000,'custom',custom),custom);
 assert.equal(holdToleranceMs(100,'custom',custom),180);
 const notes=[attack(0,100),attack(500,1400,'b')];
 const correct=evaluateHeld(notes,[{start:0,end:25},{start:500,end:2080}],40,2200,'hold','custom',custom);
 assert.equal(correct.result.score,100);assert.equal(correct.details[0].holdEarlyLimit,75);assert.equal(correct.details[1].holdLateLimit,180);
 assert.equal(evaluateHeld(notes,[{start:0,end:24},{start:500,end:2081}],40,2200,'hold','custom',custom).result.score,0);
});
test('wide custom hold allowance never excuses wrong onset, missing release, or cancelled touch',()=>{
 const note=[attack(0,100)],wide={early:1000,late:1000};
 assert.equal(evaluateHeld(note,[{start:0}],30,1400,'hold','custom',wide).result.score,0);
 assert.equal(evaluateHeld(note,[{start:0,end:0}],30,1400,'hold','custom',wide).result.score,0);
 assert.equal(evaluateHeld(note,[{start:45,end:130}],30,1400,'hold','custom',wide).result.score,0);
 assert.equal(evaluateHeld(note,[{start:0}],30,1400,'tap','custom',wide).result.score,100);
 assert.equal(evaluateHeld(note,[{start:0,end:1}],30,1400,'hold','custom',wide).result.score,100);
 assert.deepEqual(normalizeCustomHold({early:-45,late:123456}),{early:0,late:1000});
});
test('sound defaults match V9 mix, independent role choices survive storage and volumes clamp',()=>{
 assert.deepEqual(normalizeAudio(undefined),DEFAULT_AUDIO);
 for(const role of SOUND_ROLES)assert.equal(audioLevel(role,DEFAULT_AUDIO),MIX[role]);
 const p=normalizeAudio(JSON.parse(JSON.stringify({sounds:{click:'woodblock',accent:'timpani',left:'kick',right:'snare'},metronomeVolume:75,rhythmVolume:0})));
 assert.deepEqual(p.sounds,{click:'woodblock',accent:'timpani',left:'kick',right:'snare'});
 assert.equal(audioLevel('right',p),0);assert.ok(audioLevel('click',p)>MIX.click);
 assert.equal(audioLevel('click',{...p,metronomeVolume:0},1,true),MIX.click);
 assert.deepEqual(normalizeAudio({sounds:{click:'unavailable'},metronomeVolume:300,rhythmVolume:-5}),{sounds:DEFAULT_AUDIO.sounds,metronomeVolume:100,rhythmVolume:0,followTheme:false});
});
test('percussion is deterministic, non-silent, peak-limited and role/voice differentiated',()=>{
 for(const {id} of SOUND_OPTIONS){
  const a=renderHit(id,'left',1,22050),b=renderHit(id,'left',1,22050),c=renderHit(id,'right',1,22050);
  assert.deepEqual(a,b,id);assert.notDeepEqual(a,c,id);
  assert.ok(a.every(Number.isFinite),id);assert.ok(Math.max(...a)>.04,id);assert.ok(Math.max(...a.map(Math.abs))<=.421,id);
  assert.ok(Math.abs(a[0])<1e-6&&Math.abs(a.at(-1)!)<.015,id);
  if(id!=='original')for(const role of SOUND_ROLES){
   const wav:Buffer=readFileSync(new URL('../assets/sounds/'+id+'-'+role+'.wav',import.meta.url));
   assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.toString('ascii',8,12),'WAVE');assert.equal(wav.readUInt32LE(24),22050);assert.equal(wav.readUInt32LE(40),renderHit(id,role,1,22050).length*2);
  }
 }
});
