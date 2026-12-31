"use strict";
const dashPaths = {
  clock:"M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 7v5l3 2",
  down:"M6 9l6 6 6-6",
  overview:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  products:"M8 3l-6 3 2 5 3-1v11h10V10l3 1 2-5-6-3a4 4 0 0 1-8 0Z",
  orders:"M4 7h16l1 14H3L4 7Zm5 2V6a3 3 0 0 1 6 0v3",
  customers:"M15 21v-2a6 6 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4q6 3 0 7 M17 14q5 1 5 7",
  coupons:"M3 4h18v5a3 3 0 0 0 0 6v5H3v-5a3 3 0 0 0 0-6z M9 15l6-6M9 9h.1M15 15h.1",
  showcase:"M3 4h18v16H3z M3 9h18 M10 9v11",
  report:"M3 3v18h18 M8 16v-5 M13 16V5 M18 16V8",
  store:"M3 10l2-7h14l2 7q-3 4-6 0-3 4-6 0-3 4-6 0Zm2 3v8h14v-8",
  exit:"M10 4H3v16h7 M9 12h12m-5-5 5 5-5 5",
  refresh:"M20 10a8 8 0 1 0-1 6 M20 4v6h-6",
  search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  plus:"M5 12h14M12 5v14",menu:"M3 6h18M3 12h18M3 18h18",
  revenue:"M2 5h20v14H2z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM5 12h.1M19 12h.1",
  arrow:"M4 12h16m-6-6 6 6-6 6"
};
const dashIcon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${dashPaths[name]}"/></svg>`;
let dashMetric="revenue";
function closeDashMenu() {
  $("#dashMenu").setAttribute("aria-expanded","false");
  $("#dashSide").classList.remove("expanded");
}
function openSection(tab) {
  closeDashMenu();
  if(tab!==adminTab)listFilter=0;
  adminTab=tab;
  renderAdmin();
  $("#dashTitle").focus({preventScroll:true});
  window.scrollTo({top:0,behavior:"instant"});
}
function prepareDashboard(box) {
  const overview=adminTab==="overview";
  $("#dashTitle").textContent=$("#dashNav [aria-pressed=true]").textContent;
  $("#dashPeriod").hidden=!overview;
  $("#dashNew").hidden=!overview && adminTab!=="products";
  $("#dashSearch").value="";
  $("#dashResults").replaceChildren();
  $("#dashResults").hidden=true;
  box.classList.toggle("dash-overview",overview);
  box.dataset.section=adminTab;
  box.scrollLeft=0;
}
function dashLookup() {
  const normalize=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const term=normalize($("#dashSearch").value.trim()), out=$("#dashResults");
  out.replaceChildren();
  out.hidden=!term;
  if (!term) return;
  const sources=[
    ["products",products,p=>p.name],
    ["orders",orders,o=>o.code+" · "+o.name],
    ["customers",customers,c=>c.name+" · "+c.email]
  ];
  for(const [tab,list,label] of sources) {
    let matches=0;
    list.forEach((item,index)=>{
      if(matches>=4 || !normalize(label(item)).includes(term)) return;
      matches++;
      const button=document.createElement("button");
      button.innerHTML=dashIcon(tab)+esc(label(item));
      button.onclick=()=>{
        if(tab==="orders") orderFilter="Todos";
        if(tab==="customers") listFilter=0;
        openSection(tab);
        if(tab==="products") return editProductForm(item.id);
        const row=tab==="orders"?$("[data-order-row='"+index+"']"):$$('#adminContent tr')[index+1];
        if(tab==="orders")row.querySelector(".order-more").click();
        row.tabIndex=-1;
        row.focus();
        row.scrollIntoView({block:"center"});
      };
      out.append(button);
    });
  }
  if(!out.childElementCount) out.textContent="Nenhum resultado encontrado.";
}
let orderFilter="Todos";
const orderSteps={Pendente:["Pago","Cancelado"],Pago:["Enviado","Cancelado"],Enviado:["Entregue"],Entregue:[],Cancelado:[]};
const orderDate=new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});
function orderPiece(item) {
  const p=getProduct(item.id);
  const thumb=p?teeSVG(p,item.color,"front",false):dashIcon("products");
  return `<div class="order-piece"><div class="order-image" aria-hidden="true">${thumb}</div>
    <div><b>${esc(item.name)}</b><small>${esc(colorLabel(item.color))} · ${esc(item.size)} · ${item.qty} un.</small></div></div>`;
}
function orderRow(o,index,expanded) {
  const method=deliveryLabels[o.address?.method]||o.address?.method||"";
  const steps=orderSteps[o.status]||[];
  const phone=o.address?.phone||"";
  const cep=(o.cep||"").replace(/^(\d{5})(\d{3})$/,"$1-$2");
  return `<div class="order-row" data-order-row="${index}" data-state="${esc(o.status)}">
    <div class="order-grid">
      <div class="order-id"><b>${esc(o.code)}</b><small>${orderDate.format(new Date(o.created_at))}</small></div>
      <div class="order-client"><b>${esc(o.name)}</b><small>${esc(method)}</small></div>
      <div class="order-products">${o.items.slice(0,1).map(orderPiece).join("")}
        ${o.items.length>1?`<small>+ ${o.items.length-1} nos detalhes</small>`:""}</div>
      <strong class="order-value">${money(o.totalCents)}</strong>
      <div class="order-state"><select aria-label="Situação do pedido ${esc(o.code)}" data-ostatus="${index}" ${steps.length?"":"disabled"}>
        ${[o.status,...steps].map(s=>`<option>${esc(s)}</option>`).join("")}</select></div>
      <button class="order-more" aria-expanded="${expanded}" aria-controls="orderInfo${index}" aria-label="Detalhes de ${esc(o.code)}" title="Detalhes do pedido">${dashIcon("down")}</button>
    </div>
    <div class="order-info" id="orderInfo${index}" ${expanded?"":"hidden"}>
      <div><b>Contato</b><p>${esc(phone)}</p><p>${esc(o.email)}</p></div>
      <div><b>${esc(method||"Entrega")}</b><p>${o.address?.method==="retirada"?"Retirada gratuita":esc(o.address?.text)}</p>${cep?`<p>CEP ${esc(cep)}</p>`:""}</div>
      <div><b>Itens do pedido</b>${o.items.map(i=>`<p>${i.qty} × ${esc(i.name)} · ${esc(colorLabel(i.color))} · ${esc(i.size)}</p>`).join("")}</div>
    </div>
  </div>`;
}
function renderOrders(box) {
  const open=new Set($$(".order-more[aria-expanded=true]").map(b=>b.closest(".order-row").querySelector(".order-id b").textContent));
  const counts={Todos:orders.length};
  for(const state of Object.keys(orderSteps))counts[state]=orders.filter(o=>o.status===state).length;
  const revenue=orders.filter(dashPaid).reduce((sum,o)=>sum+o.totalCents,0);
  box.innerHTML=statsBar([["orders","Total de pedidos",orders.length],["clock","Pendentes",counts.Pendente],["revenue","Vendas confirmadas",money(revenue)]])+`
    <div class="order-list">
    <div class="order-tabs" role="group" aria-label="Filtrar por situação">${Object.entries(counts).map(([s,n])=>`<button data-filter-order="${s}" aria-pressed="${orderFilter===s}">${s} <span>${n}</span></button>`).join("")}</div>
    <div class="order-grid order-head" aria-hidden="true"><span>Pedido</span><span>Cliente</span><span>Produto</span><span>Total</span><span>Situação</span></div>
    ${orders.map((o,i)=>orderFilter==="Todos"||orderFilter===o.status?orderRow(o,i,open.has(o.code)):"").join("")}
    ${counts[orderFilter]?"":'<p class="order-empty">Nenhum pedido nesta situação.</p>'}</div>`;
  $$("[data-filter-order]").forEach(b=>b.onclick=()=>{
    orderFilter=b.dataset.filterOrder;
    renderOrders(box);
    $(".order-tabs [aria-pressed=true]").focus({preventScroll:true});
  });
  $$(".order-more").forEach(b=>b.onclick=()=>{
    const info=document.getElementById(b.getAttribute("aria-controls"));
    info.hidden=!info.hidden;
    b.setAttribute("aria-expanded",String(!info.hidden));
  });
  $$("[data-ostatus]").forEach(s=>s.onchange=()=>{
    const o=orders[s.dataset.ostatus],next=s.value;
    s.value=o.status;
    if(confirm("Alterar o pedido "+o.code+" para "+next+"?"))adminAction(()=>rpc("status",{c:o.internalCode,s:next}));
  });
}
function setupDashboard() {
  const compact=matchMedia("(max-width:600px)");
  function searchHint() {
    $("#dashSearch").placeholder=compact.matches?"Buscar na loja":"Buscar produtos, pedidos ou clientes";
  }
  compact.addEventListener("change",searchHint);
  searchHint();
  $$("#adminPanel [data-icon], #dashNav button").forEach(b=>{
    b.insertAdjacentHTML("afterbegin",dashIcon(b.dataset.icon || b.dataset.atab));
    if(b.dataset.atab) b.onclick=()=>openSection(b.dataset.atab);
  });
  $("#dashFind").insertAdjacentHTML("afterbegin",dashIcon("search"));
  $("#dashSearch").oninput=dashLookup;
  $("#dashSearch").onfocus=dashLookup;
  $("#dashPeriod").onchange=()=>renderAdmin();
  $("#dashNew").onclick=()=>{ openSection("products");editProductForm(null); };
  $("#dashMenu").onclick=()=>{
    const open=$("#dashSide").classList.toggle("expanded");
    $("#dashMenu").setAttribute("aria-expanded",String(open));
    if(open) $("#dashNav [aria-pressed=true]").focus();
  };
  document.addEventListener("click",e=>{
    if(!e.target.closest("#dashFind")) $("#dashResults").hidden=true;
    if(!e.target.closest("#dashMenu,#dashSide")) closeDashMenu();
  });
  document.addEventListener("keydown",e=>{
    if(adminAuthed && e.key==="Escape"){
      if($("#dashSide").classList.contains("expanded")) $("#dashMenu").focus();
      closeDashMenu();$("#dashResults").hidden=true;
    }
  });
}
const dashDate=new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",day:"2-digit",month:"2-digit",year:"numeric"});
const dashDay=date=>Date.parse(dashDate.format(date).split("/").reverse().join("-"))/86400000;
const dashPaid=o=>["Pago","Enviado","Entregue"].includes(o.status);
function dashStats(rows) {
  const sales=rows.filter(dashPaid);
  const revenue=sales.reduce((n,o)=>n+o.totalCents,0);
  return [revenue,rows.length,sales.length?Math.round(revenue/sales.length):0,new Set(sales.map(o=>o.email)).size];
}
function dashPath(points) {
  return points.reduce((d,[x,y],i)=>{
    if (!i) return "M"+x+","+y;
    const [px,py]=points[i-1], mid=(px+x)/2;
    return d+` C${mid},${py} ${mid},${y} ${x},${y}`;
  },"");
}
function dashTrend(series) {
  const moneyMode=dashMetric==="revenue";
  const peak=Math.max(moneyMode?100:2,...series);
  const fmt=v=>moneyMode?money(v):String(v);
  const points=series.map((v,i)=>[i*600/(series.length-1),164-v/peak*152]);
  const path=dashPath(points);
  return `<div class="dash-chart">
    <div class="dash-axis"><span>${series.some(Boolean)?fmt(peak):""}</span><span>${series.some(Boolean)?fmt(moneyMode?Math.round(peak/2):Math.floor(peak/2)):""}</span><span>0</span></div>
    <div class="dash-plot"><svg aria-hidden="true" viewBox="0 0 600 168" preserveAspectRatio="none">
      <defs><linearGradient id="dashFade" x2="0" y2="1"><stop stop-color="#c40000" stop-opacity=".22"/><stop offset="1" stop-color="#c40000" stop-opacity=".01"/></linearGradient></defs>
      <path d="${path} V168 H0Z" fill="url(#dashFade)"/><path d="${path}" stroke="#c40000" stroke-width="2.5" fill="none" vector-effect="non-scaling-stroke"/>
    </svg><output id="dashTip" hidden></output></div>
    <div class="dash-dates">${Array.from({length:5},(_,i)=>`<span>${dashLabel(Math.round(i*(series.length-1)/4),series.length)}</span>`).join("")}</div>
    ${series.some(Boolean)?"":'<span class="dash-empty">Nenhum registro no período</span>'}
  </div>`;
}
function dashLabel(i,n) {
  return new Date((dashDay(Date.now())-n+1+i)*86400000).toISOString().slice(5,10).split("-").reverse().join("/");
}
function renderOverview(box) {
  const days=Number($("#dashPeriod").value), start=dashDay(Date.now())-days+1;
  const rows=orders.map(o=>({...o,day:dashDay(new Date(o.created_at))-start}));
  const current=rows.filter(o=>o.day>=0 && o.day<days);
  const before=dashStats(rows.filter(o=>o.day>=-days && o.day<0));
  const labels=["Receita paga","Pedidos","Valor médio","Clientes ativos"];
  const icons=["revenue","orders","coupons","customers"];
  const daily=Array.from({length:days},()=>[]);
  current.forEach(o=>daily[o.day].push(o));
  const stats=daily.map(dashStats);
  const cards=dashStats(current).map((v,i)=>{
    const diff=before[i]?Math.round((v-before[i])*100/before[i]):null;
    const delta=diff===null?"Sem base anterior":(diff>0?"+":"")+diff+"% em relação ao período anterior";
    const peak=Math.max(...stats.map(row=>row[i]));
    const path=peak && dashPath(stats.map((row,n)=>[n*90/(days-1),22-20*row[i]/peak]));
    const spark=peak?`<svg class="dash-mini" aria-hidden="true" viewBox="0 0 90 24" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="#ff6b62" stroke-width="1.5"/></svg>`:"";
    return `<article><div>${dashIcon(icons[i])}<span>${labels[i]}</span>${spark}</div><strong>${i%2?v:money(v)}</strong><small title="Comparação com os ${days} dias anteriores">${delta}</small></article>`;
  }).join("");
  const series=stats.map(row=>row[dashMetric==="orders"?1:0]);
  const variants=products.filter(p=>p.active).flatMap(p=>p.variants.map(v=>({...v,p})));
  const total=variants.reduce((n,v)=>n+v.stock,0);
  let angle=0;
  const sizes=SIZES.map((size,i)=>{
    const qty=variants.filter(v=>v.size===size).reduce((n,v)=>n+v.stock,0);
    const from=angle;
    angle+=qty/(total||1)*360;
    return {size,qty,from,to:angle,color:["#c40000","#171717","#706e6b","#b2aca6","#ed8072"][i]};
  });
  const ring=total?`conic-gradient(${sizes.map(s=>`${s.color} ${s.from}deg ${s.to}deg`).join(",")})`:"#ddd";
  const low=variants.filter(v=>v.stock<=3).sort((a,b)=>a.stock-b.stock);
  box.innerHTML=`<div class="dash-kpis">${cards}</div>
    <div class="dash-grid">
    <section><div class="dash-caption"><h3>Desempenho</h3><div class="dash-switch">
    <button data-metric="revenue" aria-pressed="${dashMetric==="revenue"}">Receita</button><button data-metric="orders" aria-pressed="${dashMetric==="orders"}">Pedidos</button></div></div>
    ${dashTrend(series)}</section>
    <section><div class="dash-caption"><h3>Estoque por tamanho</h3>${dashIcon("products")}</div>
    <div class="dash-stock"><div class="dash-ring" style="background:${ring}"><div><b>${total}</b>peças</div></div>
    <ul>${sizes.map(s=>`<li><i style="background:${s.color}"></i>${s.size}<b>${s.qty}</b></li>`).join("")}</ul></div></section>
    <section><div class="dash-caption"><h3>Pedidos recentes</h3><button data-go="orders">Ver todos ${dashIcon("arrow")}</button></div>
    ${current.slice(0,5).map(o=>`<div class="dash-row"><div><b>${esc(o.name)}</b><small>${dashDate.format(new Date(o.created_at))} · ${esc(o.code)}</small></div><strong>${money(o.totalCents)}</strong><span class="dash-state" data-status="${esc(o.status)}">${esc(o.status)}</span></div>`).join("")||'<p class="dash-none">Nenhum pedido neste período.</p>'}</section>
    <section><div class="dash-caption"><h3>Estoque baixo</h3><button data-go="products">Produtos ${dashIcon("arrow")}</button></div>
    ${low.slice(0,5).map(({p,color,size,stock})=>`<button class="dash-row" data-stock-edit="${p.id}">${teeSVG(p,color,"front",false)}<span><b>${esc(p.name)}</b><small>${esc(colorLabel(color))} · ${esc(size)}</small></span><strong>${stock?stock+" un.":"Esgotado"}</strong></button>`).join("")||'<p class="dash-none">Nenhuma variação com 3 peças ou menos.</p>'}</section>
    </div>`;
  $$("[data-go]").forEach(b=>b.onclick=()=>openSection(b.dataset.go));
  $$("[data-stock-edit]").forEach(b=>b.onclick=()=>{openSection("products");editProductForm(Number(b.dataset.stockEdit))});
  $$("[data-metric]").forEach(b=>b.onclick=()=>{
    dashMetric=b.dataset.metric;renderOverview(box);
    $(".dash-switch [aria-pressed=true]").focus({preventScroll:true});
  });
  const plot=$(".dash-plot"),tip=$("#dashTip");
  plot.tabIndex=0;plot.setAttribute("role","slider");
  plot.setAttribute("aria-label","Consultar "+(dashMetric==="orders"?"pedidos":"receita")+" por dia");
  plot.setAttribute("aria-valuemin",1);plot.setAttribute("aria-valuemax",days);
  let index=days-1;
  function point(i) {
    index=Math.max(0,Math.min(days-1,i));
    tip.textContent=dashLabel(index,days)+" · "+(dashMetric==="orders"?series[index]:money(series[index]));
    tip.style.left=Math.max(24,Math.min(76,index*100/(days-1)))+"%";
    plot.style.setProperty("--cursor",index*100/(days-1)+"%");
    plot.setAttribute("aria-valuenow",index+1);plot.setAttribute("aria-valuetext",tip.textContent);
    tip.hidden=false;
  }
  point(index);tip.hidden=true;
  plot.onpointermove=e=>point(Math.round((e.clientX-plot.getBoundingClientRect().left)/plot.clientWidth*(days-1)));
  plot.onfocus=()=>point(index);
  plot.onblur=plot.onpointerleave=()=>tip.hidden=true;
  plot.onkeydown=e=>{
    if(["ArrowLeft","ArrowRight","Home","End"].includes(e.key)){
      e.preventDefault();point(e.key==="Home"?0:e.key==="End"?days-1:index+(e.key==="ArrowRight"?1:-1));
    }
  };
}

