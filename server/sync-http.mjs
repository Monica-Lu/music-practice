import {createServer} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {createReadStream,statSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {validateSync} from '../shared/sync-core.mjs';
const hash=v=>createHash('sha256').update(v).digest();
const MAX=32*1024*1024;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.css':'text/css; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.wav':'audio/wav','.otf':'font/otf','.ttf':'font/ttf','.svg':'image/svg+xml'};
export function makeSyncServer({token,origins,store,dist}){
 if(!/^[a-f0-9]{64}$/.test(token??''))throw Error('MUSIC_SYNC_TOKEN must be 64 lowercase hex characters. Generate it locally.');
 const allowed=new Set(origins);const secret=hash(token);
 return createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),isAPI=url.pathname.startsWith('/api/');
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  const send=(status,obj)=>{if(res.writableEnded)return;res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));};
  try{
   if(isAPI){
    res.setHeader('Cache-Control','no-store');const origin=req.headers.origin;
    if(origin&&!allowed.has(origin))return send(403,{error:'Origin not allowed'});
    if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');if(req.headers['access-control-request-private-network']==='true')res.setHeader('Access-Control-Allow-Private-Network','true');}
    if(req.method==='OPTIONS')return origin?res.writeHead(204).end():send(403,{error:'Origin required'});
    const auth=req.headers.authorization??'';
    if(typeof auth!=='string'||!auth.startsWith('Bearer ')||!timingSafeEqual(hash(auth.slice(7)),secret))return send(401,{error:'Invalid sync key'});
    if(url.pathname==='/api/v8/status'&&req.method==='GET')return send(200,{version:8,ready:true});
    if(url.pathname!=='/api/v8/sync'||req.method!=='POST')return send(404,{error:'Not found'});
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))return send(415,{error:'JSON required'});
    if(Number(req.headers['content-length'])>MAX)return send(413,{error:'Sync payload too large'});
    let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>MAX){send(413,{error:'Sync payload too large'});return;}chunks.push(chunk);}
    let data;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return send(400,{error:'Invalid JSON'});}
    if(!validateSync(data))return send(400,{error:'Invalid sync records'});
    const result=await store.merge(data);return send(200,result);
   }
   // Optional same-origin PWA over private Tailscale Serve. Only compiled public
   // files, never the source directory, database, or unauthenticated legacy API.
   if(!dist||!['GET','HEAD'].includes(req.method??''))return send(404,{error:'Not found'});
   let file;try{file=resolve(dist,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));}catch{return send(400,{error:'Invalid path'});}
   if(!file.startsWith(resolve(dist)+sep))return send(404,{error:'Not found'});
   let stat;try{stat=statSync(file);if(!stat.isFile())throw Error();}catch{return send(404,{error:'Not found'});}
   const headers={'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache','Accept-Ranges':'bytes'};
   const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');let start=0,end=stat.size-1,status=200;
   if(range){start=range[1]?Number(range[1]):Math.max(0,stat.size-Number(range[2]));end=range[1]&&range[2]?Math.min(end,Number(range[2])):end;if(start>end||start>=stat.size)return res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+stat.size;}
   headers['Content-Length']=Math.max(0,end-start+1);res.writeHead(status,headers);if(req.method==='HEAD'||!stat.size)res.end();else createReadStream(file,{start,end}).pipe(res);
  }catch(e){console.error('Sync request failed:',e?.code??e?.name??'error');if(!res.headersSent)send(500,{error:'Mac sync database unavailable'});else res.end();}
 });
}
