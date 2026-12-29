import {useRef,useEffect} from 'react';
import {Platform} from 'react-native';
import {useAudioPlayer} from 'expo-audio';
export type Sound='click'|'accent'|'left'|'right';
export type AudioEvent={ms:number;sound:Sound;gain?:number};
const hz={click:1250,accent:1700,left:420,right:780};
export const MIX={click:.18,accent:.25,left:1,right:1};
export function useRhythmAudio(){
  const click=useAudioPlayer(require('../assets/click.wav')),accent=useAudioPlayer(require('../assets/accent.wav'));
  const left=useAudioPlayer(require('../assets/left.wav')),right=useAudioPlayer(require('../assets/right.wav'));
  const context=useRef<AudioContext|null>(null),nodes=useRef<Set<OscillatorNode>>(new Set()),timers=useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const version=useRef(0),players={click,accent,left,right};
  function cancel(){version.current++;timers.current.forEach(clearTimeout);timers.current.clear();nodes.current.forEach(n=>{try{n.stop();}catch{}});nodes.current.clear();Object.values(players).forEach(p=>{try{p.pause();}catch{}});}
  async function prepare(){if(Platform.OS==='web'){const Constructor=globalThis.AudioContext;if(Constructor){context.current??=new Constructor();await context.current.resume();}}}
  function schedule(events:AudioEvent[],origin:number){
    const ctx=context.current;const generation=version.current;
    if(Platform.OS==='web'&&ctx&&ctx.state==='running'){
      const t0=ctx.currentTime+(origin-performance.now())/1000;
      for(const e of events){
        const level=Math.max(0,Math.min(1,(e.gain??1)*MIX[e.sound]));if(!level)continue;
        const t=Math.max(ctx.currentTime,t0+e.ms/1000),osc=ctx.createOscillator(),gain=ctx.createGain();
        osc.type=e.sound==='click'||e.sound==='accent'?'square':'sine';osc.frequency.value=hz[e.sound];
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0001,.42*level),t+.002);gain.gain.exponentialRampToValueAtTime(.0001,t+.035);
        osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.04);nodes.current.add(osc);
        osc.onended=()=>{nodes.current.delete(osc);osc.disconnect();gain.disconnect();};
      }
    }else{
      for(const e of events){const handle=setTimeout(()=>{timers.current.delete(handle);if(generation!==version.current)return;const p=players[e.sound];p.volume=Math.max(0,Math.min(1,(e.gain??1)*MIX[e.sound]));void p.seekTo(0).then(()=>{if(generation===version.current)p.play();}).catch(()=>{});},Math.max(0,origin+e.ms-performance.now()));timers.current.add(handle);}
    }
  }
  useEffect(()=>()=>{cancel();void context.current?.close().catch(()=>{});},[]);
  return {prepare,schedule,cancel};
}
