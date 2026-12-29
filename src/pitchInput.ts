const natural:Record<string,number>={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
export function midiForLetter(letter:string,octave:number,accidental=0){
 const base=natural[letter.toUpperCase()];
 if(base===undefined||!Number.isInteger(octave)||!Number.isInteger(accidental)||Math.abs(accidental)>2)throw Error('Use A–G, a valid octave and optional accidentals.');
 const midi=(octave+1)*12+base+accidental;
 if(midi<0||midi>127)throw Error('Pitch is outside the MIDI range.');
 return midi;
}
// Letter names use the current octave unless explicitly written. Commas,
// spaces, and semicolons separate chord tones; octave crossings are exact.
export function parsePitchInput(text:string,octave:number):number[]{
 const tokens=text.trim().split(/[\s,;]+/).filter(Boolean);
 if(!tokens.length)throw Error('Enter at least one pitch, e.g. C#4 E4 G4.');
 const results=tokens.map(token=>{
  const normalized=token.replace(/♯/g,'#').replace(/♭/g,'b').replace(/𝄪/g,'##').replace(/𝄫/g,'bb').replace(/♮/g,'');
  const match=/^([a-gA-G])([#]{1,2}|[bB]{1,2}|x)?(-?\d+)?$/.exec(normalized);
  if(!match)throw Error('Invalid pitch “'+token+'”. Use A–G, optional #/b, and an octave.');
  const acc=match[2]?.toLowerCase()??'',alter=acc==='x'?2:acc.startsWith('#')?acc.length:acc.startsWith('b')?-acc.length:0;
  return midiForLetter(match[1],match[3]===undefined?octave:Number(match[3]),alter);
 });
 return [...new Set(results)].sort((a,b)=>a-b);
}
