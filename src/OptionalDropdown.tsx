import {theme} from "./theme";
import React,{useState} from 'react';
import {View,Text,TextInput,Pressable,StyleSheet} from 'react-native';
import {searchKey} from './practiceModel';
export default function OptionalDropdown({label,value,choices,onChange}:{label:string;value:string;choices:string[];onChange:(value:string)=>void}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const matches=choices.filter(x=>searchKey(x).includes(searchKey(query))).slice(0,30);
 return <View style={s.root}><Text style={s.label}>{label} (optional)</Text>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} style={s.button} onPress={()=>{setQuery('');setOpen(v=>!v);}}><Text style={[s.value,!value&&{color:theme.muted}]}>{value||'Not specified'}</Text><Text style={s.label}>{open?'▴':'▾'}</Text></Pressable>
  {open&&<View style={s.menu}><TextInput accessibilityLabel={'Search or add '+label} placeholder={'Find or add '+label.toLowerCase()} value={query} onChangeText={setQuery} onSubmitEditing={()=>{if(query.trim()){onChange(query.trim());setOpen(false);}}} style={s.input}/>
   <Pressable style={s.option} onPress={()=>{onChange('');setOpen(false);}}><Text style={s.muted}>None / general</Text></Pressable>
   {query.trim()&&!choices.some(x=>searchKey(x)===searchKey(query.trim()))&&<Pressable style={s.option} onPress={()=>{onChange(query.trim());setOpen(false);}}><Text style={[s.label,{color:theme.accent}]}>＋ Add “{query.trim()}”</Text></Pressable>}
   {matches.map(x=><Pressable key={x} onPress={()=>{onChange(x);setOpen(false);}} style={s.option}><Text style={s.value}>{x}</Text></Pressable>)}
   {choices.length>30&&<Text style={s.muted}>Type to find more choices.</Text>}
  </View>}
 </View>;
}
const s=StyleSheet.create({root:{gap:5},label:{fontSize:13,fontWeight:'600',color:theme.deep},button:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,padding:11,borderWidth:1,borderColor:theme.inputLine,borderRadius:9,backgroundColor:theme.white},value:{fontSize:14,color:theme.ink,flexShrink:1},menu:{backgroundColor:theme.surface,borderWidth:1,borderColor:theme.line,borderRadius:9,padding:6,gap:3},input:{padding:9,borderWidth:1,borderColor:theme.inputLine,borderRadius:8,backgroundColor:theme.white,color:theme.ink},option:{padding:10,borderBottomWidth:1,borderColor:theme.line},muted:{fontSize:12,color:theme.muted}});
