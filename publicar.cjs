const fs = require('node:fs');
const site = 'eden-sistema';
fs.mkdirSync('dist/eden-sistema/imagens', {recursive:true});
fs.copyFileSync('index.html', 'dist/index.html');
fs.copyFileSync(site+'/index.html','dist/'+site+'/index.html');
// A página administrativa só é montada na função protegida.
const read = name => fs.readFileSync(site+'/'+name,'utf8');
const strip = text => text.replace(/\/\* PRIVADO \*\/[\s\S]*?\/\* FIM PRIVADO \*\//g,'');
let html = strip(read('eden.html'))
  .replace(/<!-- =+ ADMIN VIEW =+ -->[\s\S]*?(?=<\/main>)/,'')
  .replace('<link rel="stylesheet" href="painel.css">','')
  .replace('<script src="painel.js"></script>','');
let scripts = '';
html = html.replace(/<script>([\s\S]*?)<\/script>/g, (_,code) => { scripts+=code+'\n';return ''; })
  .replace('</body>','<script src="vitrine.js"></script></body>');
const loja = strip(read('loja.js'));
if (/id="adminLoginForm"|adminPw|loginAdmin|id="adminContent"|grant_type=password|painel\.js|PRIVADO/.test(html+scripts+loja) || !scripts.includes('function init()')) throw Error('Verifique a separação do painel.');
for(const file of ['painel.js','painel.css'])fs.rmSync('dist/'+site+'/'+file,{force:true});
fs.writeFileSync('dist/'+site+'/eden.html',html);
fs.writeFileSync('dist/'+site+'/loja.js',loja);
fs.writeFileSync('dist/'+site+'/vitrine.js',scripts);
for (const name of fs.readdirSync(site+'/imagens')) {
  if (/\.(svg|webp)$/i.test(name)) fs.copyFileSync(site+'/imagens/'+name, 'dist/'+site+'/imagens/'+name);
}
