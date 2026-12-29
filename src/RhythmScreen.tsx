import React,{useEffect,useRef,useState} from 'react';
import {View,Text,Pressable,ScrollView,StyleSheet,TextInput,Platform,AppState} from 'react-native';
import {DEFAULT,DURATIONS,SIMPLE,COMPOUND,ODD,TUPLETS,Hand,HandMode,Meter,RhythmSettings,Tuplet,Exercise,Result,generateExercise,meterFrom,ratioId,timeline,evaluateHeld,HeldTap,Feedback,nextStreak,type GradingMode,type TimingDetail} from './rhythm';
import {DurationIcon,RhythmScore} from './Notation';
import {AudioEvent,useRhythmAudio} from './useRhythmAudio';
import Storage from '@react-native-async-storage/async-storage';
import CalibrationScreen from './CalibrationScreen';
import {TimingReport} from './TimingReport';
import {recordAttempt,usePracticeClock} from './practiceStore';
type Config={rhythm:RhythmSettings;bpm:number;goal:number;accuracy:number;tolerance:number;countIn:number;demo:'first'|'every'|'never';speed:number;metro:boolean;visual:boolean;latency:number;grading:GradingMode};
const INITIAL:Config={rhythm:DEFAULT,bpm:80,goal:5,accuracy:100,tolerance:100,countIn:1,demo:'first',speed:1,metro:true,visual:true,latency:0,grading:'tap'};
type Phase='ready'|'loading'|'listen'|'count-in'|'perform'|'result';
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
function Chip({label,selected=false,onPress,disabled=false,children}:{label:string;selected?:boolean;onPress:()=>void;disabled?:boolean;children?:React.ReactNode}){
  return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress} style={[s.chip,selected&&s.selected,disabled&&{opacity:.45}]}>{children}<Text style={[s.chipText,selected&&s.selectedText]}>{label}</Text></Pressable>;
}
function Section({title,children,initial=false}:{title:string;children:React.ReactNode;initial?:boolean}){
  const [open,setOpen]=useState(initial);
  return <View style={s.section}><Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(v=>!v)} style={s.between}><Text style={s.sectionTitle}>{title}</Text><Text style={s.muted}>{open?'−':'+'}</Text></Pressable>{open&&<View style={{gap:12,marginTop:12}}>{children}</View>}</View>;
}
function Stepper({label,value,onChange,min,max,step=1,suffix=''}:{label:string;value:number;onChange:(v:number)=>void;min:number;max:number;step?:number;suffix?:string}){
  return <View style={s.between}><Text style={s.label}>{label}</Text><View style={s.row}><Chip label="−" onPress={()=>onChange(clamp(value-step,min,max))}/><Text style={s.number}>{value}{suffix}</Text><Chip label="+" onPress={()=>onChange(clamp(value+step,min,max))}/></View></View>;
}
const tupletNames:Record<number,string>={2:'Duplets',3:'Triplets',4:'Quadruplets',5:'Quintuplets',6:'Sextuplets',7:'Septuplets',8:'Octuplets',9:'Nonuplets'};
const toggle=<T,>(a:T[],x:T)=>a.includes(x)?a.filter(v=>v!==x):[...a,x];
export default function RhythmScreen({onBack,onSave,imported}:{onBack:()=>void;onSave:(v:string)=>void;imported?:{exercise:Exercise;title:string}}){
  const [config,setConfig]=useState(INITIAL),[draft,setDraft]=useState(INITIAL),[settings,setSettings]=useState(true);
  const [exercise,setExercise]=useState(()=>imported?.exercise??generateExercise(INITIAL.rhythm)),[phase,setPhase]=useState<Phase>('ready'),[streak,setStreak]=useState(0),[heard,setHeard]=useState(false),[beat,setBeat]=useState(0),[active,setActive]=useState<string[]>([]),[result,setResult]=useState<Partial<Record<Hand,Result>>>({}),[passed,setPassed]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const [currentMeasure,setCurrentMeasure]=useState(-1),[autoScroll,setAutoScroll]=useState(true);
  const practiceScroll=useRef<React.ComponentRef<typeof ScrollView>>(null),scoreY=useRef(0),measureLayouts=useRef<Record<number,{y:number;height:number}>>({}),reportY=useRef(0),currentScroll=useRef(0),viewport=useRef(0);
  const [heldHands,setHeldHands]=useState<Hand[]>([]),[calibrating,setCalibrating]=useState(false),[details,setDetails]=useState<TimingDetail[]>([]),[prefsReady,setPrefsReady]=useState(false);
  const [feedback,setFeedback]=useState<Feedback[]>([]),[extraTaps,setExtraTaps]=useState<Partial<Record<Hand,number[]>>>({}),[beatCount,setBeatCount]=useState(4);
  const [meterText,setMeterText]=useState('4/4'),[groupText,setGroupText]=useState(''),[mixedText,setMixedText]=useState(''),[customCount,setCustomCount]=useState('11'),[customTime,setCustomTime]=useState('8');
  const audio=useRhythmAudio(), timers=useRef<ReturnType<typeof setTimeout>[]>([]),token=useRef(0),phaseRef=useRef<Phase>('ready'),origin=useRef(0),taps=useRef<Record<Hand,HeldTap[]>>({left:[],right:[]}),end=useRef(0),tolerance=useRef(config.tolerance),streakRef=useRef(0);
  const busy=['loading','listen','count-in','perform'].includes(phase),mastered=streak>=config.goal;
  const hands=(['left','right'] as Hand[]).filter(h=>exercise.parts[h]);
  usePracticeClock(imported?'piece':'rhythm',imported?.title,busy&&!calibrating&&phase!=='loading');
  useEffect(()=>{let live=true;Storage.getItem('rhythm-timing-v5').then(v=>{if(v&&live){const p=JSON.parse(v);const prefs:Partial<Config>={latency:Number.isFinite(p.latency)?clamp(p.latency,-300,300):0,grading:p.grading==='hold'?'hold':'tap'};setConfig(c=>({...c,...prefs}));setDraft(c=>({...c,...prefs}));}}).catch(()=>{}).finally(()=>{if(live)setPrefsReady(true);});return()=>{live=false;};},[]);
  function persistTiming(p:Pick<Config,'latency'|'grading'>){void Storage.setItem('rhythm-timing-v5',JSON.stringify({latency:p.latency,grading:p.grading})).catch(()=>setError('Could not save timing preferences.'));}
  useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state!=='active'&&['loading','listen','count-in','perform'].includes(phaseRef.current))stop();});const hidden=()=>{if(document.hidden&&['loading','listen','count-in','perform'].includes(phaseRef.current))stop();};if(Platform.OS==='web')document.addEventListener('visibilitychange',hidden);return()=>{sub.remove();if(Platform.OS==='web')document.removeEventListener('visibilitychange',hidden);};},[]);

  function changePhase(p:Phase){phaseRef.current=p;setPhase(p);}
  function cancel(){setCurrentMeasure(-1);token.current++;timers.current.forEach(clearTimeout);timers.current=[];audio.cancel();origin.current=0;setHeldHands([]);}
  function stop(){cancel();changePhase('ready');setActive([]);setBeat(0);setMessage('Stopped. Try the same rhythm again.');}
  useEffect(()=>()=>{token.current++;timers.current.forEach(clearTimeout);},[]);
  const wait=(fn:()=>void,at:number,k:number)=>{timers.current.push(setTimeout(()=>{if(k===token.current)fn();},Math.max(0,at-performance.now())));};
  const update=(v:Partial<Config>)=>setDraft(d=>({...d,...v}));
  function applyTiming(p:Pick<Config,'latency'|'grading'>){cancel();setConfig(c=>({...c,...p}));setDraft(d=>({...d,...p}));persistTiming(p);setFeedback([]);setExtraTaps({});setDetails([]);setResult({});streakRef.current=0;setStreak(0);setPassed(false);setBeat(0);setMessage('Timing settings updated. Practice the same rhythm.');changePhase('ready');}
  const rhythm=(v:Partial<RhythmSettings>)=>setDraft(d=>({...d,rhythm:{...d.rhythm,...v}}));
  function chooseMeter(m:string){try{const meter=meterFrom(m);setMeterText(m);setGroupText('');setMixedText('');rhythm({meters:[meter]});setError('');}catch(e){setError(String(e));}}
  function parseMeters():Meter[]{
    if(mixedText.trim())return mixedText.split(',').map(x=>meterFrom(x.trim()));
    return [meterFrom(meterText.trim(),groupText)];
  }
  function newExercise(useDraft=false){
    try{
      const c=useDraft?(imported?draft:{...draft,rhythm:{...draft.rhythm,meters:parseMeters()}}):config;
      const next=imported?.exercise??generateExercise(c.rhythm);
      cancel();setConfig(c);setDraft(c);persistTiming(c);setExercise(next);streakRef.current=0;setStreak(0);setHeard(false);setActive([]);setResult({});setDetails([]);setFeedback([]);setExtraTaps({});setPassed(false);setBeat(0);setMessage('');setError('');setSettings(false);changePhase('ready');
    }catch(e){setError(e instanceof Error?e.message:String(e));}
  }
  function toggleTuplet(t:Tuplet){rhythm({tuplets:draft.rhythm.tuplets.some(x=>ratioId(x)===ratioId(t))?draft.rhythm.tuplets.filter(x=>ratioId(x)!==ratioId(t)):[...draft.rhythm.tuplets,t]});}
  function addCustom(){const a=Number(customCount),b=Number(customTime);if(!Number.isInteger(a)||!Number.isInteger(b)||a<2||a>16||b<1||b>16||a===b){setError('Use 2–16 notes in the time of 1–16 different notes.');return;}if(!draft.rhythm.tuplets.some(t=>t.count===a&&t.inTimeOf===b))toggleTuplet({count:a,inTimeOf:b});setError('');}
  function scrollToMeasure(i:number){
    setCurrentMeasure(i);
    if(!autoScroll)return;
    const layout=measureLayouts.current[i];if(!layout)return;
    const y=scoreY.current+layout.y,top=currentScroll.current,bottom=top+viewport.current;
    if(i===0||y<top+8||y+layout.height>bottom-10)practiceScroll.current?.scrollTo({y:Math.max(0,y-8),animated:i!==0});
  }
  function scheduleMeasureScroll(starts:number[],at:number,k:number){starts.forEach((ms,i)=>wait(()=>scrollToMeasure(i),at+ms,k));}
  function playDemo(k:number,at:number,hand:'both'|Hand,then?:()=>void){
    changePhase('listen');setMessage('Listen to the example');setBeat(0);
    const plan=timeline(exercise,config.bpm*config.speed,0);scheduleMeasureScroll(plan.measureStarts,at,k);setBeatCount(exercise.meters[0].groups.length);
    const sounds:AudioEvent[]=[...plan.attacks.filter(a=>hand==='both'||a.hand===hand).map(a=>({ms:a.ms,sound:a.hand})),...plan.beats.map(b=>({ms:b.ms,sound:(b.accent?'accent':'click') as 'accent'|'click'}))];
    audio.schedule(sounds,at);
    for(const b of plan.beats)wait(()=>{setBeat(b.number);setBeatCount(plan.beats.filter(x=>x.ms>=b.ms&&x.ms<(plan.beats.find(x=>x.ms>b.ms&&x.accent)?.ms??plan.duration)).length+b.number-1);},at+b.ms,k);
    const grouped=new Map<number,string[]>();for(const a of plan.attacks.filter(a=>hand==='both'||a.hand===hand))grouped.set(a.ms,[...(grouped.get(a.ms)??[]),a.id]);
    const onsets=[...grouped.entries()];onsets.forEach(([ms,ids],i)=>{wait(()=>setActive(config.visual?ids:[]),at+ms,k);wait(()=>setActive([]),at+ms+Math.min(175,(onsets[i+1]?.[0]??plan.duration)-ms)*.85,k);});
    wait(()=>{setCurrentMeasure(-1);setActive([]);setBeat(0);if(hand==='both'||hands.length===1)setHeard(true);if(then)then();else{changePhase('ready');setMessage('Ready to perform');}},at+plan.duration+80,k);
  }
  function perform(k:number,at:number){
    const plan=timeline(exercise,config.bpm,config.countIn);const begin=at+plan.countInDuration;scheduleMeasureScroll(plan.measureStarts,begin,k);
    setFeedback([]);setExtraTaps({});setResult({});setDetails([]);setBeatCount(exercise.meters[0].groups.length);origin.current=begin;end.current=plan.duration;tolerance.current=config.tolerance;taps.current={left:[],right:[]};
    changePhase(config.countIn?'count-in':'perform');setMessage(config.countIn?'Count in…':'Tap the rhythm');setBeat(0);
    const sounds:AudioEvent[]=plan.countIn.map(b=>({ms:b.ms,sound:b.accent?'accent':'click'}));
    if(config.metro)sounds.push(...plan.beats.map(b=>({ms:plan.countInDuration+b.ms,sound:(b.accent?'accent':'click') as 'accent'|'click'})));
    audio.schedule(sounds,at);
    for(const b of plan.countIn)wait(()=>setBeat(b.number),at+b.ms,k);
    wait(()=>{changePhase('perform');setMessage('Tap the rhythm');},begin,k);
    for(const b of plan.beats)wait(()=>{setBeat(b.number);setBeatCount(plan.beats.filter(x=>x.ms>=b.ms&&x.ms<(plan.beats.find(x=>x.ms>b.ms&&x.accent)?.ms??plan.duration)).length+b.number-1);},begin+b.ms,k);
    // Show settled note feedback during performance, using the same grading as the final result.
    for(const h of hands){const expected=plan.attacks.filter(a=>a.hand===h);expected.forEach((a,i)=>{const settle=Math.max(config.grading==='hold'?a.ms+a.durationMs+config.tolerance:a.ms+config.tolerance,i+1<expected.length?(a.ms+expected[i+1].ms)/2:a.ms+Math.max(config.tolerance,a.durationMs/2));wait(()=>{const g=evaluateHeld(expected,taps.current[h],config.tolerance,settle,config.grading);const mark=g.feedback.find(f=>f.id===a.id);if(mark)setFeedback(old=>[...old.filter(f=>f.id!==a.id),mark]);},begin+Math.min(settle,plan.duration+config.tolerance)+Math.max(0,config.latency),k);});}
    wait(()=>{
      const all:Partial<Record<Hand,Result>>={};
      const marks:Feedback[]=[],extras:Partial<Record<Hand,number[]>>={},analysis:TimingDetail[]=[];
      for(const h of hands){const g=evaluateHeld(plan.attacks.filter(a=>a.hand===h),taps.current[h],config.tolerance,plan.duration+config.tolerance,config.grading);all[h]=g.result;marks.push(...g.feedback);analysis.push(...g.details);extras[h]=g.extras.map(t=>t.start);}
      setFeedback(marks);setExtraTaps(extras);setDetails(analysis);
      const pass=hands.every(h=>{const r=all[h]!;return r.score>=config.accuracy&&(config.accuracy<100||(!r.missed&&!r.extra));});
      const next=nextStreak(streakRef.current,pass,config.goal);streakRef.current=next;
      setCurrentMeasure(-1);setStreak(next);setResult(all);setPassed(pass);setBeat(0);setActive([]);setHeldHands([]);origin.current=0;changePhase('result');setMessage(next>=config.goal?'Exercise mastered!':pass?'Correct — repeat the same exercise':'Try again — consecutive streak reset');
      const allResults=Object.values(all),extraCount=allResults.reduce((n,r)=>n+r.extra,0),correct=allResults.reduce((n,r)=>n+r.matched,0),errors=analysis.flatMap(d=>d.onsetError===null?[]:[d.onsetError]);
      recordAttempt({category:imported?'piece':'rhythm',piece:imported?.title,label:exercise.meters.map(m=>m.n+'/'+m.d).join(',')+' · '+config.bpm+' BPM · streak '+next+'/'+config.goal,accuracy:analysis.length+extraCount?Math.floor(100*correct/(analysis.length+extraCount)):100,mode:config.grading,bpm:config.bpm,timing:{perfect:analysis.filter(d=>d.timing==='perfect').length,onTime:analysis.filter(d=>d.timing==='on-time').length,earlyLate:analysis.filter(d=>d.timing==='early-late').length,missed:analysis.filter(d=>d.timing==='missed').length,extra:extraCount,holdErrors:analysis.filter(d=>d.holdCorrect===false).length,bias:errors.length?Math.round(errors.reduce((a,b)=>a+b,0)/errors.length):null}});
      onSave(`${imported?'Score rhythm':'Rhythm'} ${exercise.meters.map(m=>m.n+'/'+m.d).join(',')} · ${config.bpm} BPM · ${hands.map(h=>h+' '+all[h]!.score+'%').join(' · ')} · streak ${next}/${config.goal}`);
    },begin+plan.duration+config.tolerance+Math.max(0,config.latency)+40,k);
  }
  async function launch(demoOnly=false,hand:'both'|Hand='both'){
    if(!prefsReady||busy||(!demoOnly&&mastered))return;
    cancel();const k=token.current;changePhase('loading');setError('');
    try{await audio.prepare();if(k!==token.current)return;const at=performance.now()+250;
      if(demoOnly)playDemo(k,at,hand);
      else if(config.demo==='every'||(config.demo==='first'&&!heard))playDemo(k,at,'both',()=>perform(k,performance.now()+200));
      else perform(k,at);
    }catch(e){if(k===token.current){changePhase('ready');setError('Audio could not start. Try again.');}}
  }
  function tap(h:Hand){
    // Count presses immediately before the first beat, but never during demo.
    if(!origin.current||!['count-in','perform'].includes(phaseRef.current))return;
    const t=performance.now()-origin.current-config.latency;
    if(t>=-Math.max(200,tolerance.current)&&t<=end.current+tolerance.current){if(taps.current[h].some(x=>x.end===undefined))return;taps.current[h].push({start:t});setHeldHands(a=>a.includes(h)?a:[...a,h]);audio.schedule([{ms:0,sound:h}],performance.now());}
  }
  function release(h:Hand){setHeldHands(a=>a.filter(x=>x!==h));const t=taps.current[h][taps.current[h].length-1];if(origin.current&&t&&t.end===undefined)t.end=performance.now()-origin.current-config.latency;}
  useEffect(()=>{
    if(Platform.OS!=='web')return;
    const keyHand=(code:string):Hand|undefined=>code==='KeyS'&&hands.includes('left')?'left':code==='KeyJ'&&hands.includes('right')?'right':code==='Space'&&hands.length===1?hands[0]:undefined;
    const handler=(e:KeyboardEvent)=>{if(settings||!busy||/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName??''))return;const h=keyHand(e.code);if(h){e.preventDefault();if(!e.repeat)tap(h);}};
    const up=(e:KeyboardEvent)=>{const h=keyHand(e.code);if(h){if(busy)e.preventDefault();release(h);}};
    const blur=()=>{release('left');release('right');};
    globalThis.addEventListener?.('keydown',handler);globalThis.addEventListener?.('keyup',up);globalThis.addEventListener?.('blur',blur);return ()=>{globalThis.removeEventListener?.('keydown',handler);globalThis.removeEventListener?.('keyup',up);globalThis.removeEventListener?.('blur',blur);};
  },[settings,busy,config,exercise]);
  useEffect(()=>{if(phase!=='result'||!autoScroll)return;const t=setTimeout(()=>{if(reportY.current>0)practiceScroll.current?.scrollTo({y:Math.max(0,reportY.current-8),animated:true});},160);return()=>clearTimeout(t);},[phase,autoScroll]);
  const edit=()=>{stop();setDraft(config);setMeterText(config.rhythm.meters[0].n+'/'+config.rhythm.meters[0].d);setGroupText(config.rhythm.meters[0].groups.join('+'));setMixedText(config.rhythm.meters.length>1?config.rhythm.meters.map(m=>m.n+'/'+m.d).join(','):'');setSettings(true);setError('');};
  const increase=()=>{cancel();const c={...config,bpm:Math.min(220,config.bpm+5)};setConfig(c);setDraft(c);streakRef.current=0;setStreak(0);setHeard(false);setResult({});setDetails([]);setFeedback([]);setExtraTaps({});setMessage('Same exercise, faster tempo.');changePhase('ready');};
  if(calibrating)return <View style={s.safe}><ScrollView keyboardShouldPersistTaps="handled"><CalibrationScreen onCancel={()=>setCalibrating(false)} onApply={r=>{applyTiming({latency:r.offset,grading:draft.grading});setCalibrating(false);}}/></ScrollView></View>;
  return <View style={s.safe}>
    <View style={s.header}><Pressable onPress={()=>{cancel();onBack();}} accessibilityRole="button"><Text style={s.link}>‹ Back</Text></Pressable><Text style={s.headerTitle}>{imported?'Score rhythm':'Rhythm studio'}</Text>{!settings?<Pressable onPress={edit}><Text style={s.link}>Settings</Text></Pressable>:<View style={{width:62}}/>}</View>
    {settings?<ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.heading}>{imported?imported.title:'Build your exercise'}</Text>
      <Section title="Timing & calibration" initial>
        <Text style={s.label}>Grading mode</Text><View style={s.row}><Chip label="Tap · onset only" selected={draft.grading==='tap'} onPress={()=>update({grading:'tap'})}/><Chip label="Hold · onset + duration" selected={draft.grading==='hold'} onPress={()=>update({grading:'hold'})}/></View>
        <Text style={s.muted}>{draft.grading==='tap'?'Only the start of each note is graded.':'Press for the full written note length; ties extend the hold.'}</Text>
        <Chip label="Calibrate sound & input latency" disabled={!prefsReady} onPress={()=>{setCalibrating(true);}}/>
        <Stepper label="Manual latency offset" value={draft.latency} min={-300} max={300} step={5} suffix=" ms" onChange={latency=>update({latency})}/>
        <Text style={s.muted}>Positive offset subtracts delay from your observed taps. Use only after testing your device.</Text>
        <Chip label="Apply timing only · keep the same exercise" disabled={!prefsReady} onPress={()=>{applyTiming({latency:draft.latency,grading:draft.grading});setSettings(false);}}/>
      </Section>
      {imported?<Section title="Imported score" initial><Text style={s.muted}>{exercise.meters.length} measures · {hands.join(' + ')} · pitches ignored</Text><Stepper label="Tempo" value={draft.bpm} min={30} max={220} step={5} suffix=" BPM" onChange={bpm=>update({bpm})}/></Section>:<>
      <Section title="Meter & measures" initial>
        {[['Simple',SIMPLE],['Compound',COMPOUND],['Asymmetric / additive',ODD]].map(([name,arr])=><View key={String(name)} style={{gap:6}}><Text style={s.label}>{name}</Text><View style={s.row}>{(arr as string[]).map(m=><Chip key={m} label={m} selected={meterText===m&&!mixedText} onPress={()=>chooseMeter(m)}/>)}</View></View>)}
        <Text style={s.label}>Custom meter · beat grouping (optional)</Text><View style={s.row}><TextInput style={[s.input,{flex:1}]} value={meterText} onChangeText={setMeterText} placeholder="7/8"/><TextInput style={[s.input,{flex:2}]} value={groupText} onChangeText={setGroupText} placeholder="2+2+3"/></View>
        <Text style={s.label}>Mixed meter sequence (optional, repeated)</Text><TextInput style={s.input} value={mixedText} onChangeText={setMixedText} placeholder="3/4, 6/8, 5/8"/>
        <Stepper label="Measures" value={draft.rhythm.bars} min={1} max={16} onChange={bars=>rhythm({bars})}/>
        <Stepper label="Tempo" value={draft.bpm} min={30} max={220} step={5} suffix=" BPM" onChange={bpm=>update({bpm})}/>
        <Text style={s.muted}>Compound: dotted-beat BPM. Additive: denominator-note BPM, clicks follow the selected groups.</Text>
        <View style={s.row}>{(['right','left','both'] as HandMode[]).map(h=><Chip key={h} label={h==='both'?'Two hands':h==='right'?'Right hand':'Left hand'} selected={draft.rhythm.hands===h} onPress={()=>rhythm({hands:h})}/>)}</View>
      </Section>
      <Section title="Notes & corresponding rests" initial>
        {[0,1,2].map(dots=><View key={dots} style={{gap:7}}><Text style={s.label}>{['Basic values','Dotted values','Double-dotted values'][dots]}</Text><View style={s.row}>{DURATIONS.filter(d=>d.dots===dots).map(d=><Chip key={d.id} label={d.label} selected={draft.rhythm.values.includes(d.id)} onPress={()=>rhythm({values:toggle(draft.rhythm.values,d.id)})}><DurationIcon duration={d} color={draft.rhythm.values.includes(d.id)?'white':undefined}/></Chip>)}</View></View>)}
        <Text style={s.muted}>Each selection enables the note and matching rest. Set rests to None for notes only.</Text>
        <View style={s.row}>{[['None',0],['Low',.1],['Medium',.2],['High',.4]].map(([l,n])=><Chip key={l} label={String(l)} selected={draft.rhythm.restProbability===n} onPress={()=>rhythm({restProbability:Number(n)})}/>)}</View>
      </Section>
      <Section title="Tuplets & subdivisions">
        <Text style={s.label}>Choose ratios (written notes : normal notes)</Text><View style={s.row}>{[...TUPLETS,...draft.rhythm.tuplets.filter(t=>!TUPLETS.some(x=>ratioId(x)===ratioId(t)))].map(t=><Chip key={ratioId(t)} label={TUPLETS.some(x=>ratioId(x)===ratioId(t))?tupletNames[t.count]+' '+ratioId(t):'Custom '+ratioId(t)} selected={draft.rhythm.tuplets.some(x=>ratioId(x)===ratioId(t))} onPress={()=>toggleTuplet(t)}/>)}</View>
        <View style={s.row}><TextInput keyboardType="number-pad" style={[s.input,{width:65}]} value={customCount} onChangeText={setCustomCount}/><Text>:</Text><TextInput keyboardType="number-pad" style={[s.input,{width:65}]} value={customTime} onChangeText={setCustomTime}/><Chip label="Add custom" onPress={addCustom}/></View>
        <Text style={s.label}>Written tuplet note values</Text><View style={s.row}>{DURATIONS.filter(d=>d.dots===0).map(d=><Chip key={d.den} label={d.label} selected={draft.rhythm.tupletBases.includes(d.den)} onPress={()=>rhythm({tupletBases:toggle(draft.rhythm.tupletBases,d.den)})}/>)}</View>
        <Text style={s.label}>Tuplet frequency when feasible</Text><View style={s.row}>{[.15,.35,.65,.9].map(w=><Chip key={w} label={Math.round(w*100)+'% weight'} selected={draft.rhythm.tupletWeight===w} onPress={()=>rhythm({tupletWeight:w})}/>)}</View>
      </Section>
      <Section title="Advanced patterns">
        <Chip label="Syncopation · allow offbeat durations across beats" selected={draft.rhythm.syncopation} onPress={()=>rhythm({syncopation:!draft.rhythm.syncopation})}/>
        <Chip label="Ties · including across barlines" selected={draft.rhythm.ties} onPress={()=>rhythm({ties:!draft.rhythm.ties})}/>
        <Chip label="Dotted pairs & Scotch snaps · adds eighth + sixteenth patterns" selected={draft.rhythm.scotch} onPress={()=>rhythm({scotch:!draft.rhythm.scotch})}/>
        <Chip label="Mixed eighth & sixteenth patterns · adds these values" selected={draft.rhythm.mixed} onPress={()=>rhythm({mixed:!draft.rhythm.mixed})}/>
      </Section>
      </>}
      <Section title="Demonstration & mastery" initial>
        <Stepper label="Consecutive correct" value={draft.goal} min={1} max={20} onChange={goal=>update({goal})}/>
        <Stepper label="Minimum accuracy" value={draft.accuracy} min={70} max={100} step={5} suffix="%" onChange={accuracy=>update({accuracy})}/>
        <Stepper label="Timing tolerance" value={draft.tolerance} min={20} max={250} step={10} suffix=" ms" onChange={tolerance=>update({tolerance})}/>
        <Stepper label="Count-in measures" value={draft.countIn} min={0} max={4} onChange={countIn=>update({countIn})}/>
        <Text style={s.label}>Demonstration before attempt</Text><View style={s.row}>{(['first','every','never'] as const).map(d=><Chip key={d} label={d==='first'?'First attempt':d==='every'?'Every attempt':'On demand only'} selected={draft.demo===d} onPress={()=>update({demo:d})}/>)}</View>
        <View style={s.row}>{[.5,.75,1].map(speed=><Chip key={speed} label={speed+'× demo'} selected={draft.speed===speed} onPress={()=>update({speed})}/>)}</View>
        <Chip label="Metronome during performance" selected={draft.metro} onPress={()=>update({metro:!draft.metro})}/>
        <Chip label="Highlight notes during demonstration" selected={draft.visual} onPress={()=>update({visual:!draft.visual})}/>

      </Section>
      {!!error&&<Text style={s.error}>{error}</Text>}
      <Pressable style={s.primary} disabled={!prefsReady} onPress={()=>newExercise(true)}><Text style={s.primaryText}>{imported?'Apply & practice':'Generate & practice'}</Text></Pressable>
      <Chip label="Return to current exercise" onPress={()=>{setSettings(false);setError('');}}/>
    </ScrollView>:<>
      <ScrollView ref={practiceScroll} onLayout={e=>{viewport.current=e.nativeEvent.layout.height;}} onScroll={e=>{currentScroll.current=e.nativeEvent.contentOffset.y;}} scrollEventThrottle={16} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.between}><Text style={s.muted}>{config.bpm} BPM · {exercise.meters.length} measures</Text><Text style={s.muted}>{config.accuracy}% target</Text></View>
        <View style={s.status}><Text style={s.statusTitle}>{phase==='listen'?'LISTEN':phase==='count-in'?'COUNT IN':phase==='perform'?'PLAY':mastered?'MASTERED':phase==='loading'?'PREPARING':'READY'}</Text><View style={[s.row,{justifyContent:'center'}]}>{Array.from({length:beatCount},(_,i)=><View key={i} style={{borderRadius:22,minWidth:36,height:36,alignItems:'center',justifyContent:'center',backgroundColor:beat===i+1?'#176d60':'transparent'}}><Text style={{fontSize:20,fontWeight:'700',color:beat===i+1?'white':'#20352f'}}>{i+1}</Text></View>)}</View><Text style={s.muted}>{message||(config.grading==='hold'?'Listen, then press and hold each note.':'Listen, then tap each note on time.')}</Text></View>
        <View style={s.between}><Text style={s.label}>Consecutive correct</Text><Text style={s.number}>{streak}/{config.goal}</Text></View>
        <View style={{flexDirection:'row',gap:4}}>{Array.from({length:config.goal},(_,i)=><View key={i} style={{height:8,borderRadius:4,flex:1,backgroundColor:i<streak?'#176d60':'#dce5e6'}}/>)}</View>
        <View style={s.row}><Chip label="▶ Demo" onPress={()=>void launch(true)} disabled={busy}/>{hands.length===2&&<><Chip label="Listen LH" onPress={()=>void launch(true,'left')} disabled={busy}/><Chip label="Listen RH" onPress={()=>void launch(true,'right')} disabled={busy}/></>}</View>
        <View style={s.row}><Chip label={autoScroll?'Auto-scroll on':'Auto-scroll off'} selected={autoScroll} disabled={busy} onPress={()=>setAutoScroll(v=>!v)}/></View>
        <View onLayout={e=>{scoreY.current=e.nativeEvent.layout.y;}}><RhythmScore exercise={exercise} active={active} feedback={feedback} extraTaps={extraTaps} bpm={config.bpm} currentMeasure={currentMeasure} onMeasureLayout={(i,y,height)=>{measureLayouts.current[i]={y,height};}}/></View><Text style={s.muted}>{config.grading==='hold'?'✓ correct onset and hold':'✓ correct onset'} · × incorrect timing / extra tap · − missed note</Text>
        
        {Object.entries(result).length>0&&<View onLayout={e=>{reportY.current=e.nativeEvent.layout.y;}} style={{gap:8}}><Text style={[s.sectionTitle,{color:passed?'#176d60':'#a34c23'}]}>{passed?'Correct attempt':'Needs another attempt'}</Text><TimingReport result={result} details={details} mode={config.grading}/></View>}
        {!!error&&<Text style={s.error}>{error}</Text>}
        {mastered?<View style={{gap:10}}><Pressable style={s.primary} onPress={()=>newExercise()}><Text style={s.primaryText}>{imported?'Practice same score again':'Next exercise'}</Text></Pressable><Chip label="Same exercise · +5 BPM" disabled={config.bpm>=220} onPress={increase}/></View>:null}
        <Chip label={imported?"Reset score practice streak":"Generate a different exercise (reset streak)"} disabled={busy} onPress={()=>newExercise()}/>
      </ScrollView>
      {!mastered&&<View style={{backgroundColor:'white',paddingHorizontal:12,paddingTop:8,gap:4}}>{busy&&<Text style={[s.muted,{textAlign:'center'}]}>{phase==='count-in'?'Count in':phase==='listen'?'Demo':phase==='perform'?'Playing':'Preparing'}{currentMeasure>=0?' · Measure '+(exercise.measureLabels?.[currentMeasure]??currentMeasure+1):''}{beat?' · Beat '+beat:''}</Text>}<Pressable style={s.primary} onPress={busy?stop:()=>void launch()}><Text style={s.primaryText}>{busy?'Stop':phase==='result'?'Repeat same exercise':'Start practice'}</Text></Pressable></View>}
      <View style={s.pads}>{hands.map(h=>{
        const padStyle=[s.pad,heldHands.includes(h)&&{backgroundColor:'#258a81'},!['count-in','perform'].includes(phase)&&{opacity:.65}];
        const label=<><Text style={s.padText}>{hands.length===1?(config.grading==='hold'?'HOLD':'TAP'):h==='left'?'LEFT':'RIGHT'}</Text><Text style={s.padHint}>{Platform.OS==='web'?(hands.length===1?(h==='left'?'Space / S':'Space / J'):h==='left'?'S':'J'):config.grading==='hold'?'Hold for the written duration':'Tap on the note'}</Text></>;
        return Platform.OS==='web'?<Pressable key={h} accessibilityRole="button" accessibilityLabel={h+' hand rhythm tap'} onPressIn={()=>tap(h)} onPressOut={()=>release(h)} style={padStyle}>{label}</Pressable>:<View key={h} accessible accessibilityRole="button" accessibilityLabel={h+' hand rhythm tap'} onTouchStart={()=>tap(h)} onTouchEnd={()=>release(h)} onTouchCancel={()=>release(h)} style={padStyle}>{label}</View>;
      })}</View>
    </>}
  </View>;
}
const s=StyleSheet.create({
safe:{flex:1,backgroundColor:'#f3f5ef'},header:{flexDirection:'row',paddingHorizontal:18,paddingVertical:13,alignItems:'center',justifyContent:'space-between',backgroundColor:'#fff',borderBottomWidth:1,borderColor:'#dce3db'},link:{fontSize:15,color:'#176d60',fontWeight:'600'},headerTitle:{fontSize:18,fontWeight:'700',color:'#20352f'},
content:{padding:16,gap:14,width:'100%',maxWidth:830,alignSelf:'center'},heading:{fontSize:27,fontWeight:'700',color:'#20352f'},section:{padding:14,borderWidth:1,borderColor:'#dce3db',borderRadius:17,backgroundColor:'#fff',gap:8},sectionTitle:{fontSize:17,fontWeight:'700',color:'#20352f'},label:{fontSize:14,fontWeight:'600',color:'#334b42',flexShrink:1},body:{fontSize:15,color:'#334b42'},muted:{fontSize:13,color:'#63746d',lineHeight:19},row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:7},between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},chip:{borderWidth:1,borderColor:'#dce3db',backgroundColor:'#f4f6f1',borderRadius:9,paddingHorizontal:11,paddingVertical:9,alignItems:'center',justifyContent:'center',minHeight:44},chipText:{color:'#273e50',fontSize:13,fontWeight:'500',textAlign:'center'},selected:{backgroundColor:'#176d60',borderColor:'#176d60'},selectedText:{color:'#fff'},number:{fontSize:16,fontWeight:'700',color:'#20352f'},input:{padding:11,borderColor:'#cbd9ce',borderWidth:1,borderRadius:8,color:'#20352f',backgroundColor:'#fff',fontSize:15},error:{color:'#a33c28',fontSize:14},primary:{backgroundColor:'#176d60',borderRadius:12,padding:15,alignItems:'center'},primaryText:{color:'white',fontSize:16,fontWeight:'700'},status:{backgroundColor:'#e6eee6',borderRadius:16,padding:15,alignItems:'center',gap:4},statusTitle:{fontSize:19,fontWeight:'700',color:'#176d60',letterSpacing:1},beat:{fontSize:38,fontWeight:'700',color:'#20352f'},pads:{flexDirection:'row',gap:10,padding:12,backgroundColor:'#fff',borderTopWidth:1,borderColor:'#dce3db'},pad:{flex:1,minHeight:100,backgroundColor:'#173e36',borderRadius:17,alignItems:'center',justifyContent:'center',gap:4},padText:{color:'#fff',fontSize:22,fontWeight:'700'},padHint:{color:'#d4e7e8',fontSize:12}
});
