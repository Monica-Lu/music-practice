import {theme} from './theme';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {View,ScrollView,Text as RNText,useWindowDimensions,Pressable,Platform} from 'react-native';
import Svg,{G,Line,Path,Rect,Text} from 'react-native-svg';
import {glyphs,GlyphName} from './bravura';
import {Bar,Duration,Event,Exercise,Lane,LANES,laneLabel,boundaries,num,Feedback,tempoUnit} from './rhythm';

import {clockMs,clampScroll,followScoreX,type ScoreClock} from "./scoreScroll";
const ink=theme.notation, highlight=theme.accent, S=.045;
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
    <Line x1={7} x2={end} y1={y} y2={y} stroke={theme.staffLine} strokeWidth={.9}/>
    <Line x1={end} x2={end} y1={y-14} y2={y+14} stroke={ink} strokeWidth={last?2:1.2}/>
    {first&&<>{digits(bar.meter.n,13,y-4)}{digits(bar.meter.d,13,y+13)}</>}
    {bar.events.map((e,i)=><G key={e.id}>
      <Symbol e={e} x={xOf(e)} y={y} beamed={beamed.has(e.id)} color={color(e)}/>
      {feedback.filter(f=>f.id===e.id).map(f=><Text key={f.id} x={xOf(e)+6} y={y+32} fontSize={18} fontWeight="bold" textAnchor="middle" fill={f.status==='correct'?theme.success:theme.error}>{f.status==='correct'?'✓':f.status==='missing'?'−':'×'}</Text>)}
      {e.tieTo&&<Path d={`M ${xOf(e)+8} ${y+8} Q ${(xOf(e)+(bar.events[i+1]?xOf(bar.events[i+1])+8:end))/2} ${y+22} ${bar.events[i+1]?xOf(bar.events[i+1])+6:end} ${y+8}`} stroke={color(e)} strokeWidth={1.5} fill="none"/>}
      {i===0&&e.tieFrom&&<Path d={`M 42 ${y+8} Q ${(42+xOf(e))/2} ${y+21} ${xOf(e)+6} ${y+8}`} stroke={ink} strokeWidth={1.5} fill="none"/>}
    </G>)}
    {extras.map((x,i)=><Text key={`extra-${i}`} x={x} y={y+43} fontSize={17} fill={theme.error} textAnchor="middle">×</Text>)}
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
      const title=t.inTimeOf===2&&t.count===3?'3':t.count+':'+t.inTimeOf,gap=title.length*3.5;
      return <G key={id}>{es.length>1&&<Path d={`M ${a} ${ty+5} V ${ty} H ${mid-gap} M ${mid+gap} ${ty} H ${b} V ${ty+5}`} stroke={ink} strokeWidth={1} fill="none"/>}<Text x={mid} y={ty+4} fontSize={11} fill={ink} textAnchor="middle">{title}</Text></G>;
    })}
  </G>;
}
type ScoreProps={exercise:Exercise;active?:string[];feedback?:Feedback[];extraTaps?:Partial<Record<Lane,number[]>>;bpm?:number;currentMeasure?:number;playheadMs?:number;clock?:ScoreClock;follow?:boolean;onMeasureLayout?:(i:number,y:number,height:number)=>void};
function MeasureCard({exercise,i,active,feedback,extraTaps,bpm,currentMeasure,playheadMs,clock,follow,onMeasureLayout}:{exercise:Exercise;i:number;active:string[];feedback:Feedback[];extraTaps:Partial<Record<Lane,number[]>>;bpm:number;currentMeasure:number;playheadMs:number;clock?:ScoreClock;follow:boolean;onMeasureLayout?:ScoreProps['onMeasureLayout']}){
 const {width}=useWindowDimensions(),[available,setAvailable]=useState(Math.max(100,Math.min(790,width-52))),scroll=useRef<React.ComponentRef<typeof ScrollView>>(null),scrolled=useRef(0);
 const hands=(['right','right2','left','left2'] as Lane[]).filter(h=>exercise.parts[h]),m=exercise.meters[i],len=exercise.measureLengths?.[i]?num(exercise.measureLengths[i]):m.n/m.d;
 const beatTimes=boundaries(m).map(v=>v/256).filter(v=>v<len-1e-9);
 const events=hands.flatMap(h=>exercise.parts[h]![i].events);
 const times=[...new Set([0,...beatTimes,...events.map(e=>num(e.start)),len])].sort((a,b)=>a-b);
 const start=61,points=[start],minSpacing=26;
 for(let j=0;j<times.length-1;j++){
  const here=events.filter(e=>Math.abs(num(e.start)-times[j])<1e-10);
  const dots=Math.max(0,...here.map(e=>e.dots)),flag=here.some(e=>e.den>=8&&!e.rest)?5:0;
  points.push(points[j]+Math.max(minSpacing+dots*6+flag,(times[j+1]-times[j])*330));
 }
 const natural=points.at(-1)!+18,totalWidth=Math.max(available,natural,220),stretch=Math.max(1,(totalWidth-start-18)/(points.at(-1)!-start));
 const locations=points.map(x=>start+(x-start)*stretch),end=locations.at(-1)!;
 const xAt=(t:number)=>{if(t<=0)return start;if(t>=len)return end;let j=times.findIndex(v=>v>t)-1;j=Math.max(0,j);return locations[j]+(locations[j+1]-locations[j])*(t-times[j])/(times[j+1]-times[j]);};
 const xOf=(e:Event)=>xAt(num(e.start));
 const offset=exercise.meters.slice(0,i).reduce((sum,m,j)=>sum+(exercise.measureLengths?.[j]?num(exercise.measureLengths[j]):m.n/m.d)*60000/bpm/tempoUnit(m),0),factor=60000/bpm/tempoUnit(m),playing=currentMeasure===i;
 const [liveMs,setLiveMs]=useState(playheadMs);
 const height=hands.length*110+10,overflow=totalWidth>available+3;
 const relative=((playing&&clock?liveMs:playheadMs)-offset)/factor,playX=xAt(relative);
 function scrollTo(x:number){
  const ref=scroll.current;
  const node=Platform.OS==='web'?ref?.getScrollableNode?.() as unknown as HTMLElement|undefined:undefined;
  const target=clampScroll(x,node?.scrollWidth||totalWidth,node?.clientWidth||available);
  scrolled.current=target;
  if(node&&typeof node.scrollLeft==='number')node.scrollLeft=target;else ref?.scrollTo({x:target,animated:false});
 }
 useEffect(()=>{if(playing&&follow)scrollTo(0);},[playing,clock,follow]);
 useEffect(()=>{if(!playing||!clock)return;const tick=()=>setLiveMs(clockMs(clock,performance.now()));tick();const id=setInterval(tick,40);return()=>clearInterval(id);},[playing,clock]);
 useEffect(()=>{if(playing&&follow&&overflow){const x=followScoreX(playX,scrolled.current,totalWidth,available);if(Math.abs(x-scrolled.current)>1)scrollTo(x);}},[playing,follow,playX,totalWidth,available,overflow]);
 const drawing=useMemo(()=> <Svg width={totalWidth} height={height} viewBox={`0 0 ${totalWidth} ${height}`}>
     {beatTimes.map((t,j)=><G key={j}><Line x1={xAt(t)} x2={xAt(t)} y1={13} y2={height-9} stroke={theme.line} strokeDasharray="3 5"/><Text x={xAt(t)+2} y={11} fill={theme.muted} fontSize={10}>{j+1}</Text></G>)}
     {hands.map((h,j)=><G key={h}><Text x={8} y={j*110+29} fill={theme.muted} fontSize={11} fontWeight="600">{laneLabel(h,exercise.independentVoices)}</Text><LineOfRhythm bar={exercise.parts[h]![i]} y={j*110+63} xOf={xOf} end={end} active={new Set(active)} first={true} last={i===exercise.meters.length-1} feedback={feedback} extras={(extraTaps[h]??[]).filter(t=>t>=offset&&t<offset+len*factor).map(t=>xAt((t-offset)/factor))}/></G>)}
    </Svg>,[exercise,i,active,feedback,extraTaps,bpm,totalWidth,available]);
 return <View onLayout={e=>onMeasureLayout?.(i,e.nativeEvent.layout.y,e.nativeEvent.layout.height)} style={{borderRadius:15,borderWidth:1.5,borderColor:playing?theme.accent:theme.line,backgroundColor:playing?theme.soft:theme.white,padding:10,gap:4,minWidth:0,maxWidth:'100%'}}>
  <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:6}}><RNText style={{color:theme.ink,fontSize:13,fontWeight:'700'}}>Measure {exercise.measureLabels?.[i]??i+1} <RNText style={{color:theme.muted,fontWeight:'500'}}>· {m.n}/{m.d}</RNText></RNText>{overflow&&<View style={{flexDirection:'row',gap:6,alignItems:'center'}}><RNText style={{color:theme.muted,fontSize:11}}>Swipe</RNText>{([-1,1] as const).map(dir=><Pressable key={dir} accessibilityRole="button" accessibilityLabel={dir<0?'Scroll measure left':'Scroll measure right'} onPress={()=>scrollTo(scrolled.current+dir*available*.72)} style={{minWidth:36,minHeight:38,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:theme.line,borderRadius:8,backgroundColor:theme.white}}><RNText style={{fontSize:18,color:theme.accent}}>{dir<0?'←':'→'}</RNText></Pressable>)}</View>}</View>
  <View onLayout={e=>{const w=e.nativeEvent.layout.width;if(w>50&&Math.abs(w-available)>2)setAvailable(w);}} style={{width:'100%',minWidth:0,overflow:'hidden'}}>
   <ScrollView ref={scroll} horizontal onScroll={e=>{scrolled.current=e.nativeEvent.contentOffset.x;}} scrollEventThrottle={16} showsHorizontalScrollIndicator={overflow} style={{width:'100%',minWidth:0,maxWidth:'100%',flexGrow:0,flexShrink:1}} contentContainerStyle={{width:totalWidth,minWidth:totalWidth,flexGrow:0}}>
    <View style={{width:totalWidth,height,position:'relative',flexShrink:0}}>{drawing}{playing&&relative>=0&&relative<=len&&<View pointerEvents="none" style={{position:'absolute',left:playX-3,top:15,bottom:8,width:2,opacity:.65,backgroundColor:theme.accent}}/>}</View>
   </ScrollView>
  </View>
 </View>;
}
export function RhythmScore({exercise,active=[],feedback=[],extraTaps={},bpm=80,currentMeasure=-1,playheadMs=0,clock,follow=true,onMeasureLayout}:ScoreProps){
 return <View style={{gap:10,width:'100%',minWidth:0}}>{exercise.meters.map((_,i)=><MeasureCard key={i} {...{exercise,i,active,feedback,extraTaps,bpm,currentMeasure,playheadMs:currentMeasure===i?playheadMs:0,clock:currentMeasure===i?clock:undefined,follow,onMeasureLayout}}/>)}</View>;
}
