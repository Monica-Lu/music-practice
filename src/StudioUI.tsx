import {themeMotifs,type Appearance} from './themeModel';
import React from 'react';
import {View,Text,Pressable,StyleSheet,Image, useWindowDimensions} from 'react-native';
import Svg,{Path,Rect,Circle,Line} from 'react-native-svg';
import {theme} from "./theme";
export {theme} from "./theme";
export type IconName='home'|'rhythm'|'pitch'|'metronome'|'library'|'journal'|'progress'|'recordings'|'arrow'|'settings'|'download'|'back';
export function Icon({name,color=theme.ink,size=24}:{name:IconName;color?:string;size?:number}){
 const paths:Record<IconName,React.ReactNode>={
 home:<Path d="M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z"/>,
 rhythm:<><Path d="M3 13h3l3-8 4 14 3-8h5"/><Path d="M3 21h18"/></>,
 pitch:<><Rect x="3" y="4" width="18" height="16" rx="2"/><Path d="M9 4v16m6-16v16M7 4v9h4V4m2 0v9h4V4"/></>,
 metronome:<><Path d="M7 3h10l5 18H2zM6 17h12M12 15l5-9"/><Circle cx="12" cy="15" r="1"/></>,
 library:<><Path d="M3 4h7a2 2 0 0 1 2 2v15a3 3 0 0 0-3-2H3zM21 4h-7a2 2 0 0 0-2 2v15a3 3 0 0 1 3-2h6z"/><Path d="M6 8h3m6 0h3M6 12h3m6 0h3"/></>,
 journal:<><Rect x="5" y="3" width="15" height="18" rx="2"/><Path d="M9 3v18M3 7h4m-4 5h4m-4 5h4m5-10h5m-5 4h5"/></>,
 progress:<><Path d="M3 3v18h18M7 16v-5m5 5V7m5 9V4"/></>,
 recordings:<><Circle cx="12" cy="12" r="9"/><Circle cx="12" cy="12" r="3"/><Path d="M12 5v2m7 5h-2m-5 7v-2m-7-5h2"/></>,
 arrow:<Path d="m9 6 6 6-6 6"/>,
 back:<Path d="m15 6-6 6 6 6"/>,
 settings:<><Circle cx="12" cy="12" r="3"/><Path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2 2m8.8 8.8 2 2m0-12.8-2 2m-8.8 8.8-2 2"/></>,
 download:<Path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>
 };
 return <Svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{paths[name]}</Svg>
}
export function Brand({small=false,appearance}:{small?:boolean;appearance?:Appearance}){return <View style={ui.brand}><View accessibilityLabel="Grand piano" style={{height:small?36:46,width:small?36:46,borderRadius:small?10:13,backgroundColor:theme.solid,alignItems:'center',justifyContent:'center'}}><Svg width={small?30:38} height={small?30:38} viewBox="0 0 48 48"><Path d="M9 7C20 2 30 6 30 15s12 9 11 18H9z" fill={theme.heroText}/><Path d="M8 7h4v29H8z" fill="#fff"/><Rect x={8} y={32} width={34} height={10} rx={2} fill="#fff"/>{[14,20,26,32,38].map(i=><Line key={i} x1={i} x2={i} y1={32} y2={42} stroke={theme.pad} strokeWidth={1}/>)}{[12,18,30,36].map(i=><Rect key={i} x={i} y={32} width={3.5} height={6} rx={.8} fill={theme.pad}/>)}</Svg></View><View style={{flexShrink:1}}><Text style={[ui.brandName,small&&{fontSize:17}]}>Practivace{appearance?.decorate&&appearance.theme!=='classic'?' '+(themeMotifs(appearance)[0]??''):''}</Text>{!small&&<Text style={ui.muted}>Your piano studio</Text>}</View></View>}
export function ActionCard({title,description,icon,onPress,tint=theme.soft,compact=false,tile=false}:{title:string;description:string;icon:IconName;onPress:()=>void;tint?:string;compact?:boolean;tile?:boolean}){
 return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[ui.action,compact&&{padding:14},tile&&{flex:1,flexDirection:'column',alignItems:'flex-start',minHeight:154},pressed&&{backgroundColor:theme.surface}]}><View style={[ui.iconTile,{backgroundColor:tint}]}><Icon name={icon} color={theme.accent}/></View><View style={{flex:1,minWidth:0,gap:4}}><Text style={ui.actionTitle}>{title}</Text><Text style={ui.muted}>{description}</Text></View><View style={tile?{position:'absolute',right:16,top:18}:undefined}><Icon name="arrow" size={18} color={theme.muted}/></View></Pressable>
}
export function PianoGraphic(){const {width}=useWindowDimensions();return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={ui.graphic}><Svg width={width<430?106:146} height={width<430?79:105} viewBox="0 0 146 105"><Path d="M25 14c21-11 54-7 58 8 4 15 18 17 31 26 14 10 12 23 1 29H25z" fill="#adcbc0" stroke="#d9e8e0" strokeWidth={1.4}/><Path d="M25 14h-8v70h115v-8H25z" fill="#4b8475"/><Rect x={18} y={76} width={113} height={21} rx={3} fill="#fcf7e9"/>{Array.from({length:10},(_,i)=><Line key={i} x1={28+i*10.3} x2={28+i*10.3} y1={77} y2={97} stroke="#69887c" strokeWidth={0.9}/>)}{[0,1,3,4,5,7,8].map(i=><Rect key={i} x={25+i*10.3} y={76} width={6.3} height={13} rx={1} fill="#23483f"/>)}<Path d="M25 20c20-10 43-9 50 5" stroke="#eff4e8" strokeWidth={2} strokeLinecap="round" fill="none"/></Svg></View>}
export const ui=StyleSheet.create({brand:{flexDirection:'row',alignItems:'center',gap:11},brandName:{fontWeight:'800',fontSize:19,color:theme.deep,letterSpacing:-.6},muted:{fontSize:13,color:theme.muted,lineHeight:19},action:{backgroundColor:theme.white,borderRadius:17,borderWidth:1,borderColor:theme.line,flexDirection:'row',alignItems:'center',gap:13,padding:17, minHeight:86},iconTile:{height:48,width:48,borderRadius:14,alignItems:'center',justifyContent:'center'},actionTitle:{color:theme.ink,fontSize:16,fontWeight:'700'},graphic:{alignSelf:'center',marginLeft:4}});
