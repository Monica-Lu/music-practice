import React from 'react';
import {View,Text} from 'react-native';
import {getTheme,type Appearance} from './themeModel';
export function ThemeArt({appearance,compact=false}:{appearance:Appearance;compact?:boolean}){
 const preset=getTheme(appearance.theme);
 if(!appearance.decorate||!preset.motifs.length)return null;
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{width:compact?86:128,height:compact?68:104,flexShrink:0,alignItems:'center',justifyContent:'center'}}>
  <Text style={{fontSize:compact?38:57,lineHeight:compact?49:75}}>{preset.motifs[0]}</Text>
  {preset.motifs.slice(1,4).map((m,i)=><Text key={i} style={{position:'absolute',fontSize:compact?17:24,...([{top:0,right:1},{bottom:0,left:0},{bottom:1,right:0}][i])}}>{m}</Text>)}
 </View>;
}
