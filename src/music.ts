import {evaluate} from './rhythm';
export const pick=<T,>(a:readonly T[]):T=>a[Math.floor(Math.random()*a.length)];
export const grade=evaluate;
export const names=['C','D','E','F','G','A','B'];
export type Quiz={prompt:string;choices:string[];answer:string;note?:number;clef?:'treble'|'bass'};
export function quiz():Quiz{const note=Math.floor(Math.random()*13)-2;const clef=pick(['treble','bass'] as const);return {prompt:'Identify the note',choices:names,answer:names[((note+(clef==='treble'?2:4))%7+7)%7],note,clef};}
