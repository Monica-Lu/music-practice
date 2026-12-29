import test from 'node:test';
import assert from 'node:assert/strict';
import {THEMES,normalizeAppearance,selectedAccent,DEFAULT_APPEARANCE} from '../src/themeModel.ts';
import {SOUND_OPTIONS,DEFAULT_AUDIO,normalizeAudio,effectiveAudio} from '../src/soundModel.ts';
import {clockMs,followScoreX,clampScroll} from '../src/scoreScroll.ts';
test('old appearance and audio settings migrate without losing choices',()=>{
 const a=normalizeAppearance({mode:'dark',accent:'#aabbcc'});
 assert.equal(a.theme,'classic');assert.equal(a.mode,'dark');assert.equal(selectedAccent(a),'#aabbcc');
 assert.equal(normalizeAudio({sounds:{left:'snare'},rhythmVolume:35}).sounds.left,'snare');
 assert.equal(normalizeAudio({}).followTheme,false);
});
test('all holiday and season themes have valid independent sound mixes',()=>{
 assert.equal(THEMES.length,11);
 const prefs=normalizeAudio({...DEFAULT_AUDIO,sounds:{...DEFAULT_AUDIO.sounds,left:'timpani'},metronomeVolume:35,followTheme:true});
 for(const t of THEMES){
  const effective=effectiveAudio(prefs,t.id);
  assert.deepEqual(effective.sounds,t.sounds);
  assert.equal(effective.metronomeVolume,35);
  assert(Object.values(t.sounds).every(id=>SOUND_OPTIONS.some(s=>s.id===id)));
 }
 assert.equal(prefs.sounds.left,'timpani');
 assert.equal(effectiveAudio({...prefs,followTheme:false},'christmas').sounds.left,'timpani');
 const a=normalizeAppearance({...DEFAULT_APPEARANCE,theme:'birthday',birthdayAccent:'#123456',accent:'#654321'});
 assert.equal(selectedAccent(a),'#123456');assert.equal(selectedAccent({...a,theme:'classic'}),'#654321');
 assert.equal(normalizeAppearance({theme:'bad'}).theme,'classic');
});
test('score follows clock, respects narrow viewports, clamps and recovers after manual browsing',()=>{
 assert.equal(clockMs({origin:100,rate:.5},300),100);
 assert.equal(clockMs({origin:300,rate:1},100),0);
 for(const width of [180,320,760]){
  let x=0;
  for(let cursor=61;cursor<=1800;cursor+=12){
   const n=followScoreX(cursor,x,1850,width);
   assert(n>=x,'forward playback should not scroll backwards');assert(n<=1850-width);assert(cursor>=n&&cursor<=n+width);
   x=n;
  }
  assert.equal(followScoreX(1849,x,1850,width),1850-width);
  assert.equal(followScoreX(61,1850-width,1850,width),0);
 }
 assert.equal(clampScroll(123,100,360),0);
 assert.equal(followScoreX(100,0,200,360),0);
});
