import {scopedDb} from './profile';
// Preserve V4/V5 native AsyncStorage; use IndexedDB in browsers, where
// localStorage has a small quota and an uncompressed MXL can be several MB.
import Storage from './scopedStorage';
import {Platform} from 'react-native';
export type SavedScore={name:string;xml:string};
const LEGACY='score-library-v4',DB='music-practice-scores-v6',STORE='library';
let dbPromise:Promise<IDBDatabase>|undefined;
function database(){if(!dbPromise){dbPromise=new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open(scopedDb(DB),1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};req.onerror=()=>reject(req.error??Error('Could not open score database.'));req.onsuccess=()=>resolve(req.result);}).catch(e=>{dbPromise=undefined;throw e;});}return dbPromise;}
async function webOp<T>(mode:IDBTransactionMode,op:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode);const req=op(tx.objectStore(STORE));let result:T;req.onsuccess=()=>{result=req.result;};tx.oncomplete=()=>resolve(result!);tx.onerror=()=>reject(tx.error??req.error??Error('Score database failed.'));tx.onabort=()=>reject(tx.error??Error('Score database operation aborted.'));});}
export async function loadScoreLibrary():Promise<SavedScore[]>{
 if(Platform.OS!=='web')return JSON.parse(await Storage.getItem(LEGACY)??'[]');
 const stored=await webOp('readonly',s=>s.get('scores')) as SavedScore[]|undefined;
 if(stored!==undefined)return stored;
 const legacy=JSON.parse(await Storage.getItem(LEGACY)??'[]') as SavedScore[];
 await webOp('readwrite',s=>s.put(legacy,'scores'));return legacy;
}
export async function saveScoreLibrary(rows:SavedScore[]){if(Platform.OS==='web')await webOp('readwrite',s=>s.put(rows,'scores'));else await Storage.setItem(LEGACY,JSON.stringify(rows));}
export async function mergeScoreLibrary(incoming:SavedScore[]){const scores=await loadScoreLibrary();for(const score of incoming){if(!scores.some(s=>s.name===score.name&&s.xml===score.xml))scores.push(score);}await saveScoreLibrary(scores);}
