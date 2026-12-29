import React from 'react';
import {View,ScrollView,Text as RNText,useWindowDimensions} from 'react-native';
import Svg,{G,Line,Path,Rect,Text} from 'react-native-svg';
import {glyphs,GlyphName} from './bravura';
import {Bar,Duration,Event,Exercise,Hand,boundaries,num,Feedback,tempoUnit} from './rhythm';

const ink='#17283a', highlight='#007b72', S=.045;
export function Glyph({name,x,y,scale=S,color=ink}:{name:GlyphName;x:number;y:number;scale?:number;color?:string}){
  return <Path d={glyphs[name].d} transform={`translate(${x} ${y}) scale(${scale} ${-scale})`} fill={color}/>;
}
function digits(n:number,x:number,y:number,scale=.035,color=ink){
  return String(n).split('').map((d,i)=><Glyph key={i} name={('digit'+d) as GlyphName} x={x+i*12} y={y} scale={scale} color={color}/>);
}
const head=(den:number):GlyphName=>den===1?'whole':den===2?'half':'black';
const flags=(den:number)=>Math.max(0,Math.log2(den)-2);
export function Symbol({e,x,y,beamed=false,color=ink,stemTop=y-34}:{e:Pick<Event,'den'|'dots'|'rest'>;x:number;y:number;beamed?:boolean;color?:string;stemTop?:number}){
  const h=head(e.den),w=glyphs[h].advance*S;
  const restName=('rest'+Math.log2(e.den)) as GlyphName;
  const dotX=x+(e.rest?glyphs[restName].advance*S:w)+4;
  return <G>
    {e.rest?<Glyph name={restName} x={x} y={y} color={color}/>:<>
      <Glyph name={h} x={x} y={y} color={color}/>
      {e.den>=2&&<Line x1={x+w-.9} x2={x+w-.9} y1={y} y2={stemTop} stroke={color} strokeWidth={1.6}/>}
      {!beamed&&flags(e.den)>0&&<Glyph name={('flag'+flags(e.den)) as GlyphName} x={x+w-.9} y={stemTop} color={color}/>}
    </>}
    {Array.from({length:e.dots},(_,i)=><Glyph key={i} name="dot" x={dotX+i*6} y={y-5} color={color}/>)}
  </G>;
}
export function DurationIcon({duration,color=ink}:{duration:Duration;color?:string}){
  return <Svg width={68} height={51} viewBox="0 0 68 51"><Symbol e={{...duration,rest:false}} x={4} y={37} color={color}/><Symbol e={{...duration,rest:true}} x={37} y={31} color={color}/></Svg>;
}
export function Staff({note,clef}:{note:number;clef:string}){
  const y=96-note*7;
  return <Svg width="100%" height={145} viewBox="0 0 300 145">
    {[0,1,2,3,4].map(i=><Line key={i} x1={20} x2={280} y1={96-i*14} y2={96-i*14} stroke={ink}/>)}
    <Glyph name={clef==='treble'?'treble':'bass'} x={28} y={clef==='treble'?82:54} scale={.056}/>
    {[-6,-4,-2,10,12,14].filter(i=>(i<0&&i>=note)||(i>8&&i<=note)).map(i=><Line key={i} x1={143} x2={169} y1={96-i*7} y2={96-i*7} stroke={ink}/>)}
    <Symbol e={{den:4,dots:0,rest:false}} x={150} y={y}/>
  </Svg>;
}
function beamGroups(bar:Bar){
  const edges=boundaries(bar.meter).map(x=>x/256);const groups:Event[][]=[];let current:Event[]=[];
  const beat=(e:Event)=>edges.findIndex((x,i)=>i<edges.length-1&&num(e.start)>=x-1e-10&&num(e.start)<edges[i+1]-1e-10);
  const flush=()=>{if(current.length>1)groups.push(current);current=[];};
  for(const e of bar.events){
    if(e.rest||e.den<8){flush();continue;}
    const prev=current[current.length-1];
    if(prev&&(prev.tuplet?.id!==e.tuplet?.id||(!e.tuplet&&beat(prev)!==beat(e))))flush();
    current.push(e);
  }
  flush();return groups;
}
function LineOfRhythm({bar,y,xOf,end,active,first,last,feedback,extras}:{bar:Bar;y:number;xOf:(e:Event)=>number;end:number;active:Set<string>;first:boolean;last:boolean;feedback:Feedback[];extras:number[]}){
  const groups=beamGroups(bar);const beamed=new Set(groups.flatMap(g=>g.map(e=>e.id)));
  const color=(e:Event)=>active.has(e.id)?highlight:ink;
  const stemX=(e:Event)=>xOf(e)+glyphs[head(e.den)].advance*S-.9;
  const tuplets:Record<string,Event[]>={};
  bar.events.forEach(e=>{if(e.tuplet)(tuplets[e.tuplet.id]??=[]).push(e);});
  return <G>
    <Line x1={7} x2={end} y1={y} y2={y} stroke="#9aaab6" strokeWidth={.9}/>
    <Line x1={end} x2={end} y1={y-14} y2={y+14} stroke={ink} strokeWidth={last?2:1.2}/>
    {first&&<>{digits(bar.meter.n,13,y-4)}{digits(bar.meter.d,13,y+13)}</>}
    {bar.events.map((e,i)=><G key={e.id}>
      <Symbol e={e} x={xOf(e)} y={y} beamed={beamed.has(e.id)} color={color(e)}/>
      {feedback.filter(f=>f.id===e.id).map(f=><Text key={f.id} x={xOf(e)+6} y={y+36} fontSize={18} fontWeight="bold" textAnchor="middle" fill={f.status==='correct'?'#087e70':'#d13b35'}>{f.status==='correct'?'✓':f.status==='missing'?'−':'×'}</Text>)}
      {e.tieTo&&<Path d={`M ${xOf(e)+8} ${y+8} Q ${(xOf(e)+(bar.events[i+1]?xOf(bar.events[i+1])+8:end))/2} ${y+22} ${bar.events[i+1]?xOf(bar.events[i+1])+6:end} ${y+8}`} stroke={color(e)} strokeWidth={1.5} fill="none"/>}
      {i===0&&e.tieFrom&&<Path d={`M 42 ${y+8} Q ${(42+xOf(e))/2} ${y+21} ${xOf(e)+6} ${y+8}`} stroke={ink} strokeWidth={1.5} fill="none"/>}
    </G>)}
    {extras.map((x,i)=><Text key={`extra-${i}`} x={x} y={y+51} fontSize={17} fill="#d13b35" textAnchor="middle">×</Text>)}
    {groups.map((g,i)=><G key={i}>
      {Array.from({length:Math.max(...g.map(e=>flags(e.den)))},(_,level)=>g.map((e,j)=>{
        if(flags(e.den)<=level)return null;
        const next=g[j+1],prev=g[j-1];
        const right=next&&flags(next.den)>level;
        const left=prev&&flags(prev.den)>level;
        if(!right&&left)return null;
        const x=stemX(e),dy=y-34+level*5;
        return <Line key={`${level}-${j}`} x1={x} x2={right?stemX(next):x+(next?8:-8)} y1={dy} y2={dy} stroke={ink} strokeWidth={3.5}/>;
      }))}
    </G>)}
    {Object.entries(tuplets).map(([id,es])=>{
      const a=xOf(es[0]),b=xOf(es[es.length-1])+14,mid=(a+b)/2,ty=y-45,t=es[0].tuplet!;
      const title=`${t.count}:${t.inTimeOf}`,gap=title.length*3.5;
      return <G key={id}><Path d={`M ${a} ${ty+5} V ${ty} H ${mid-gap} M ${mid+gap} ${ty} H ${b} V ${ty+5}`} stroke={ink} strokeWidth={1} fill="none"/><Text x={mid} y={ty+4} fontSize={11} fill={ink} textAnchor="middle">{title}</Text></G>;
    })}
  </G>;
}
export function RhythmScore({exercise,active=[],feedback=[],extraTaps={},bpm=80,currentMeasure=-1,onMeasureLayout}:{exercise:Exercise;active?:string[];feedback?:Feedback[];extraTaps?:Partial<Record<Hand,number[]>>;bpm?:number;currentMeasure?:number;onMeasureLayout?:(i:number,y:number,height:number)=>void}){
  const {width}=useWindowDimensions();const hands=(['right','left'] as Hand[]).filter(h=>exercise.parts[h]);
  return <View style={{gap:12}}>
    {exercise.meters.map((m,i)=>{
      const times=[...new Set(hands.flatMap(h=>exercise.parts[h]![i].events.map(e=>num(e.start))))].sort((a,b)=>a-b);
      const start=63, step=Math.max(37,(Math.min(width,560)-110)/Math.max(1,times.length));const end=start+times.length*step+12;
      const offset=exercise.meters.slice(0,i).reduce((sum,m,j)=>sum+(exercise.measureLengths?.[j]?num(exercise.measureLengths[j]):m.n/m.d)*60000/bpm/tempoUnit(m),0);const factor=60000/bpm/tempoUnit(m),len=exercise.measureLengths?.[i]?num(exercise.measureLengths[i]):m.n/m.d;const extraX=(ms:number)=>{const t=(ms-offset)/factor;const points=[...times,len];let j=points.findIndex(v=>v>t)-1;if(j<0)j=0;return start+(j+(t-points[j])/(points[j+1]-points[j]))*step;};
      const totalWidth=Math.max(300,end+12);const xOf=(e:Event)=>start+times.indexOf(num(e.start))*step;
      return <View key={i} onLayout={e=>onMeasureLayout?.(i,e.nativeEvent.layout.y,e.nativeEvent.layout.height)} style={{borderRadius:14,borderWidth:2,borderColor:currentMeasure===i?'#087e70':'#dce4e9',backgroundColor:currentMeasure===i?'#f1faf8':'white',padding:10}}>
        <RNText style={{color:'#526675',fontSize:12,fontWeight:'600'}}>Measure {exercise.measureLabels?.[i]??i+1} · {m.n}/{m.d} · {m.groups.join('+')}</RNText>
        <ScrollView horizontal showsHorizontalScrollIndicator={true}><Svg width={totalWidth} height={hands.length*132} viewBox={`0 0 ${totalWidth} ${hands.length*132}`}>
          {hands.map((h,j)=><G key={h}><Text x={9} y={j*132+13} fill="#526675" fontSize={11}>{h==='left'?'LH':'RH'}</Text><LineOfRhythm bar={exercise.parts[h]![i]} y={j*132+72} xOf={xOf} end={end} active={new Set(active)} first={true} last={i===exercise.meters.length-1} feedback={feedback} extras={(extraTaps[h]??[]).filter(t=>t>=offset&&t<offset+len*factor).map(extraX)}/></G>)}
        </Svg></ScrollView>
      </View>;
    })}
  </View>;
}
