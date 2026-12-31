import React from 'react';
import {View,Text,Image} from 'react-native';
import {themeMotifs,type Appearance} from './themeModel';
export function ThemeArt({appearance,compact=false}:{appearance:Appearance;compact?:boolean}){
 const motifs=themeMotifs(appearance);
 if(!appearance.decorate||!motifs.length)return null;
 if(appearance.theme==='photo-custom'&&appearance.customPhoto)return <Image accessibilityLabel="Private theme picture" source={{uri:appearance.customPhoto}} style={{width:compact?68:112,height:compact?68:112,borderRadius:12,flexShrink:0}} resizeMode="cover"/>;
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{width:compact?86:128,height:compact?68:104,flexShrink:0,alignItems:'center',justifyContent:'center'}}>
  <Text style={{fontSize:compact?38:57,lineHeight:compact?49:75}}>{motifs[0]}</Text>
  {motifs.slice(1,4).map((m,i)=><Text key={i} style={{position:'absolute',fontSize:compact?17:24,...([{top:0,right:1},{bottom:0,left:0},{bottom:1,right:0}][i])}}>{m}</Text>)}
 </View>;
}
