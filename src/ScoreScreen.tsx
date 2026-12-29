import {theme} from "./theme";
import {canUseLocalServer} from './practiceStore';
import {midiForLetter,parsePitchInput} from './pitchInput';
import {recordAttempt,usePracticeClock} from './practiceStore';
import {loadScoreLibrary,saveScoreLibrary,type SavedScore} from './scoreLibrary';
import React,{useState,useRef,useEffect} from 'react';
import {View,ScrollView,Text,Pressable,TextInput,StyleSheet,Platform} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {File as LocalFile} from 'expo-file-system';
import Svg,{Line,G} from 'react-native-svg';
import {Glyph} from './Notation';
import type {GlyphName} from './bravura';
import RhythmScreen from './RhythmScreen';
import {decodeScore,parseMusicXML,toRhythm,toPitchGroups,planPracticeSections,type PracticeSection,type ReviewMeasure,type ImportedScore,type PitchGroup,type Pitch,type Selection} from './scoreImport';
import type {Exercise,Hand,HandMode} from './rhythm';
function Chip({label,onPress,selected=false,disabled=false}:{label:string;onPress:()=>void;selected?:boolean;disabled?:boolean}){return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress} style={[s.chip,selected&&s.selected,disabled&&{opacity:.45}]}><Text style={[s.label,selected&&s.white]}>{label}</Text></Pressable>;}
const pitchNames=['C','C♯ / D♭','D','D♯ / E♭','E','F','F♯ / G♭','G','G♯ / A♭','A','A♯ / B♭','B'];
const displayPitch=(p:Pitch)=>p.step+({[-2]:'𝄫',[-1]:'♭',0:'',1:'♯',2:'𝄪'}[p.alter]??'')+p.octave;
const accidental=(a:number):GlyphName=>a===-2?'doubleFlat':a===-1?'flat':a===1?'sharp':a===2?'doubleSharp':'natural';
function PitchStaff({notes,hand}:{notes:Pitch[];hand:Hand}){
 const base=hand==='right'?4*7+2:2*7+4; // E4 on treble, G2 on bass
 const pos=(p:Pitch)=>p.octave*7+'CDEFGAB'.indexOf(p.step)-base;
 const sorted=[...notes].sort((a,b)=>pos(a)-pos(b));const low=Math.min(0,...sorted.map(pos)),high=Math.max(8,...sorted.map(pos));
 const bottom=22+high*7, height=bottom-low*7+24;
 const xs=sorted.map((p,i)=>158+(i&&pos(p)-pos(sorted[i-1])<=1?13*(i%2):0));
 return <Svg width="100%" height={Math.max(134,height)} viewBox={`0 0 290 ${height}`}>{[0,2,4,6,8].map(i=><Line key={i} x1={18} x2={272} y1={bottom-i*7} y2={bottom-i*7} stroke={theme.deep}/>)}<Glyph name={hand==='right'?'treble':'bass'} x={28} y={bottom-(hand==='right'?2:6)*7} scale={.056}/>{sorted.map((p,i)=>{const v=pos(p),y=bottom-v*7,x=xs[i];const ledgers:number[]=[];if(v<0)for(let l=-2;l>=v;l-=2)ledgers.push(l);if(v>8)for(let l=10;l<=v;l+=2)ledgers.push(l);return <G key={p.midi+'-'+i}>{ledgers.map(l=><Line key={l} x1={x-5} x2={x+21} y1={bottom-l*7} y2={bottom-l*7} stroke={theme.deep}/>)}{p.alter!==0&&<Glyph name={accidental(p.alter)} x={x-19-(i%2)*8} y={y} scale={.045}/>}<Glyph name="black" x={x} y={y} scale={.052}/></G>;})}</Svg>;
}
function PitchPractice({groups,title,onBack,onSave}:{groups:PitchGroup[];title:string;onBack:()=>void;onSave:(v:string)=>void}){
 const [index,setIndex]=useState(0),[selected,setSelected]=useState<Partial<Record<Hand,number[]>>>({}),[octaves,setOctaves]=useState<Record<Hand,number>>({left:3,right:4}),[checked,setChecked]=useState(false),[correct,setCorrect]=useState(0),[finished,setFinished]=useState(false);
 const touch=usePracticeClock('piece',title,!finished,90000);
 const [activeHand,setActiveHand]=useState<Hand>('right'),[keyAccidental,setKeyAccidental]=useState(0),[typed,setTyped]=useState<Partial<Record<Hand,string>>>({}),[inputError,setInputError]=useState('');
 const group=groups[index],hands=(['right','left'] as Hand[]).filter(h=>group.notes[h]?.length);
 const keyboardHand=hands.includes(activeHand)?activeHand:hands[0];
 const good=(h:Hand)=>{const a=[...(selected[h]??[])].sort((x,y)=>x-y),b=group.notes[h]!.map(p=>p.midi).sort((x,y)=>x-y);return a.length===b.length&&a.every((v,i)=>v===b[i]);};
 function check(){touch();if(checked)return;setChecked(true);if(hands.every(good))setCorrect(v=>v+1);}
 function next(){touch();if(index===groups.length-1){setFinished(true);recordAttempt({category:'piece',piece:title,label:correct+'/'+groups.length+' pitch groups',accuracy:Math.round(correct/groups.length*100),mode:'pitch'});onSave(`Score pitch · ${title} · ${correct}/${groups.length} groups`);}else{setIndex(v=>v+1);setChecked(false);setSelected({});setTyped({});setInputError('');}}
 function toggle(h:Hand,midi:number){touch();if(checked)return;setInputError('');setSelected(o=>{const a=o[h]??[];return {...o,[h]:a.includes(midi)?a.filter(x=>x!==midi):[...a,midi]};});}
 function typedPitches(h:Hand){try{const pitches=parsePitchInput(typed[h]??'',octaves[h]);setSelected(o=>({...o,[h]:pitches}));setInputError('');touch();}catch(e){setInputError(e instanceof Error?e.message:String(e));}}
 useEffect(()=>{if(Platform.OS!=='web'||finished)return;
  const key=(e:KeyboardEvent)=>{const target=e.target as HTMLElement|null;if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||target?.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(target?.tagName??''))return;
   if(e.key==='Enter'){if(target?.tagName==='BUTTON')return;e.preventDefault();if(checked)next();else check();return;}
   if(checked||!keyboardHand)return;
   if(e.key==='1'&&hands.includes('left')){setActiveHand('left');e.preventDefault();return;}if(e.key==='2'&&hands.includes('right')){setActiveHand('right');e.preventDefault();return;}
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){setOctaves(o=>({...o,[keyboardHand]:Math.max(-1,Math.min(9,o[keyboardHand]+(e.key==='ArrowUp'?1:-1)))}));e.preventDefault();return;}
   if(/^[a-g]$/i.test(e.key)){e.preventDefault();try{toggle(keyboardHand,midiForLetter(e.key,octaves[keyboardHand],keyAccidental));}catch(err){setInputError(String(err));}}
  };window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[finished,checked,keyboardHand,keyAccidental,octaves,selected,index,correct]);
 return <View style={s.safe}><View style={s.header}><Pressable onPress={onBack}><Text style={s.link}>‹ Score</Text></Pressable><Text style={s.heading}>Pitch practice</Text><View style={{width:48}}/></View><ScrollView contentContainerStyle={s.content}>
  <Text style={s.title}>{title}</Text>{finished?<><View style={s.card}><Text style={s.title}>{correct}/{groups.length}</Text><Text style={s.body}>Pitch groups correct. Timing was not graded.</Text></View><Chip label="Practice again" onPress={()=>{setIndex(0);setSelected({});setChecked(false);setCorrect(0);setFinished(false);setTyped({});setInputError('');}}/></>:<>
  <Text style={s.muted}>Measure {group.measure} · group {index+1}/{groups.length} · {correct} correct</Text>
  <Text style={s.body}>Select the pitch or all pitches in each displayed chord. Change octave as needed. No time limit.</Text>
  {Platform.OS==='web'&&<View style={s.card}><Text style={s.heading}>Computer keyboard</Text><Text style={s.muted}>A–G toggle pitches in the active hand's octave. 1 = left, 2 = right, ↑/↓ = octave, Enter = check / next. Choose accidentals below.</Text><View style={s.row}>{hands.map(h=><Chip key={h} label={h==='left'?'Left (1)':'Right (2)'} selected={keyboardHand===h} onPress={()=>setActiveHand(h)}/>)}</View><View style={s.row}>{[[-2,'𝄫'],[-1,'♭'],[0,'♮'],[1,'♯'],[2,'𝄪']].map(([a,label])=><Chip key={a} label={String(label)} selected={keyAccidental===a} onPress={()=>setKeyAccidental(Number(a))}/>)}</View></View>}
  {hands.map(h=><View key={h} style={s.card}><Text style={s.heading}>{h==='right'?'Right hand · treble':'Left hand · bass'}</Text><PitchStaff notes={group.notes[h]!} hand={h}/><View style={s.row}><Chip label="Octave −" onPress={()=>setOctaves(o=>({...o,[h]:Math.max(-1,o[h]-1)}))}/><Text style={s.heading}>Octave {octaves[h]}</Text><Chip label="Octave +" onPress={()=>setOctaves(o=>({...o,[h]:Math.min(9,o[h]+1)}))}/></View>
   <View style={s.keyboard}>
    <View style={{flexDirection:'row',height:99,gap:3}}>{[0,2,4,5,7,9,11].map(pc=>{const midi=(octaves[h]+1)*12+pc;return <Pressable key={pc} accessibilityRole="button" accessibilityLabel={pitchNames[pc]+' octave '+octaves[h]} disabled={checked||midi<0||midi>127} onPress={()=>toggle(h,midi)} style={[s.key,selected[h]?.includes(midi)&&s.selected]}><Text style={{fontSize:12,fontWeight:'700',color:selected[h]?.includes(midi)?'white':theme.keyboardInk}}>{pitchNames[pc]}</Text></Pressable>;})}</View>
    {[[1,1],[3,2],[6,4],[8,5],[10,6]].map(([pc,edge])=>{const midi=(octaves[h]+1)*12+pc;return <Pressable key={pc} accessibilityRole="button" accessibilityLabel={pitchNames[pc]+' octave '+octaves[h]} disabled={checked||midi<0||midi>127} onPress={()=>toggle(h,midi)} style={[s.blackKey,{left:`${edge/7*100-4.8}%`},selected[h]?.includes(midi)&&s.selected]}><Text style={{color:'white',fontSize:10,fontWeight:'700'}}>{pitchNames[pc].split(' / ')[0]}</Text></Pressable>;})}
   </View>
   <View style={s.row}><TextInput style={[s.input,{flex:1}]} accessibilityLabel={h+' hand typed pitches'} value={typed[h]??''} onChangeText={v=>setTyped(o=>({...o,[h]:v}))} placeholder="e.g. C#4 E4 G4" autoCapitalize="none" autoCorrect={false} editable={!checked} onSubmitEditing={()=>typedPitches(h)}/><Chip label="Use typed pitches" disabled={checked} onPress={()=>typedPitches(h)}/></View>
   <Text style={s.muted}>Selected: {(selected[h]??[]).map(m=>pitchNames[m%12].split(' / ')[0]+(Math.floor(m/12)-1)).join(', ')||'–'}</Text><Chip label="Clear selected pitches" disabled={checked} onPress={()=>{setSelected(o=>({...o,[h]:[]}));setTyped(o=>({...o,[h]:''}));}}/>
   {checked&&<Text style={{fontWeight:'700',color:good(h)?theme.accent:theme.error}}>{good(h)?'✓ Correct':'× Correct pitches: '+group.notes[h]!.map(displayPitch).join(', ')}</Text>}
  </View>)}
  {!!inputError&&<Text style={{color:theme.error}}>{inputError}</Text>}
  <Pressable style={s.primary} onPress={checked?next:check}><Text style={s.primaryText}>{checked?index===groups.length-1?'Finish':'Next pitch group':'Check pitches'}</Text></Pressable>
 </>}
 </ScrollView></View>;
}
type Practice={kind:'rhythm';exercise:Exercise}|{kind:'pitch';groups:PitchGroup[]};
export default function ScoreScreen({onBack,onSave}:{onBack:()=>void;onSave:(v:string)=>void}){
 const [score,setScore]=useState<ImportedScore|null>(null),[fileName,setFileName]=useState(''),[partIndex,setPartIndex]=useState(0),[start,setStart]=useState('1'),[end,setEnd]=useState('8'),[mode,setMode]=useState<'rhythm'|'pitch'>('rhythm'),[hands,setHands]=useState<HandMode>('right'),[rightStaff,setRightStaff]=useState(1),[leftStaff,setLeftStaff]=useState(2),[voiceMode,setVoiceMode]=useState<'strict'|'independent'|'simplify'>('strict'),[practice,setPractice]=useState<Practice|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 const alive=useRef(true);useEffect(()=>{alive.current=true;return ()=>{alive.current=false;};},[]);
 const [library,setLibrary]=useState<SavedScore[]>([]),[status,setStatus]=useState(''),[notice,setNotice]=useState(''),[sectionPlan,setSectionPlan]=useState<{sections:PracticeSection[];excluded:ReviewMeasure[]}|null>(null);
 const api='http://127.0.0.1:8787';
 useEffect(()=>{loadScoreLibrary().then(v=>{if(alive.current)setLibrary(v);}).catch(e=>{if(alive.current)setNotice('Could not load saved scores: '+String(e));});},[]);
 async function saveLibrary(items:SavedScore[]){await saveScoreLibrary(items);if(alive.current)setLibrary(items);}
 function openScore(xml:string,name:string){const sc=parseMusicXML(xml);setScore(sc);setFileName(name);setSectionPlan(null);const preferred=sc.parts.findIndex(p=>p.staffs.length>=2&&p.measures.some(m=>m.notes.some(n=>n.pitch)));selectPart(preferred>=0?preferred:Math.max(0,sc.parts.findIndex(p=>p.measures.some(m=>m.notes.some(n=>n.pitch)))),sc);return sc;}
 async function convertPdf(f:DocumentPicker.DocumentPickerAsset){if(!canUseLocalServer())throw Error('Convert PDFs on your Mac first, then import the exported MusicXML here.');const form=new FormData();form.append('file',f.file??await (await fetch(f.uri)).blob(),f.name);const response=await fetch(api+'/scores',{method:'POST',body:form});if(!response.ok)throw Error('PDF upload failed');const {id}=await response.json();for(let i=0;i<330&&alive.current;i++){await new Promise(r=>setTimeout(r,2000));const response=await fetch(api+'/scores/'+id);if(!response.ok)throw Error('Conversion status unavailable');const job=await response.json();setStatus(job.status);if(job.status==='failed')throw Error(job.error||'Conversion failed');if(job.status==='ready'){const r=await fetch(api+'/scores/'+id+'/xml');if(!r.ok)throw Error('Download failed');return decodeScore(new Uint8Array(await r.arrayBuffer()),job.xml_name);}}throw Error('Conversion timed out; check server library.');}
 const part=score?.parts[partIndex];
 function selectPart(i:number,sc:ImportedScore){const p=sc.parts[i];setPartIndex(i);setSectionPlan(null);setStart('1');setEnd(String(Math.min(8,p.measures.length)));setRightStaff(p.staffs[0]??1);setLeftStaff(p.staffs[1]??p.staffs[0]??1);setHands(p.staffs.length>1?'both':'right');}
 async function pick(){
  setError('');setNotice('');setLoading(true);
  try{const r=await DocumentPicker.getDocumentAsync({type:'*/*',copyToCacheDirectory:true,multiple:false});if(r.canceled||!alive.current)return;const f=r.assets[0];if((f.size??0)>12*1024*1024)throw Error('Choose a score smaller than 12 MB.');
   if(/\.(png|jpe?g|heic)$/i.test(f.name))throw Error('PDF and photo import require optical music recognition. For now, export as .musicxml, .xml or .mxl and select that file.');
   let xml:string;
   if(/\.pdf$/i.test(f.name))xml=await convertPdf(f);else{const data=Platform.OS==='web'?(f.file?await f.file.arrayBuffer():await (await fetch(f.uri)).arrayBuffer()):await new LocalFile(f.uri).arrayBuffer();xml=decodeScore(new Uint8Array(data),f.name);}
   if(!alive.current)return;openScore(xml,f.name);setNotice('Score opened successfully. Choose a section to practice.');
   try{const existing=await loadScoreLibrary();await saveLibrary([...existing.filter(x=>x.name!==f.name),{name:f.name,xml}]);}catch(e){setNotice('Score opened, but could not be saved for later: '+String(e)+'. You can practice this session; keep your original file.');}
  }catch(e){if(alive.current)setError(e instanceof Error?e.message:String(e));}finally{if(alive.current)setLoading(false);setStatus('');}
 }
 function selection(a=Number(start),b=Number(end)):Selection{return {start:a,end:b,hands,rightStaff,leftStaff,simplifyOverlaps:voiceMode==='simplify',independentVoices:voiceMode==='independent'};}
 function findSections(a=Number(start),b=Number(end)){if(!part)return;try{const plan=planPracticeSections(part,selection(a,b),mode,16);setSectionPlan(plan);setError('');setNotice(plan.sections.length+' playable section(s) · '+plan.excluded.length+' measure(s) need review or contain no playable attacks. Select a section below.');}catch(e){setError(e instanceof Error?e.message:String(e));setSectionPlan(null);}}
 function begin(a=Number(start),b=Number(end),fromPlan=false){if(!part)return;if(b-a>=32&&!fromPlan){findSections(a,b);return;}try{const selected=selection(a,b);setPractice(mode==='rhythm'?{kind:'rhythm',exercise:toRhythm(part,selected)}:{kind:'pitch',groups:toPitchGroups(part,selected)});setError('');}catch(e){setError(e instanceof Error?e.message:String(e));setNotice('The score is still open. Try a smaller section, choose Independent voices or simplified overlaps, switch to pitch-only, or find playable sections.');}}
 useEffect(()=>{setSectionPlan(null);},[partIndex,start,end,mode,hands,rightStaff,leftStaff,voiceMode]);
 const title=score?.title&&score.title!=='Imported score'?score.title:fileName;
 if(practice?.kind==='rhythm')return <RhythmScreen onBack={()=>setPractice(null)} onSave={onSave} imported={{exercise:practice.exercise,title}}/>;
 if(practice?.kind==='pitch')return <PitchPractice groups={practice.groups} title={title} onBack={()=>setPractice(null)} onSave={onSave}/>;
 return <View style={s.safe}><View style={s.header}><Pressable onPress={onBack}><Text style={s.link}>‹ Back</Text></Pressable><Text style={s.heading}>My sheet music</Text><View style={{width:55}}/></View><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <Text style={s.title}>Practice your own score</Text><Text style={s.muted}>Invalid measures are flagged for review without closing the score.</Text><Text style={s.body}>{canUseLocalServer()?'Import MusicXML or convert a PDF using your local Mac server.':'Import MusicXML. Convert PDFs on your Mac first.'} Saved scores are available offline.</Text>
  <Pressable disabled={loading} onPress={()=>void pick()} style={[s.primary,loading&&{opacity:.6}]}><Text style={s.primaryText}>{loading?(status||'Reading score…'):score?'Choose another score':canUseLocalServer()?'Choose PDF or MusicXML score':'Choose MusicXML score'}</Text></Pressable>
  <Text style={s.muted}>{canUseLocalServer()?'.pdf · ':''}.musicxml · .xml · .mxl. Review recognition before practicing.</Text>
  <Text style={s.heading}>Saved scores</Text>{library.map((item,i)=><View key={item.name+'-'+i} style={s.card}><Text style={s.label}>{item.name}</Text><View style={s.row}><Chip label="Open" disabled={loading} onPress={()=>{try{openScore(item.xml,item.name);setError('');setNotice('Saved score opened successfully.');}catch(e){setError(String(e));}}}/><Chip label="Delete local copy" disabled={loading} onPress={()=>void saveLibrary(library.filter((_,j)=>j!==i)).catch(e=>setError(String(e)))}/></View></View>)}
  {score&&part&&<>
   <View style={s.card}><Text style={s.heading}>{score.title}</Text><Text style={s.muted}>{fileName} · {part.measures.length} measures</Text>{score.warnings.map(w=><Text key={w} style={s.muted}>{w}</Text>)}</View>
   <Text style={s.heading}>Part</Text><View style={s.row}>{score.parts.map((p,i)=><Chip key={p.id} label={p.name} selected={i===partIndex} onPress={()=>selectPart(i,score)}/>)}</View>
   <Text style={s.heading}>Measure range</Text><View style={s.row}><TextInput style={s.input} keyboardType="number-pad" value={start} onChangeText={setStart}/><Text>to</Text><TextInput style={s.input} keyboardType="number-pad" value={end} onChangeText={setEnd}/><Text style={s.muted}>of {part.measures.length}</Text></View>
   <Text style={s.muted}>Practice up to 32 measures directly, or choose a longer range to split into 16-measure sections. Range uses positions in the imported file. Printed measure labels: {part.measures[Number(start)-1]?.number??'–'} to {part.measures[Number(end)-1]?.number??'–'}.</Text>
   {part.measures.some(m=>m.issue)&&<Text style={{color:theme.error}}>Review / skip printed measures: {part.measures.filter(m=>m.issue).map(m=>m.number+' (position '+(part.measures.indexOf(m)+1)+')').join(', ')}</Text>}
   <Text style={s.heading}>Practice mode</Text><View style={s.row}><Chip label="Rhythm only" selected={mode==='rhythm'} onPress={()=>setMode('rhythm')}/><Chip label="Pitch only" selected={mode==='pitch'} onPress={()=>setMode('pitch')}/></View>
   <Text style={s.muted}>{mode==='rhythm'?'Pitch is removed; tap or hold original rhythm with the metronome.':'Rhythm is ignored; select the written pitches using the on-screen chromatic keyboard.'}</Text>
   {mode==='rhythm'&&<View style={s.card}><Text style={s.heading}>Voice handling</Text><View style={s.row}><Chip label="One voice per hand" selected={voiceMode==='strict'} onPress={()=>setVoiceMode('strict')}/><Chip label="Independent voices" selected={voiceMode==='independent'} onPress={()=>setVoiceMode('independent')}/><Chip label="Simplify overlaps" selected={voiceMode==='simplify'} onPress={()=>setVoiceMode('simplify')}/></View><Text style={s.muted}>{voiceMode==='independent'?'Preserve overlapping note lengths with up to two lanes per hand. Left: S / D · Right: J / K. A second pad appears when needed.':voiceMode==='simplify'?'One pad per hand; simultaneous notes become one attack and overlapping holds end at the next attack. This changes some note lengths.':'Preserve the original rhythm if it fits one pad per hand. Choose Independent voices for overlapping voices or unequal chord lengths.'}</Text></View>}
   <Text style={s.heading}>Hands</Text><View style={s.row}>{(['right','left','both'] as HandMode[]).map(h=><Chip key={h} label={h==='both'?'Both hands':h==='left'?'Left hand':'Right hand'} selected={hands===h} disabled={h==='both'&&part.staffs.length<2} onPress={()=>setHands(h)}/>)}</View>
   {hands!=='left'&&<><Text style={s.label}>Right-hand staff</Text><View style={s.row}>{part.staffs.map(n=><Chip key={n} label={'Staff '+n} selected={rightStaff===n} onPress={()=>setRightStaff(n)}/>)}</View></>}
   {hands!=='right'&&<><Text style={s.label}>Left-hand staff</Text><View style={s.row}>{part.staffs.map(n=><Chip key={n} label={'Staff '+n} selected={leftStaff===n} onPress={()=>setLeftStaff(n)}/>)}</View></>}
   <Pressable style={s.primary} onPress={()=>begin()}><Text style={s.primaryText}>Start {mode} practice</Text></Pressable>
   <View style={s.row}><Chip label="Find playable sections in range" onPress={()=>findSections()}/><Chip label="Find playable sections in whole part" onPress={()=>findSections(1,part.measures.length)}/></View>
   {sectionPlan&&<View style={s.card}><Text style={s.heading}>Playable sections</Text><Text style={s.muted}>Choose a continuous section. Unusable measures are listed separately, never silently removed from the score. Each section uses the selected hands and practice mode.</Text>{sectionPlan.sections.length===0&&<Text style={{color:theme.error}}>No playable sections with the current mode. Try pitch-only or change hands / choose Independent voices or overlap simplification.</Text>}{sectionPlan.sections.map(section=><View key={section.start} style={s.row}><Text style={[s.body,{flex:1}]}>Printed {section.firstLabel}–{section.lastLabel} · positions {section.start}–{section.end}</Text><Chip label="Practice" onPress={()=>begin(section.start,section.end,true)}/></View>)}{sectionPlan.excluded.length>0&&<><Text style={s.heading}>Excluded / review ({sectionPlan.excluded.length})</Text>{sectionPlan.excluded.map(m=><Text key={m.position} style={s.muted}>Measure {m.label} (position {m.position}): {m.reason}</Text>)}</>}</View>}

  </>}
  {!!notice&&<View style={s.card}><Text style={s.body}>{notice}</Text></View>}
  {!!error&&<View style={s.card}><Text style={{color:theme.error,fontSize:15}}>{error}</Text></View>}
 </ScrollView></View>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:theme.bg},header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:16,borderBottomWidth:1,borderColor:theme.line,backgroundColor:theme.white},link:{color:theme.accent,fontWeight:'600'},heading:{fontSize:17,fontWeight:'700',color:theme.ink},title:{fontSize:26,fontWeight:'700',color:theme.ink},content:{padding:16,gap:14,maxWidth:830,width:'100%',alignSelf:'center'},row:{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'},body:{fontSize:15,color:theme.body,lineHeight:21},muted:{fontSize:13,color:theme.muted,lineHeight:19},card:{padding:14,backgroundColor:theme.white,borderRadius:17,borderWidth:1,borderColor:theme.line,gap:10},chip:{minHeight:44,padding:11,borderRadius:9,backgroundColor:theme.white,borderWidth:1,borderColor:theme.line,alignItems:'center',justifyContent:'center'},label:{fontWeight:'600',fontSize:13,color:theme.deep},white:{color:'white'},selected:{backgroundColor:theme.solid,borderColor:theme.solid},input:{minWidth:70,backgroundColor:theme.white,padding:11,borderRadius:8,borderWidth:1,borderColor:theme.inputLine,color:theme.ink},primary:{padding:15,backgroundColor:theme.solid,borderRadius:12,alignItems:'center'},primaryText:{fontSize:16,fontWeight:'700',color:'white'},keyboard:{position:'relative',height:99},key:{flex:1,backgroundColor:'#f6f8f8',borderWidth:1,borderColor:theme.inputLine,borderRadius:6,alignItems:'center',justifyContent:'flex-end',paddingBottom:7},blackKey:{position:'absolute',top:0,width:'9.6%',height:58,backgroundColor:theme.pad,borderRadius:5,borderWidth:1,borderColor:theme.deep,alignItems:'center',justifyContent:'flex-end',paddingBottom:6}});
