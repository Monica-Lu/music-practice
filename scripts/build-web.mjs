import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,readdirSync,cpSync,statSync} from 'node:fs';
import {resolve,relative,join} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const dist=join(root,'dist');
const run=spawnSync(process.execPath,[join(root,'node_modules/expo/bin/cli'),'export','--platform','web','--output-dir','dist'],{cwd:root,stdio:'inherit',env:{...process.env,CI:'1',EXPO_NO_TELEMETRY:'1'}});
if(run.status!==0)process.exit(run.status??1);
cpSync(join(root,'web-public'),dist,{recursive:true});
let html=readFileSync(join(dist,'index.html'),'utf8');
html=html.replace(/<meta[^>]+name=["']viewport["'][^>]*>/i,'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">').replace(/<title>.*?<\/title>/i,'<title>Practivace</title>').replace(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]*>/gi,'');
const registration="if('serviceWorker' in navigator&&window.isSecureContext){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(e=>console.warn('Offline cache unavailable',e)));}";
const csp="default-src 'self'; script-src 'self' 'sha256-"+createHash('sha256').update(registration).digest('base64')+"' https://accounts.google.com https://apis.google.com https://www.gstatic.com; style-src 'self' 'unsafe-inline' https://accounts.google.com; connect-src 'self' https: http://127.0.0.1:* http://localhost:*; frame-src https://*.firebaseapp.com https://accounts.google.com https://apis.google.com; img-src 'self' data: blob: https:; media-src 'self' blob: data: https:; font-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'";
html=html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="'+csp+'">');
const head=`<meta name="theme-color" content="#173e36">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Practivace">
<meta name="description" content="Your personal piano practice studio.">
<link rel="manifest" href="./manifest.webmanifest">
<link rel="apple-touch-icon" href="./apple-touch-icon.png">
<link rel="icon" type="image/png" href="./favicon.png">
<style>html,body{height:100%;margin:0;background:var(--pv-bg,#f3f5ef);overscroll-behavior:none}#root{height:100%;height:100dvh;box-sizing:border-box}input,textarea,select{font-size:16px!important}button:focus-visible,[role=button]:focus-visible{outline:2px solid var(--pv-accent,#176d60);outline-offset:2px}*{-webkit-tap-highlight-color:transparent}input::placeholder,textarea::placeholder{color:var(--pv-muted,#63746d);opacity:.9}</style>`;
html=html.replace('</head>',head+'\n</head>').replace('</body>',`<script>${registration}</script>\n</body>`);
writeFileSync(join(dist,'index.html'),html);
const manifest={id:'./',name:'Practivace',short_name:'Practivace',description:'A private piano practice studio.',start_url:'./',scope:'./',display:'standalone',background_color:'#f3f5ef',theme_color:'#173e36',icons:[{src:'./icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'./icon-512.png',sizes:'512x512',type:'image/png',purpose:'any maskable'}]};
writeFileSync(join(dist,'manifest.webmanifest'),JSON.stringify(manifest,null,2)+'\n');
function walk(dir){return readdirSync(dir).flatMap(n=>{const p=join(dir,n);return statSync(p).isDirectory()?walk(p):[p]});}
const files=walk(dist).filter(p=>!p.endsWith('/sw.js')&&!p.endsWith('.map')&&!p.endsWith('/metadata.json')&&!p.endsWith('/.nojekyll')).sort();
const hash=createHash('sha256');hash.update(readFileSync(fileURLToPath(import.meta.url)));for(const f of files){hash.update(relative(dist,f));hash.update(readFileSync(f));}
const cache='music-practice-v12-'+hash.digest('hex').slice(0,14);
const paths=files.map(f=>'./'+relative(dist,f).replaceAll('\\','/'));
const sw=`const CACHE=${JSON.stringify(cache)};
const FILES=${JSON.stringify(paths)};
const urls=new Set(FILES.map(p=>new URL(p,self.registration.scope).href));
const index=new URL('./index.html',self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll([...urls]))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('music-practice-v')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||!request.url.startsWith(self.registration.scope)||new URL(request.url).origin!==self.location.origin)return;
 if(request.mode==='navigate'){event.respondWith(fetch(request).catch(async()=>await (await caches.open(CACHE)).match(index)||Response.error()));return;}
 if(urls.has(request.url))event.respondWith((async()=>{
  const response=await (await caches.open(CACHE)).match(request);
  if(!response)return fetch(request);
  const range=request.headers.get('range');
  if(!range)return response;
  // Safari's audio element may request a byte range even for very small clips.
  const match=/^bytes=(\\d*)-(\\d*)$/.exec(range);
  if(!match)return fetch(request);
  const bytes=await response.arrayBuffer();
  let start=match[1]?Number(match[1]):Math.max(0,bytes.byteLength-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(bytes.byteLength-1,Number(match[2])):bytes.byteLength-1;
  if(start>end||start>=bytes.byteLength)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.byteLength}});
  return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':response.headers.get('Content-Type')||'application/octet-stream','Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+bytes.byteLength,'Content-Length':String(end-start+1)}});
 })());
});
`;
writeFileSync(join(dist,'sw.js'),sw);
writeFileSync(join(dist,'.nojekyll'),'');
console.log('PWA built:',files.length,'pre-cached files; deploy dist to the configured HTTPS base path.');
