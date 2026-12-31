import type {PracticeData} from '../src/practiceModel';
export type SyncData=Required<Omit<PracticeData,'routines'|'deletedRoutines'|'preferences'>>&Pick<PracticeData,'routines'|'deletedRoutines'|'preferences'>;
export function emptySync():SyncData;
export function normalizeSync(s:PracticeData,source:string):SyncData;
export function mergeSync(a:SyncData,b:SyncData):SyncData;
export function sameSync(a:SyncData,b:SyncData):boolean;
export function validateSync(p:unknown):p is SyncData;
export function validId(v:unknown):v is string;
