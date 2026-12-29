import pg from 'pg';
import {fileURLToPath} from 'node:url';
import {emptySync,mergeSync,sameSync,validateSync} from '../shared/sync-core.mjs';
import {makeSyncServer} from './sync-http.mjs';
const token=process.env.MUSIC_SYNC_TOKEN;
if(!/^[a-f0-9]{64}$/.test(token??''))throw Error('Set MUSIC_SYNC_TOKEN (64 random lowercase hex chars) before starting.');
const origins=(process.env.MUSIC_SYNC_ORIGINS??'http://127.0.0.1:8080,http://localhost:8080').split(',').map(x=>x.trim()).filter(Boolean);
for(const o of origins){const u=new URL(o);if(u.origin!==o||(u.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(u.hostname)))throw Error('Use exact HTTPS origins (http allowed only for localhost).');}
const db=new pg.Pool({connectionString:process.env.DATABASE_URL||'postgres://music:localmusic@127.0.0.1:54329/music'});
await db.query('CREATE TABLE IF NOT EXISTS music_sync_v8 (id integer PRIMARY KEY CHECK(id=1), payload jsonb NOT NULL, updated_at timestamptz DEFAULT now())');
await db.query('INSERT INTO music_sync_v8(id,payload) VALUES(1,$1::jsonb) ON CONFLICT DO NOTHING',[JSON.stringify(emptySync())]);
const store={async merge(incoming){const c=await db.connect();try{await c.query('BEGIN');const previous=(await c.query('SELECT payload FROM music_sync_v8 WHERE id=1 FOR UPDATE')).rows[0].payload;if(!validateSync(previous))throw Error('Invalid stored data');const merged=mergeSync(previous,incoming);if(!validateSync(merged)||Buffer.byteLength(JSON.stringify(merged))>32*1024*1024)throw Error('Sync database limit reached');if(!sameSync(previous,merged))await c.query('UPDATE music_sync_v8 SET payload=$1::jsonb,updated_at=now() WHERE id=1',[JSON.stringify(merged)]);await c.query('COMMIT');return merged;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}};
const port=Number(process.env.MUSIC_SYNC_PORT||8788);
const server=makeSyncServer({token,origins,store,dist:fileURLToPath(new URL('../dist/',import.meta.url))});
server.listen(port,'127.0.0.1',()=>console.log('Private Music Practice sync listening at http://127.0.0.1:'+port+' (legacy converter remains on 8787).'));
