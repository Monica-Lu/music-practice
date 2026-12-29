import {useEffect,useState} from 'react';
import {Platform} from 'react-native';
import Storage from '@react-native-async-storage/async-storage';
import {portableSnapshot} from './practiceStore';
const SCOPE='https://www.googleapis.com/auth/drive.file',API='https://www.googleapis.com/drive/v3',UPLOAD='https://www.googleapis.com/upload/drive/v3',KEY='music-drive-settings-v8';
type DriveConfig={clientId:string;autoBackup:boolean};
type DriveFile={id:string;name:string;size?:string;mimeType?:string;createdTime?:string;trashed?:boolean;appProperties?:Record<string,string>};
type TokenResponse={access_token?:string;expires_in:number|string;scope?:string;error?:string};
type GIS={initTokenClient:(options:{client_id:string;scope:string;include_granted_scopes:boolean;callback:(r:TokenResponse)=>void;error_callback:(e:{type?:string})=>void})=>{requestAccessToken:(p:{prompt:string})=>void};revoke:(t:string,cb:()=>void)=>void};
let settings:DriveConfig={clientId:'',autoBackup:false},token='',expires=0,ready=false,loaded=false,msg='',account='',scriptLoad:Promise<void>|null=null,initPromise:Promise<void>|null=null,authGeneration=0;
let busyBackup=false,lastAutoAttempt=0;
const subs=new Set<()=>void>();
function emit(){subs.forEach(f=>f());}
function oauth(){return (window as unknown as {google?:{accounts?:{oauth2?:GIS}}}).google?.accounts?.oauth2;}
function validClient(id:string){return /^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id);}
export function driveConnected(){return Boolean(token)&&Date.now()<expires;}
export async function initDrive(){if(loaded)return;if(initPromise)return initPromise;initPromise=(async()=>{try{const raw=await Storage.getItem(KEY);if(raw){const s=JSON.parse(raw);if(validClient(s.clientId??''))settings={clientId:s.clientId,autoBackup:Boolean(s.autoBackup)};}}catch{msg='Could not read Google Drive settings.';}finally{loaded=true;emit();}if(Platform.OS==='web'&&settings.clientId)void loadGoogleSignIn().catch(()=>{});})();return initPromise;}
export async function saveDriveSettings(clientId:string,autoBackup:boolean){clientId=clientId.trim();if(clientId&&!validClient(clientId))throw Error('Enter a Google Web application OAuth client ID ending in .apps.googleusercontent.com.');if(clientId!==settings.clientId){token='';expires=0;account='';authGeneration++;}settings={clientId,autoBackup:!!autoBackup};await Storage.setItem(KEY,JSON.stringify(settings));emit();if(clientId)await loadGoogleSignIn();}
export function loadGoogleSignIn(){if(Platform.OS!=='web')return Promise.reject(Error('Google Drive upload is web only.'));if(oauth()){ready=true;emit();return Promise.resolve();}if(scriptLoad)return scriptLoad;scriptLoad=new Promise<void>((resolve,reject)=>{const el=document.createElement('script');el.src='https://accounts.google.com/gsi/client';el.async=true;el.referrerPolicy='no-referrer';el.onload=()=>{if(oauth()){ready=true;msg='';emit();resolve();}else{el.remove();reject(Error('Google sign-in did not load.'));}};el.onerror=()=>{el.remove();reject(Error('Google sign-in could not load. Check your internet connection.'));};document.head.appendChild(el);}).catch(e=>{scriptLoad=null;msg=String(e.message);emit();throw e;});return scriptLoad;}
export function connectDrive():Promise<void>{
 // The popup must be triggered directly from a tap; load GIS before enabling Connect.
 const gis=oauth();if(!gis||!settings.clientId)return Promise.reject(Error('Save your OAuth client ID and wait for Google sign-in to load.'));
 const generation=++authGeneration;return new Promise((resolve,reject)=>{const client=gis.initTokenClient({client_id:settings.clientId,scope:SCOPE,include_granted_scopes:false,callback:r=>{if(generation!==authGeneration)return reject(Error('Connection canceled.'));if(r.error||!r.access_token||!String(r.scope??'').split(' ').includes(SCOPE)){msg='Drive permission was not granted.';emit();return reject(Error(msg));}token=r.access_token;expires=Date.now()+Math.max(0,Number(r.expires_in)*1000-60000);account='';msg='Drive connected for this session.';emit();void driveRequest('/about?fields=user(displayName,emailAddress)').then(a=>{if(generation===authGeneration){account=a.user?.emailAddress??a.user?.displayName??'';emit();}}).catch(()=>{});resolve();},error_callback:e=>{msg='Google sign-in '+(e.type??'failed')+'. Try again in Safari.';emit();reject(Error(msg));}});client.requestAccessToken({prompt:'select_account'});});
}
export function disconnectDrive(){const previous=token;token='';expires=0;account='';authGeneration++;msg='Google Drive disconnected.';emit();if(previous)try{oauth()?.revoke(previous,()=>{});}catch{}}
export function useDrive(){const [,render]=useState(0);useEffect(()=>{const listener=()=>render(x=>x+1);subs.add(listener);void initDrive();const t=setInterval(listener,30000);return()=>{subs.delete(listener);clearInterval(t);};},[]);return {settings,connected:driveConnected(),ready,msg,account};}
function access(){if(!driveConnected()){token='';expires=0;emit();throw Error('Connect Google Drive again before uploading or accessing files.');}return token;}
function failAuth(status:number){if(status===401){token='';expires=0;emit();throw Error('Google authorization expired. Reconnect and try again.');}}
async function driveRequest(path:string,init:RequestInit={}){const r=await fetch(API+path,{...init,headers:{Authorization:'Bearer '+access(),...init.headers},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok){failAuth(r.status);throw Error('Google Drive request failed (HTTP '+r.status+'). Check access and storage quota.');}return r.json();}
function qValue(s:string){return s.replace(/\\/g,'\\\\').replace(/'/g,"\\'");}
async function findFiles(query:string):Promise<DriveFile[]>{const result:DriveFile[]=[];let page='';do{const params=new URLSearchParams({q:"trashed = false and "+query,fields:'nextPageToken,files(id,name,size,mimeType,createdTime,trashed,appProperties)',pageSize:'100',spaces:'drive'});if(page)params.set('pageToken',page);const r=await driveRequest('/files?'+params);result.push(...(r.files??[]));page=r.nextPageToken??'';}while(page&&result.length<10000);return result;}
const prop=(key:string,value:string)=>"appProperties has { key='"+qValue(key)+"' and value='"+qValue(value)+"' }";
async function folder(){const files=await findFiles(prop('musicPracticeKind','folder')+" and mimeType = 'application/vnd.google-apps.folder'");if(files.length)return files[0].id;const f=await driveRequest('/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Music Practice',mimeType:'application/vnd.google-apps.folder',appProperties:{musicPracticeKind:'folder'}})});return String(f.id);}
export async function verifyDriveFile(id:string,bytes:number){const f:DriveFile=await driveRequest('/files/'+encodeURIComponent(id)+'?fields=id,size,trashed,mimeType,appProperties,name');if(f.trashed||f.id!==id||Number(f.size)!==bytes)throw Error('Drive did not verify the expected file size. The local copy has not been removed.');return f;}
const fields='id,name,size,mimeType,createdTime,appProperties';
function readRange(r:Response,total:number){const range=r.headers.get('Range');if(range===null)return 0;const m=/^bytes=0-(\d+)$/.exec(range);if(!m||Number(m[1])+1>total)throw Error('Invalid resumable upload range.');return Number(m[1])+1;}
async function uploadBlob(blob:Blob,name:string,properties:Record<string,string>,onProgress:(p:number)=>void,existing?:string){
 if(blob.size<=0||blob.size>2*1024**3)throw Error('Select a non-empty file up to 2 GB.');
 const mime=blob.type||'application/octet-stream',accessToken=access();
 const headers={Authorization:'Bearer '+accessToken,'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':mime,'X-Upload-Content-Length':String(blob.size)};
 let id=existing;
 if(!id){const g=await driveRequest('/files/generateIds?count=1&space=drive');id=g.ids[0];}
 if(!id)throw Error('Google did not return a file ID.');
 const idPart=existing?'/'+encodeURIComponent(existing):'';
 const metadata=existing?{name,appProperties:properties}:{id,name,parents:[await folder()],appProperties:properties};
 const init=await fetch(UPLOAD+'/files'+idPart+'?uploadType=resumable&fields='+encodeURIComponent(fields),{method:existing?'PATCH':'POST',headers,body:JSON.stringify(metadata),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if(!init.ok){failAuth(init.status);throw Error('Could not start Drive upload (HTTP '+init.status+').');}
 const loc=init.headers.get('Location');if(!loc)throw Error('Google did not expose the upload session URL. Try another browser.');
 const session=new URL(loc);if(session.protocol!=='https:'||session.hostname!=='www.googleapis.com'||session.username||session.password)throw Error('Unexpected Google upload location.');
 const chunkSize=8*1024*1024;let start=0,retries=0;
 const put=async(body:Blob,range:string)=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000);try{return await fetch(session.href,{method:'PUT',headers:{Authorization:'Bearer '+access(),'Content-Range':range,'Content-Type':mime},body,signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});}finally{clearTimeout(timer);}};
 while(start<blob.size){
  const end=Math.min(blob.size,start+chunkSize);let r:Response|undefined;
  try{r=await put(blob.slice(start,end),'bytes '+start+'-'+(end-1)+'/'+blob.size);}catch{}
  if(!r||r.status===429||r.status>=500){
   if(++retries>3)throw Error('Upload interrupted. Original recording was not deleted. Retry when connected.');
   await new Promise(resolve=>setTimeout(resolve,500*2**retries));
   try{r=await put(new Blob([]),'bytes */'+blob.size);}catch{continue;}
   if(r.status===429||r.status>=500)continue;
  }
  if(r.status===200||r.status===201){const result=await r.json();if(result.id!==id)throw Error('Unexpected uploaded file ID.');const verified=await verifyDriveFile(id,blob.size);onProgress(1);return verified;}
  if(r.status===308){const next=readRange(r,blob.size);if(next<=start){if(++retries>3)throw Error('Upload did not advance. Try again.');}else retries=0;start=next;onProgress(start/blob.size);continue;}
  failAuth(r.status);throw Error('Drive upload failed (HTTP '+r.status+'). Original file was not deleted.');
 }
 throw Error('Google did not confirm upload completion.');
}
export async function uploadDriveRecording(blob:Blob,name:string,recordId:string,onProgress:(p:number)=>void){const props={musicPracticeKind:'recording',recordId};const old=await findFiles(prop('musicPracticeKind','recording')+' and '+prop('recordId',recordId));const match=old.find(f=>Number(f.size)===blob.size);if(match){const verified=await verifyDriveFile(match.id,blob.size);onProgress(1);return verified;}return uploadBlob(blob,name,props,onProgress);}
export function listDriveRecordings(){return findFiles(prop('musicPracticeKind','recording'));}
export async function trashDriveRecording(id:string){await driveRequest('/files/'+encodeURIComponent(id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({trashed:true})});}
export async function backupToDrive(onProgress:(p:number)=>void=()=>{}){if(busyBackup)throw Error('Drive backup is already running.');busyBackup=true;try{const p=await portableSnapshot(),props={musicPracticeKind:'backup',device:p.device},old=await findFiles(prop('musicPracticeKind','backup')+' and '+prop('device',p.device)),blob=new Blob([JSON.stringify(p)],{type:'application/json'});const result=await uploadBlob(blob,'Music Practice backup - '+p.device+'.json',props,onProgress,old[0]?.id);await Storage.setItem('music-drive-backup-day-v8',new Date().toISOString().slice(0,10));return result;}finally{busyBackup=false;}}
export function useAutoDriveBackup(){useEffect(()=>{if(Platform.OS!=='web')return;const tick=async()=>{if(document.hidden||!navigator.onLine||!settings.autoBackup||!driveConnected()||busyBackup||Date.now()-lastAutoAttempt<15*60*1000)return;if(await Storage.getItem('music-drive-backup-day-v8')===new Date().toISOString().slice(0,10))return;lastAutoAttempt=Date.now();try{await backupToDrive();msg='Daily Drive backup saved.';}catch(e){msg='Daily Drive backup not completed: '+String((e as Error).message??e);}emit();};void initDrive().then(tick);const t=setInterval(()=>void tick().catch(()=>{}),60000);return()=>clearInterval(t);},[]);}
