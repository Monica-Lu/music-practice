import React,{useEffect,useRef,useState} from 'react';
import {View,Text,Pressable,StyleSheet} from 'react-native';
import {theme} from './theme';
import {DEFAULT_AUDIO,effectiveAudio,SOUND_OPTIONS,SOUND_ROLES,type Sound,type AudioPreferences} from './soundModel';
import {getTheme,type ThemeId} from './themeModel';
import {useAudioPreferences} from './audioPreferences';
import {useRhythmAudio} from './useRhythmAudio';
const ROLE_LABEL:Record<Sound,string>={click:'Metronome beat / subdivision',accent:'Metronome accent',left:'Left hand / poly line',right:'Right hand / poly line'};
function Button({label,onPress,selected=false,disabled=false,accessibilityLabel}:{label:string;onPress:()=>void;selected?:boolean;disabled?:boolean;accessibilityLabel?:string}){
 return <Pressable disabled={disabled} accessibilityRole="button" accessibilityLabel={accessibilityLabel??label} accessibilityState={{disabled,selected}} onPress={onPress} style={[s.button,selected&&s.selected,disabled&&{opacity:.45}]}><Text style={[s.label,selected&&{color:'white'}]}>{label}</Text></Pressable>;
}
export default function SoundSettings({themeId}:{themeId:ThemeId}){
 const {prefs,ready,error,update}=useAudioPreferences(),previewAudio=useRhythmAudio(),[expanded,setExpanded]=useState<Sound|null>(null),[previewError,setPreviewError]=useState('');
 const effective=effectiveAudio(prefs,themeId);
 const run=useRef(0);useEffect(()=>()=>{run.current++;},[]);
 function change(fn:(p:AudioPreferences)=>AudioPreferences){run.current++;previewAudio.cancel();setPreviewError('');update(fn);}
 async function preview(role:Sound){
  if(!ready)return;previewAudio.cancel();const k=++run.current;setPreviewError('');
  try{await previewAudio.prepare();if(k!==run.current)return;const hand=role==='left'||role==='right';previewAudio.schedule([{ms:0,sound:role},{ms:350,sound:role,voice:hand?2:1},{ms:700,sound:role}],performance.now()+120);}catch{if(k===run.current)setPreviewError('Audio preview could not start. Try again.');}
 }
 return <View style={s.root}>
  <Text style={s.muted}>Shared by the metronome, Rhythm Studio, and imported score rhythm. Pick a sound and preview it. Each hand keeps its own pitch variants for independent voices.</Text>
  <View style={s.options}><Button label="Manual sounds" selected={!prefs.followTheme} disabled={!ready} onPress={()=>change(p=>({...p,followTheme:false}))}/><Button label="Match theme sounds" selected={prefs.followTheme} disabled={!ready} onPress={()=>{setExpanded(null);change(p=>({...p,followTheme:true}));}}/></View>
  {prefs.followTheme&&<Text style={s.muted}>Using the {getTheme(themeId).name} sound mix. Manual choices are kept for later.</Text>}
  {!ready&&<Text style={s.muted}>Loading saved sounds…</Text>}
  {SOUND_ROLES.map(role=>{
   const item=SOUND_OPTIONS.find(o=>o.id===effective.sounds[role])!;
   const muted=role==='click'||role==='accent'?prefs.metronomeVolume===0:prefs.rhythmVolume===0;
   return <View key={role} style={s.role}>
    <View style={s.row}><Pressable disabled={!ready||prefs.followTheme} accessibilityRole="button" accessibilityState={{expanded:expanded===role,disabled:prefs.followTheme}} onPress={()=>setExpanded(v=>v===role?null:role)} style={{flex:1,minWidth:120,gap:3,paddingVertical:6}}><Text style={s.roleLabel}>{ROLE_LABEL[role]}</Text><Text style={s.choice}>{item.label} {prefs.followTheme?'':expanded===role?'▴':'▾'}</Text><Text style={s.muted}>{item.description}</Text></Pressable><Button label="▶ Preview" accessibilityLabel={'Preview '+ROLE_LABEL[role]} disabled={!ready||muted} onPress={()=>void preview(role)}/></View>
    {!prefs.followTheme&&expanded===role&&<View style={s.options}>{SOUND_OPTIONS.map(opt=><Button key={opt.id} selected={opt.id===prefs.sounds[role]} label={opt.label} disabled={!ready} onPress={()=>{change(p=>({...p,sounds:{...p.sounds,[role]:opt.id}}));setExpanded(null);}}/>)}</View>}
   </View>;
  })}
  {(['metronomeVolume','rhythmVolume'] as const).map(key=><View key={key} style={s.row}><Text style={s.roleLabel}>{key==='metronomeVolume'?'Metronome volume':'Rhythm / poly volume'}</Text><View style={s.controls}><Button label="−" accessibilityLabel={'Decrease '+key} disabled={!ready||prefs[key]===0} onPress={()=>change(p=>({...p,[key]:Math.max(0,p[key]-5)}))}/><Text style={s.value}>{prefs[key]===0?'Muted':prefs[key]+'%'}</Text><Button label="+" accessibilityLabel={'Increase '+key} disabled={!ready||prefs[key]===100} onPress={()=>change(p=>({...p,[key]:Math.min(100,p[key]+5)}))}/></View></View>)}
  <Button label="Reset to original sounds & volume" disabled={!ready} onPress={()=>change(()=>DEFAULT_AUDIO)}/>
  <Text style={s.muted}>Sounds and volume are saved on this device. Percussion has a natural short decay; Original tones sustain in hold-mode demos. Calibration uses the selected beat/accent sounds at a fixed audible calibration volume.</Text>
  {!!(previewError||error)&&<Text style={{color:theme.error}}>{previewError||error}</Text>}
 </View>;
}
const s=StyleSheet.create({root:{gap:10},role:{padding:10,borderWidth:1,borderColor:theme.line,borderRadius:12,backgroundColor:theme.surface,gap:8},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'},roleLabel:{fontSize:14,color:theme.ink,fontWeight:'600',flexShrink:1},choice:{fontSize:16,fontWeight:'700',color:theme.accent},muted:{color:theme.muted,fontSize:12,lineHeight:18},options:{flexDirection:'row',flexWrap:'wrap',gap:6},controls:{flexDirection:'row',alignItems:'center',gap:6},button:{minHeight:44,paddingHorizontal:10,paddingVertical:8,justifyContent:'center',alignItems:'center',backgroundColor:theme.white,borderWidth:1,borderColor:theme.line,borderRadius:9},label:{fontWeight:'600',fontSize:13,color:theme.ink,textAlign:'center'},selected:{backgroundColor:theme.solid,borderColor:theme.solid},value:{fontSize:14,color:theme.ink,fontWeight:'700',minWidth:52,textAlign:'center'}});
