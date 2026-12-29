import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
const path=new URL('./.env.sync',import.meta.url);
try{writeFileSync(path,'MUSIC_SYNC_TOKEN='+randomBytes(32).toString('hex')+'\nMUSIC_SYNC_ORIGINS=http://127.0.0.1:8080,http://localhost:8080\n',{flag:'wx',mode:0o600});console.log('Created server/.env.sync. Edit the exact allowed origins in that file; copy its private key into each device.');}catch(e){if(e.code==='EEXIST')console.log('.env.sync already exists; it was not overwritten.');else throw e;}
