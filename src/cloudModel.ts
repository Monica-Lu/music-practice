import {emptySync,validateSync,type SyncData} from '../shared/sync-core.mjs';
export const KINDS=['days','attempts','notes','deletedNotes','recordings','deletedRecordings','routines','deletedRoutines','preferences'] as const;
export type Kind=typeof KINDS[number];
export type Wire={kind:Kind;payload:string};
export function rowKey(kind:Kind,row:any){return kind==='days'?JSON.stringify([row.day,row.category,row.piece??'',row.source]):kind==='attempts'?row.id:JSON.stringify([row.id,row.updatedAt??row.at,row]);}
export function rowsFor(data:SyncData){return KINDS.flatMap(kind=>(data[kind]??[]).map(row=>({kind,row,key:rowKey(kind,row)})));}
export function decodeRow(value:unknown):SyncData|null{
 if(!value||typeof value!=='object')return null;
 const r=value as Wire;if(!KINDS.includes(r.kind)||typeof r.payload!=='string'||r.payload.length>230000)return null;
 try{const data={...emptySync(),[r.kind]:[JSON.parse(r.payload)]};return validateSync(data)?data:null;}catch{return null;}
}
