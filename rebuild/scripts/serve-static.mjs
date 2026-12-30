// Local test server for static output. Production delivery is Vercel CDN.
import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
const root=path.resolve('out');
const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
const portIndex=process.argv.findIndex(a=>a==='-p'||a==='--port');
const port=Number(portIndex>=0?process.argv[portIndex+1]:process.env.PORT||3000);
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.pdf':'application/pdf','.epub':'application/epub+zip'};
const server=http.createServer(async(req,res)=>{
 try {
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
  const route=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(route.includes('\\')||route.includes('\0')){res.writeHead(400).end();return;}
  const target=path.resolve(root,'.'+(route==='/'?'/index.html':route));
  if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  let file=target; let info;
  try{info=await stat(file);if(info.isDirectory()){file=path.join(file,'index.html');info=await stat(file);}}
  catch{res.writeHead(404).end('Not found');return;}
  if(!info.isFile()){res.writeHead(404).end();return;}
  const headers={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':String(info.size)};
  for(const rule of config.headers||[])if(rule.source==='/(.*)'||rule.source===route)for(const h of rule.headers)headers[h.key]=h.key==='Content-Security-Policy'?h.value.replace('; upgrade-insecure-requests',''):h.value;
  res.writeHead(200,headers);if(req.method==='HEAD')res.end();else createReadStream(file).pipe(res);
 }catch{if(!res.headersSent)res.writeHead(500);res.end();}
});
server.listen(port,'127.0.0.1',()=>console.log('STATIC_TEST_SERVER',port));
