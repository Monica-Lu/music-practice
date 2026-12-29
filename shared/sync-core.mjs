// Shared deterministic single-owner merge. Each device retains its own cumulative
// day counters. Immutable attempts are deduplicated; edited records use timestamp
// and deterministic tie-break; tombstones prevent stale devices undoing deletion.
export const emptySync=()=>({days:[],attempts:[],notes:[],deletedNotes:[],recordings:[],deletedRecordings:[]});
const keyDay=d=>JSON.stringify([d.day,d.category,d.piece??'',d.source]);
const compare=(a,b)=>a<b?-1:a>b?1:0;
const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
function distinct(rows,key,choose){const map=new Map();for(const row of rows){const k=key(row),old=map.get(k);map.set(k,old?choose(old,row):row);}return [...map.entries()].sort(([a],[b])=>compare(a,b)).map(([,v])=>v);}
const tie=(a,b)=>compare(canonical(a),canonical(b))>=0?a:b;
const newer=(a,b)=>a.updatedAt===b.updatedAt?tie(a,b):a.updatedAt>b.updatedAt?a:b;
function versioned(a,b,ta,tb){const deleted=distinct([...ta,...tb],x=>x.id,(x,y)=>x.at>=y.at?x:y);const ids=new Map(deleted.map(x=>[x.id,x.at]));const rows=distinct([...a,...b],x=>x.id,newer).filter(x=>x.updatedAt>(ids.get(x.id)??-1));return [rows,deleted];}
export function normalizeSync(s,source){return {...emptySync(),...s,days:(s.days??[]).map(d=>({...d,source:d.source||source}))};}
export function mergeSync(a,b){
 const [notes,deletedNotes]=versioned(a.notes,b.notes,a.deletedNotes??[],b.deletedNotes??[]);
 const [recordings,deletedRecordings]=versioned(a.recordings??[],b.recordings??[],a.deletedRecordings??[],b.deletedRecordings??[]);
 return {days:distinct([...a.days,...b.days],keyDay,(x,y)=>x.ms===y.ms?tie(x,y):x.ms>y.ms?x:y),attempts:distinct([...a.attempts,...b.attempts],x=>x.id,tie).sort((a,b)=>b.at-a.at||compare(a.id,b.id)),notes,deletedNotes,recordings,deletedRecordings};
}
export function sameSync(a,b){return canonical(a)===canonical(b);}
export const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(v);
const str=(v,n)=>typeof v==='string'&&v.length<=n;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'));
const ts=v=>Number.isSafeInteger(v)&&v>=0&&v<=8640000000000000;
const cat=v=>['rhythm','notes','piece','theory','ear'].includes(v);
const tomb=x=>x&&validId(x.id)&&ts(x.at);
export function validateSync(p){
 return !!p&&['days','attempts','notes','deletedNotes','recordings','deletedRecordings'].every(k=>Array.isArray(p[k])&&p[k].length<=50000)&&
 p.days.every(d=>d&&date(d.day)&&cat(d.category)&&str(d.piece??'',1000)&&validId(d.source)&&Number.isSafeInteger(d.ms)&&d.ms>=0&&d.ms<=172800000)&&
 p.attempts.every(a=>a&&validId(a.id)&&ts(a.at)&&cat(a.category)&&str(a.label,10000)&&str(a.piece??'',1000)&&Number.isFinite(a.accuracy)&&a.accuracy>=0&&a.accuracy<=100)&&
 p.notes.every(n=>n&&validId(n.id)&&date(n.date)&&['practice','teacher'].includes(n.kind)&&str(n.text,100000)&&['piece','movement','genre','composer','teacher','tags'].every(k=>str(n[k]??'',1000))&&ts(n.updatedAt))&&
 p.recordings.every(r=>r&&validId(r.id)&&date(r.date)&&ts(r.updatedAt)&&Number.isSafeInteger(r.size)&&r.size>0&&r.size<=2*1024**3&&typeof r.mime==='string'&&/^(audio|video)\/[a-zA-Z0-9.+_-]+$/.test(r.mime)&&['name','title','piece','movement','genre','composer','ext','notes'].every(k=>str(r[k]??'',k==='notes'?100000:1000))&&(!r.driveId||validId(r.driveId)))&&
 p.deletedNotes.every(tomb)&&p.deletedRecordings.every(tomb);
}
