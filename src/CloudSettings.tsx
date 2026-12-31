import React,{useState} from 'react';
import {View,Text,TextInput,Pressable,StyleSheet,Platform} from 'react-native';
import {theme} from './theme';
import {useCloud,configureCloud,clearCloudConfig,loginCloud,logoutCloud,syncCloud} from './firebaseCloud';
import {exportPractice} from './practiceStore';
export default function CloudSettings(){
 const cloud=useCloud(),[raw,setRaw]=useState(''),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
 const task=async(fn:()=>Promise<unknown>|unknown)=>{setBusy(true);setMsg('');try{await fn();}catch(e){setMsg(String((e as Error).message??e));}finally{setBusy(false);}};
 const button=(label:string,fn:()=>Promise<unknown>|unknown)=> <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void task(fn)} style={s.btn}><Text style={s.label}>{label}</Text></Pressable>;
 if(Platform.OS!=='web')return null;
 return <View style={s.card}><Text style={s.heading}>Cloud account · Firebase</Text><Text style={s.body}>{cloud.email||'No account · local practice'} </Text><Text style={s.muted}>{cloud.status}{cloud.last?' · '+new Date(cloud.last).toLocaleTimeString():''}</Text>
 {!cloud.configured&&<><Text style={s.muted}>Paste the public Firebase web app configuration as JSON. See V12-SETUP.md. Never paste a service account or private key.</Text><TextInput multiline value={raw} onChangeText={setRaw} style={s.input} placeholder='{"apiKey":"…","authDomain":"…firebaseapp.com","projectId":"…","appId":"…"}'/>{button('Save Firebase configuration',()=>configureCloud(raw))}</>}
 {cloud.configured&&!cloud.uid&&<><Text style={s.muted}>Your existing V11 data stays in the guest profile. Export a backup before signing in, then import it in your new account. Local recordings remain in the guest profile; export them or upload them first.</Text>{button('Export local backup',exportPractice)}{button('Sign in with Google',loginCloud)}{button('Remove local configuration',clearCloudConfig)}</>}
 {!!cloud.uid&&<><Text style={s.muted}>Practice data, routines, and completed results sync privately to your account. Files are separate in Google Drive. Sign-out leaves this account’s offline data on this device but hides it from other profiles.</Text>{button('Sync now',()=>syncCloud(true))}{button('Sign out',logoutCloud)}</>}{!!msg&&<Text style={s.body}>{msg}</Text>}</View>;
}
const s=StyleSheet.create({card:{borderWidth:1,borderColor:theme.line,backgroundColor:theme.white,borderRadius:16,padding:14,gap:10},heading:{fontSize:18,fontWeight:'700',color:theme.ink},body:{color:theme.ink,fontSize:14},muted:{color:theme.muted,fontSize:13,lineHeight:19},input:{borderWidth:1,borderColor:theme.inputLine,borderRadius:8,padding:10,minHeight:90,color:theme.ink},btn:{padding:12,borderRadius:9,backgroundColor:theme.soft},label:{fontWeight:'600',color:theme.ink}});
