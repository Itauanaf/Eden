// Edge + PostgreSQL local. Intercepta a camada HTTP e bloqueia a saída para o WhatsApp.
const {chromium}=require("playwright-core");
const {PGlite}=require("@electric-sql/pglite");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const read=name=>require("fs").readFileSync(__dirname+"/"+name,"utf8");
(async()=>{
 const db=new PGlite();
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try {
  await db.exec(read("verificar.cjs").split("await db.exec(`")[1].split("`);")[0]);
  await db.exec(read("loja.sql").split("create extension")[0]+"commit;");
  await db.exec(read("entrega-local.sql"));
  await db.exec(read("protecao.sql"));
  const id=crypto.randomUUID();
  await db.exec(`insert into auth.users values('${id}'); insert into eden_private.admins values('${id}');
    insert into auth.sessions values('${id}','${id}',null);
    insert into auth.mfa_factors values('${id}','totp','verified');
    insert into coupons(code,percent) values('REGIAO',10);`);
  const query=async(sql,args)=> (await db.query(sql,args)).rows;
  const page=await browser.newPage({viewport:{width:375,height:812}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.addInitScript(()=>{HTMLAnchorElement.prototype.click=function(){window.urlTeste=this.href}});
  await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async value=>{window.copied=value}}}));
  await page.route("https://**/*",async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.hostname==="viacep.com.br"){
     if(url.pathname.includes("00000000"))return route.fulfill({json:{erro:true}});
     if(url.pathname.includes("11111111"))return route.abort();
     return route.fulfill({json:{logradouro:"Rua Exemplo",bairro:"Centro",localidade:"Cidade Teste",uf:"PE"}});
   }
   if(!url.hostname.endsWith(".supabase.co"))return route.abort();
   const name=url.pathname.split("/").pop(),body=req.postDataJSON()||{};
   try{
    let data;
    if(name==="products") data=await query("select p.*, (select json_agg(v) from variants v where product_id=p.id) variants from products p where p.active order by sort");
    else if(name==="settings") data=await query("select * from settings");
    else if(name==="token"){await db.exec("set test.aal='aal1'");data={access_token:"teste",expires_in:3600,user:{factors:[{id:"mock",status:"verified",factor_type:"totp"}]}}}
    else if(name==="eden_member")data=true;
    else if(name==="challenge")data={id:"teste"};
    else if(name==="verify"){await db.exec("set test.aal='aal2'");data={access_token:"verificado",expires_in:3600}}
    else if(name==="logout")data={};
    else if(name==="orders") data=await query("select o.*, (select json_agg(i) from order_items i where order_id=o.id) order_items from orders o order by id desc");
    else if(["customers","coupons","newsletter"].includes(name)) data=await query("select * from "+name);
    else if(["eden_checkout","eden_track","eden_status","eden_admin","eden_coupon"].includes(name)){
      const params=Object.keys(body).map((k,i)=>k+" => $"+(i+1));
      data=(await query("select "+name+"("+params.join(",")+") as result",Object.values(body).map(v=>Array.isArray(v)?JSON.stringify(v):v)))[0].result;
    }else throw Error(name);
    return route.fulfill({contentType:"application/json",body:JSON.stringify(data??null)});
   }catch(e){errors.push(e.message);return route.fulfill({status:400,json:{message:e.message}})}
  });
  const url=pathToFileURL(__dirname+"/../eden-sistema/eden.html").href;
  const stock=async()=> (await query("select stock from variants where product_id=1 and color='Preto' and size='M'"))[0].stock;
  const start=await stock();
  for(const mode of ["local","retirada"]){
    await db.exec("reset role;set test.uid='';set role anon");
    await page.goto(url);
    await page.click('#catalogGrid [data-open="1"]');
    await page.click('#detailAdd');await page.click('#goCheckout');
    await page.fill("#coName","Teste EDEN");await page.fill("#coEmail","teste@example.invalid");
    await page.fill("#coPhone","(87) 99999-0000");
    await page.selectOption("#coFreight",mode);
    assert.equal(await page.isVisible("#coAddress"),mode==="local");
    if(mode==="local"){
      await page.fill("#coCep","1234");
      assert.equal(await page.locator("#coCep").evaluate(el=>el.checkValidity()),false);
      await page.fill("#coCep","00000000");
      await page.waitForFunction(()=>document.querySelector("#cepStatus").textContent.includes("não encontrado"));
      assert.equal(await page.locator("#coCep").evaluate(el=>el.checkValidity()),false);
      await page.fill("#coCep","11111111");
      await page.waitForFunction(()=>document.querySelector("#cepStatus").textContent.includes("manualmente"));
      assert.equal(await page.locator("#coCep").evaluate(el=>el.checkValidity()),true);
      await page.fill("#coCep","50000000");
      await page.waitForFunction(()=>document.querySelector("#coState").value==="PE");
      assert.equal(await page.inputValue("#coCep"),"50000-000");
      assert.equal(await page.inputValue("#coAddress"),"Rua Exemplo");
      assert.equal(await page.inputValue("#coDistrict"),"Centro");
      assert.equal(await page.inputValue("#coCity"),"Cidade Teste");
      assert.equal(await page.locator("#checkoutForm").evaluate(el=>el.checkValidity()),false);
      await page.fill("#coNumber","42");
      assert.equal(await page.locator("#checkoutForm").evaluate(el=>el.checkValidity()),true);
      await page.click(".co-coupon summary");
      await page.fill("#coCoupon","REGIAO");await page.click("#coCouponBtn");
      await page.waitForFunction(()=>document.querySelector("#coTotals").textContent.includes("REGIAO"));
    }
    await page.click("#coSubmit");await page.waitForSelector("#receipt a");
    const msg=new URL(await page.evaluate(()=>window.urlTeste)).searchParams.get("text");
    assert.equal(msg.includes("Rua Exemplo"),mode==="local");
    assert.equal(msg.includes("CEP: 50000-000"),mode==="local");
    assert.ok(msg.includes(mode==="local"?"Entrega local":"Retirada gratuita"));
    const code=mode==="local"?"EDEN-0001":"EDEN-0002";
    assert.ok(msg.includes("Pedido "+code+"\n"));
    assert.ok((await page.textContent("#receipt")).includes(code));
    assert.equal(await stock(),start-1);
    assert.equal(await page.isVisible("#coEmpty"),false);
    assert.equal(await page.isVisible("#checkoutTitle"),false);
    assert.match(await page.textContent("#receiptItems"),/Preto/);
    assert.match(await page.textContent("#receiptTotals .co-total"),mode==="local"?/89,91/:/99,90/);
    await page.click("#copyOrder");
    assert.equal(await page.evaluate(()=>window.copied),code);
    await page.click("#trackOrder");
    assert.equal(await page.inputValue("#trCode"),code);
    await page.fill("#trEmail","teste@example.invalid");
    await page.click("#trackForm button");await page.waitForSelector("#trackResult strong");
    assert.match(await page.textContent("#trackResult"),/Pendente/);
    await db.exec(`reset role;set test.uid='${id}';set test.aal='aal1';set role authenticated`);
    assert.equal((await query("select * from orders")).length,0);
    await db.exec("set test.aal='aal2'");
    const o=(await query("select * from orders where public_code=$1",[code]))[0];
    assert.equal(o.address.method,mode);assert.equal(o.shipping_cents,0);
    assert.equal(o.cep,mode==="local"?"50000000":"");
    assert.equal(o.total_cents,mode==="local"?8991:9990);
    await page.setViewportSize({width:1280,height:800});
    await page.goto(url+"#admin");await page.fill("#adminEmail","teste@example.invalid");await page.fill("#adminPw","senha-teste");await page.click("#adminPwBtn");
    await page.fill("#factorCode","123456");await page.click("#factorForm button[type=submit]");
    await page.click('[data-atab="orders"]');
    assert.ok((await page.textContent("#adminContent")).includes(code));
    page.on("dialog",dismiss);
    async function dismiss(dialog){await dialog.accept()}
    for(const status of mode==="local"?["Pago","Cancelado"]:["Pago","Enviado","Entregue"]){
      await page.locator("[data-ostatus]").first().selectOption(status);
      await page.waitForFunction(s=>document.querySelector("[data-ostatus]")?.value===s,status);
    }
    page.off("dialog",dismiss);
    assert.equal(await stock(),mode==="local"?start:start-1);
    await page.click('[data-atab="overview"]');
    assert.equal(await page.locator(".dash-kpis strong").first().textContent(),await page.evaluate(v=>money(v),mode==="local"?0:9990));
    await page.setViewportSize({width:375,height:812});
    console.log("OK",mode);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await db.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
