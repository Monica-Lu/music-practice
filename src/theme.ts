import {scoped} from './profile';
import {Platform} from 'react-native';
import {DEFAULT_APPEARANCE,getTheme,normalizeAppearance,selectedAccent,type Appearance} from './themeModel';
export {DEFAULT_APPEARANCE,THEMES,getTheme,normalizeAppearance,selectedAccent,type Appearance,type ThemeId} from './themeModel';
export const APPEARANCE_KEY='practivace-appearance-v9';
let activeAppearance:Appearance=DEFAULT_APPEARANCE;
export function getCurrentAppearance(){return activeAppearance;}
const base={bg:'#f3f5ef',ink:'#20352f',muted:'#63746d',accent:'#176d60',solid:'#176d60',pad:'#173e36',deep:'#173e36',line:'#dce3db',white:'#ffffff',soft:'#e6eee6',surface:'#f4f6f1',inputLine:'#cbd9ce',body:'#334b42',notation:'#17283a',staffLine:'#9aaab6',error:'#a33c28',success:'#087e70',track:'#e2e9e0',active:'#258a81',heroText:'#d1e4d8',heroLabel:'#b6d6c9',heroButton:'#eaf1e7',heroButtonText:'#173e36',padText:'#d4e7e8',tintGreen:'#e1eee4',tintPurple:'#e8e5f4',tintGold:'#f6ead7',tintLibrary:'#e4eee7',keyboardWhite:'#f6f8f8',keyboardInk:'#173e36'};
type Palette=typeof base;
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
function blend(a:string,b:string,t:number){return '#'+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*t).toString(16).padStart(2,'0')).join('');}
function luminance(h:string){return rgb(h).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);}
function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function readable(a:string,b:string,target:string,min=4.5){let v=a;for(let t=.05;contrast(v,b)<min&&t<=1.001;t+=.05)v=blend(a,target,Math.min(1,t));return v;}
export function paletteFor(a:Appearance,dark:boolean):Palette{
 const preset=getTheme(a.theme),special=!['classic','birthday','emoji-custom','photo-custom'].includes(preset.id),color=selectedAccent(a);
 if(!dark&&preset.id==='classic'&&color===base.accent)return {...base};
 const solid=readable(color,'#ffffff','#000000',4.8);
 const bg=dark?blend('#101619',color,.09):special?preset.bg:blend('#fafbf9',color,preset.id==='birthday'?.075:.045),white=dark?blend('#1c2225',color,.08):special?preset.paper:'#ffffff';
 const accent=readable(color,white,dark?'#ffffff':'#000000',4.8);
 const pad=special?preset.hero:blend(solid,'#101c20',preset.id==='birthday'?.45:.55),soft=dark?blend(white,color,.2):special?preset.soft:blend('#ffffff',color,.13);
 return {...base,bg,white,ink:dark?'#f1f4f5':'#21312d',body:dark?'#d1dcdf':'#34443f',muted:dark?'#bac6c8':'#53665f',accent,solid,pad,deep:dark?accent:pad,
  line:dark?blend(white,'#b6c5c9',.27):blend('#ffffff',color,.18),inputLine:dark?'#67777a':blend('#ffffff',color,.33),
  soft,surface:dark?blend(white,'#ffffff',.055):blend('#ffffff',color,.045),notation:dark?'#ebf1f4':'#17283a',staffLine:dark?'#82959e':'#9aaab6',error:dark?'#ffaba5':'#a33c28',success:dark?'#7de3b3':'#087e70',track:dark?blend(white,'#ffffff',.13):blend('#ffffff',color,.17),active:solid,
  heroText:'#e0e9e9',heroLabel:'#cfdfdf',heroButton:blend('#ffffff',color,.1),heroButtonText:pad,padText:'#e5ecec',
  tintGreen:soft,tintPurple:dark?'#3c354d':'#eee8f7',tintGold:dark?'#4b3b29':'#faeddb',tintLibrary:soft,keyboardWhite:'#f6f8f8',keyboardInk:'#173e36'};
}
// RN Web supports CSS custom property colors in both StyleSheet and SVG.
// Native builds retain the original palette; the installed PWA is the target.
export const theme=Object.fromEntries(Object.entries(base).map(([k,v])=>[k,Platform.OS==='web'?`var(--pv-${k}, ${v})`:v])) as Palette;
export function getAppearance():Appearance{if(Platform.OS!=='web')return activeAppearance;try{return activeAppearance=normalizeAppearance(JSON.parse(localStorage.getItem(scoped(APPEARANCE_KEY))??'null'));}catch{return activeAppearance=DEFAULT_APPEARANCE;}}
export function applyAppearance(a:Appearance){
 activeAppearance=normalizeAppearance(a);a=activeAppearance;
 if(Platform.OS!=='web')return;
 const dark=a.mode==='dark'||(a.mode==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);
 const p=paletteFor(a,dark),root=document.documentElement;
 for(const [k,v] of Object.entries(p))root.style.setProperty('--pv-'+k,v);
 root.style.colorScheme=dark?'dark':'light';root.style.backgroundColor=p.bg;document.body.style.backgroundColor=p.bg;
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',p.pad);
 // Browser tab icon follows the theme; installed iOS shortcut icon is fixed.
 try{const canvas=document.createElement('canvas');canvas.width=canvas.height=96;const ctx=canvas.getContext('2d');if(ctx){ctx.fillStyle=p.solid;ctx.beginPath();ctx.roundRect(0,0,96,96,20);ctx.fill();ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(21,16);ctx.bezierCurveTo(56,2,62,28,68,40);ctx.bezierCurveTo(80,45,88,46,88,63);ctx.lineTo(21,63);ctx.closePath();ctx.fill();ctx.fillRect(17,62,71,18);ctx.strokeStyle=p.solid;ctx.lineWidth=2;for(let x=27;x<87;x+=10){ctx.beginPath();ctx.moveTo(x,62);ctx.lineTo(x,80);ctx.stroke();}ctx.fillStyle=p.solid;for(const x of [25,35,55,65,75])ctx.fillRect(x,62,6,10);let link=document.querySelector<HTMLLinkElement>('link[data-theme-icon]');if(!link){link=document.createElement('link');link.rel='icon';link.dataset.themeIcon='true';document.head.appendChild(link);}link.href=canvas.toDataURL('image/png');}}catch{}

 try{localStorage.setItem(scoped(APPEARANCE_KEY),JSON.stringify(a));}catch{}
}
