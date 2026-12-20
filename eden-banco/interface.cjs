const {chromium}=require("playwright-core"),assert=require("node:assert/strict"),{pathToFileURL}=require("url");
(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try {
 const page=await browser.newPage(),errors=[],calls=[];
 page.setDefaultTimeout(3500);
 page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
 const products=require("../eden-sistema/eden-banco.json").products.map(p=>({...p,price_cents:p.priceCents,print_key:p.printKey,bible_ref:p.bibleRef}));
 await page.route("https://**/*",route=>{
   const r=route.request(),path=new URL(r.url()).pathname;
   if(!r.url().includes("supabase.co"))return route.abort();
   if(path.startsWith("/storage/v1/object/public/"))return route.fulfill({path:__dirname+"/../eden-sistema/imagens/produto-preta-frente.webp"});
   if(path.endsWith("eden_product"))products[0].image_url=r.postDataJSON().p.imageUrl;
   calls.push([path,r.postData()]);
   if(path.endsWith("eden_member"))return route.fulfill({json:true});
   if(path.endsWith("/factors"))return route.fulfill({json:{id:"mock",totp:{qr_code:'<svg xmlns="http://www.w3.org/2000/svg"/>'}}});
   if(path.endsWith("/challenge"))return route.fulfill({json:{id:"desafio"}});
   if(path.endsWith("/verify"))return route.fulfill({json:{access_token:"verificado",expires_in:3600}});
   const result=path.includes("/token")?{access_token:"fake",expires_in:3600}:path.endsWith("/products")?products:path.endsWith("eden_admin")?true:path.endsWith("eden_checkout")?{code:"EDEN-TEST",totalCents:9990}:[];
   return route.fulfill({json:result});
 });
 await page.addInitScript(()=>{HTMLAnchorElement.prototype.click=function(){window.testLink=this.href}});
 await page.goto(pathToFileURL(__dirname+"/../eden-sistema/eden.html").href+"#admin");
 await page.fill("#adminEmail","teste@example.org");await page.fill("#adminPw","example-test");
 assert.equal(await page.isVisible("#siteHeader"),false);
 await page.click("#adminPwBtn");
 await page.waitForSelector("#factorQR");
 assert.equal(await page.isVisible("#adminPanel"),false);
 await page.fill("#factorCode","123456");await page.click("#factorForm button[type=submit]");
 await page.waitForSelector(".dash-ring");
 assert.equal(await page.locator(".dash-kpis strong").nth(1).textContent(),"0");
 await page.evaluate(()=>{
   orders=Array.from({length:32},(_,i)=>({
     name:["Maria Santos","João Silva","Camila Oliveira","Lucas Almeida"][i%4],
     email:"cliente"+i+"@example.org",code:"EDEN-"+(11000000+i),
     status:["Pago","Pendente","Entregue","Cancelado","Enviado"][i%5],
     created_at:new Date(Date.now()-Math.floor(i*.85)*86400000).toISOString(),
     totalCents:9990*(1+i%3),items:[{id:1,name:"Kingdom",color:"Preto",size:"M",qty:1,price_cents:9990}]
   }));
   renderAdmin();
 });
 for(const width of [1440,1024,768,375]){
   await page.setViewportSize({width,height:900});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && $("#adminContent").scrollWidth<=$("#adminContent").clientWidth),"overflow "+width);
   if(process.env.EDEN_SHOTS) await page.screenshot({path:process.env.TEMP+"/eden-"+width+".png",fullPage:true});
 }
 await page.selectOption("#dashPeriod","7");
 await page.click("[data-metric=orders]");
 assert.equal(await page.locator(".dash-plot").getAttribute("aria-valuemax"),"7");
 await page.click("#dashMenu");
 await page.click("[data-atab=orders]");
 await page.click('[data-filter-order="Pendente"]');
 assert.equal(await page.locator(".order-row").count(),7);
 await page.locator(".order-more").first().click();
 assert.equal(await page.locator(".order-info:visible").count(),1);
 await page.fill("#dashSearch","EDEN-11000000");
 await page.click("#dashResults button");
 assert.equal(await page.locator(".order-row").count(),32);
 assert.equal(await page.locator(".order-info").first().isVisible(),true);
 await page.fill("#dashSearch","kingdom");
 await page.click("#dashResults button");
 await page.waitForSelector("#pForm");
 await page.setViewportSize({width:1440,height:900});
 await page.click("[data-atab=overview]");
 await page.click("#dashNew");
 await page.waitForSelector("#pForm");
 assert.match(await page.textContent("#pfHint"),/esgotado/);
 await page.uncheck("#pfActive");
 assert.match(await page.textContent("#pfHint"),/Oculto/);
 await page.check("#pfActive");
 await page.locator("[data-stock]").first().fill("2");
 assert.equal(await page.textContent("#pfHint"),"Visível no catálogo.");
 await page.click("[data-atab=products]");
 await page.locator("[data-edit]").first().click();
 const files=["produto-preta-frente","manifesto-costas-preta","aguas-vivas-catalogo-frente","aguas-vivas-campanha-costas"];
 for(const [i,name] of files.entries())await page.setInputFiles("#photo"+i,__dirname+"/../eden-sistema/imagens/"+name+".webp");
 await page.waitForFunction(()=>document.querySelectorAll("#pfPhotos img:not([hidden])").length===4);
 await page.click("#pForm button[type=submit]");
 await page.waitForSelector("#pForm",{state:"detached"});
 assert.equal(JSON.parse(calls.find(([p])=>p.endsWith("eden_product"))[1]).p.variants.length,10);
 for(const tab of ["orders","customers","coupons","showcase","report"])await page.click('[data-atab="'+tab+'"]');
 await page.evaluate(()=>{
   customers=[{name:"Cliente teste",email:"teste@example.invalid",phone:"(00) 00000-0000"}];
   coupons=[{code:"EXEMPLO",active:true,percent:10},{code:"INATIVO",active:false,percent:5}];
 });
 for(const tab of ["products","customers","coupons","showcase","report"]){
   await page.evaluate(t=>openSection(t),tab);
   for(const width of [320,375,768,1024,1440]){
     await page.setViewportSize({width,height:900});
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && $("#adminContent").scrollWidth<=$("#adminContent").clientWidth),tab+" "+width);
   }
   if(tab==="showcase"){
     await page.fill("#shTitle","Minha coleção");
     assert.equal(await page.textContent(".show-preview strong"),"Minha coleção");
   }else{
     await page.locator(".order-tabs button").last().click();
     assert.equal(await page.locator(".board-table tbody tr:visible").count(),Number(await page.locator(".order-tabs button span").last().textContent()));
   }
 }
 await page.click("#adminLogout");
 await page.setViewportSize({width:375,height:812});
 await page.click("#view-admin .co-link");
 const originals=await page.evaluate(()=>products.slice(1).flatMap(p=>p.colors.flatMap(c=>["front","back"].map(side=>{
   const tmp=document.createElement("div");
   tmp.innerHTML=teeSVG(p,c,side,false);
   return tmp.querySelector("image").getAttribute("href");
 }))));
 assert.equal(new Set(originals).size,20);
 for(const image of originals)assert.ok(require("node:fs").existsSync(__dirname+"/../eden-sistema/"+image));
 const photos=JSON.parse(products[0].image_url).photos;
 assert.equal(new Set(Object.values(photos)).size,4);
 await page.click('#catalogGrid [data-open="1"]');
 for(const width of [1440,768,320,375]){
   await page.setViewportSize({width,height:812});
   assert.equal(await page.isVisible("#siteHeader .h-left"),false);
   assert.equal(await page.locator("#view-product").getByText(/Voltar ao catálogo/).count(),0);
   const logo=await page.locator("#siteHeader .logo").boundingBox();
   assert.ok(Math.abs(logo.x+logo.width/2-width/2)<2);
   for(const id of ["searchOpen","favoritesOpen","bagOpen"]){
     const b=await page.locator("#"+id).boundingBox();
     assert.ok(b && (b.x+b.width<=logo.x || b.x>=logo.x+logo.width),id+" "+width);
   }
 }
 for(const [color,side] of [["Preto","front"],["Preto","back"],["Off-white","back"],["Off-white","front"]]){
   await page.click('[data-dcolor="'+color+'"]');
   if(color==="Off-white" && side==="back")assert.equal(await page.getAttribute("#detailGallery image","href"),photos["Off-white:back"]);
   await page.click('[data-view="'+side+'"]');
   assert.equal(await page.getAttribute("#detailGallery image","href"),photos[color+":"+side]);
   await page.click("#zoomBtn");
   assert.equal(await page.getAttribute("#photoArea image","href"),photos[color+":"+side]);
   await page.click("#photoClose");
 }
 await page.evaluate(()=>{addToCart(products[0].id,"P","Preto",1,false);showView("checkout")});
 await page.fill("#coName","Teste Loja");await page.fill("#coEmail","teste@example.org");
 await page.fill("#coPhone","87999990000");
 await page.selectOption("#coFreight","retirada");
 await page.click("#coSubmit");
 await page.waitForSelector("#receipt a");
 assert.ok(await page.evaluate(()=>window.testLink.includes("EDEN-TEST")));
 await page.route("**/*.supabase.co/**",route=>route.abort());
 await page.reload();
 await page.waitForFunction(()=>document.querySelector("#catalogStatus").textContent.includes("referência"));
 await page.evaluate(()=>{addToCart(products[0].id,"P","Preto",1,false);showView("checkout")});
 await page.fill("#coName","Teste Loja");await page.fill("#coEmail","teste@example.org");
 await page.fill("#coPhone","87999990000");
 await page.selectOption("#coFreight","retirada");
 await page.click("#coSubmit");
 assert.ok(await page.evaluate(()=>decodeURIComponent(window.testLink).includes("sem reserva")));
 assert.equal(await page.isVisible("#receipt"),false);
 assert.deepEqual(errors,[]);console.log("OK Edge");
 } finally {await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
