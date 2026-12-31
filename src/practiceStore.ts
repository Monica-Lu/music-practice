import {normalizeSync,mergeSync,validateSync,sameSync,type SyncData} from '../shared/sync-core.mjs';
import {loadScoreLibrary,mergeScoreLibrary} from './scoreLibrary';
import Storage from './scopedStorage';
import {useEffect,useState,useRef} from 'react';
import {AppState,Platform,Share} from 'react-native';
import {File,Paths} from 'expo-file-system';
import * as Picker from 'expo-document-picker';
import {EMPTY,addDays,splitDays,CATEGORY_LABELS,JOURNAL_FIELDS, type Category,type PracticeData,type Attempt,type JournalNote,type RecordingMetadata,type Routine,type Preference} from './practiceModel';
import {localGet,localPut,scoped} from './profile';
const KEY='practice-data-v5';
export const API='http://127.0.0.1:8787';
export function canUseLocalServer(){return Platform.OS==='web'&&typeof location!=='undefined'&&location.protocol==='http:'&&['localhost','127.0.0.1'].includes(location.hostname);}
let data:PracticeData=EMPTY,loaded=false,error='',queue=Promise.resolve(),localDevice='';
const listeners=new Set<()=>void>();
function emit(){listeners.forEach(f=>f());}
async function load(){if(loaded)return;let stored=Platform.OS==='web'?await localGet<PracticeData>(KEY):undefined;const value=stored===undefined?await Storage.getItem(KEY):null;if(stored||value){const p=stored??JSON.parse(value!);if(!Array.isArray(p.days)||!Array.isArray(p.attempts)||!Array.isArray(p.notes))throw Error('Invalid local practice database');data=p;if(Platform.OS==='web'&&stored===undefined)await localPut(KEY,p);}localDevice=await deviceId();loaded=true;emit();}
function enqueue(fn:(data:PracticeData)=>PracticeData){const run=queue.then(async()=>{await load();const next=fn(data);if(next!==data){if(Platform.OS==='web')await localPut(KEY,next);else await Storage.setItem(KEY,JSON.stringify(next));data=next;error='';emit();}else if(error){error='';emit();}});queue=run.catch(e=>{error='Local save failed: '+String(e);emit();});return run;}
export function usePracticeData(){const [,refresh]=useState(0);useEffect(()=>{const fn=()=>refresh(n=>n+1);listeners.add(fn);void enqueue(d=>d).catch(()=>{});return()=>{listeners.delete(fn);};},[]);return {data,error};}
export function uniqueId(){if(typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function')return crypto.randomUUID();return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);}
export function recordAttempt(a:Omit<Attempt,'id'|'at'>){const attempt={...a,id:uniqueId(),at:Date.now()};if(attempt.tapDetails&&JSON.stringify(attempt).length>200000)attempt.tapDetails=attempt.tapDetails.slice(0,1000);void enqueue(d=>({...d,attempts:[attempt,...d.attempts]})).catch(()=>{});}
export function saveNote(note:JournalNote){return enqueue(d=>{const at=Math.max(Date.now(),note.updatedAt,(d.deletedNotes??[]).find(x=>x.id===note.id)?.at??0)+1;return {...d,notes:[{...note,updatedAt:at},...d.notes.filter(n=>n.id!==note.id)]};});}
export function savePreference(id:Preference['id'],value:unknown){return enqueue(d=>({...d,preferences:[{id,value:JSON.stringify(value),updatedAt:Math.max(Date.now(),(d.preferences??[]).find(p=>p.id===id)?.updatedAt??0)+1},...(d.preferences??[]).filter(p=>p.id!==id)]}));}
export function saveRoutine(r:Routine){return enqueue(d=>({...d,routines:[{...r,updatedAt:Math.max(Date.now(),r.updatedAt,(d.routines??[]).find(x=>x.id===r.id)?.updatedAt??0)+1},...(d.routines??[]).filter(x=>x.id!==r.id)]}));}
export function deleteRoutine(id:string){return enqueue(d=>({...d,routines:(d.routines??[]).filter(x=>x.id!==id),deletedRoutines:[...(d.deletedRoutines??[]).filter(x=>x.id!==id),{id,at:Math.max(Date.now(),(d.routines??[]).find(x=>x.id===id)?.updatedAt??0)+1}]}));}
export function watchPractice(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn);};}
export function addManualPractice(day:string,category:Category,minutes:number,piece?:string){if(!Number.isFinite(minutes)||minutes<=0||minutes>1440||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T12:00:00')))return Promise.reject(Error('Enter a valid date and 1–1440 minutes.'));return enqueue(d=>({...d,days:addDays(d.days,[{day,category,piece,source:localDevice,ms:Math.round(minutes*60000)}])}));}
export function deleteNote(id:string){return enqueue(d=>({...d,notes:d.notes.filter(n=>n.id!==id),deletedNotes:[...(d.deletedNotes??[]).filter(x=>x.id!==id),{id,at:Math.max(Date.now(),d.notes.find(x=>x.id===id)?.updatedAt??0,(d.deletedNotes??[]).find(x=>x.id===id)?.at??0)+1}]}));}
export async function syncSnapshot():Promise<SyncData>{await enqueue(d=>d);return normalizeSync(data,localDevice);}
export function applySync(incoming:unknown){if(!validateSync(incoming))return Promise.reject(Error('Invalid server sync data'));return enqueue(d=>{const old=normalizeSync(d,localDevice),next=mergeSync(old,incoming);return sameSync(old,next)?d:next;});}
export async function recordingMetadata(){return (await syncSnapshot()).recordings;}
export function putRecording(r:RecordingMetadata){return enqueue(d=>{const previous=(d.recordings??[]).find(x=>x.id===r.id);if((d.deletedRecordings??[]).some(x=>x.id===r.id))throw Error('Recording was removed from the library. Import it again.');return {...d,recordings:[{...r,updatedAt:Math.max(Date.now(),previous?.updatedAt??0)+1},...(d.recordings??[]).filter(x=>x.id!==r.id)]};});}
export function migrateRecordingMetadata(rows:RecordingMetadata[]){return enqueue(d=>{const existing=new Set([...(d.recordings??[]).map(x=>x.id),...(d.deletedRecordings??[]).map(x=>x.id)]);const missing=rows.filter(x=>!existing.has(x.id));return missing.length?{...d,recordings:[...(d.recordings??[]),...missing]}:d;});}
export function forgetRecordingMetadata(id:string){return enqueue(d=>({...d,recordings:(d.recordings??[]).filter(x=>x.id!==id),deletedRecordings:[...(d.deletedRecordings??[]).filter(x=>x.id!==id),{id,at:Math.max(Date.now(),(d.recordings??[]).find(x=>x.id===id)?.updatedAt??0,(d.deletedRecordings??[]).find(x=>x.id===id)?.at??0)+1}]}));}
function recordTime(category:Category,piece:string|undefined,start:number,end:number){if(end>start)void enqueue(d=>({...d,days:addDays(d.days,splitDays(start,end,category,piece,localDevice))})).catch(()=>{});}
// Only foreground active activity is counted; untimed modes pause after 90 s
// without interaction. Flush every 5 s, on navigation and backgrounding.
export function usePracticeClock(category:Category,piece:string|undefined,active:boolean,idleLimit=Infinity){
 const touchAt=useRef(Date.now()),flushRef=useRef<()=>void>(()=>{});
 const touch=()=>{flushRef.current();touchAt.current=Date.now();};
 useEffect(()=>{
  if(!active)return;touchAt.current=Date.now();let foreground=(AppState.currentState==='active'||AppState.currentState===null)&&(Platform.OS!=='web'||typeof document==='undefined'||!document.hidden),last=Date.now();
  const flush=()=>{const now=Date.now();if(foreground&&now>=last&&now-last<=15000)recordTime(category,piece,last,Math.min(now,touchAt.current+idleLimit));last=now;};
  flushRef.current=flush;
  const visibility=()=>{flush();foreground=(AppState.currentState==='active'||AppState.currentState===null)&&(Platform.OS!=='web'||!document.hidden);last=Date.now();};
  const sub=AppState.addEventListener('change',visibility);if(Platform.OS==='web')document.addEventListener('visibilitychange',visibility);
  const t=setInterval(flush,5000);
  return()=>{clearInterval(t);flush();flushRef.current=()=>{};sub.remove();if(Platform.OS==='web')document.removeEventListener('visibilitychange',visibility);};
 },[category,piece,active,idleLimit]);
 return touch;
}
async function deviceId(){let id=await Storage.getItem('practice-device-v5');if(!id){id=uniqueId();await Storage.setItem('practice-device-v5',id);}return id;}
async function request(path:string,options?:RequestInit){if(!canUseLocalServer())throw Error('Open the local web build on your Mac for PostgreSQL backups. This app saves locally.');const r=await fetch(API+path,{...options,headers:{'Content-Type':'application/json',...options?.headers}});if(!r.ok)throw Error('Database request failed ('+r.status+'). Is the local server running?');return r.json();}
export async function portableSnapshot(){const shared=await syncSnapshot();const scores=await loadScoreLibrary();const preferences=[...(shared.preferences??[])];
 if(Platform.OS==='web'){try{if(!preferences.some(p=>p.id==='appearance')){const raw=localStorage.getItem(scoped('practivace-appearance-v9'));if(raw){const {customPhoto,...a}=JSON.parse(raw);preferences.push({id:'appearance',value:JSON.stringify(a),updatedAt:0});}}if(!preferences.some(p=>p.id==='audio')){const raw=await Storage.getItem('practivace-audio-v10');if(raw)preferences.push({id:'audio',value:raw,updatedAt:0});}}catch{}}
 return {...shared,preferences,scores,format:'music-practice-v8',device:await deviceId()};}
async function snapshot(){return portableSnapshot();}
export async function backupPractice(){const p=await snapshot();const device=await deviceId();await request('/practice/backups/'+device,{method:'PUT',body:JSON.stringify(p)});return device;}
export async function listBackups():Promise<{device:string;updated_at:string}[]>{return request('/practice/backups');}
type Snapshot=PracticeData&{scores:{name:string;xml:string}[]};
function validate(p:any):p is Snapshot{
 const str=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max;
 const date=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00'));
 const category=(v:unknown)=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(CATEGORY_LABELS,v);
 return !!p&&['days','attempts','notes','scores'].every(k=>Array.isArray(p[k])&&p[k].length<=50000)&&
 p.days.every((d:any)=>d&&date(d.day)&&category(d.category)&&str(d.piece??'',1000)&&str(d.source??'',100)&&Number.isSafeInteger(d.ms)&&d.ms>=0&&d.ms<=172800000)&&
 p.attempts.every((a:any)=>a&&str(a.id,100)&&Number.isFinite(a.at)&&Number.isFinite(new Date(a.at).getTime())&&category(a.category)&&str(a.label,10000)&&Number.isFinite(a.accuracy)&&a.accuracy>=0&&a.accuracy<=100)&&
 p.notes.every((n:any)=>n&&str(n.id,100)&&date(n.date)&&['teacher','practice'].includes(n.kind)&&str(n.piece??'',1000)&&JOURNAL_FIELDS.every(k=>str(n[k]??'',1000))&&str(n.text,100000)&&Number.isFinite(n.updatedAt))&&
 p.scores.every((s:any)=>s&&str(s.name,1000)&&str(s.xml,12*1024*1024));
}
export async function restorePractice(device:string){await mergeSnapshot(await request('/practice/backups/'+encodeURIComponent(device)),device);}
export async function exportPractice(){const p=await snapshot(),name='music-practice-backup-'+new Date().toISOString().slice(0,10)+'.json',text=JSON.stringify({...p,format:'music-practice-v8',device:await deviceId()});
 if(Platform.OS==='web'){const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 else{const file=new File(Paths.cache,name);file.create({overwrite:true});file.write(text);await Share.share({url:file.uri,title:'Music Practice backup'});}
}
export async function importPractice(){const pick=await Picker.getDocumentAsync({type:Platform.OS==='web'?'application/json':'*/*',copyToCacheDirectory:true,multiple:false});if(pick.canceled)return false;const f=pick.assets[0];if((f.size??0)>64*1024*1024)throw Error('Backup is too large (64 MB limit).');const raw=Platform.OS==='web'?(f.file?await f.file.text():await (await fetch(f.uri)).text()):await new File(f.uri).text();if(raw.length>64*1024*1024)throw Error('Backup is too large.');const p=JSON.parse(raw);if(!['music-practice-v5','music-practice-v6','music-practice-v7','music-practice-v8'].includes(p.format)||typeof p.device!=='string')throw Error('Choose a Music Practice v5–v8 JSON backup.');await mergeSnapshot(p,p.device);return true;}
async function mergeSnapshot(p:unknown,source:string){if(!validate(p))throw Error('Invalid backup records');
 const incoming=normalizeSync(p,source);
 if(!validateSync(incoming))throw Error('Invalid sync metadata in backup');
 await enqueue(d=>mergeSync(normalizeSync(d,localDevice),incoming));
 await mergeScoreLibrary(p.scores);
}
