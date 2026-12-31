import {savePreference} from './practiceStore';
import {useEffect,useSyncExternalStore} from 'react';
import Storage from './scopedStorage';
import {DEFAULT_AUDIO,normalizeAudio,effectiveAudio,type AudioPreferences} from './soundModel';
import {getCurrentAppearance} from './theme';
const KEY='practivace-audio-v10';
type Snapshot={prefs:AudioPreferences;ready:boolean;error:string};
let state:Snapshot={prefs:DEFAULT_AUDIO,ready:false,error:''};
let loading:Promise<void>|undefined;
let writeQueue=Promise.resolve();
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(l=>l());
const subscribe=(l:()=>void)=>{listeners.add(l);return()=>listeners.delete(l);};
const snapshot=()=>state;
export function loadAudioPreferences(){
 if(!loading)loading=Storage.getItem(KEY).then(raw=>{let value:unknown;try{value=raw?JSON.parse(raw):undefined;}catch{}state={prefs:normalizeAudio(value),ready:true,error:''};}).catch(()=>{state={...state,ready:true,error:'Could not load saved sounds. Using defaults.'};}).finally(emit);
 return loading;
}
export function currentAudioPreferences(){return effectiveAudio(state.prefs,getCurrentAppearance().theme);}
export function updateAudioPreferences(fn:(p:AudioPreferences)=>AudioPreferences){
 if(!state.ready)return;
 const prefs=normalizeAudio(fn(state.prefs));void savePreference('audio',prefs).catch(()=>{});state={prefs,ready:true,error:''};emit();
 writeQueue=writeQueue.catch(()=>{}).then(()=>Storage.setItem(KEY,JSON.stringify(prefs))).catch(()=>{state={...state,error:'Could not save sound settings on this device.'};emit();});
}
export async function applyRemoteAudio(value:unknown){await loadAudioPreferences();const prefs=normalizeAudio(value);state={prefs,ready:true,error:''};emit();writeQueue=writeQueue.catch(()=>{}).then(()=>Storage.setItem(KEY,JSON.stringify(prefs)));await writeQueue;}
export function useAudioPreferences(){
 const s=useSyncExternalStore(subscribe,snapshot,snapshot);
 useEffect(()=>{void loadAudioPreferences();},[]);
 return {...s,update:updateAudioPreferences};
}
