"use strict";
const project = "https://bjdxlcnclusbdeninrzn.supabase.co";
const apiKey = "sb_publishable_7J_M74rB24ljzkIrvvI9zg_TO39BZlT";
let token = "", sessionTimer, pendingRequest, submitting = false, onlineCatalog=false;
function contactStore(err) {
  const link=document.createElement("a");
  link.href="https://wa.me/5587988501105?text="+encodeURIComponent("Consulta sem reserva\n"+orderMessage());
  link.target="_blank"; link.rel="noopener noreferrer"; link.textContent="Abrir WhatsApp ↗";
  err.replaceChildren("Sem reserva automática. Confirme preços e estoque com a loja. ",link);
  link.click();
}
async function api(path, method = "GET", body, auth = token) {
  const file = body instanceof File;
  const headers = {apikey:apiKey, "Content-Type":file ? body.type : "application/json"};
  if (auth) headers.Authorization = "Bearer " + auth;
  if (method === "POST" && path.startsWith("coupons?")) headers.Prefer = "resolution=merge-duplicates";
  const url = project + (path.startsWith("/") ? path : "/rest/v1/" + path);
  const res = await fetch(url, {headers, method, body:file ? body : JSON.stringify(body), signal:AbortSignal.timeout(file ? 60000 : 12000)});
  const raw = await res.text();
  if (!res.ok) {
    /* PRIVADO */
    if (res.status===401 && auth && token===auth) logoutAdmin();
    /* FIM PRIVADO */
    const detail = JSON.parse(raw || "{}");
    throw Error(detail.code==="P0001" ? detail.message : detail.code==="23505" ? "Já existe um registro com este código." : "Não foi possível concluir. Confira o acesso e a conexão.");
  }
  return raw ? JSON.parse(raw) : null;
}
const rpc = (fn,args={}) => api("rpc/eden_"+fn,"POST",args);
async function allRows(path) {
  const rows=[],auth=token;
  while (auth===token) {
    const page=await api(path+"&limit=250&offset="+rows.length);
    rows.push(...page);
    if (page.length<250) return rows;
  }
  throw Error("A sessão mudou. Atualize a página.");
}
async function loadRemoteCatalog() {
  const auth = token;
  const [rows,config,ready] = await Promise.all([
    allRows("products?select=*,variants(color,size,stock)&order=sort,id"),
    api("settings?id=eq.1"),rpc("admin").then(()=>true).catch(()=>false)
  ]);
  if (auth!==token) return;
  products = rows.map(catalogProduct);
  const s=config[0];
  if (s) settings={dropLabel:collectionLabel(s.drop_label) ?? DEFAULT_SETTINGS.dropLabel,heroTitle:s.hero_title ?? DEFAULT_SETTINGS.heroTitle,
    heroSub:s.hero_sub ?? DEFAULT_SETTINGS.heroSub,marquee:s.marquee || DEFAULT_SETTINGS.marquee,freeAboveCents:s.free_above_cents ?? 19900};
  onlineCatalog=ready;
  $("#catalogStatus").textContent=ready?"":"Consulte o estoque pelo WhatsApp. Reservas pelo site indisponíveis.";
}
/* PRIVADO */
let factorId="",idleTimer,lastActivity=0;
const idleLimit=15*60*1000;
function checkIdle(e){
  if(!token)return;
  if(Date.now()-lastActivity>=idleLimit){ logoutAdmin();return; }
  if(e?.isTrusted && e.type!=="visibilitychange")lastActivity=Date.now();
  clearTimeout(idleTimer);
  idleTimer=setTimeout(checkIdle,Math.max(1,idleLimit-(Date.now()-lastActivity)));
}
function setupAdminUpdates() {
  for(const type of ["keydown","pointerdown","wheel","touchstart","visibilitychange"])
    document.addEventListener(type,checkIdle,{capture:true,passive:true});
  window.addEventListener("pagehide",()=>{if(token)logoutAdmin()});
  window.addEventListener("pageshow",e=>{if(e.persisted && location.pathname==="/api/gestao")location.replace("/api/gestao")});
  let running=false;
  async function update(){
    if(running || !canRefreshAdmin()) return;
    running=true;
    try { await refreshAdmin(true); }
    catch { if(adminAuthed) toast("Falha ao atualizar. Tentaremos novamente em 30 segundos."); }
    finally { running=false; }
  }
  setInterval(update,30000);
  document.addEventListener("visibilitychange",update);
}
function canRefreshAdmin(){
  return adminAuthed && !document.hidden && !$("#adminPanel").inert &&
    ["overview","orders","report","customers"].includes(adminTab) &&
    !$("#dashSearch").value && !document.activeElement.closest("#adminContent,#dashFind");
}
async function refreshAdmin(background=false) {
  const auth=token;
  if (!auth) return;
  const [,sales,people,offers,emails]=await Promise.all([loadRemoteCatalog(),
    allRows("orders?select=*,order_items(*)&order=created_at.desc,id.desc"),allRows("customers?order=id.desc"),
    allRows("coupons?order=code"),allRows("newsletter?select=email&order=id")]);
  if (!token || auth!==token || (background && !canRefreshAdmin())) return;
  const newOrders=background && sales.some(o=>!orders.some(old=>old.id===o.id));
  orders=sales.map(o=>({...o,internalCode:o.code,code:o.public_code || o.code,totalCents:o.total_cents,name:o.customer_name,email:o.customer_email,
    items:o.order_items.map(i=>({...i,id:i.product_id,name:i.product_name,qty:i.quantity}))}));
  customers=people; coupons=offers; newsletter=emails;
  adminAuthed=true;
  validateCoupon();applySettings();reconcileCart();renderFilters();renderCatalog();updateBagUI();renderAdmin();
  if(newOrders) toast("Novo pedido recebido.");
}
async function adminAction(action, message="Painel atualizado.") {
  const panel=$("#adminPanel");
  panel.inert=true;
  try {
    await action();
    await refreshAdmin();
    toast(message);
  } catch(e) { toast(e.message); }
  finally { panel.inert=false; }
}
function logoutAdmin() {
  const auth=token;
  clearTimeout(idleTimer);
  factorId="";
  $("#factorForm").hidden=true;
  $("#factorForm").reset();
  $("#factorQR").removeAttribute("src");
  $("#factorQR").hidden=true;
  $("#adminLoginForm").hidden=false;
  clearTimeout(sessionTimer);
  token=""; adminAuthed=false;
  adminTab="overview";
  closeDashMenu();
  $("#dashUser").textContent="";
  $("#dashSearch").value="";
  $("#dashResults").replaceChildren();
  $("#dashResults").hidden=true;
  orders=[];customers=[];coupons=[];newsletter=[];
  products=products.filter(p=>p.active);
  $("#adminContent").replaceChildren();
  $("#adminPanel").hidden=true;$("#adminLoginBox").hidden=false;
  $("#adminLoginForm").reset();
  if(auth) api("/auth/v1/logout?scope=local","POST",{},auth).catch(()=>{});
  if(auth && location.pathname==="/api/gestao")location.replace("/api/gestao");
}
async function loginAdmin(e) {
  e.preventDefault();
  $("#adminPwBtn").disabled=true;
  $("#adminPwMsg").textContent="";
  try {
    const session=await api("/auth/v1/token?grant_type=password","POST",{email:$("#adminEmail").value.trim(),password:$("#adminPw").value});
    token=session.access_token;
    if (!token || !await rpc("member")) throw Error();
    lastActivity=Date.now();checkIdle();
    sessionTimer=setTimeout(logoutAdmin,session.expires_in*1000);
    const factors=session.user?.factors||[];
    let factor=factors.find(f=>f.factor_type==="totp" && f.status==="verified");
    $("#factorHint").textContent="Digite o código de seis dígitos do aplicativo autenticador.";
    if(!factor){
      factor=await api("/auth/v1/factors","POST",{factor_type:"totp",friendly_name:"EDEN "+Date.now(),issuer:"EDEN"});
      const qr=factor.totp.qr_code;
      $("#factorQR").src=qr.startsWith("data:image/svg+xml")?qr:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(qr);
      $("#factorQR").hidden=false;
      $("#factorHint").textContent="Escaneie este QR no aplicativo autenticador. Guarde o acesso ao aplicativo e confirme o código abaixo.";
    }
    factorId=factor.id;
    $("#adminLoginForm").hidden=true;
    $("#factorForm").hidden=false;
    $("#factorCode").focus();
  } catch {
    logoutAdmin();
    $("#adminPwMsg").textContent="Não foi possível entrar. Confira a conexão, os dados e a autorização da conta.";
  } finally { $("#adminPwBtn").disabled=false; $("#adminPw").value=""; }
}
async function confirmFactor(e){
  e.preventDefault();
  const submit=e.submitter||$("#factorForm button");
  if(!token||!factorId||submit.disabled)return;
  submit.disabled=true;
  const auth=token, path="/auth/v1/factors/"+encodeURIComponent(factorId);
  try {
    const challenge=await api(path+"/challenge","POST",{},auth);
    if(token!==auth)return;
    const session=await api(path+"/verify","POST",{challenge_id:challenge.id,code:$("#factorCode").value},auth);
    if(token!==auth || !session.access_token)return;
    token=session.access_token;
    if(!await rpc("admin")){logoutAdmin();return;}
    $("#factorQR").removeAttribute("src");
    $("#factorQR").hidden=true;
    $("#adminPwMsg").textContent="";
    $("#dashUser").textContent=$("#adminEmail").value.split("@")[0];
    clearTimeout(sessionTimer);
    sessionTimer=setTimeout(logoutAdmin,session.expires_in*1000);
    await refreshAdmin();
  } catch {
    $("#adminPwMsg").textContent="Não foi possível confirmar. Use um código novo ou entre novamente.";
  } finally {submit.disabled=false;$("#factorCode").value="";}
}
/* FIM PRIVADO */
// A seleção acompanha as fotos também em instalações com a RPC antiga.
function catalogProduct(p) {
  let colors=p.colors;
  if(p.image_url?.startsWith("{")) {
    try {
      const saved=JSON.parse(p.image_url).colors;
      if(Array.isArray(saved) && saved.length && saved.every(c=>typeof c==="string" && c.length))
        colors=[...new Set(saved)];
    } catch { /* Cadastro anterior sem mapa de cores. */ }
  }
  return {...p,colors,variants:p.variants.filter(v=>colors.includes(v.color)),
    bibleRef:p.bible_ref,priceCents:p.price_cents,compareAtCents:p.compare_at_cents,
    printKey:p.print_key,imageUrl:p.image_url};
}
// image_url aceita a URL antiga ou um mapa de fotos por cor e lado.
function productPhotos(p) {
  const value=p.imageUrl;
  if (!value) return {};
  if (value.startsWith("{")) {
    try { return JSON.parse(value).photos || {}; } catch { return {}; }
  }
  return {[p.colors[0]+":front"]:value};
}
/* PRIVADO */
function photoEditor(p, choices) {
  const photos=productPhotos(p);
  const slots=choices.flatMap(color=>["front","back"].map(side=>({
    color, key:color+":"+side, label:colorLabel(color)+" · "+(side==="front"?"Frente":"Costas")
  })));
  const area=$("#pfPhotos");
  area.innerHTML=slots.map(({color,label},i)=>`<div class="photo-slot" data-pf-group="${esc(color)}">
    <label for="photo${i}">${esc(label)}</label>
    <div class="photo-preview"><img alt="${esc(label)}" hidden><span>Sem foto</span></div>
    <input id="photo${i}" type="file" accept="image/jpeg,image/png,image/webp">
    <button type="button" aria-label="Remover foto ${esc(label)}">Remover</button>
  </div>`).join("");
  const inputs=slots.map(({key},i)=>{
    const input=$("#photo"+i),slot=input.parentElement;
    const img=slot.querySelector("img"),remove=slot.querySelector("button");
    function preview(url) {
      img.hidden=!url;
      slot.querySelector("span").hidden=!!url;
      remove.hidden=!url;
      if(url) img.src=url;
      else img.removeAttribute("src");
    }
    preview(photos[key]);
    input.onchange=()=>{
      const file=input.files[0];
      if(!file) return preview(photos[key]);
      try { validatePhoto(file); }
      catch(e){ input.value=""; preview(photos[key]); toast(e.message); return; }
      const reader=new FileReader();
      reader.onload=()=>{if(input.files[0]===file) preview(reader.result);};
      reader.readAsDataURL(file);
    };
    remove.onclick=()=>{delete photos[key];input.value="";preview(null);};
    return input;
  });
  return async()=>{
    for(const [i,input] of inputs.entries()){
      if(!p.colors.includes(slots[i].color) || !input.files[0]) continue;
      photos[slots[i].key]=await uploadPhoto(input.files[0]);
      input.value="";
    }
    return JSON.stringify({photos,colors:p.colors});
  };
}
function validatePhoto(file) {
  if(file.size>5242880 || !["image/png","image/jpeg","image/webp"].includes(file.type)) throw Error("Envie JPG, PNG ou WebP de até 5 MB.");
}
async function uploadPhoto(file) {
  validatePhoto(file);
  const path="eden-products/"+crypto.randomUUID()+"."+file.type.split("/")[1];
  await api("/storage/v1/object/"+path,"POST",file);
  return project+"/storage/v1/object/public/"+path;
}
/* FIM PRIVADO */
function showReceipt(result,pickup,message,items,totals) {
  const code=$("#receiptCode"), copy=$("#copyOrder span");
  code.textContent=result.code;
  code.classList.toggle("long",result.code.length>16);
  copy.textContent="Copiar código";
  $("#copyOrder").onclick=async()=>{
    try {
      await navigator.clipboard.writeText(result.code);
      copy.textContent="Código copiado";
    } catch {
      const range=document.createRange();
      range.selectNodeContents(code);
      const selection=window.getSelection();
      selection.removeAllRanges();selection.addRange(range);
      copy.textContent="Selecione e copie";
    }
  };
  $("#trackOrder").onclick=()=>{
    $("#trCode").value=result.code;
    $("#trackResult").replaceChildren();
  };
  $("#receiptText").textContent=pickup
    ?"Envie o pedido pelo WhatsApp para combinar o pagamento e o horário da retirada gratuita."
    :"Envie o pedido pelo WhatsApp para combinar o pagamento e a entrega. A taxa de entrega será informada à parte.";
  $("#receiptItems").replaceChildren(...items.children);
  $("#receiptTotals").replaceChildren(...totals.children);
  $("#receiptTotals .co-total span:last-child").textContent=money(result.totalCents);
  const link=$("#receiptWhats");
  link.href="https://wa.me/5587988501105?text="+encodeURIComponent("Pedido "+result.code+"\n"+message);
  $("#receipt").hidden=false;
  renderCheckout();
  window.scrollTo({top:0,behavior:"instant"});
  $("#receiptTitle").focus({preventScroll:true});
  link.click();
}
async function reserveOrder(err) {
  if(submitting) return;
  submitting=true; $("#coSubmit").disabled=true;
  const val=id=>$("#co"+id).value.trim();
  try {
    const method=val("Freight"), pickup=method==="retirada";
    const subtotal=cartSubtotal(), message=orderMessage();
    const items=$("#checkoutSummary").cloneNode(true),totals=$("#coTotals").cloneNode(true);
    const data={p_name:val("Name"),p_email:val("Email"),p_phone:val("Phone"),p_freight:method,
      p_cep:pickup?"":val("Cep").replace(/\D/g,""),
      p_address:pickup?"Retirada":localAddress(),
      p_items:cart.map(({id,color,size,qty})=>({id,color,size,qty,price:getProduct(id).priceCents})),
      p_coupon:appliedCoupon,p_total:subtotal-discountCents(subtotal)};
    const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(data))))).join("-");
    try { pendingRequest ||= JSON.parse(sessionStorage.getItem("eden_request")); } catch {}
    if (pendingRequest?.until < Date.now()) pendingRequest=null;
    if(pendingRequest?.fingerprint!==fingerprint) pendingRequest={fingerprint,id:crypto.randomUUID()};
    pendingRequest.until ??= Date.now()+1800000;
    try { sessionStorage.setItem("eden_request",JSON.stringify(pendingRequest)); } catch {}
    const result=await rpc("checkout",{...data,p_request:pendingRequest.id});
    pendingRequest=null;
    try { sessionStorage.removeItem("eden_request"); } catch {}
    appliedCoupon=null;store.set("coupon",null);
    $("#bagCoupon").value=$("#coCoupon").value="";
    $("#bagCouponMsg").textContent=$("#coCouponMsg").textContent="";
    cart=[];saveCart();updateBagUI();
    showReceipt(result,pickup,message,items,totals);
    loadRemoteCatalog().then(()=>{renderFilters();renderCatalog()}).catch(()=>toast("Atualize a página para consultar o estoque."));
  } catch(e) {
    err.textContent="Não foi possível confirmar a reserva. "+e.message+" Confira o pedido antes de tentar novamente.";
    if (appliedCoupon) {
      const percent=await rpc("coupon",{c:appliedCoupon}).catch(()=>null);
      coupons=percent?[{code:appliedCoupon,percent,active:true}]:[];
      validateCoupon();
    }
    try {await loadRemoteCatalog();reconcileCart();renderFilters();renderCatalog();updateBagUI();renderCheckout();} catch {}
  } finally { submitting=false;$("#coSubmit").disabled=!cart.length; }
}
