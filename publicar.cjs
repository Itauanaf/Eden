const fs = require('node:fs');
const site = 'eden-sistema';
fs.mkdirSync('dist/eden-sistema/imagens', {recursive:true});
fs.copyFileSync('index.html', 'dist/index.html');
for (const name of ['index.html', 'eden.html', 'loja.js', 'painel.js', 'painel.css']) {
  fs.copyFileSync(site+'/'+name, 'dist/'+site+'/'+name);
}
for (const name of fs.readdirSync(site+'/imagens')) {
  if (/\.(svg|webp)$/i.test(name)) fs.copyFileSync(site+'/imagens/'+name, 'dist/'+site+'/imagens/'+name);
}
