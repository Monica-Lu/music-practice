import {theme} from "./theme";
import React,{useEffect,useRef,useState} from 'react';
import {View,Text,Pressable,StyleSheet,Platform,AppState} from 'react-native';
import {CAL_BEAT,CAL_TARGETS,estimateCalibration,type Calibration} from './calibration';
import {useRhythmAudio} from './useRhythmAudio';
import {RhythmScore} from './Notation';
import {frac,meterFrom,type Exercise} from './rhythm';
const meter=meterFrom('4/4');
const exercise:Exercise={meters:[meter,meter,meter,meter],parts:{right:Array.from({length:4},(_,b)=>({meter,events:Array.from({length:4},(_,i)=>({id:b+'-'+i,start:frac(i,4),duration:frac(1,4),den:4,dots:0,rest:false}))}))}};
export default function CalibrationScreen({onApply,onCancel}:{onApply:(value:Calibration)=>void;onCancel:()=>void}){
 const a=useRhythmAudio({calibration:true}),[phase,setPhase]=useState<'ready'|'running'|'done'>('ready'),[beat,setBeat]=useState(-1),[count,setCount]=useState(0),[result,setResult]=useState<Calibration|null>(null),[error,setError]=useState('');
 const timers=useRef<ReturnType<typeof setTimeout>[]>([]),origin=useRef(0),taps=useRef<number[]>([]),run=useRef(0),running=useRef(false);
 function stop(){run.current++;running.current=false;timers.current.forEach(clearTimeout);timers.current=[];a.cancel();}
 useEffect(()=>{const sub=AppState.addEventListener('change',v=>{if(v!=='active'&&running.current){stop();setPhase('ready');setError('Calibration paused. Start again.');}});const hidden=()=>{if(document.hidden&&running.current){stop();setPhase('ready');setError('Calibration paused. Start again.');}};if(Platform.OS==='web')document.addEventListener('visibilitychange',hidden);return()=>{sub.remove();if(Platform.OS==='web')document.removeEventListener('visibilitychange',hidden);stop();};},[]);
 function hit(){if(!running.current)return;const t=performance.now()-origin.current;if(t>=CAL_TARGETS[0]-350&&t<=CAL_TARGETS[15]+350){taps.current.push(t);setCount(taps.current.length);}}
 useEffect(()=>{if(Platform.OS!=='web')return;const key=(e:KeyboardEvent)=>{if(running.current&&['Space','KeyS','KeyJ'].includes(e.code)){e.preventDefault();if(!e.repeat)hit();}};globalThis.addEventListener('keydown',key);return()=>globalThis.removeEventListener('keydown',key);},[]);
 async function start(){stop();const k=run.current;setError('');setResult(null);setCount(0);setBeat(-1);setPhase('running');taps.current=[];
  try{await a.prepare();if(k!==run.current)return;origin.current=performance.now()+350;running.current=true;
   a.schedule(Array.from({length:20},(_,i)=>({ms:i*CAL_BEAT,sound:i<4?'click' as const:'accent' as const,gain:i<4?1:3})),origin.current);
   for(let i=0;i<20;i++)timers.current.push(setTimeout(()=>{if(k===run.current)setBeat(i);},Math.max(0,origin.current+i*CAL_BEAT-performance.now())));
   timers.current.push(setTimeout(()=>{if(k!==run.current)return;running.current=false;const r=estimateCalibration(taps.current);setResult(r);setPhase('done');if(!r)setError('Not enough consistent taps. Try again, following the sound instead of the visual beat.');},origin.current+CAL_TARGETS[15]+430-performance.now()));
  }catch{setPhase('ready');setError('Audio could not start.');}
 }
 return <View style={s.root}><Text style={s.title}>Timing calibration</Text><Text style={s.body}>Listen to four count-in clicks, then tap each of the 16 accented sounds at 80 BPM. Follow the sound, not the animation.</Text><RhythmScore exercise={exercise} active={[]} bpm={80}/><Text style={s.status}>{phase==='running'?(beat<4?'Count in…':`Beat ${beat-3}/16 · ${count} taps`):phase==='done'?'Calibration complete':'Ready'}</Text>
 {phase==='running'?(Platform.OS==='web'?<Pressable onPressIn={hit} style={s.pad}><Text style={s.white}>TAP</Text><Text style={s.white}>Space / S / J on Mac</Text></Pressable>:<View onTouchStart={hit} accessible accessibilityRole="button" accessibilityLabel="Tap each accented sound" style={s.pad}><Text style={s.white}>TAP</Text><Text style={s.white}>Follow the accented sound</Text></View>):<Pressable style={s.main} onPress={()=>void start()}><Text style={s.white}>{phase==='done'?'Calibrate again':'Start calibration'}</Text></Pressable>}
 {result&&<View style={s.card}><Text style={s.title}>{result.offset>0?'+':''}{result.offset} ms</Text><Text style={s.body}>{result.matched}/{result.total} consistent taps · median variation {result.spread} ms</Text><Text style={s.body}>This estimates combined audio, input, and personal timing bias. Recalibrate when changing sounds, headphones, speakers or devices.</Text><Pressable style={s.main} onPress={()=>{stop();onApply(result);}}><Text style={s.white}>Save and apply correction</Text></Pressable></View>}
 {!!error&&<Text style={{color:theme.error}}>{error}</Text>}<Pressable style={s.secondary} onPress={()=>{stop();onCancel();}}><Text style={s.body}>{phase==='running'?'Cancel calibration':'Back without changing correction'}</Text></Pressable></View>;
}
const s=StyleSheet.create({root:{padding:18,gap:14,width:'100%',maxWidth:830,alignSelf:'center'},title:{fontSize:25,fontWeight:'700',color:theme.ink},body:{fontSize:15,color:theme.body,lineHeight:21},status:{fontSize:19,fontWeight:'700',color:theme.accent,textAlign:'center'},pad:{height:145,backgroundColor:theme.pad,borderRadius:18,alignItems:'center',justifyContent:'center',gap:8},main:{backgroundColor:theme.solid,borderRadius:12,padding:15,alignItems:'center'},white:{color:'white',fontWeight:'700',fontSize:16},secondary:{padding:12,borderWidth:1,borderColor:theme.inputLine,borderRadius:10,alignItems:'center'},card:{padding:14,borderRadius:17,backgroundColor:theme.white,gap:10}});
