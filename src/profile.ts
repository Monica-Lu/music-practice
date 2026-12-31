// Selected once before mounting any profile-dependent app modules. Changing
// accounts reloads the app so stale in-memory stores and callbacks are discarded.
let uid='';
export function selectProfile(value:string){uid=value;}
export function profileId(){return uid;}
export function scoped(key:string){return uid?'pv12:'+uid+':'+key:key;}
export function scopedDb(key:string){return uid?key+'-account-'+uid:key;}
let dbPromise:Promise<IDBDatabase>|undefined;
function db(){return dbPromise??=(new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('practivace-v12-local',1);r.onupgradeneeded=()=>r.result.createObjectStore('records');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);}).catch(e=>{dbPromise=undefined;throw e;}));}
export async function localGet<T>(key:string):Promise<T|undefined>{const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('records','readonly'),r=tx.objectStore('records').get(scoped(key));r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function localPut<T>(key:string,value:T){const d=await db();return new Promise<void>((resolve,reject)=>{const tx=d.transaction('records','readwrite');tx.objectStore('records').put(value,scoped(key));tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(tx.error??Error('Local storage failed'));});}
