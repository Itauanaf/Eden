const fs = require('node:fs');
const { randomBytes, createHash, timingSafeEqual } = require('node:crypto');
const expected = Buffer.from(fs.readFileSync(process.cwd()+'/painel.sha256','utf8').trim(),'hex');
const attempts = new Map();
const gate = `<!doctype html><html lang="pt-BR"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EDEN · Acesso restrito</title>
<style>body{background:#f2f0ec;color:#111;font:16px Arial;margin:15vh auto;padding:24px;max-width:440px}h1{font:900 46px Arial;letter-spacing:-2px}b{color:#c00}input,button{display:block;width:100%;padding:16px;box-sizing:border-box;border:1px solid #111;margin:12px 0}button{background:#111;color:white;font-weight:bold;cursor:pointer}</style>
<h1>EDEN<b>.</b></h1><form method="post" autocomplete="off"><label>Chave de entrada<input name="chave" type="password" maxlength="64" required autofocus></label><button>Continuar</button></form>`;
module.exports = function handler(req,res) {
  const nonce=randomBytes(24).toString('base64');
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy',`default-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; script-src 'nonce-${nonce}'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob: https://bjdxlcnclusbdeninrzn.supabase.co; connect-src 'self' https://bjdxlcnclusbdeninrzn.supabase.co`);
  if(req.method==='GET')return res.end(gate);
  if(req.method!=='POST')return res.status(405).end();
  if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).end();
  const ip=req.headers['x-vercel-forwarded-for']||req.socket.remoteAddress;
  const now=Date.now();
  for(const [id,entry] of attempts)if(entry.until<=now)attempts.delete(id);
  const bucket=attempts.get(ip)||{until:now+600000,count:0};
  if(bucket.count>=5)return res.status(429).end(gate+'Aguarde dez minutos antes de tentar novamente.');
  const value=typeof req.body?.chave==='string'?req.body.chave.trim():'';
  if(!timingSafeEqual(createHash('sha256').update(value).digest(),expected)){
    bucket.count++;attempts.set(ip,bucket);
    return res.status(403).end(gate+'Chave inválida.');
  }
  attempts.delete(ip);
  const html=fs.readFileSync(process.cwd()+'/eden-sistema/eden.html','utf8');
  const style=fs.readFileSync(process.cwd()+'/eden-sistema/painel.css','utf8');
  const loja=fs.readFileSync(process.cwd()+'/eden-sistema/loja.js','utf8');
  const painel=fs.readFileSync(process.cwd()+'/eden-sistema/painel.js','utf8');
  res.end(html.replace('<head>','<head><base href="/eden-sistema/">')
    .replace('<link rel="stylesheet" href="painel.css">',()=>'<style>'+style+'</style>')
    .replace('<script src="loja.js"></script>',()=>'<script>'+loja+'</script>')
    .replace('<script src="painel.js"></script>',()=>'<script>'+painel+'</script>')
    .replaceAll('<script>',`<script nonce="${nonce}">`));
};
