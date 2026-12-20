"use strict";
const dashPaths = {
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
        openSection(tab);
        if(tab==="products") return editProductForm(item.id);
        const row=$$("#adminContent tr")[index+1];
        row.tabIndex=-1;
        row.focus();
        row.scrollIntoView({block:"center"});
      };
      out.append(button);
    });
  }
  if(!out.childElementCount) out.textContent="Nenhum resultado encontrado.";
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
  const labels=["Receita paga","Pedidos","Ticket médio","Clientes ativos"];
  const icons=["revenue","orders","coupons","customers"];
  const daily=Array.from({length:days},()=>[]);
  current.forEach(o=>daily[o.day].push(o));
  const stats=daily.map(dashStats);
  const cards=dashStats(current).map((v,i)=>{
    const diff=before[i]?Math.round((v-before[i])*100/before[i]):null;
    const delta=diff===null?"Sem base anterior":(diff>0?"+":"")+diff+"% vs. período anterior";
    const peak=Math.max(...stats.map(row=>row[i]));
    const path=peak && dashPath(stats.map((row,n)=>[n*90/(days-1),22-20*row[i]/peak]));
    const spark=peak?`<svg class="dash-mini" aria-hidden="true" viewBox="0 0 90 24" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="${i?"#b31111":"#ff6b62"}" stroke-width="1.5"/></svg>`:"";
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
    ${current.slice(0,5).map(o=>`<div class="dash-row"><div><b>${esc(o.name)}</b><small>${dashDate.format(new Date(o.created_at))} · ${esc(o.code.slice(-8))}</small></div><strong>${money(o.totalCents)}</strong><span class="dash-state" data-status="${esc(o.status)}">${esc(o.status)}</span></div>`).join("")||'<p class="dash-none">Nenhum pedido neste período.</p>'}</section>
    <section><div class="dash-caption"><h3>Estoque baixo</h3><button data-go="products">Produtos ${dashIcon("arrow")}</button></div>
    ${low.slice(0,5).map(({p,color,size,stock})=>`<button class="dash-row" data-stock-edit="${p.id}">${teeSVG(p,color,"front",false)}<span><b>${esc(p.name)}</b><small>${esc(color)} · ${esc(size)}</small></span><strong>${stock?stock+" un.":"Esgotado"}</strong></button>`).join("")||'<p class="dash-none">Nenhuma variação com 3 peças ou menos.</p>'}</section>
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
