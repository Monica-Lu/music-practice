import {scopedDb} from './profile';
import Storage from './scopedStorage';
import {Platform,Share} from 'react-native';
import {Directory,File as NativeFile,Paths} from 'expo-file-system';
import type {DocumentPickerAsset} from 'expo-document-picker';
import {dayKey,type RecordingMetadata} from './practiceModel';
import {recordingMetadata,putRecording,migrateRecordingMetadata,forgetRecordingMetadata} from './practiceStore';
import {uploadDriveRecording,verifyDriveFile,listDriveRecordings,trashDriveRecording} from './driveClient';
export type Recording=RecordingMetadata&{local:boolean};
type StoredRecording=Omit<RecordingMetadata,'updatedAt'>&{updatedAt?:number;blob:Blob};
const INDEX='recordings-v6',DB='music-practice-recordings-v6',STORE='media',MAX=100*1024*1024;
const audioExt=['m4a','mp3','wav','aac','flac','ogg','oga','aiff','aif','caf','opus','wma','amr'];
const videoExt=['mp4','mov','webm','m4v','avi','mkv'];
const audioMime:Record<string,string>={m4a:'audio/mp4',mp3:'audio/mpeg',wav:'audio/wav',aac:'audio/aac',flac:'audio/flac',ogg:'audio/ogg',oga:'audio/ogg',aiff:'audio/aiff',aif:'audio/aiff',caf:'audio/x-caf',opus:'audio/opus',wma:'audio/x-ms-wma',amr:'audio/amr'};
const videoMime:Record<string,string>={mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm',m4v:'video/x-m4v',avi:'video/x-msvideo',mkv:'video/x-matroska'};
let connection:Promise<IDBDatabase>|undefined;
function db(){if(!connection){connection=new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open(scopedDb(DB),1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:'id'});};req.onerror=()=>reject(req.error??Error('Could not open recordings database'));req.onsuccess=()=>resolve(req.result);}).catch(e=>{connection=undefined;throw e;});}return connection;}
async function webRequest<T>(mode:IDBTransactionMode,fn:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction(STORE,mode);const r=fn(tx.objectStore(STORE));let result:T;r.onsuccess=()=>{result=r.result;};tx.oncomplete=()=>resolve(result!);tx.onerror=()=>reject(tx.error??r.error??Error('Recordings database error'));tx.onabort=()=>reject(tx.error??Error('Recording operation canceled'));});}
const directory=()=>new Directory(Paths.document,'practice-recordings-v6');
function localFile(r:Recording){return new NativeFile(directory(),r.id+'.'+r.ext);}
async function nativeIndex():Promise<Recording[]>{const raw=await Storage.getItem(INDEX);return raw?JSON.parse(raw):[];}
async function writeIndex(records:Recording[]){await Storage.setItem(INDEX,JSON.stringify(records));}
function asMetadata(r:Recording){const {local,...rest}=r;return rest;}
async function localRows(){return await webRequest('readonly',s=>s.getAll()) as StoredRecording[];}
export async function migrateLocalRecordings(){if(Platform.OS!=='web')return;const rows=await localRows();await migrateRecordingMetadata(rows.map(({blob,...r})=>({...r,updatedAt:r.updatedAt??0})));}
export async function listRecordings():Promise<Recording[]>{if(Platform.OS==='web'){const rows=await localRows();await migrateRecordingMetadata(rows.map(({blob,...r})=>({...r,updatedAt:r.updatedAt??0})));const local=new Set(rows.map(r=>r.id));return (await recordingMetadata()).map(r=>({...r,local:local.has(r.id)}));}return (await nativeIndex()).map(r=>({...r,updatedAt:r.updatedAt??0,local:true}));}
function metadata(name:string,size:number,mime:string,max=MAX):Recording{
 const ext=name.toLowerCase().split('.').pop()??'';
 const type=audioExt.includes(ext)?audioMime[ext]:videoExt.includes(ext)?videoMime[ext]:'';
 if(!type)throw Error('Unsupported recording type. Choose audio (M4A, MP3, WAV, AAC, FLAC…) or video (MP4, MOV, WebM…).');
 if(!Number.isFinite(size)||size<=0)throw Error('Recording is empty or its size is unavailable.');
 if(size>max)throw Error(max===MAX?'Local recording limit is 100 MB. Choose Google Drive for larger files.':'Google Drive upload limit here is 2 GB.');
 const id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,13);
 return {id,local:true,updatedAt:Date.now(),name:name.slice(0,255),size,mime:/^(audio|video)\/[a-zA-Z0-9.+_-]+$/.test(mime)&&mime.startsWith(type.split('/')[0]+'/')?mime:type,date:dayKey(),title:name.replace(/\.[^.]+$/,'').slice(0,255),piece:'',movement:'',genre:'',composer:'',notes:'',ext};
}
export async function addWebRecording(file:globalThis.File|Blob,name:string){const r=metadata(name,file.size,file.type);await webRequest('readwrite',s=>s.add({...asMetadata(r),blob:file}));await putRecording(asMetadata(r));return r;}
export async function addPickedRecording(f:DocumentPickerAsset){
 if(Platform.OS==='web'){const b=f.file??await (await fetch(f.uri)).blob();return addWebRecording(b,f.name);}
 const src=new NativeFile(f.uri),r=metadata(f.name,src.size??f.size??0,f.mimeType??'');const dir=directory();if(!dir.exists)dir.create({intermediates:true,idempotent:true});
 const dest=localFile(r);await src.copy(dest);try{await writeIndex([r,...await nativeIndex()]);}catch(e){try{dest.delete();}catch{}throw e;}return r;
}
export async function updateRecording(r:Recording){if(Platform.OS==='web'){await putRecording(asMetadata(r));}else{const old=await nativeIndex();if(!old.some(x=>x.id===r.id))throw Error('Recording not found.');await writeIndex(old.map(x=>x.id===r.id?r:x));}}
export async function removeRecording(r:Recording){if(Platform.OS==='web'){await forgetRecordingMetadata(r.id);if(r.local)await webRequest('readwrite',s=>s.delete(r.id));}else{await writeIndex((await nativeIndex()).filter(x=>x.id!==r.id));try{const f=localFile(r);if(f.exists)f.delete();}catch{/* hidden orphan */}}}
export async function uploadNewDriveRecording(file:Blob,name:string,onProgress:(p:number)=>void){const r=metadata(name,file.size,file.type,2*1024**3);const uploaded=await uploadDriveRecording(file.slice(0,file.size,r.mime),r.name,r.id,onProgress);const linked={...r,driveId:uploaded.id,local:false};await putRecording(asMetadata(linked));return linked;}
export async function uploadExistingRecording(r:Recording,onProgress:(p:number)=>void){if(!r.local)throw Error('This copy is not on this device.');const stored=await webRequest('readonly',s=>s.get(r.id)) as StoredRecording|undefined;if(!stored?.blob)throw Error('Local recording not found.');const file=await uploadDriveRecording(stored.blob.slice(0,stored.blob.size,r.mime),r.name,r.id,onProgress);const next={...r,driveId:file.id};await putRecording(asMetadata(next));return next;}
export async function freeLocalRecording(r:Recording){if(!r.driveId||!r.local)throw Error('A verified Drive copy and local copy are required.');await verifyDriveFile(r.driveId,r.size);await webRequest('readwrite',s=>s.delete(r.id));}
export async function trashRemoteRecording(r:Recording){if(!r.driveId)throw Error('No Drive copy.');await trashDriveRecording(r.driveId);if(r.local)await putRecording(asMetadata({...r,driveId:undefined}));else await forgetRecordingMetadata(r.id);}
export async function recoverDriveLibrary(){const files=await listDriveRecordings();const prior=await recordingMetadata();let count=0;const discovered:RecordingMetadata[]=[];for(const f of files){try{const id=f.appProperties?.recordId;if(!id||!/^[a-zA-Z0-9_-]{1,160}$/.test(id))continue;const existing=prior.find(r=>r.id===id);if(existing){if(!existing.driveId&&existing.size===Number(f.size)){await putRecording({...existing,driveId:f.id});count++;}continue;}const r=metadata(f.name,Number(f.size),f.mimeType??'',2*1024**3);discovered.push({...asMetadata(r),id,date:f.createdTime?.slice(0,10)??r.date,driveId:f.id,updatedAt:Date.parse(f.createdTime??'')||0});count++;}catch{/* not an app recording */}}await migrateRecordingMetadata(discovered);return count;}
export async function localStorageUsage(){if(Platform.OS!=='web')return {bytes:0,orphans:0};const rows=await localRows();const active=new Set((await recordingMetadata()).map(x=>x.id));return {bytes:rows.reduce((n,r)=>n+r.blob.size,0),orphans:rows.filter(r=>!active.has(r.id)).length};}
export async function clearOrphanedLocalCopies(){const active=new Set((await recordingMetadata()).map(x=>x.id));for(const r of await localRows())if(!active.has(r.id))await webRequest('readwrite',s=>s.delete(r.id));}
export async function recordingUri(r:Recording):Promise<{uri:string;release:()=>void}>{
 if(Platform.OS==='web'){const data=await webRequest('readonly',s=>s.get(r.id)) as StoredRecording|undefined;if(!data?.blob)throw Error('Recording is not available in this browser.');const uri=URL.createObjectURL(data.blob);return {uri,release:()=>URL.revokeObjectURL(uri)};}
 const f=localFile(r);if(!f.exists)throw Error('The recording file is missing. Import it again.');return {uri:f.uri,release:()=>{}};
}
export async function exportRecording(r:Recording){
 if(Platform.OS==='web'){const data=await recordingUri(r);const link=document.createElement('a');link.href=data.uri;link.download=r.name;link.click();setTimeout(data.release,1000);}
 else{const source=localFile(r);if(!source.exists)throw Error('Recording file is missing.');const dir=new Directory(Paths.cache,'recording-export-'+r.id);if(!dir.exists)dir.create({intermediates:true,idempotent:true});const safeName=r.name.replace(/[^\p{L}\p{N} ._()-]/gu,'_').replace(/^\.+/,'')||('recording.'+r.ext);const file=new NativeFile(dir,safeName);if(file.exists)file.delete();await source.copy(file);await Share.share({url:file.uri,title:r.title});}
}
