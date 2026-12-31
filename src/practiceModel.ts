export type Category='rhythm'|'notes'|'piece'|'theory'|'ear';
export type DayLog={day:string;category:Category;piece?:string;source?:string;ms:number};
export type TapDetail={id:string;lane?:string;onsetError:number|null;holdError:number|null;timing:string;holdCorrect:boolean|null};
export type RoutineStep={id:string;title:string;instructions:string;minutes:number};
export type Routine={id:string;name:string;steps:RoutineStep[];updatedAt:number};
export type Attempt={id:string;at:number;category:Category;piece?:string;label:string;accuracy:number;mode?:'tap'|'hold'|'pitch';bpm?:number;tapDetails?:TapDetail[];tapCount?:number;timing?:{perfect:number;onTime:number;earlyLate:number;missed:number;extra:number;holdErrors:number;bias:number|null}};
export type JournalNote={id:string;date:string;kind:'practice'|'teacher';piece:string;movement?:string;genre?:string;composer?:string;teacher?:string;tags?:string;text:string;updatedAt:number;minutes?:number;practiceCategory?:Category};
export type Tombstone={id:string;at:number};
export type RecordingMetadata={id:string;name:string;size:number;mime:string;date:string;title:string;piece:string;movement:string;genre:string;composer:string;notes:string;ext:string;updatedAt:number;driveId?:string};
export type Preference={id:'appearance'|'audio';value:string;updatedAt:number};
export type PracticeData={days:DayLog[];attempts:Attempt[];notes:JournalNote[];deletedNotes?:Tombstone[];recordings?:RecordingMetadata[];deletedRecordings?:Tombstone[];routines?:Routine[];deletedRoutines?:Tombstone[];preferences?:Preference[]};
export const EMPTY:PracticeData={days:[],attempts:[],notes:[]};
export const CATEGORY_LABELS:Record<Category,string>={rhythm:'Rhythm',notes:'Note reading',piece:'Piece practice',theory:'Earlier theory',ear:'Earlier ear training'};
export const ACTIVE_CATEGORIES:Category[]=['rhythm','notes','piece'];
export function dayKey(t=Date.now()){const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
export function splitDays(start:number,end:number,category:Category,piece?:string,source?:string):DayLog[]{
 const result:DayLog[]=[];while(start<end){const local=new Date(start);local.setHours(24,0,0,0);const until=Math.min(end,local.getTime());result.push({day:dayKey(start),category,piece,source,ms:until-start});start=until;}return result;
}
export function addDays(old:DayLog[],incoming:DayLog[]):DayLog[]{const result=[...old];for(const row of incoming){const i=result.findIndex(d=>d.day===row.day&&d.category===row.category&&(d.piece??'')===(row.piece??'')&&(d.source??'')===(row.source??''));if(i<0)result.push(row);else result[i]={...result[i],ms:result[i].ms+row.ms};}return result;}
export function report(data:PracticeData,period:string){const logged=data.notes.filter(n=>n.kind==='practice'&&Number.isFinite(n.minutes)&&n.minutes!>0).map(n=>({day:n.date,category:n.practiceCategory??'piece' as Category,piece:n.piece,ms:Math.round(n.minutes!*60000)}));const days=[...data.days,...logged].filter(x=>x.day.startsWith(period)),attempts=data.attempts.filter(x=>dayKey(x.at).startsWith(period)),notes=data.notes.filter(x=>x.date.startsWith(period)),totals=Object.fromEntries(Object.keys(CATEGORY_LABELS).map(k=>[k,0])) as Record<Category,number>,pieces:Record<string,number>=Object.create(null),buckets:Record<string,number>=Object.create(null);for(const d of days){totals[d.category]+=d.ms;if(d.piece)pieces[d.piece]=(pieces[d.piece]??0)+d.ms;const k=period.length===4?d.day.slice(0,7):d.day;buckets[k]=(buckets[k]??0)+d.ms;}return {days,attempts,notes,totals,pieces,buckets,total:Object.values(totals).reduce((a,b)=>a+b,0),accuracy:attempts.length?Math.round(attempts.reduce((a,b)=>a+b.accuracy,0)/attempts.length):null,activeDays:new Set(days.map(d=>d.day)).size};}
export function timeLabel(ms:number){const sec=Math.round(ms/1000),h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h?`${h}h ${m}m`:m?`${m}m ${s}s`:`${s}s`;}

export const JOURNAL_GENRES=['Sonata','Nocturne','Ballade','Waltz','Étude','Prelude','Fugue','Invention','Sinfonia','Scherzo','Polonaise','Mazurka','Concerto','Suite','Partita','Variation','Impromptu','Fantasia','Rhapsody','Toccata','Song','Hymn','Other'];
export const JOURNAL_COMPOSERS=['J. S. Bach','Beethoven','Chopin','Mozart','Haydn','Schubert','Schumann','Mendelssohn','Liszt','Brahms','Debussy','Ravel','Rachmaninoff','Prokofiev','Shostakovich','Scarlatti','Handel'];
export const JOURNAL_MOVEMENTS=['I','II','III','IV','V','VI'];
export const JOURNAL_FIELDS=['piece','movement','genre','composer','teacher','tags'] as const;
export type JournalField=typeof JOURNAL_FIELDS[number];
export function searchKey(value:string){return value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
export function journalMatches(note:JournalNote,query:string,kind:'all'|'practice'|'teacher'='all'){
 if(kind!=='all'&&note.kind!==kind)return false;
 const indexed=searchKey([note.date,note.kind,note.text,...JOURNAL_FIELDS.map(k=>note[k]??'')].join(' '));
 return searchKey(query).trim().split(/\s+/).every(word=>indexed.includes(word));
}
export function journalChoices(notes:JournalNote[],field:JournalField,additional:string[]=[]){
 const choices=new Map<string,string>();
 for(const value of [...additional,...notes.map(n=>n[field]??'')]){const clean=value.trim();if(clean&&!choices.has(searchKey(clean)))choices.set(searchKey(clean),clean);}
 return [...choices.values()].sort((a,b)=>a.localeCompare(b));
}
