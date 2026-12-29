import {theme} from "./theme";
import React,{useRef,useEffect,useState} from 'react';
import {View,Text,ScrollView,Pressable,TextInput,StyleSheet} from 'react-native';
import Svg,{Text as SvgText,Path} from 'react-native-svg';
import {SIMPLE,COMPOUND,ODD,meterFrom,type Meter} from './rhythm';
import {PATTERNS,POLYS,Pattern,Accent,meterCycle,polyCycle,Cycle,patternNotation} from './metronome';
import {Symbol} from './Notation';
import {useRhythmAudio} from './useRhythmAudio';
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
function Chip({label,selected,onPress,children}:{label:string;selected?:boolean;onPress:()=>void;children?:React.ReactNode}){return <Pressable accessibilityRole="button" accessibilityState={{selected:!!selected}} onPress={onPress} style={[s.chip,selected&&s.selected]}>{children}<Text style={[s.label,selected&&s.white]}>{label}</Text></Pressable>;}
function PatternIcon({p,selected,meter}:{p:Pattern;selected:boolean;meter:Meter}){
 const color=selected?'white':theme.deep,notation=patternNotation(p,meter),events=notation.events;
 const width=Math.max(104,events.length*23+12),ratio=notation.ratio;
 return <Svg width={100} height={55} viewBox={`0 0 ${width} 64`}>{events.map((e,i)=><Symbol key={i} e={e} x={7+i*23} y={47} color={color}/>)}{ratio&&<><Path d={`M7 14V7H${width-10}V14`} stroke={color} fill="none"/><SvgText fill={color} fontSize={10} x={width/2} y={6} textAnchor="middle">{ratio}</SvgText></>}</Svg>;
}
export default function MetronomeScreen({onBack}:{onBack:()=>void}){
 const [mode,setMode]=useState<'meter'|'poly'>('meter'),[bpm,setBpm]=useState(80),[meterText,setMeterText]=useState('4/4'),[groupText,setGroupText]=useState(''),[meter,setMeter]=useState(()=>meterFrom('4/4')),[pattern,setPattern]=useState(PATTERNS[0]),[accents,setAccents]=useState<Accent[]>(['strong','normal','normal','normal']),[ratio,setRatio]=useState([3,4]),[customA,setCustomA]=useState('3'),[customB,setCustomB]=useState('4'),[reference,setReference]=useState<'right'|'cycle'>('right'),[muteLeft,setMuteLeft]=useState(false),[muteRight,setMuteRight]=useState(false),[running,setRunning]=useState(false),[lit,setLit]=useState([-1,-1]),[sub,setSub]=useState(-1),[error,setError]=useState('');
 const audio=useRhythmAudio(),token=useRef(0),timers=useRef<Set<ReturnType<typeof setTimeout>>>(new Set()),tapTimes=useRef<number[]>([]);
 const cycle:Cycle=mode==='meter'?meterCycle(meter,bpm,pattern,accents):polyCycle(ratio[0],ratio[1],bpm,reference,muteLeft,muteRight);
 function stop(){token.current++;audio.cancel();timers.current.forEach(clearTimeout);timers.current.clear();setRunning(false);setLit([-1,-1]);setSub(-1);}
 useEffect(()=>()=>{token.current++;timers.current.forEach(clearTimeout);},[]);
 function later(fn:()=>void,at:number,k:number){const t=setTimeout(()=>{timers.current.delete(t);if(k===token.current)fn();},Math.max(0,at-performance.now()));timers.current.add(t);}
 async function start(){stop();const k=token.current;try{await audio.prepare();if(k!==token.current)return;setError('');setRunning(true);const origin=performance.now()+180;
  const queue=(i:number)=>{if(k!==token.current)return;const at=origin+i*cycle.duration;audio.schedule(cycle.sounds,at);
   for(const p of cycle.pulses)later(()=>{setLit(old=>old.map((x,j)=>j===p.row?p.index:x));if(p.row===0)setSub(p.sub);},at+p.ms,k);
   later(()=>queue(i+1),at+cycle.duration-Math.min(100,cycle.duration/4),k);
  };queue(0);
 }catch{setError('Audio could not start.');stop();}}
 function change(fn:()=>void){stop();fn();setError('');}
 function chooseMeter(text:string,grouping=''){try{const m=meterFrom(text,grouping);change(()=>{setMeter(m);setMeterText(text);setGroupText(grouping);setAccents(m.groups.map((_,i)=>i===0?'strong':'normal'));});}catch(e){setError(e instanceof Error?e.message:String(e));}}
 function customPoly(){const a=Number(customA),b=Number(customB);if(![a,b].every(n=>Number.isInteger(n)&&n>=1&&n<=16)){setError('Each line needs 1–16 pulses.');return;}change(()=>setRatio([a,b]));}
 function tapTempo(){const now=performance.now(),prev=tapTimes.current;const arr=prev.length&&now-prev[prev.length-1]>2500?[now]:[...prev,now].slice(-6);tapTimes.current=arr;if(arr.length>1)change(()=>setBpm(clamp(Math.round(60000*(arr.length-1)/(now-arr[0])),20,240)));}
 const tempoName=bpm<40?'Grave':bpm<60?'Largo':bpm<76?'Adagio':bpm<108?'Andante':bpm<120?'Moderato':bpm<168?'Allegro':'Presto';
 const dots=(n:number,row:number,color:string)=> <View style={s.dotRow}>{Array.from({length:n},(_,i)=><View key={i} style={[s.dot,{backgroundColor:lit[row]===i?color:'#d4e1e2',borderColor:lit[row]===i?color:theme.inputLine}]}><Text style={{color:lit[row]===i?'white':theme.muted,fontWeight:'700'}}>{i+1}</Text></View>)}</View>;
 return <View style={s.safe}><View style={s.header}><Pressable onPress={()=>{stop();onBack();}}><Text style={s.link}>‹ Back</Text></Pressable><Text style={s.heading}>Metronome</Text><View style={{width:55}}/></View><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <View style={s.row}><Chip label="Meter & subdivisions" selected={mode==='meter'} onPress={()=>change(()=>setMode('meter'))}/><Chip label="Polyrhythm" selected={mode==='poly'} onPress={()=>change(()=>setMode('poly'))}/></View>
  <View style={s.display}><Text style={s.eyebrow}>{mode==='meter'?meter.n+'/'+meter.d+' · '+pattern.label:ratio.join(':')+' · '+(reference==='right'?'right-pulse BPM':'cycle BPM')}</Text><Text style={s.bpm}>{bpm}<Text style={s.bpmUnit}> BPM</Text></Text><Text style={s.tempo}>{tempoName}</Text>
   {mode==='meter'?<><View style={s.dotRow}>{meter.groups.map((g,i)=><Pressable key={i} accessibilityLabel={`Beat ${i+1}: ${accents[i]}; change accent`} onPress={()=>change(()=>setAccents(a=>a.map((v,j)=>j!==i?v:v==='strong'?'normal':v==='normal'?'mute':'strong')))} style={[s.beatTile,{backgroundColor:lit[0]===i?theme.solid:accents[i]==='strong'?theme.soft:theme.surface,opacity:accents[i]==='mute'?.45:1}]}><Text style={{color:lit[0]===i?'white':theme.deep,fontWeight:'700'}}>{i+1}</Text><Text style={{color:lit[0]===i?'white':theme.muted,fontSize:10}}>{accents[i]==='strong'?'ACC':accents[i]==='mute'?'OFF':'•'}</Text></Pressable>)}</View><View style={s.dotRow}>{Array.from({length:pattern.slots},(_,i)=><View key={i} style={[s.subDot,{backgroundColor:sub===i?theme.solid:pattern.hits.includes(i)?theme.inputLine:theme.track,borderColor:theme.inputLine}]}/>)}</View><Text style={s.tempo}>Tap a beat to cycle accented / normal / silent</Text></>:<><Text style={s.eyebrow}>Left · {ratio[0]} pulses {muteLeft?'(muted)':''}</Text>{dots(ratio[0],0,theme.accent)}<Text style={s.eyebrow}>Right · {ratio[1]} pulses {muteRight?'(muted)':''}</Text>{dots(ratio[1],1,'#395b91')}</>}
  </View>
  <View style={s.row}>{[-5,-1,1,5].map(n=><Chip key={n} label={n>0?'+'+n:String(n)} onPress={()=>change(()=>setBpm(v=>clamp(v+n,20,240)))}/>)}<Chip label="Tap tempo" onPress={tapTempo}/></View>
  <Pressable style={s.primary} onPress={running?stop:()=>void start()}><Text style={s.primaryText}>{running?'■ Stop':'▶ Start metronome'}</Text></Pressable>
  {mode==='meter'?<>
   <Text style={s.heading}>Time signature</Text><View style={s.row}>{[...SIMPLE,...COMPOUND,...ODD].map(m=><Chip key={m} label={m} selected={meterText===m} onPress={()=>chooseMeter(m)}/>)}</View>
   <View style={s.row}><TextInput style={s.input} value={meterText} onChangeText={setMeterText} placeholder="7/8"/><TextInput style={[s.input,{minWidth:100}]} value={groupText} onChangeText={setGroupText} placeholder="2+2+3"/><Chip label="Apply" onPress={()=>chooseMeter(meterText,groupText)}/></View>
   <Text style={s.tempo}>BPM follows the dotted beat in compound meter, denominator note in additive meter. Subdivisions divide each beat group. Note cards illustrate the first beat group.</Text>
   <Text style={s.heading}>Subdivisions</Text><View style={s.row}>{PATTERNS.map(p=><Chip key={p.id} label={p.label} selected={p.id===pattern.id} onPress={()=>change(()=>setPattern(p))}><PatternIcon p={p} meter={meter} selected={p.id===pattern.id}/></Chip>)}</View>
  </>:<>
   <Text style={s.heading}>Polyrhythm ratio</Text><View style={s.row}>{POLYS.map(r=><Chip key={r.join(':')} label={r.join(':')} selected={r.join(':')===ratio.join(':')} onPress={()=>change(()=>{setRatio(r);setCustomA(String(r[0]));setCustomB(String(r[1]));})}/>)}</View>
   <View style={s.row}><TextInput style={s.input} keyboardType="number-pad" value={customA} onChangeText={setCustomA}/><Text>:</Text><TextInput style={s.input} keyboardType="number-pad" value={customB} onChangeText={setCustomB}/><Chip label="Custom ratio" onPress={customPoly}/></View>
   <Text style={s.heading}>Tempo reference</Text><View style={s.row}><Chip label="Right pulse BPM" selected={reference==='right'} onPress={()=>change(()=>setReference('right'))}/><Chip label="Cycle BPM" selected={reference==='cycle'} onPress={()=>change(()=>setReference('cycle'))}/></View>
   <View style={s.row}><Chip label={muteLeft?'Unmute left':'Mute left'} selected={muteLeft} onPress={()=>change(()=>setMuteLeft(!muteLeft))}/><Chip label={muteRight?'Unmute right':'Mute right'} selected={muteRight} onPress={()=>change(()=>setMuteRight(!muteRight))}/></View>
   <Text style={s.tempo}>Both lines share the same cycle. Different sounds identify each line.</Text>
  </>}
  {!!error&&<Text style={{color:theme.error}}>{error}</Text>}
 </ScrollView></View>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:theme.bg},header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:16,backgroundColor:theme.white,borderBottomWidth:1,borderColor:theme.line},link:{color:theme.accent,fontWeight:'600'},heading:{fontSize:18,fontWeight:'700',color:theme.ink},content:{padding:16,gap:14,maxWidth:830,width:'100%',alignSelf:'center'},row:{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'},chip:{backgroundColor:theme.white,borderWidth:1,borderColor:theme.line,borderRadius:10,padding:10,minHeight:44,justifyContent:'center',alignItems:'center'},selected:{backgroundColor:theme.solid,borderColor:theme.solid},label:{fontSize:13,fontWeight:'600',color:theme.deep,textAlign:'center'},white:{color:'white'},display:{padding:18,borderRadius:16,backgroundColor:theme.soft,alignItems:'center',gap:10},eyebrow:{color:theme.muted,fontWeight:'600',fontSize:14},bpm:{fontSize:54,fontWeight:'700',color:theme.deep},bpmUnit:{fontSize:18},tempo:{color:theme.muted,fontSize:13,lineHeight:19},dotRow:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:6},dot:{width:32,height:32,borderRadius:18,borderWidth:1,justifyContent:'center',alignItems:'center'},beatTile:{minWidth:42,height:49,borderRadius:8,alignItems:'center',justifyContent:'center'},subDot:{width:17,height:17,borderRadius:10,borderWidth:1},primary:{backgroundColor:theme.solid,borderRadius:12,padding:15,alignItems:'center'},primaryText:{color:'white',fontSize:17,fontWeight:'700'},input:{backgroundColor:theme.white,padding:10,borderRadius:8,borderWidth:1,borderColor:theme.inputLine,minWidth:58,color:theme.ink}});
