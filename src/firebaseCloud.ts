import {initializeApp,type FirebaseOptions} from 'firebase/app';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signOut,type User,type Auth} from 'firebase/auth';
import {getFirestore,collection,doc,onSnapshot,runTransaction,setDoc,type Firestore,type Unsubscribe} from 'firebase/firestore';
import {useEffect,useSyncExternalStore} from 'react';
import {selectProfile,profileId} from './profile';
import {syncSnapshot,applySync,watchPractice} from './practiceStore';
import {emptySync,mergeSync,type SyncData} from '../shared/sync-core.mjs';
import {decodeRow,rowsFor,type Wire} from './cloudModel';
import type {JournalNote} from './practiceModel';
const CONFIG='practivace-firebase-config-v12';
let auth:Auth|undefined,db:Firestore|undefined,user:User|null=null,started:Promise<void>|undefined;
type State={ready:boolean;configured:boolean;email:string;uid:string;status:string;last:number|null;revisions:JournalNote[]};
let state:State={ready:false,configured:false,email:'',uid:'',status:'Local only',last:null,revisions:[]};
const listeners=new Set<()=>void>();const emit=(patch:Partial<State>)=>{state={...state,...patch};listeners.forEach(f=>f());};
const subscribe=(f:()=>void)=>{listeners.add(f);return()=>{listeners.delete(f);};};
export const cloudAccountEmail=()=>user?.email??'';
export function cloudConfigured(){return state.configured;}
export function useCloud(){return useSyncExternalStore(subscribe,()=>state,()=>state);}
function parseConfig(raw:string):FirebaseOptions{
 const p=JSON.parse(raw);if(!p||typeof p.apiKey!=='string'||typeof p.projectId!=='string'||typeof p.appId!=='string'||typeof p.authDomain!=='string'||! /^[a-z0-9-]+\.firebaseapp\.com$/i.test(p.authDomain)||! /^[a-z0-9-]+$/i.test(p.projectId))throw Error('Paste the Firebase Web app configuration JSON (apiKey, authDomain, projectId, appId). Use the default firebaseapp.com auth domain.');
 return {apiKey:p.apiKey,authDomain:p.authDomain,projectId:p.projectId,appId:p.appId,messagingSenderId:p.messagingSenderId,storageBucket:p.storageBucket};
}
export function configureCloud(raw:string){if(user)throw Error('Sign out before changing Firebase project.');const config=parseConfig(raw);localStorage.setItem(CONFIG,JSON.stringify(config));location.reload();}
export function clearCloudConfig(){if(user)throw Error('Sign out first.');localStorage.removeItem(CONFIG);location.reload();}
export function initializeCloud(){if(started)return started;started=(async()=>{
 if(typeof window==='undefined'){emit({ready:true});return;}
 const raw=process.env.EXPO_PUBLIC_FIREBASE_CONFIG||localStorage.getItem(CONFIG);
 if(!raw){emit({ready:true});return;}
 try{const app=initializeApp(parseConfig(raw));auth=getAuth(app);db=getFirestore(app);emit({configured:true});
  await new Promise<void>((resolve,reject)=>{let first=true;onAuthStateChanged(auth!,u=>{
   if(first){first=false;user=u;selectProfile(u?.uid??'');emit({ready:true,uid:u?.uid??'',email:u?.email??'',status:u?'Waiting for cloud sync':'Local only'});resolve();}
   else if((u?.uid??'')!==profileId()){location.reload();}
  },reject);});
 }catch(e){emit({ready:true,status:'Firebase setup failed: '+String((e as Error).message)});}
})();return started;}
export async function loginCloud(){if(!auth)throw Error('Configure Firebase first.');const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await signInWithPopup(auth,provider);}
export async function logoutCloud(){if(auth)await signOut(auth);}
let remote=new Map<string,Wire>(),listener:Unsubscribe|undefined,active=false,received=false,running=false,timer:ReturnType<typeof setTimeout>|undefined,stopped=true;
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
function schedule(ms=1800){if(stopped||!received||timer)return;timer=setTimeout(()=>{timer=undefined;void syncCloud();},ms);}
const dayLast=new Map<string,number>();
export async function syncCloud(force=false){
 if(!db||!user||stopped||running)return;if(!received){if(force)emit({status:navigator.onLine?'Waiting for the initial Firestore read. Check rules and connection.':'Offline · saved locally'});return;}
 if(!navigator.onLine){emit({status:'Offline · saved locally'});return;}
 running=true;emit({status:'Synchronizing…'});const uid=user.uid;
 try{
  const snapshot=await syncSnapshot(),rows=rowsFor(snapshot);let pendingDay=false;
  for(const {kind,row,key} of rows){
   if(stopped||user?.uid!==uid)break;
   const id=kind+'-'+await hash(key),payload=JSON.stringify(row),old=remote.get(id),wire:Wire={kind,payload};
   if(payload.length>230000)throw Error('Record exceeds the cloud limit; export a local backup.');
   if(old?.payload===payload)continue;
   if(kind==='days'){
    if(old&&JSON.parse(old.payload).ms>=(row as any).ms)continue;
    if(!force&&Date.now()-(dayLast.get(id)??0)<90000){pendingDay=true;continue;}
    const ref=doc(db,'users',uid,'records',id);
    await runTransaction(db,async tx=>{const existing=await tx.get(ref);if(!existing.exists()||JSON.parse(existing.data().payload).ms<(row as any).ms)tx.set(ref,wire);});
    dayLast.set(id,Date.now());
   }else{
    // Immutable revision IDs. A retry writes exactly the same contents.
    if(old)continue;
    await setDoc(doc(db,'users',uid,'records',id),wire);
   }
   remote.set(id,wire);
  }
  emit({status:pendingDay?'Local changes saved · time sync pending':'Synced',last:Date.now()});if(pendingDay)schedule(90000);
 }catch(e){emit({status:'Cloud sync pending: '+String((e as Error).message)});schedule(60000);}
 finally{running=false;}
}
export function useCloudSync(){useEffect(()=>{
 if(!db||!user||active)return;active=true;stopped=false;received=false;remote=new Map();
 const uid=user.uid;
 listener=onSnapshot(collection(db,'users',uid,'records'),{includeMetadataChanges:true},snap=>{
  if(stopped||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
  const changes=snap.docs.filter(d=>!received||remote.get(d.id)?.payload!==d.data().payload).map(doc=>({type:'added',doc} as const));
  let next:SyncData=emptySync();
  try{for(const c of changes){const wire=c.doc.data() as Wire;const decoded=decodeRow(wire);if(!decoded)throw Error('Invalid remote record');remote.set(c.doc.id,wire);next=mergeSync(next,decoded);}
   const first=!received;received=true;
   const revisions=[...remote.values()].filter(r=>r.kind==='notes').map(r=>JSON.parse(r.payload) as JournalNote).sort((a,b)=>b.updatedAt-a.updatedAt);
   emit({revisions});void applySync(next).then(()=>{if(first||changes.length)schedule();}).catch(e=>emit({status:String(e)}));
  }catch(e){emit({status:'Cloud data validation failed. Local data retained.'});}
 },e=>{emit({status:'Cloud connection error: '+e.code});});
 if(!navigator.onLine)emit({status:'Offline · saved locally'});const unwatch=watchPractice(()=>{if(received&&!running){emit({status:'Local changes saved · sync pending'});schedule();}});const online=()=>{if(navigator.onLine)schedule(0);else emit({status:'Offline · saved locally'});};const periodic=setInterval(()=>schedule(0),60000);
 window.addEventListener('online',online);window.addEventListener('offline',online);window.addEventListener('focus',online);
 return()=>{stopped=true;active=false;received=false;listener?.();listener=undefined;unwatch();clearInterval(periodic);clearTimeout(timer);timer=undefined;window.removeEventListener('online',online);window.removeEventListener('offline',online);window.removeEventListener('focus',online);};
},[]);}
