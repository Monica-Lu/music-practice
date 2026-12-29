import express from 'express';
import multer from 'multer';
import cors from 'cors';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {mkdtemp,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile), db=new pg.Pool({connectionString:process.env.DATABASE_URL||'postgres://music:localmusic@127.0.0.1:54329/music'});
await db.query(`CREATE TABLE IF NOT EXISTS scores(id uuid PRIMARY KEY,name text NOT NULL,pdf bytea NOT NULL,xml bytea,xml_name text,status text NOT NULL,error text,created_at timestamptz DEFAULT now()); UPDATE scores SET status='failed',error='Server restarted during conversion' WHERE status IN ('queued','running')`);
// Existing v4 scores table remains unchanged, preserving stored PDF conversions.
await db.query(`
 CREATE TABLE IF NOT EXISTS practice_backups(device text PRIMARY KEY, updated_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS practice_days(device text REFERENCES practice_backups(device) ON DELETE CASCADE, day date NOT NULL, category text NOT NULL, piece text NOT NULL DEFAULT '', source text NOT NULL, duration_ms bigint NOT NULL CHECK(duration_ms>=0), PRIMARY KEY(device,day,category,piece,source));
 CREATE TABLE IF NOT EXISTS practice_attempts(device text REFERENCES practice_backups(device) ON DELETE CASCADE, id text NOT NULL, attempted_at timestamptz NOT NULL, category text NOT NULL, accuracy real NOT NULL CHECK(accuracy BETWEEN 0 AND 100), payload jsonb NOT NULL, PRIMARY KEY(device,id));
 CREATE TABLE IF NOT EXISTS practice_journal(device text REFERENCES practice_backups(device) ON DELETE CASCADE, id text NOT NULL, note_date date NOT NULL, kind text NOT NULL CHECK(kind IN ('practice','teacher')), payload jsonb NOT NULL, PRIMARY KEY(device,id));
 CREATE TABLE IF NOT EXISTS practice_sheet_scores(device text REFERENCES practice_backups(device) ON DELETE CASCADE, seq integer NOT NULL, name text NOT NULL, xml text NOT NULL, PRIMARY KEY(device,seq));
`);
const app=express();
const localOrigin=origin=>!origin||/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
app.use((req,res,next)=>{if(!localOrigin(req.get('origin')))return res.sendStatus(403);next();});
app.use(cors({origin:(origin,cb)=>cb(null,localOrigin(origin))}));app.use(express.json({limit:'64mb'}));
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:12*1024*1024,files:1}});
let queue=Promise.resolve();
async function convert(id,bytes){let dir;try{await db.query("UPDATE scores SET status='running' WHERE id=$1",[id]);dir=await mkdtemp(join(tmpdir(),'music-'));const input=join(dir,'score.pdf');await writeFile(input,bytes);await run(process.env.AUDIVERIS_BIN||'audiveris',['-batch','-export','-output',dir,'--',input],{timeout:600000,maxBuffer:4*1024*1024});const files=await readdir(dir,{recursive:true});const name=files.find(f=>/\.(mxl|musicxml|xml)$/i.test(f));if(!name)throw Error('Audiveris produced no MusicXML');const xml=await readFile(join(dir,name));await db.query("UPDATE scores SET status='ready',xml=$2,xml_name=$3 WHERE id=$1",[id,xml,name.split('/').pop()]);}catch(e){await db.query("UPDATE scores SET status='failed',error=$2 WHERE id=$1",[id,String(e.message).slice(0,1000)]);}finally{if(dir)await rm(dir,{recursive:true,force:true});}}
app.post('/scores',upload.single('file'),async(req,res)=>{const f=req.file;if(!f||f.buffer.subarray(0,5).toString()!=='%PDF-')return res.status(400).json({error:'PDF required'});const id=randomUUID();await db.query("INSERT INTO scores(id,name,pdf,status) VALUES($1,$2,$3,'queued')",[id,f.originalname,f.buffer]);queue=queue.then(()=>convert(id,f.buffer)).catch(console.error);res.status(202).json({id});});
app.get('/scores',async(req,res)=>res.json((await db.query('SELECT id,name,status,error,xml_name,created_at FROM scores ORDER BY created_at DESC')).rows));
app.get('/scores/:id',async(req,res)=>{const r=(await db.query('SELECT id,name,status,error,xml_name FROM scores WHERE id=$1',[req.params.id])).rows[0];res.status(r?200:404).json(r||{error:'Not found'});});
app.get('/scores/:id/xml',async(req,res)=>{const r=(await db.query("SELECT xml FROM scores WHERE id=$1 AND status='ready'",[req.params.id])).rows[0];if(!r)return res.sendStatus(404);res.type('application/octet-stream').send(r.xml);});
app.delete('/scores/:id',async(req,res)=>{await db.query("DELETE FROM scores WHERE id=$1 AND status NOT IN ('queued','running')",[req.params.id]);res.sendStatus(204);});
// Snapshot per device. A transaction replaces a previous backup only after
// every row is validated and inserted; other devices and PDF scores are untouched.
const validDevice=id=>/^[a-z0-9-]{5,100}$/.test(id);
const categories=new Set(['rhythm','notes','piece','theory','ear']);
const dateKey=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'));
const str=(v,max=10000)=>typeof v==='string'&&v.length<=max;
const validId=v=>str(v,100)&&v.length>0;
app.get('/practice/backups',async(req,res)=>res.json((await db.query('SELECT device,updated_at FROM practice_backups ORDER BY updated_at DESC')).rows));
app.put('/practice/backups/:device',async(req,res)=>{
 const device=req.params.device,p=req.body;
 if(!validDevice(device)||!p||!['days','attempts','notes','scores'].every(k=>Array.isArray(p[k])&&p[k].length<=50000))return res.status(400).json({error:'Invalid backup'});
 if(!p.days.every(d=>d&&dateKey(d.day)&&categories.has(d.category)&&str(d.piece??'',1000)&&str(d.source??'',100)&&Number.isSafeInteger(d.ms)&&d.ms>=0&&d.ms<=1000*60*60*48)||
 !p.attempts.every(a=>a&&validId(a.id)&&Number.isFinite(a.at)&&Number.isFinite(new Date(a.at).getTime())&&categories.has(a.category)&&str(a.label,10000)&&Number.isFinite(a.accuracy)&&a.accuracy>=0&&a.accuracy<=100)||
 !p.notes.every(n=>n&&validId(n.id)&&dateKey(n.date)&&['practice','teacher'].includes(n.kind)&&str(n.text,100000)&&str(n.piece??'',1000)&&['movement','genre','composer','teacher','tags'].every(k=>str(n[k]??'',1000))&&Number.isFinite(n.updatedAt))||
 !p.scores.every(s=>s&&str(s.name,1000)&&str(s.xml,12*1024*1024)))return res.status(400).json({error:'Invalid backup record'});
 const client=await db.connect();
 try{
  await client.query('BEGIN');
  await client.query('INSERT INTO practice_backups(device) VALUES($1) ON CONFLICT(device) DO UPDATE SET updated_at=now()',[device]);
  for(const table of ['practice_days','practice_attempts','practice_journal','practice_sheet_scores'])await client.query('DELETE FROM '+table+' WHERE device=$1',[device]);
  // jsonb_to_recordset keeps bulk writes efficient and all inputs parameterized.
  await client.query(`INSERT INTO practice_days(device,day,category,piece,source,duration_ms) SELECT $1,d.day::date,d.category,COALESCE(d.piece,''),COALESCE(NULLIF(d.source,''),$1),d.ms FROM jsonb_to_recordset($2::jsonb) AS d(day text,category text,piece text,source text,ms bigint)`,[device,JSON.stringify(p.days)]);
  await client.query(`INSERT INTO practice_attempts(device,id,attempted_at,category,accuracy,payload) SELECT $1,a->>'id',to_timestamp((a->>'at')::double precision/1000),a->>'category',(a->>'accuracy')::real,a FROM jsonb_array_elements($2::jsonb) AS a`,[device,JSON.stringify(p.attempts)]);
  await client.query(`INSERT INTO practice_journal(device,id,note_date,kind,payload) SELECT $1,n->>'id',(n->>'date')::date,n->>'kind',n FROM jsonb_array_elements($2::jsonb) AS n`,[device,JSON.stringify(p.notes)]);
  await client.query(`INSERT INTO practice_sheet_scores(device,seq,name,xml) SELECT $1,ord::integer,s->>'name',s->>'xml' FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS t(s,ord)`,[device,JSON.stringify(p.scores)]);
  await client.query('COMMIT');res.json({device,saved:true});
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
});
app.get('/practice/backups/:device',async(req,res)=>{
 const d=req.params.device;if(!validDevice(d))return res.sendStatus(400);
 const client=await db.connect();
 try{await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 if(!(await client.query('SELECT 1 FROM practice_backups WHERE device=$1',[d])).rowCount){await client.query('COMMIT');return res.sendStatus(404);}
 const days=(await client.query("SELECT to_char(day,'YYYY-MM-DD') AS day,category,NULLIF(piece,'') AS piece,source,duration_ms::float8 AS ms FROM practice_days WHERE device=$1",[d])).rows;
 const attempts=(await client.query('SELECT payload FROM practice_attempts WHERE device=$1 ORDER BY attempted_at DESC',[d])).rows.map(r=>r.payload);
 const notes=(await client.query('SELECT payload FROM practice_journal WHERE device=$1 ORDER BY note_date DESC',[d])).rows.map(r=>r.payload);
 const scores=(await client.query('SELECT name,xml FROM practice_sheet_scores WHERE device=$1 ORDER BY seq',[d])).rows;
 await client.query('COMMIT');res.json({days,attempts,notes,scores});
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
});
app.use((err,req,res,next)=>{console.error(err);res.status(400).json({error:'Request failed'});});app.listen(8787,'127.0.0.1',()=>console.log('Music converter: http://127.0.0.1:8787'));
