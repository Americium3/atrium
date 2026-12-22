// node old.mjs DIR PORT : an earlier commit's page over the running hall's own data (reads only)
import http from 'node:http';import {readFileSync,existsSync,statSync} from 'node:fs';import {join,extname} from 'node:path';
const [dir,port]=process.argv.slice(2),T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ttf':'font/ttf','.woff2':'font/woff2'};
http.createServer((q,s)=>{const u=new URL(q.url,'http://x'),f=u.pathname==='/'?'static/index.html':decodeURIComponent(u.pathname.slice(1)),p=join(dir,f);
 if(f.startsWith('static/')&&!f.includes('..')&&existsSync(p)&&statSync(p).isFile()){s.writeHead(200,{'content-type':T[extname(f)]||'application/octet-stream','cache-control':'no-store'});return s.end(readFileSync(p))}
 if(q.method!=='GET'){s.writeHead(204);return s.end()}
 const r=http.request({host:'127.0.0.1',port:8769,path:q.url},a=>{s.writeHead(a.statusCode,a.headers);a.pipe(s)});r.on('error',()=>{s.writeHead(502);s.end()});r.end()}).listen(+port,'127.0.0.1');
