import {useRef,useEffect} from 'react';
import {Platform} from 'react-native';
import {createAudioPlayer,type AudioPlayer} from 'expo-audio';
import {SOUND_ASSETS} from './soundAssets';
import {SOUND_ROLES,ORIGINAL_HZ,MIX,renderHit,audioLevel,type Instrument,type Sound} from './soundModel';
import {currentAudioPreferences,loadAudioPreferences} from './audioPreferences';
export type {Sound} from './soundModel';
export {MIX};
export type AudioEvent={ms:number;sound:Sound;gain?:number;voice?:number;durationMs?:number};
type NativeSlot={player:AudioPlayer;instrument:Instrument};
export function useRhythmAudio({calibration=false}:{calibration?:boolean}={}){
 const context=useRef<AudioContext|null>(null),output=useRef<WaveShaperNode|null>(null);
 const nodes=useRef(new Set<AudioScheduledSourceNode>()),timers=useRef(new Set<ReturnType<typeof setTimeout>>());
 const buffers=useRef(new Map<string,AudioBuffer>()),native=useRef(new Map<string,NativeSlot>()),version=useRef(0),alive=useRef(true);
 function cancel(){
  version.current++;timers.current.forEach(clearTimeout);timers.current.clear();
  nodes.current.forEach(n=>{try{n.stop();}catch{}});nodes.current.clear();
  native.current.forEach(({player})=>{try{player.pause();}catch{}});
 }
 function sample(ctx:AudioContext,instrument:Instrument,role:Sound,voice:number){
  const key=instrument+':'+role+':'+voice;
  let b=buffers.current.get(key);
  if(!b){const samples=renderHit(instrument,role,voice,ctx.sampleRate);b=ctx.createBuffer(1,samples.length,ctx.sampleRate);b.getChannelData(0).set(samples);buffers.current.set(key,b);}
  return b;
 }
 function playerFor(role:Sound,instrument:Instrument,voice:number){
  const key=role+':'+voice;let slot=native.current.get(key);
  if(!slot){const player=createAudioPlayer(SOUND_ASSETS[instrument][role]);slot={player,instrument};native.current.set(key,slot);}
  else if(slot.instrument!==instrument){slot.player.replace(SOUND_ASSETS[instrument][role]);slot.instrument=instrument;}
  slot.player.shouldCorrectPitch=false;slot.player.setPlaybackRate(voice===2?1.28:1);return slot.player;
 }
 async function prepare(){
  // Resume immediately from the user's gesture (important on iOS Safari),
  // before awaiting asynchronous preference loading.
  if(Platform.OS==='web'){
   const Constructor=globalThis.AudioContext||(globalThis as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
   if(Constructor){
    if(!context.current||context.current.state==='closed'){
     context.current=new Constructor();buffers.current.clear();
     // Saturate only very loud mixtures (e.g. all four lanes at once).
     // Unlike a look-ahead compressor this adds no intentional latency.
     const c=context.current.createWaveShaper(),curve=new Float32Array(8193);
     for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1,a=Math.abs(x);curve[i]=Math.sign(x)*(a<=.85?a:.85+.15*(1-Math.exp(-(a-.85)/.15)));}
     c.curve=curve;c.oversample='none';c.connect(context.current.destination);output.current=c;
    }
    await context.current.resume();
   }
  }
  await loadAudioPreferences();if(!alive.current)return;
  const prefs=currentAudioPreferences(),ctx=context.current;
  for(const role of SOUND_ROLES){
   const instrument=prefs.sounds[role];
   for(const voice of role==='left'||role==='right'?[1,2]:[1]){
    if(ctx&&ctx.state==='running'){if(instrument!=='original')sample(ctx,instrument,role,voice);}
    else playerFor(role,instrument,voice);
   }
  }
 }
 function schedule(events:AudioEvent[],origin:number){
  if(!alive.current)return;
  const ctx=context.current,generation=version.current,prefs=currentAudioPreferences();
  if(Platform.OS==='web'&&ctx&&ctx.state==='running'){
   const t0=ctx.currentTime+(origin-performance.now())/1000;
   for(const e of events){
    const level=audioLevel(e.sound,prefs,e.gain,calibration);if(!level)continue;
    const t=Math.max(ctx.currentTime,t0+e.ms/1000),instrument=prefs.sounds[e.sound],voice=e.voice===2?2:1;
    const gain=ctx.createGain();gain.connect(output.current??ctx.destination);
    let node:AudioScheduledSourceNode;
    if(instrument==='original'){
     const osc=ctx.createOscillator();osc.type=e.sound==='click'||e.sound==='accent'?'square':'sine';osc.frequency.value=ORIGINAL_HZ[e.sound]*(voice===2?1.5:1);
     gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0001,.42*level),t+.002);
     const sustain=Math.max(.035,(e.durationMs??0)/1000);
     if(sustain>.04)gain.gain.exponentialRampToValueAtTime(Math.max(.0001,.16*level),t+Math.min(.04,sustain/2));
     gain.gain.exponentialRampToValueAtTime(.0001,t+sustain);
     osc.connect(gain);osc.start(t);osc.stop(t+sustain+.005);node=osc;
    }else{
     const source=ctx.createBufferSource();source.buffer=sample(ctx,instrument,e.sound,voice);gain.gain.setValueAtTime(level,t);source.connect(gain);source.start(t);node=source;
    }
    nodes.current.add(node);node.onended=()=>{nodes.current.delete(node);node.disconnect();gain.disconnect();};
   }
  }else{
   for(const e of events){
    const level=audioLevel(e.sound,prefs,e.gain,calibration);if(!level)continue;
    const handle=setTimeout(()=>{timers.current.delete(handle);if(generation!==version.current||!alive.current)return;
     try{const p=playerFor(e.sound,prefs.sounds[e.sound],e.voice===2?2:1);p.volume=level;void p.seekTo(0).then(()=>{if(generation===version.current&&alive.current)p.play();}).catch(()=>{});}catch{}
    },Math.max(0,origin+e.ms-performance.now()));timers.current.add(handle);
   }
  }
 }
 useEffect(()=>{alive.current=true;void loadAudioPreferences();return()=>{alive.current=false;cancel();native.current.forEach(({player})=>{try{player.remove();}catch{}});native.current.clear();void context.current?.close().catch(()=>{});context.current=null;output.current=null;buffers.current.clear();};},[]);
 return {prepare,schedule,cancel};
}
