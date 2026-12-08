import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { createServer, request } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { classApiEnvironment, verifyClassDatabase } from './storage-env.mjs';

const root = resolve(process.env.DEMO_WEB_ROOT || './public');
const port = Number(process.env.PORT || 10000);
const apiPort = Number(process.env.DEMO_API_PORT || 8090);
const appOrigin = new URL(process.env.RENDER_EXTERNAL_URL || 'http://127.0.0.1:' + port).origin;
const secure = appOrigin.startsWith('https:');
const hash = process.env.DEMO_PASSWORD_SHA256 || '';
const key = process.env.DEMO_SESSION_SECRET || '';
if (!/^[0-9a-f]{64}$/.test(hash) || !/^[0-9a-f]{64}$/.test(key)) {
  console.error('Demo access credentials are missing or invalid; refusing to listen.');
  process.exit(1);
}
const names = new Map([['.html', 'text/html; charset=utf-8'], ['.css','text/css'], ['.js','text/javascript'], ['.json','application/json'], ['.svg','image/svg+xml'], ['.png','image/png'], ['.webp','image/webp'], ['.jpg','image/jpeg'], ['.ico','image/x-icon'], ['.woff2','font/woff2']]);
const cookieName = secure ? '__Host-floodwatch_demo' : 'floodwatch_demo';
const sign = (expiry) => createHmac('sha256', key).update('floodwatch-demo:' + expiry).digest('hex');
const equal = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const hasAccess = (req) => {
  const entry = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(cookieName + '='));
  const parts = (entry || '').slice(cookieName.length + 1).match(/^(\d{10})\.([a-f0-9]{64})$/);
  return !!parts && Number(parts[1]) > Math.floor(Date.now()/1000) && equal(parts[2], sign(parts[1]));
};
const send = (res, status, value, type = 'text/plain; charset=utf-8') => {
  res.writeHead(status, {'Content-Type': type}); res.end(value);
};
const loginPage = (error = false) => '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FloodWatch class demo</title><style>body{background:#edf5f4;color:#123833;font:18px system-ui;margin:12vh auto;width:min(32rem,90%)}input,button{font:inherit;padding:.6rem;margin-top:.5rem}label{display:block}</style><h1>FloodWatch class demo</h1><p>Coursework prototype. Not an official emergency service. Use sample data only.</p>' + (error ? '<p role="alert">Incorrect access code.</p>' : '') + '<form action="/__class_access" method="post"><label for="pass">Class access code</label><input id="pass" name="code" type="password" required maxlength="128" autocomplete="current-password"><button>Continue</button></form></html>';

const proxy = (req,res,target,health = false) => {
  const headers = {...req.headers, host:'127.0.0.1:' + apiPort};
  for (const header of ['cookie','origin','connection','proxy-connection','keep-alive','upgrade','te','trailer','proxy-authorization','proxy-authenticate','transfer-encoding','forwarded','x-forwarded-host','x-forwarded-proto','x-forwarded-for']) delete headers[header];
  const upstream = request({hostname:'127.0.0.1',port:apiPort,path:target,method:health?'GET':req.method,headers,timeout:25000}, response=>{
    if (health) { response.resume(); return send(res,response.statusCode===200?200:503,response.statusCode===200?'ok':'starting'); }
    const out = {...response.headers,'cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'};
    for (const h of ['connection','keep-alive','transfer-encoding','set-cookie']) delete out[h];
    res.writeHead(response.statusCode, out); response.pipe(res);
  });
  upstream.on('timeout',()=>upstream.destroy());
  upstream.on('error',()=>{if (!res.headersSent) send(res,503,'Demo service is starting'); else res.end();});
  if (health) upstream.end(); else req.pipe(upstream);
};
const server = createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  try {
    if (!req.url?.startsWith('/') || req.url.startsWith('//')) return send(res,400,'Invalid request');
    const url = new URL(req.url, appOrigin);
    if (url.origin !== appOrigin) return send(res,400,'Invalid request');
    const path = decodeURIComponent(url.pathname);
    const method = req.method;
    if ((method==='GET'||method==='HEAD') && path==='/healthz') return proxy(req,res,'/api/health',true);
    if (req.headers.origin && req.headers.origin !== appOrigin) return send(res,403,'Origin not allowed');
    if (path==='/__class_access' && method==='POST') {
      if (req.headers.origin !== appOrigin) return send(res,403,'Origin not allowed');
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 1024) return send(res,413,'Request too large');
      }
      const code = new URLSearchParams(body).get('code') || '';
      const match = equal(createHash('sha256').update(code).digest('hex'), hash);
      if (!match) return send(res,401,loginPage(true),'text/html; charset=utf-8');
      const until = String(Math.floor(Date.now()/1000) + 12*3600);
      res.writeHead(303, {'Location':'/','Set-Cookie':cookieName+'='+until+'.'+sign(until)+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200'+(secure?'; Secure':'')}); return res.end();
    }
    const api = path==='/api' || path.startsWith('/api/');
    if (!hasAccess(req)) return api || method!=='GET' ? send(res,401,'Class access required') : send(res,200,loginPage(),'text/html; charset=utf-8');
    if (api) return proxy(req,res,url.pathname+url.search);
    if (method!=='GET' && method!=='HEAD') return send(res,405,'Method not allowed');
    const requested = resolve(root,'.'+path);
    if (requested !== root && !requested.startsWith(root+sep)) return send(res,400,'Invalid path');
    let file = requested, bytes;
    try { bytes = await readFile(file); }
    catch { if (extname(file)) return send(res,404,'Not found'); file = resolve(root,'index.html'); bytes = await readFile(file); }
    return send(res,200,method==='HEAD'?'':bytes,names.get(extname(file)) || 'application/octet-stream');
  } catch { if (!res.headersSent) return send(res,400,'Invalid request'); res.end(); }
});
if (process.argv[2]) {
  let backendEnv;
  try {
    backendEnv = classApiEnvironment(process.env);
    await verifyClassDatabase(backendEnv);
  }
  catch (error) { console.error(error.message); process.exit(1); }
  const child = spawn('java',['-Xmx240m','-XX:MaxMetaspaceSize=140m','-jar',process.argv[2],'--server.address=127.0.0.1','--server.port='+apiPort],{
    stdio:'inherit', env:backendEnv
  });
  child.on('error',()=>process.exit(1));
  child.on('exit',(code)=>process.exit(code || 0));
  for (const sig of ['SIGTERM','SIGINT']) process.on(sig,()=>{server.close();child.kill(sig);});
}
server.listen(port,'0.0.0.0');
