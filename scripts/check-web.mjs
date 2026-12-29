import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {SOUND_OPTIONS,SOUND_ROLES} from '../src/soundModel.ts';
const root=resolve(fileURLToPath(new URL('../dist/',import.meta.url)));
const html=readFileSync(resolve(root,'index.html'),'utf8'),manifest=JSON.parse(readFileSync(resolve(root,'manifest.webmanifest'),'utf8')),script=readFileSync(resolve(root,'sw.js'),'utf8');
assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'./');
assert.match(html,/apple-touch-icon/);assert.match(html,/serviceWorker.register/);
for(const icon of manifest.icons){const b=readFileSync(resolve(root,icon.src));assert.equal(b.readUInt32BE(16),Number(icon.sizes.split('x')[0]));assert.equal(b.readUInt32BE(20),Number(icon.sizes.split('x')[1]));}
const files=JSON.parse(script.match(/const FILES=(.*);/)[1]);assert(files.includes('./index.html'));assert.equal(files.filter(f=>f.endsWith('.wav')).length,SOUND_OPTIONS.length*SOUND_ROLES.length,'All original and custom audio assets must be pre-cached');assert(files.some(f=>f.endsWith('.js')));for(const f of files)assert(existsSync(resolve(root,f)),f);
const entry=html.match(/<script src="([^"]+\.js)" defer>/)?.[1];assert(entry,'Missing web entry');const prefix=entry.split('/_expo/')[0];assert(existsSync(resolve(root,entry.slice(prefix.length+1))));const base='https://music-practice.example'+prefix+'/',stored=new Map(),handlers={};const cache={addAll:async urls=>{for(const url of urls)stored.set(url,new Response(readFileSync(resolve(root,new URL(url).pathname.slice(new URL(base).pathname.length)))));},match:async request=>stored.get(typeof request==='string'?request:request.url)?.clone()};
vm.runInNewContext(script,{self:{registration:{scope:base},location:{origin:new URL(base).origin},clients:{claim:async()=>{}},addEventListener:(name,handler)=>handlers[name]=handler},caches:{open:async()=>cache,keys:async()=>[],delete:async()=>{}},URL,Set,Response,fetch:async()=>{throw Error('offline')}});
let p;handlers.install({waitUntil:x=>p=x});await p;assert.equal(stored.size,files.length);
function offlineRequest(url,mode='cors',range){let response;handlers.fetch({request:{url,method:'GET',mode,headers:new Headers(range?{range}:{})},respondWith:p=>response=p});return response;}
assert.match(await (await offlineRequest(base,'navigate')).text(),/Practivace/);
const audio=files.find(f=>f.endsWith('.wav'));const response=await offlineRequest(new URL(audio,base).href,'cors','bytes=0-9');assert.equal(response.status,206);assert.equal((await response.arrayBuffer()).byteLength,10);
assert.equal(offlineRequest('http://127.0.0.1:8787/scores'),undefined);
assert.equal(offlineRequest(base+'private-recording.m4a'),undefined);
assert.equal(offlineRequest(base+'api/v8/sync'),undefined);
console.log('PWA checks passed: manifest, icon dimensions, all precached files, offline navigation, offline audio ranges, no API/user file caching.');