let listFilter=0;
function statsBar(metrics){
  return `<div class="stats-bar">${metrics.map(([icon,title,value])=>`<div>${dashIcon(icon)}<div>${esc(title)}<strong>${esc(value)}</strong></div></div>`).join("")}</div>`;
}
const stateTag=(label,tone)=>`<span class="board-tag ${tone}">${esc(label)}</span>`;
function boardTable(box,metrics,tabs,columns,rows,extra=""){
  if(listFilter>=tabs.length) listFilter=0;
  const counts=tabs.map((_,n)=>rows.filter(row=>n===0||row.group===n).length);
  box.innerHTML=statsBar(metrics)+extra+`<div class="order-list">
    <div class="order-tabs" role="group" aria-label="Filtrar registros">${tabs.map((name,n)=>`<button type="button" aria-pressed="${n===listFilter}">${name} <span>${counts[n]}</span></button>`).join("")}</div>
    <table class="admin board-table"><thead><tr>${columns.map(label=>`<th scope="col">${label}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(row=>`<tr>${row.cells.map((cell,i)=>`<td data-label="${columns[i]}">${cell}</td>`).join("")}</tr>`).join("")}</tbody></table>
    <p class="order-empty" role="status">Nenhum registro nesta seleção.</p></div>`;
  const buttons=$$(".order-tabs button"), lines=$$(".board-table tbody tr");
  function select(n){
    listFilter=n;
    buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(n===i)));
    lines.forEach((tr,i)=>tr.hidden=n!==0 && rows[i].group!==n);
    $(".order-empty").hidden=counts[n]>0;
    $(".board-table").hidden=!counts[n];
  }
  buttons.forEach((b,n)=>b.onclick=()=>select(n));
  select(listFilter);
}
function boardProduct(p){
  const photos=productPhotos(p);
  const missing=p.colors.reduce((n,c)=>n+Number(!photos[c+":front"])+Number(!photos[c+":back"]),0);
  return `<div class="dash-product">${teeSVG(p,p.colors[0],"front",false)}
    <div><strong>${esc(p.name)}</strong><small>${[fitLabel(p.fit),p.bibleRef].filter(Boolean).map(esc).join(" · ")}</small>
    <div class="dash-colors">${p.colors.map(c=>`<span title="${esc(colorLabel(c))}">${swatch(c)}${p.variants.filter(v=>v.color===c).reduce((n,v)=>n+v.stock,0)}<span class="sr-only"> ${esc(colorLabel(c))}</span></span>`).join("")}</div>
    <small>${missing ? missing+(missing===1?" foto pendente":" fotos pendentes") : "Fotos completas"}</small></div></div>`;
}
function renderProducts(box){
  const stock=products.map(p=>p.variants.reduce((sum,v)=>sum+v.stock,0));
  const active=products.filter(p=>p.active).length;
  boardTable(box,[["products","Produtos",products.length],["store","Na loja",active],["orders","Peças em estoque",stock.reduce((a,b)=>a+b,0)]],
    ["Todos","Na loja","Ocultos"],["Produto","Preço","Estoque","Visibilidade","Ações"],
    products.map((p,i)=>({group:p.active?1:2,cells:[boardProduct(p),`<b>${money(p.priceCents)}</b>`,
      stock[i]?`${stock[i]} un.`:stateTag("Esgotado","red"),p.active?stateTag("Na loja","green"):stateTag("Oculto","grey"),
      `<div class="board-actions"><button data-edit="${p.id}">Editar</button><button data-visibility="${p.id}">${p.active?"Ocultar":"Exibir na loja"}</button></div>`]})),
    '<div id="prodForm"></div>');
}
function renderCustomers(box){
  const totals=new Map();
  for(const order of orders){
    const data=totals.get(order.email)||{count:0,paid:0};
    data.count++;
    if(dashPaid(order))data.paid+=order.totalCents;
    totals.set(order.email,data);
  }
  const rows=customers.map(c=>{
    const {count,paid}=totals.get(c.email)||{count:0,paid:0};
    const initials=(c.name||"").trim().split(/\s+/).slice(0,2).map(n=>n.charAt(0)).join("").toUpperCase();
    return {group:count>1?2:count===1?1:0,cells:[
      `<div class="board-name"><span aria-hidden="true">${esc(initials||"–")}</span><b>${esc(c.name||"Sem nome")}</b></div>`,
      esc(c.email),esc(c.phone||"—"),stateTag(String(count),count>1?"blue":"grey"),`<b>${money(paid)}</b>`]};
  });
  boardTable(box,[["customers","Clientes",rows.length],["orders","Com pedidos",rows.filter(r=>r.group).length],["refresh","Com mais de um pedido",rows.filter(r=>r.group===2).length]],
    ["Todos","Um pedido","Recorrentes"],["Cliente","E-mail","Telefone","Pedidos","Total pago"],rows);
}
function renderCoupons(box){
  const active=coupons.filter(c=>c.active).length;
  boardTable(box,[["coupons","Cupons",coupons.length],["store","Ativos",active],["orders","Pedidos com cupom",orders.filter(o=>o.coupon_code).length]],
    ["Todos","Ativos","Inativos"],["Código","Desconto","Situação","Ações"],
    coupons.map((c,i)=>({group:c.active?1:2,cells:[`<b class="board-code">${esc(c.code)}</b>`,`<b>${Number(c.percent)}%</b>`,c.active?stateTag("Ativo","green"):stateTag("Inativo","grey"),
      `<div class="board-actions"><button data-cptoggle="${i}">${c.active?"Desativar":"Ativar"}</button><button data-cpdel="${i}">Excluir</button></div>`]})),
    `<form id="couponForm" class="board-form">
      <div class="field"><label for="cpCode">Código do cupom</label><input id="cpCode" placeholder="Ex. EDEN10" required></div>
      <div class="field"><label for="cpPct">Desconto (%)</label><input id="cpPct" type="number" min="1" max="100" placeholder="10" required></div>
      <button class="btn" type="submit">Salvar cupom</button></form>`);
}
function renderReport(box){
  const sales=orders.filter(dashPaid),byProduct=new Map();
  let units=0;
  for(const sale of sales) for(const item of sale.items){
    const line=byProduct.get(item.id)||{quantity:0,gross:0};
    line.quantity+=item.qty; line.gross+=item.qty*item.price_cents;units+=item.qty;
    byProduct.set(item.id,line);
  }
  const rows=products.map(p=>{
    const {quantity,gross}=byProduct.get(p.id)||{quantity:0,gross:0};
    return {quantity,group:quantity?1:2,cells:[boardProduct(p),quantity,
      `<div class="board-share"><progress max="${units||1}" value="${quantity}" aria-label="Participação nas vendas"></progress>${units?Math.round(quantity*100/units):0}%</div>`,
      `<b>${money(gross)}</b>`]};
  }).sort((a,b)=>b.quantity-a.quantity);
  boardTable(box,[["orders","Total de pedidos",orders.length],["products","Peças vendidas",units],["revenue","Vendas confirmadas",money(sales.reduce((sum,o)=>sum+o.totalCents,0))]],
    ["Todos","Com vendas","Sem vendas"],["Produto","Peças vendidas","Participação","Receita bruta"],rows);
  box.insertAdjacentHTML("beforeend",`<div class="board-foot"><span>Receita bruta por produto antes dos descontos.</span><b>Assinantes da lista de novidades · ${newsletter.length}</b></div>`);
}
function renderShowcase(box){
  const active=products.filter(p=>p.active);
  box.innerHTML=statsBar([["store","Produtos na loja",active.length],["products","Com estoque",active.filter(p=>p.variants.some(v=>v.stock>0)).length],["customers","Assinantes",newsletter.length]])+
  `<div class="show-grid"><form id="showForm" class="board-form"><h3>Conteúdo da vitrine</h3>
    ${[["shTitle","Título da capa",settings.heroTitle],["shSub","Subtítulo da capa",settings.heroSub],["shDrop","Nome da coleção",settings.dropLabel]].map(([id,label,value])=>`<div class="field"><label for="${id}">${label}</label><input id="${id}" value="${esc(value)}"></div>`).join("")}
    <button class="btn" type="submit">Salvar vitrine</button></form>
    <section class="board-form"><h3>Prévia da vitrine</h3>
    <div class="show-preview"><img alt=""><div><strong></strong><p></p></div></div>
    <div class="show-slides">${$$("#topo .hero-art img").map((_,i)=>`<button type="button">Banner ${i+1}</button>`).join("")}</div>
    <div class="show-collection"></div></section></div>`;
  const slides=$$(".show-slides button");
  function showBanner(index){
    $(".show-preview img").src=$$("#topo .hero-art img")[index].src;
    slides.forEach((b,i)=>b.setAttribute("aria-pressed",i===index));
  }
  slides.forEach((b,i)=>b.onclick=()=>showBanner(i));
  showBanner(0);
  function preview(){
    $(".show-preview strong").textContent=$("#shTitle").value;
    $(".show-preview p").textContent=$("#shSub").value;
    $(".show-collection").textContent=$("#shDrop").value;
  }
  $("#showForm").oninput=preview;
  preview();
}
