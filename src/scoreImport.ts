import {DOMParser,type Element} from '@xmldom/xmldom';
import {unzipSync,strFromU8} from 'fflate';
import {frac,add,num,equal,meterFrom,DURATIONS,type Fraction,type Meter,type Event,type Exercise,type Hand,type Lane,type HandMode} from './rhythm.ts';

export type Pitch={step:string;alter:number;octave:number;midi:number};
export type ScoreNote={start:Fraction;duration:Fraction;staff:number;voice:string;pitch?:Pitch;rest:boolean;den:number;dots:number;tieStart:boolean;tieStop:boolean;tuplet?:{count:number;inTimeOf:number}};
export type ScoreMeasure={number:string;meter:Meter;length:Fraction;notes:ScoreNote[];issue?:string};
export type ScorePart={id:string;name:string;staffs:number[];measures:ScoreMeasure[]};
export type ImportedScore={title:string;parts:ScorePart[];warnings:string[]};
export type PitchGroup={measure:string;notes:Partial<Record<Hand,Pitch[]>>};
const MAX_BYTES=12*1024*1024;
const child=(e:Element|null,name:string)=>e?children(e,name)[0]??null:null;
function children(e:Element,name?:string):Element[]{const out:Element[]=[];for(let i=0;i<e.childNodes.length;i++){const n=e.childNodes.item(i);if(n?.nodeType===1&&(!name||(n as Element).localName===name))out.push(n as Element);}return out;}
const txt=(e:Element|null,name:string,fallback='')=>child(e,name)?.textContent?.trim()??fallback;
const diff=(a:Fraction,b:Fraction)=>add(a,frac(-b.n,b.d));
const compare=(a:Fraction,b:Fraction)=>a.n*b.d-b.n*a.d;
const types:Record<string,number>={'whole':1,'half':2,'quarter':4,'eighth':8,'16th':16,'32nd':32,'64th':64};
const semitones:Record<string,number>={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function xmlRoot(xml:string):Element{
 if(xml.length>MAX_BYTES)throw Error('Score is too large (12 MB limit).');
 if(/<!ENTITY\b/i.test(xml))throw Error('XML entity declarations are not supported.');
 const doc=new DOMParser({onError:(level,msg)=>{if(level!=='warning')throw Error(msg);}}).parseFromString(xml,'application/xml');
 if(!doc.documentElement)throw Error('Empty XML document.');return doc.documentElement;
}
export function decodeScore(bytes:Uint8Array,name:string):string{
 if(bytes.length>MAX_BYTES)throw Error('File is too large (12 MB limit).');
 if(name.toLowerCase().endsWith('.pdf')||/\.(png|jpe?g|heic)$/i.test(name))throw Error('PDF/image recognition is not included yet. Export the score as MusicXML (.musicxml, .xml or .mxl).');
 if(bytes[0]===0x50&&bytes[1]===0x4b){
  let total=0;const zip=unzipSync(bytes,{filter:f=>{total+=f.originalSize;if(total>MAX_BYTES)throw Error('Compressed score expands beyond 12 MB.');return /\.xml$|\.musicxml$/i.test(f.name);}});
  const container=zip['META-INF/container.xml'];let path='';
  if(container){const root=xmlRoot(strFromU8(container));path=child(child(root,'rootfiles'),'rootfile')?.getAttribute('full-path')??'';}
  if(!path)path=Object.keys(zip).find(k=>!k.startsWith('META-INF/')&&/\.musicxml$|\.xml$/i.test(k))??'';
  if(!zip[path])throw Error('No MusicXML score found in archive.');return strFromU8(zip[path]);
 }
 return strFromU8(bytes);
}
function denAndDots(note:Element,duration:Fraction,normal?:{count:number;inTimeOf:number}){
 const d=types[txt(note,'type')],dots=children(note,'dot').length;
 const written=normal?num(duration)*normal.count/normal.inTimeOf:num(duration);
 if(d&&dots<=2&&Math.abs((1/d)*(dots===0?1:dots===1?1.5:1.75)-written)<1e-9)return {den:d,dots};
 const match=DURATIONS.find(x=>Math.abs(x.ticks/256-written)<1e-9);
 if(match)return {den:match.den,dots:match.dots};
 // The rhythm projection may split an untyped measure rest into shorter rests.
 return {den:0,dots:0};
}
export function parseMusicXML(xml:string):ImportedScore{
 const root=xmlRoot(xml);
 if(root.localName!=='score-partwise')throw Error('Use partwise MusicXML. Timewise MusicXML, PDF and images are not supported.');
 const title=txt(child(root,'work'),'work-title')||txt(root,'movement-title')||'Imported score';
 const names=new Map(children(child(root,'part-list')??root,'score-part').map(p=>[p.getAttribute('id')??'',txt(p,'part-name','Part')]));
 const warnings=new Set<string>();
 const parts=children(root,'part').map((p,pi):ScorePart=>{
  let divisions=1,meter=meterFrom('4/4');const staffs=new Set<number>();
  const measures=children(p,'measure').map((m,mi):ScoreMeasure=>{
   let cursor=frac(0),furthest=frac(0),lastStart=frac(0),notes:ScoreNote[]=[];
   const label=m.getAttribute("number")??String(mi+1);let issue:string|undefined;
   try{for(const e of children(m)){
    switch(e.localName){
     case 'attributes':{
      const div=Number(txt(e,'divisions',String(divisions)));if(!Number.isSafeInteger(div)||div<1||div>1000000)throw Error('Invalid divisions in measure '+(mi+1));divisions=div;
      const time=child(e,'time');if(time){const beatText=txt(time,'beats'),d=txt(time,'beat-type');if(children(time,'beats').length!==1||children(time,'beat-type').length!==1)throw Error('Multiple simultaneous time-signature components are not supported.');const groups=beatText.split('+').map(Number);meter=meterFrom(groups.reduce((a,b)=>a+b,0)+'/'+d,groups.length>1?beatText:undefined);}
      const count=Number(txt(e,'staves','1'));if(Number.isInteger(count)&&count>=1&&count<=16)for(let i=1;i<=count;i++)staffs.add(i);
      break;
     }
     case 'backup':case 'forward':{
      const raw=Number(txt(e,'duration'));if(!Number.isSafeInteger(raw)||raw<0)throw Error('Invalid backup/forward duration.');
      cursor=add(cursor,frac((e.localName==='backup'?-1:1)*raw,divisions*4));if(cursor.n<0)throw Error('Invalid negative measure position.');if(compare(cursor,furthest)>0)furthest=cursor;break;
     }
     case 'note':{
      if(child(e,'grace')){warnings.add('Grace notes are omitted.');break;}
      const raw=Number(txt(e,'duration'));let duration:Fraction;
      if(!Number.isSafeInteger(raw)||raw<=0){
       if(child(e,'rest')?.getAttribute('measure')==='yes'&&raw===0){
        warnings.add('Part '+(pi+1)+', measure '+label+': zero-duration full-measure rest; check the scan. This measure is excluded from practice.');
       }else warnings.add('Part '+(pi+1)+', measure '+label+': invalid note duration. This measure is excluded from practice.');
       issue='Invalid or zero note duration; review original notation.';break;
      }else duration=frac(raw,divisions*4);
      const chord=!!child(e,'chord'),start=chord?lastStart:cursor;
      if(!chord){lastStart=cursor;cursor=add(cursor,duration);}const finish=add(start,duration);if(compare(finish,furthest)>0)furthest=finish;
      const staff=Number(txt(e,'staff','1'));if(!Number.isInteger(staff)||staff<1||staff>16)throw Error('Invalid staff number.');staffs.add(staff);
      const rest=!!child(e,'rest'),pitchNode=child(e,'pitch');if(!rest&&!pitchNode){warnings.add('Unpitched notes are omitted.');break;}
      let pitch:Pitch|undefined;
      if(pitchNode){const step=txt(pitchNode,'step'),alter=Number(txt(pitchNode,'alter','0')),octave=Number(txt(pitchNode,'octave'));const midi=(octave+1)*12+semitones[step]+alter;if(!Number.isInteger(midi)||midi<0||midi>127||!Number.isInteger(alter)||Math.abs(alter)>2||!Number.isInteger(octave))throw Error('Only conventional semitone pitches and double accidentals are supported.');pitch={step,alter,octave,midi};}
      const tm=child(e,'time-modification');let tuplet:ScoreNote['tuplet'];
      if(tm){const count=Number(txt(tm,'actual-notes')),inTimeOf=Number(txt(tm,'normal-notes'));if(Number.isInteger(count)&&count>0&&Number.isInteger(inTimeOf)&&inTimeOf>0)tuplet={count,inTimeOf};}
      const tieTypes=children(e,'tie').map(t=>t.getAttribute('type'));const notationTies=child(e,'notations');if(notationTies)tieTypes.push(...children(notationTies,'tied').map(t=>t.getAttribute('type')));
      const written=denAndDots(e,duration,tuplet);const xmlType=types[txt(e,'type')];if(xmlType&&(written.den!==xmlType||written.dots!==children(e,'dot').length))warnings.add('Some written glyphs disagree with MusicXML durations. Rhythm practice uses exact recorded durations; review the source scan if notation looks unexpected.');
      notes.push({start,duration,staff,voice:txt(e,'voice','1'),pitch,rest, ...written,tieStart:tieTypes.includes('start'),tieStop:tieTypes.includes('stop'),tuplet});break;
     }
     case 'barline':if(child(e,'repeat'))warnings.add('Repeats are practiced in written order; playback does not expand repeats.');break;
    }
   }
   }catch(e){issue=e instanceof Error?e.message:String(e);warnings.add('Part '+(pi+1)+', measure '+label+': '+issue+' Excluded from practice.');}
   const nominal=frac(meter.n,meter.d),implicit=m.getAttribute('implicit')==='yes',actual=(furthest.n>0&&(implicit||mi===0||compare(furthest,nominal)>0))?furthest:nominal;
   if(!notes.length&&!issue){issue='No recognized notes or rests; review the scan.';warnings.add('Part '+(pi+1)+', measure '+label+': empty measure; excluded from practice.');}
   return {number:label,meter,length:actual,notes,issue};
  });
  return {id:p.getAttribute('id')??String(pi),name:names.get(p.getAttribute('id')??'')??'Part '+(pi+1),staffs:[...staffs].sort((a,b)=>a-b),measures};
 }).filter(p=>p.measures.length);
 if(!parts.length)throw Error('Score contains no measures.');
 return {title,parts,warnings:[...warnings]};
}
export type Selection={start:number;end:number;hands:HandMode;rightStaff:number;leftStaff:number;simplifyOverlaps?:boolean;independentVoices?:boolean;allowSilent?:boolean};
function selectedHands(s:Selection):{hand:Hand;staff:number}[]{return (s.hands==='both'?['left','right']:[s.hands] as Hand[]).map(h=>({hand:h as Hand,staff:h==='left'?s.leftStaff:s.rightStaff}));}
function range(part:ScorePart,s:Selection){
 if(!Number.isInteger(s.start)||!Number.isInteger(s.end)||s.start<1||s.end<s.start||s.end>part.measures.length||s.end-s.start>=32)throw Error('Select a valid range of 1–32 measures.');
 if(s.hands==='both'&&s.leftStaff===s.rightStaff)throw Error('Choose two different staves for two-hand practice.');
 if(selectedHands(s).some(h=>!part.staffs.includes(h.staff)))throw Error('Select a staff present in this part.');
 const selected=part.measures.slice(s.start-1,s.end);const bad=selected.filter(m=>m.issue);if(bad.length)throw Error('Review or skip measure(s) '+bad.map(m=>m.number).join(', ')+': '+bad[0].issue);return selected;
}
function gapEvents(from:Fraction,to:Fraction,prefix:string,rests:ScoreNote[]):Event[]{
 const out:Event[]=[];let at=from;
 while(compare(at,to)<0){
  const exact=rests.find(r=>equal(r.start,at)&&compare(add(at,r.duration),to)<=0&&r.den);
  if(exact){out.push({id:prefix+'-'+out.length,start:at,duration:exact.duration,rest:true,den:exact.den,dots:exact.dots,tuplet:exact.tuplet?{...exact.tuplet,id:prefix+'-tuplet-'+out.length,index:0}:undefined});at=add(at,exact.duration);continue;}
  const remaining=diff(to,at);
  if(out.length>=512)throw Error('Too many events in a single measure. Try pitch-only practice.');
  const ordered=[...DURATIONS].sort((a,b)=>b.ticks-a.ticks);
  // A recorded gap may be exactly a tuplet rest, even when Audiveris omitted
  // the rest glyph or truncation of an overlapping voice creates a new gap.
  // Derive a bounded ratio from the exact duration, never round its timing.
  const straight=ordered.find(d=>equal(frac(d.ticks,256),remaining));
  const candidates=straight?[]:ordered.flatMap(d=>{
    let ratio:Fraction;try{ratio=frac(remaining.n*256,remaining.d*d.ticks);}catch{return [];}
    if(ratio.d<2||ratio.d>16||ratio.n<1||ratio.n>16)return [];
    return [{d,ratio,rank:Math.abs(Math.log2(num(ratio)))*5+d.dots*.4+(ratio.d+ratio.n)*.025}];
  }).sort((a,b)=>a.rank-b.rank);
  if(straight||(candidates.length>0&&!Number.isInteger(Math.log2(remaining.d)))){
   const c=candidates[0],d=straight??c.d;
   out.push({id:prefix+'-'+out.length,start:at,duration:remaining,den:d.den,dots:d.dots,rest:true,tuplet:straight?undefined:{count:c.ratio.d,inTimeOf:c.ratio.n,id:prefix+'-inferred-'+out.length,index:0}});
   at=to;continue;
  }
  const d=ordered.find(d=>compare(frac(d.ticks,256),remaining)<=0);
  if(!d)throw Error('A fractional gap cannot be represented by the available rest glyphs. Try pitch-only practice.');
  const duration=frac(d.ticks,256);out.push({id:prefix+'-'+out.length,start:at,duration,den:d.den,dots:d.dots,rest:true});at=add(at,duration);
 }
 return out;
}
export function toRhythm(part:ScorePart,s:Selection):Exercise{
 const measures=range(part,s),parts:Exercise['parts']={};
 if(s.independentVoices)return splitRhythm(measures,s);
 for(const {hand,staff} of selectedHands(s)){
  let prior:Event|undefined,priorTie=false;
  parts[hand]=measures.map((m,mi)=>{
   const notes=m.notes.filter(n=>n.staff===staff),rests=notes.filter(n=>n.rest),byStart=new Map<number,ScoreNote[]>();
   for(const n of notes.filter(n=>!n.rest)){const key=num(n.start);byStart.set(key,[...(byStart.get(key)??[]),n]);}
   const groups=[...byStart.values()].sort((a,b)=>compare(a[0].start,b[0].start));let at=frac(0);const events:Event[]=[];
   for(let gi=0;gi<groups.length;gi++){
    const g=groups[gi],first=g[0],longest=g.reduce((a,b)=>compare(a.duration,b.duration)>=0?a:b);
    const next=groups[gi+1]?.[0].start,rawEnd=add(first.start,longest.duration);
    const overlap=!!next&&compare(rawEnd,next)>0,unequal=g.some(n=>!equal(n.duration,first.duration));
    if(compare(first.start,at)<0||((overlap||unequal)&&!s.simplifyOverlaps))throw Error('Measure '+m.number+' has overlapping independent voices or unequal chord lengths on staff '+staff+'. Choose Independent voices (2 pads per hand), simplified overlaps, or pitch-only.');
    if(compare(first.start,at)>0){events.push(...gapEvents(at,first.start,hand+'-'+mi+'-gap-'+events.length,rests));prior=undefined;priorTie=false;}
    const finish=overlap?next!:rawEnd,duration=diff(finish,first.start);
    const repr=g.find(n=>equal(n.duration,duration)&&n.den);
    let made:Event[];
    if(repr){made=[{id:hand+'-'+mi+'-note-'+events.length,start:first.start,duration,den:repr.den,dots:repr.dots,rest:false,tuplet:repr.tuplet?{...repr.tuplet,id:'',index:0}:undefined}];}
    else if(s.simplifyOverlaps||!overlap&&!unequal){made=gapEvents(first.start,finish,hand+'-'+mi+'-project-'+events.length,[]).map((e,i,a)=>({...e,rest:false,tieFrom:i>0,tieTo:i<a.length-1}));}
    else throw Error('Unsupported written note duration in measure '+m.number+'. Try pitch-only.');
    if(prior&&priorTie&&g.every(n=>n.tieStop)){made[0].tieFrom=true;prior.tieTo=true;}
    events.push(...made);prior=made[made.length-1];priorTie=!overlap&&g.every(n=>n.tieStart);at=finish;
   }
   if(compare(at,m.length)>0)throw Error('Measure '+m.number+' exceeds its recorded duration.');
   if(compare(at,m.length)<0){events.push(...gapEvents(at,m.length,hand+'-'+mi+'-end',rests));prior=undefined;priorTie=false;}
   // Group adjacent equal-ratio tuplet notes/rests into written blocks.
   let index=0,id=0,last='';
   for(const e of events){if(e.tuplet){const key=e.tuplet.count+':'+e.tuplet.inTimeOf;if(key!==last||index>=e.tuplet.count){index=0;id++;}e.tuplet.id=hand+'-'+mi+'-tuplet-'+id;e.tuplet.index=index++;last=key;}else{last='';index=0;}}
   return {meter:m.meter,events};
  });
 }
 if(!s.allowSilent&&!Object.values(parts).some(b=>b.some(m=>m.events.some(e=>!e.rest&&!e.tieFrom))))throw Error('No playable notes in that selection.');
 return {parts,meters:measures.map(m=>m.meter),measureLengths:measures.map(m=>m.length),measureLabels:measures.map(m=>m.number)};
}
// Preserve the actual time intervals. Chords with equal duration in a
// single MusicXML voice become one attack; unequal lengths get separate lanes.
type NoteGroup={first:ScoreNote;notes:ScoreNote[]};
function splitRhythm(measures:ScoreMeasure[],s:Selection):Exercise{
 const parts:Exercise['parts']={};
 for(const {hand,staff} of selectedHands(s)){
  const lanes:Lane[]=[hand,hand==='left'?'left2':'right2'];
  const bars:[{meter:Meter;events:Event[]}[],{meter:Meter;events:Event[]}[]]=[[],[]];
  const pref=new Map<string,number>();
  const previous:[{group:NoteGroup;event:Event}|undefined,{group:NoteGroup;event:Event}|undefined]=[undefined,undefined];
  let secondUsed=false;
  const signature=(g:NoteGroup)=>g.notes.map(n=>n.pitch?.midi??-1).sort((a,b)=>a-b).join(',');
  const tied=(a:NoteGroup,b:NoteGroup)=>a.first.voice===b.first.voice&&a.notes.every(n=>n.tieStart)&&b.notes.every(n=>n.tieStop)&&signature(a)===signature(b);
  for(const [mi,m] of measures.entries()){
   const notes=m.notes.filter(n=>n.staff===staff),groups=new Map<string,NoteGroup>();
   for(const n of notes.filter(n=>!n.rest)){
    const key=[n.voice,n.start.n,n.start.d,n.duration.n,n.duration.d,n.tieStart,n.tieStop].join('/');
    const g=groups.get(key);if(g)g.notes.push(n);else groups.set(key,{first:n,notes:[n]});
   }
   const ordered=[...groups.values()].sort((a,b)=>compare(a.first.start,b.first.start)||Number(b.first.tieStop)-Number(a.first.tieStop)||a.first.voice.localeCompare(b.first.voice,undefined,{numeric:true})||compare(b.first.duration,a.first.duration));
   const ends=[frac(0),frac(0)],events:[Event[],Event[]]=[[],[]],laneVoices=[new Set<string>(),new Set<string>()];
   for(const g of ordered){
    const n=g.first,finish=add(n.start,n.duration);
    if(compare(finish,m.length)>0)throw Error('Measure '+m.number+' exceeds its recorded duration.');
    const free=[0,1].filter(i=>compare(ends[i],n.start)<=0);
    const tieLane=free.find(i=>previous[i]&&equal(ends[i],n.start)&&tied(previous[i]!.group,g));
    const preferred=pref.get(n.voice);
    // Keep a voice in its usual lane whenever possible. Unequal chord
    // lengths may need a spare lane, even when the voice IDs are identical.
    const i=tieLane??(preferred!==undefined&&free.includes(preferred)?preferred:free[0]);
    if(i===undefined)throw Error('Measure '+m.number+' has more than two simultaneous independent note lengths on staff '+staff+'. Select a smaller section, simplify overlaps, or use pitch-only.');
    if(i===1)secondUsed=true;
    if(!pref.has(n.voice))pref.set(n.voice,i);
    laneVoices[i].add(n.voice);
    const prefix=lanes[i]+'-'+mi;
    if(compare(ends[i],n.start)<0){events[i].push(...gapEvents(ends[i],n.start,prefix+'-gap-'+events[i].length,notes.filter(r=>r.rest&&r.voice===n.voice)));previous[i]=undefined;}
    const repr=g.notes.find(x=>x.den);
    const made:Event[]=repr?[{id:prefix+'-note-'+events[i].length,start:n.start,duration:n.duration,den:repr.den,dots:repr.dots,rest:false,tuplet:repr.tuplet?{...repr.tuplet,id:'',index:0}:undefined}]:gapEvents(n.start,finish,prefix+'-written-'+events[i].length,[]).map((e,j,a)=>({...e,rest:false,tieFrom:j>0,tieTo:j<a.length-1}));
    if(previous[i]&&equal(ends[i],n.start)&&tied(previous[i]!.group,g)){made[0].tieFrom=true;previous[i]!.event.tieTo=true;}
    events[i].push(...made);previous[i]={group:g,event:made[made.length-1]};ends[i]=finish;
   }
   for(let i=0;i<2;i++){
    const prefix=lanes[i]+'-'+mi,rests=notes.filter(r=>r.rest&&(laneVoices[i].has(r.voice)||pref.get(r.voice)===i));
    if(compare(ends[i],m.length)<0){events[i].push(...gapEvents(ends[i],m.length,prefix+'-end',rests));previous[i]=undefined;}
    let index=0,id=0,last='';
    for(const e of events[i]){if(e.tuplet){const key=e.tuplet.count+':'+e.tuplet.inTimeOf;if(key!==last||index>=e.tuplet.count){index=0;id++;}e.tuplet.id=prefix+'-tuplet-'+id;e.tuplet.index=index++;last=key;}else{last='';index=0;}}
    bars[i].push({meter:m.meter,events:events[i]});
   }
  }
  parts[lanes[0]]=bars[0];if(secondUsed)parts[lanes[1]]=bars[1];
 }
 if(!s.allowSilent&&!Object.values(parts).some(b=>b.some(m=>m.events.some(e=>!e.rest&&!e.tieFrom))))throw Error('No playable notes in that selection.');
 return {parts,meters:measures.map(m=>m.meter),measureLengths:measures.map(m=>m.length),measureLabels:measures.map(m=>m.number),independentVoices:true};
}
export function toPitchGroups(part:ScorePart,s:Selection):PitchGroup[]{
 const measures=range(part,s),out:PitchGroup[]=[];
 for(const m of measures){const byStart=new Map<number,PitchGroup>();
  for(const {hand,staff} of selectedHands(s))for(const n of m.notes){if(n.staff!==staff||!n.pitch||n.rest||n.tieStop)continue;
   const key=num(n.start),g=byStart.get(key)??{measure:m.number,notes:{}};
   const notes=g.notes[hand]??[];if(!notes.some(p=>p.midi===n.pitch!.midi))notes.push(n.pitch);g.notes[hand]=notes;byStart.set(key,g);
  }
  out.push(...[...byStart.entries()].sort((a,b)=>a[0]-b[0]).map(x=>x[1]));
 }
 if(!out.length&&!s.allowSilent)throw Error('No pitched attacks in that selection.');
 return out;
}

export type PracticeSection={start:number;end:number;firstLabel:string;lastLabel:string};
export type ReviewMeasure={position:number;label:string;reason:string};
// Deliberately separate invalid measures rather than deleting them from the
// MusicXML or splicing unrelated bars into a synthetic continuous exercise.
// Chunking also prevents very long score ranges from becoming huge timer/DOM jobs.
export function planPracticeSections(part:ScorePart,selection:Selection,mode:'rhythm'|'pitch',chunkSize=16):{sections:PracticeSection[];excluded:ReviewMeasure[]}{
 const {start,end}=selection;
 if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<start||end>part.measures.length)throw Error('Select a valid start and end position in this part.');
 if(!Number.isInteger(chunkSize)||chunkSize<1||chunkSize>32)throw Error('Section length must be 1–32 measures.');
 const sections:PracticeSection[]=[],excluded:ReviewMeasure[]=[];let runStart=0,runEnd=0;
 function flush(){
  if(!runStart)return;
  const firstLabel=part.measures[runStart-1].number,lastLabel=part.measures[runEnd-1].number;
  try{const settings={...selection,start:runStart,end:runEnd,allowSilent:false};if(mode==='rhythm')toRhythm(part,settings);else toPitchGroups(part,settings);sections.push({start:runStart,end:runEnd,firstLabel,lastLabel});}
  catch(e){const reason=e instanceof Error?e.message:String(e);for(let i=runStart;i<=runEnd;i++)excluded.push({position:i,label:part.measures[i-1].number,reason});}
  runStart=0;runEnd=0;
 }
 for(let i=start;i<=end;i++){
  const measure=part.measures[i-1];
  try{const single={...selection,start:i,end:i,allowSilent:true};if(mode==='rhythm')toRhythm(part,single);else toPitchGroups(part,single);
   if(!runStart)runStart=i;runEnd=i;if(runEnd-runStart+1>=chunkSize)flush();
  }catch(e){flush();excluded.push({position:i,label:measure.number,reason:e instanceof Error?e.message:String(e)});}
 }
 flush();return {sections,excluded};
}
