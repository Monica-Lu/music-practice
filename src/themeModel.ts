import type {Instrument,Sound} from './soundModel.ts';
export type ThemeId='classic'|'new-year'|'christmas'|'easter'|'thanksgiving'|'valentine'|'birthday'|'spring'|'summer'|'autumn'|'winter'|'emoji-custom'|'photo-custom';
type ThemePreset={id:ThemeId;name:string;description:string;accent:string;bg:string;soft:string;paper:string;hero:string;motifs:readonly string[];sounds:Record<Sound,Instrument>};
export const THEMES:readonly ThemePreset[]=[
 {id:'classic',name:'Classic',description:'Your original studio',accent:'#176d60',bg:'#f3f5ef',soft:'#e6eee6',paper:'#ffffff',hero:'#173e36',motifs:[],sounds:{click:'original',accent:'original',left:'original',right:'original'}},
 {id:'new-year',name:'New Year',description:'Red, gold & fireworks',accent:'#b71f36',bg:'#fff2ec',soft:'#ffe0d1',paper:'#fffaf5',hero:'#8f1529',motifs:['🧨','🎆','🏮','✨'],sounds:{click:'firecracker',accent:'gong',left:'tom',right:'party-horn'}},
 {id:'christmas',name:'Christmas',description:'Snow, pine & ornaments',accent:'#23704a',bg:'#f7fbfe',soft:'#e2eee8',paper:'#ffffff',hero:'#154a38',motifs:['🎄','⛄','❄️','🎁'],sounds:{click:'sleigh-bells',accent:'bell',left:'music-box',right:'wind-chime'}},
 {id:'easter',name:'Easter',description:'Pastel eggs & fresh green',accent:'#39805a',bg:'#f4f9eb',soft:'#e7f0cb',paper:'#fffef8',hero:'#356348',motifs:['🥚','🐣','🌷','🐇'],sounds:{click:'egg-shaker',accent:'bell',left:'marimba',right:'bird'}},
 {id:'thanksgiving',name:'Thanksgiving',description:'Harvest, turkey & warm amber',accent:'#95522e',bg:'#fff5e8',soft:'#f5dfb8',paper:'#fffdf8',hero:'#764021',motifs:['🦃','🍂','🎃','🌽'],sounds:{click:'woodblock',accent:'gobble',left:'timpani',right:'acorn'}},
 {id:'valentine',name:"Valentine’s Day",description:'Blush pink & hearts',accent:'#bd3c72',bg:'#fff1f5',soft:'#fbdde8',paper:'#fffafd',hero:'#932b57',motifs:['💗','🌹','💌','💕'],sounds:{click:'heartbeat',accent:'music-box',left:'marimba',right:'bell'}},
 {id:'birthday',name:'Birthday',description:'Cake, candles & your color',accent:'#9a4f96',bg:'#fff1fb',soft:'#f5e3fc',paper:'#fffaff',hero:'#73356f',motifs:['🎂','🕯️','🎉','🎈'],sounds:{click:'clap',accent:'party-horn',left:'woodblock',right:'firecracker'}},
 {id:'spring',name:'Spring',description:'Blossoms & new leaves',accent:'#53834a',bg:'#f4faef',soft:'#e1efdc',paper:'#fcfff9',hero:'#3e6641',motifs:['🌸','🌿','🦋','🌱'],sounds:{click:'bird',accent:'wind-chime',left:'egg-shaker',right:'marimba'}},
 {id:'summer',name:'Summer',description:'Ocean, sun & citrus',accent:'#156e9c',bg:'#edfaff',soft:'#d8f1f7',paper:'#fcfeff',hero:'#135474',motifs:['☀️','🌊','🍋','🏖️'],sounds:{click:'ocean-shaker',accent:'conga',left:'kick',right:'cowbell'}},
 {id:'autumn',name:'Autumn',description:'Maple leaves & copper',accent:'#a85c32',bg:'#fff5ec',soft:'#f5dfcd',paper:'#fffaf5',hero:'#7b3b25',motifs:['🍁','🍂','🌰','🍄'],sounds:{click:'leaf-rustle',accent:'acorn',left:'tom',right:'woodblock'}},
 {id:'winter',name:'Winter',description:'Ice blue & snowfall',accent:'#386d9c',bg:'#f1f7fc',soft:'#dfeaf6',paper:'#ffffff',hero:'#285074',motifs:['❄️','🧣','⛄','⭐'],sounds:{click:'ice-chime',accent:'wind-chime',left:'bell',right:'triangle'}},
 {id:'emoji-custom',name:'My emoji theme',description:'Four emojis and your own color',accent:'#7965b3',bg:'#f5f2fb',soft:'#ebe4f7',paper:'#ffffff',hero:'#533c80',motifs:['🎹','🎵','✨','💜'],sounds:{click:'original',accent:'original',left:'original',right:'original'}},
 {id:'photo-custom',name:'Giyuu / photo theme',description:'Your own private picture and color',accent:'#315d83',bg:'#edf4fa',soft:'#dce7f2',paper:'#ffffff',hero:'#233f62',motifs:['🌊'],sounds:{click:'ice-chime',accent:'bell',left:'original',right:'original'}},
];
export const getTheme=(id:unknown)=>THEMES.find(t=>t.id===id)??THEMES[0];
export type Appearance={mode:'light'|'dark'|'system';accent:string;theme:ThemeId;birthdayAccent:string;decorate:boolean;emojiAccent?:string;photoAccent?:string;customEmojis?:string[];customPhoto?:string};
export const DEFAULT_APPEARANCE:Appearance={mode:'light',accent:'#176d60',theme:'classic',birthdayAccent:'#9a4f96',decorate:true};
export const validHex=(v:unknown):v is string=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
export function normalizeAppearance(value:unknown):Appearance{
 const v=value&&typeof value==='object'?value as Partial<Appearance>:{};
 return {mode:v.mode==='dark'||v.mode==='system'?v.mode:'light',accent:validHex(v.accent)?v.accent.toLowerCase():DEFAULT_APPEARANCE.accent,theme:getTheme(v.theme).id,birthdayAccent:validHex(v.birthdayAccent)?v.birthdayAccent.toLowerCase():DEFAULT_APPEARANCE.birthdayAccent,decorate:v.decorate!==false,emojiAccent:validHex(v.emojiAccent)?v.emojiAccent.toLowerCase():'#7965b3',photoAccent:validHex(v.photoAccent)?v.photoAccent.toLowerCase():'#315d83',customEmojis:Array.from({length:4},(_,i)=>typeof v.customEmojis?.[i]==='string'?v.customEmojis[i].slice(0,24):['🎹','🎵','✨','💜'][i]),customPhoto:typeof v.customPhoto==='string'&&v.customPhoto.length<=450000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v.customPhoto)?v.customPhoto:undefined};
}
export const selectedAccent=(a:Appearance)=>a.theme==='classic'?a.accent:a.theme==='birthday'?a.birthdayAccent:a.theme==='emoji-custom'?a.emojiAccent??'#7965b3':a.theme==='photo-custom'?a.photoAccent??'#315d83':getTheme(a.theme).accent;
export const themeMotifs=(a:Appearance)=>a.theme==='emoji-custom'?a.customEmojis??['🎹','🎵','✨','💜']:getTheme(a.theme).motifs;
