import http from 'node:http';
import {createReadStream,statSync,existsSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../dist/',import.meta.url)));
if(!existsSync(resolve(root,'index.html'))){console.error('Run npm run build:web first.');process.exit(1);}
const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||8080);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.css':'text/css; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.wav':'audio/wav','.otf':'font/otf','.ttf':'font/ttf','.svg':'image/svg+xml'};
http.createServer((req,res)=>{
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end();}
 let path;try{path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);return res.end();}
 const file=resolve(root,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(root+sep)){res.writeHead(403);return res.end();}
 let st;try{st=statSync(file);if(!st.isFile())throw Error();}catch{res.writeHead(404);return res.end('Not found');}
 const headers={'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':file.includes(sep+'_expo'+sep)?'public, max-age=31536000, immutable':'no-cache','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};
 const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
 let start=0,end=st.size-1,status=200;
 if(range){start=range[1]?Number(range[1]):Math.max(0,st.size-Number(range[2]));end=range[1]&&range[2]?Math.min(end,Number(range[2])):end;if(start>end||start>=st.size){res.writeHead(416,{'Content-Range':'bytes */'+st.size});return res.end();}status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+st.size;}
 headers['Content-Length']=Math.max(0,end-start+1);res.writeHead(status,headers);
 if(req.method==='HEAD'||!st.size)res.end();else createReadStream(file,{start,end}).pipe(res);
}).listen(port,host,()=>console.log('Music Practice running at http://'+host+':'+port));
