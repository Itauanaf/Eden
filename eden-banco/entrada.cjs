// Exercita apenas a função local, com chave efêmera e rede simulada.
const fs=require("node:fs"), crypto=require("node:crypto"), assert=require("node:assert/strict");
const {chromium}=require("playwright-core");
const secret=crypto.randomBytes(32).toString("hex");
const original=fs.readFileSync;
let handler;
try{
  fs.readFileSync=function(file,...args){
    if(String(file).endsWith('/painel.sha256'))return crypto.createHash('sha256').update(secret).digest('hex');
    return original.call(this,file,...args);
  };
  handler=require('../api/gestao');
}finally{fs.readFileSync=original}
function request(chave,ip="local"){
  const response={status:200,headers:{}};
  handler({method:chave===undefined?"GET":"POST",headers:{},socket:{remoteAddress:ip},body:{chave}},{
    setHeader(key,value){response.headers[key]=value},
    status(code){response.status=code;return this},
    end(body){response.body=body}
  });
  return response;
}
(async()=>{
  assert.ok(!request().body.includes("adminLoginForm"));
  for(let n=0;n<5;n++)assert.equal(request("invalida","test").status,403);
  assert.equal(request("invalida","test").status,429);
  const browser=await chromium.launch({channel:"msedge",headless:true});
  try {
    const page=await browser.newPage(),errors=[];
    page.setDefaultTimeout(5000);
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',msg=>{if(/violates.*Content Security Policy/.test(msg.text()))errors.push(msg.text().slice(0,100))});
    const products=require("../eden-sistema/eden-banco.json").products.slice(0,1).map(p=>({...p,price_cents:p.priceCents,print_key:p.printKey}));
    await page.route("**/*",route=>{
      const r=route.request(),url=new URL(r.url()),p=url.pathname;
      if(url.hostname==="local.test"){
        if(p==="/api/gestao")return route.fulfill(request(r.method()==="POST"?new URLSearchParams(r.postData()).get("chave"):undefined));
        if(["/eden-sistema/eden.html","/eden-sistema/vitrine.js","/eden-sistema/loja.js"].includes(p))
          return route.fulfill({path:"dist"+p,headers:{"Content-Security-Policy":require("../vercel.json").headers[1].headers[0].value}});
      }
      if(url.hostname.endsWith(".supabase.co")){
        const json=p.endsWith("/products")?products:p.endsWith("/token")?{access_token:"mock",expires_in:3600,user:{factors:[{factor_type:"totp",status:"verified",id:"mock"}]}}:
          p.endsWith("/challenge")?{id:"mock"}:p.endsWith("/verify")?{access_token:"mock2",expires_in:3600}:p.endsWith("eden_admin")||p.endsWith("eden_member")?true:[];
        return route.fulfill({json});
      }
      return route.abort();
    });
    await page.goto("https://local.test/eden-sistema/eden.html#admin");
    await page.waitForSelector("#catalogGrid article");
    assert.equal(await page.locator("#adminLoginForm").count(),0);
    await page.goto("https://local.test/api/gestao");
    await page.fill("input[name=chave]",secret);
    await page.click("button");
    await page.fill("#adminEmail","teste@example.invalid");
    await page.fill("#adminPw","senha-teste");
    await page.click("#adminPwBtn");
    await page.fill("#factorCode","123456");
    await page.click("#factorForm button[type=submit]");
    await page.waitForSelector(".dash-ring");
    await page.evaluate(()=>{lastActivity=Date.now()-901000;checkIdle()});
    await page.waitForSelector("input[name=chave]");
    assert.deepEqual(errors,[]);
    console.log("OK vitrine, chave, limite, segundo fator simulado, inatividade");
  }finally{await browser.close()}
})().catch(err=>{console.error(err.message);process.exitCode=1});
