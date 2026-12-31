-- Instalação EDEN em projeto Supabase dedicado.
begin;
set local search_path=public,pg_catalog;
create table if not exists products (
  id bigint generated always as identity primary key,
  slug text unique not null,
  name text not null,
  category text not null default 'Camisetas',
  collection text not null,
  fit text,
  description text,
  meaning text,
  bible_ref text,
  price_cents integer not null check (price_cents >= 0),
  compare_at_cents integer,
  colors text[] not null default '{}',
  print_key text,
  image_url text,
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists variants (
  id bigint generated always as identity primary key,
  product_id bigint not null references products(id) on delete cascade,
  color text not null,
  size text not null check (size in ('P','M','G','GG','XG')),
  stock integer not null default 0 check (stock >= 0),
  unique (product_id, color, size)
);

create table if not exists settings (
  id integer primary key default 1,
  drop_label text,
  hero_title text,
  hero_sub text,
  marquee text,
  free_above_cents integer,
  check (id = 1)
);

create table if not exists coupons (
  id bigint generated always as identity primary key,
  code text unique not null,
  percent integer not null check (percent > 0 and percent <= 100),
  active boolean not null default true
);

create table if not exists customers (
  id bigint generated always as identity primary key,
  name text,
  email text unique not null,
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id bigint generated always as identity primary key,
  code text unique not null,
  customer_id bigint references customers(id),
  customer_name text,
  customer_email text,
  status text not null default 'pending',
  subtotal_cents integer not null default 0,
  shipping_cents integer not null default 0,
  discount_cents integer not null default 0,
  total_cents integer not null default 0,
  coupon_code text,
  cep text,
  address jsonb,
  payment_method text,
  created_at timestamptz not null default now()
);

create table if not exists order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  product_id bigint references products(id),
  product_name text not null,
  color text,
  size text,
  quantity integer not null check (quantity > 0),
  price_cents integer not null
);

create table if not exists newsletter (
  id bigint generated always as identity primary key,
  email text unique not null,
  created_at timestamptz not null default now()
);

-- Seed mínimo: configurações da vitrine (valores retornados por getstore).
insert into settings (id, drop_label, hero_title, hero_sub, marquee, free_above_cents)
values (1, 'DROP 001 — THE BEGINNING', 'VISTA A SUA FÉ.', 'MAIS QUE UMA ESTAMPA. UMA IDENTIDADE ETERNA.', 'O Senhor Deus plantou um jardim no Éden, a leste, e ali pôs o ser humano que formou', 19900)
on conflict (id) do nothing;


-- Importar o catálogo de referência somente em uma loja vazia.
do $seed$
declare p jsonb; pid bigint;
begin
 if not exists(select from public.products) then
  for p in select value from jsonb_array_elements($data$[
{"active":true,"bibleRef":"MATEUS 6:33","category":"Camisetas","collection":"DROP 001 — THE BEGINNING","colors":["Preto","Off-white"],"compareAtCents":null,"description":"Camiseta oversized em algodão pesado com estampa frontal em gravura e tipografia. Gola careca reforçada, ombro caído e caimento amplo.","fit":"Oversized","id":1,"imageUrl":null,"meaning":"Buscai primeiro o Reino. A coroa não é status: é rendição a um Rei que não passa.","name":"Kingdom","priceCents":9990,"printKey":"kingdom","slug":"kingdom","sort":1,"variants":[{"color":"Preto","size":"P","stock":12},{"color":"Preto","size":"M","stock":12},{"color":"Preto","size":"G","stock":12},{"color":"Preto","size":"GG","stock":12},{"color":"Preto","size":"XG","stock":12},{"color":"Off-white","size":"P","stock":12},{"color":"Off-white","size":"M","stock":12},{"color":"Off-white","size":"G","stock":12},{"color":"Off-white","size":"GG","stock":12},{"color":"Off-white","size":"XG","stock":12}]},
{"active":true,"bibleRef":"EFÉSIOS 2:8","category":"Camisetas","collection":"DROP 001 — THE BEGINNING","colors":["Preto","Off-white"],"compareAtCents":null,"description":"Modelagem boxy de comprimento ajustado, algodão encorpado e estampa tipográfica nas costas com símbolo no peito.","fit":"Boxy","id":2,"imageUrl":null,"meaning":"Salvos pela graça, não por mérito. Um lembrete vestível de que o dom veio antes do esforço.","name":"Saved by Grace","priceCents":8990,"printKey":"grace","slug":"saved-by-grace","sort":2,"variants":[{"color":"Preto","size":"P","stock":12},{"color":"Preto","size":"M","stock":12},{"color":"Preto","size":"G","stock":12},{"color":"Preto","size":"GG","stock":12},{"color":"Preto","size":"XG","stock":12},{"color":"Off-white","size":"P","stock":12},{"color":"Off-white","size":"M","stock":12},{"color":"Off-white","size":"G","stock":12},{"color":"Off-white","size":"GG","stock":12},{"color":"Off-white","size":"XG","stock":12}]},
{"active":true,"bibleRef":"ISAÍAS 41:10","category":"Camisetas","collection":"DROP 001 — THE BEGINNING","colors":["Preto","Off-white"],"compareAtCents":null,"description":"Oversized de manga ampla com estampa monumental frontal. Tecido pesado, toque macio e estrutura que mantém a forma.","fit":"Oversized","id":3,"imageUrl":null,"meaning":"Não temas, porque Eu sou contigo. Fé acima do medo, em letras que não pedem licença.","name":"Faith Over Fear","priceCents":9990,"printKey":"fear","slug":"faith-over-fear","sort":3,"variants":[{"color":"Preto","size":"P","stock":12},{"color":"Preto","size":"M","stock":12},{"color":"Preto","size":"G","stock":12},{"color":"Preto","size":"GG","stock":12},{"color":"Preto","size":"XG","stock":0},{"color":"Off-white","size":"P","stock":12},{"color":"Off-white","size":"M","stock":12},{"color":"Off-white","size":"G","stock":12},{"color":"Off-white","size":"GG","stock":12},{"color":"Off-white","size":"XG","stock":12}]},
{"active":true,"bibleRef":"JOÃO 10:11","category":"Camisetas","collection":"DROP 001 — THE BEGINNING","colors":["Preto","Off-white"],"compareAtCents":null,"description":"Modelagem regular com gravura central em alto contraste e referência bordada na barra. Algodão premium de fio penteado.","fit":"Regular","id":4,"imageUrl":null,"meaning":"O Bom Pastor dá a vida pelas ovelhas. Gravura original em traço de xilogravura contemporânea.","name":"The Good Shepherd","priceCents":9990,"printKey":"shepherd","slug":"the-good-shepherd","sort":4,"variants":[{"color":"Preto","size":"P","stock":12},{"color":"Preto","size":"M","stock":12},{"color":"Preto","size":"G","stock":12},{"color":"Preto","size":"GG","stock":12},{"color":"Preto","size":"XG","stock":12},{"color":"Off-white","size":"P","stock":12},{"color":"Off-white","size":"M","stock":12},{"color":"Off-white","size":"G","stock":12},{"color":"Off-white","size":"GG","stock":12},{"color":"Off-white","size":"XG","stock":12}]},
{"active":true,"bibleRef":"JOÃO 19:30","category":"Camisetas","collection":"DROP 001 — THE BEGINNING","colors":["Preto","Off-white"],"compareAtCents":null,"description":"Boxy com tipografia condensada em vermelho sobre o peito e cruz geométrica nas costas. Caimento curto e estruturado.","fit":"Boxy","id":5,"imageUrl":null,"meaning":"Está consumado. Três palavras que encerram a dívida e abrem a eternidade.","name":"It Is Finished","priceCents":8990,"printKey":"finished","slug":"it-is-finished","sort":5,"variants":[{"color":"Preto","size":"P","stock":12},{"color":"Preto","size":"M","stock":12},{"color":"Preto","size":"G","stock":12},{"color":"Preto","size":"GG","stock":12},{"color":"Preto","size":"XG","stock":12},{"color":"Off-white","size":"P","stock":12},{"color":"Off-white","size":"M","stock":12},{"color":"Off-white","size":"G","stock":12},{"color":"Off-white","size":"GG","stock":12},{"color":"Off-white","size":"XG","stock":12}]},
{"active":true,"bibleRef":"2 CORÍNTIOS 5:17","category":"Camisetas","collection":"DROP 001 — THE BEGINNING","colors":["Preto","Off-white"],"compareAtCents":null,"description":"Oversized com arte de criação em linhas concêntricas e tipografia editorial. Ombro caído e gola canelada reforçada.","fit":"Oversized","id":6,"imageUrl":null,"meaning":"Se alguém está em Cristo, nova criatura é. De volta à essência, feito novo outra vez.","name":"New Creation","priceCents":8990,"printKey":"creation","slug":"new-creation","sort":6,"variants":[{"color":"Preto","size":"P","stock":12},{"color":"Preto","size":"M","stock":12},{"color":"Preto","size":"G","stock":12},{"color":"Preto","size":"GG","stock":12},{"color":"Preto","size":"XG","stock":12},{"color":"Off-white","size":"P","stock":12},{"color":"Off-white","size":"M","stock":12},{"color":"Off-white","size":"G","stock":12},{"color":"Off-white","size":"GG","stock":12},{"color":"Off-white","size":"XG","stock":12}]}
]$data$::jsonb) loop
    insert into public.products(slug,name,category,collection,fit,description,meaning,bible_ref,price_cents,compare_at_cents,colors,print_key,active,sort)
      values(p->>'slug',p->>'name',p->>'category',p->>'collection',p->>'fit',p->>'description',p->>'meaning',p->>'bibleRef',
      (p->>'priceCents')::int,(p->>'compareAtCents')::int,array(select jsonb_array_elements_text(p->'colors')),p->>'printKey',
      (p->>'active')::boolean,(p->>'sort')::int) returning id into pid;
    insert into public.variants(product_id,color,size,stock)
      select pid,v->>'color',v->>'size',(v->>'stock')::int from jsonb_array_elements(p->'variants') v;
  end loop;
 end if;
end $seed$;
create schema if not exists eden_private;
revoke all on schema eden_private from public, anon, authenticated;
create table if not exists eden_private.admins(user_id uuid primary key references auth.users(id) on delete cascade);
create or replace function public.eden_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from eden_private.admins where user_id=auth.uid());
$$;

do $$
declare t text;
begin
 foreach t in array array['products','variants','settings','coupons','orders','customers','order_items','newsletter'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from anon,authenticated,public',t);
   execute format('grant select on public.%I to authenticated',t);
   execute format('drop policy if exists eden_staff on public.%I',t);
   execute format('create policy eden_staff on public.%I to authenticated using(public.eden_admin()) with check(public.eden_admin())',t);
   if t not in ('products','variants','settings') then
     execute format('drop policy if exists eden_private_read on public.%I',t);
     execute format('create policy eden_private_read on public.%I as restrictive to authenticated using(public.eden_admin())',t);
   end if;
 end loop;
end $$;
grant select on public.products,public.variants,public.settings to anon;
grant insert,update,delete on public.coupons to authenticated;
grant update on public.settings to authenticated;
drop policy if exists products_public_read on public.products;
drop policy if exists variants_public_read on public.variants;
drop policy if exists settings_public_read on public.settings;
create policy products_public_read on public.products for select using(active);
create policy variants_public_read on public.variants for select using(exists(select from public.products p where p.id=product_id and p.active));
create policy settings_public_read on public.settings for select using(true);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('eden-products','eden-products',true,5242880,array['image/jpeg','image/png','image/webp'])
 on conflict(id) do nothing;
drop policy if exists eden_photos on storage.objects;
create policy eden_photos on storage.objects for insert to authenticated
 with check(bucket_id='eden-products' and public.eden_admin());

create or replace function public.eden_product(p jsonb) returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare pid bigint := (p->>'id')::bigint; v jsonb;
 selected_colors text[] := array(select jsonb_array_elements_text(p->'colors'));
begin
 if not eden_admin() then raise exception 'Acesso negado'; end if;
 if cardinality(selected_colors)=0 then raise exception 'Escolha pelo menos uma cor.'; end if;
 if pid is null then
   insert into products(slug,name,collection,price_cents,sort,colors)
   values(p->>'slug',p->>'name',p->>'collection',0,(p->>'sort')::int,selected_colors) returning id into pid;
 else
   perform 1 from products where id=pid and updated_at=(p->>'updated_at')::timestamptz for update;
   if not found then raise exception 'Produto alterado. Atualize o painel.'; end if;
 end if;
 update products set slug=p->>'slug',name=p->>'name',fit=p->>'fit',description=p->>'description',
 meaning=p->>'meaning',bible_ref=p->>'bibleRef',print_key=p->>'printKey',price_cents=(p->>'priceCents')::int,
 colors=selected_colors,image_url=p->>'imageUrl',active=(p->>'active')::boolean,updated_at=clock_timestamp() where id=pid;
 for v in select value from jsonb_array_elements(p->'variants') order by value->>'color',value->>'size' loop
   insert into variants(product_id,color,size,stock) values(pid,v->>'color',v->>'size',(v->>'stock')::int)
   on conflict(product_id,color,size) do update set stock=excluded.stock where variants.stock=(v->>'previous')::int;
   if not found then raise exception 'Estoque alterado. Atualize o painel.'; end if;
 end loop;
end $$;

create or replace function public.eden_coupon(c text) returns int language sql stable security definer set search_path='' as $$
 select percent from public.coupons where active and code=upper(trim(c));
$$;
create or replace function public.eden_news(e text) returns void language plpgsql security definer set search_path='' as $$
begin
 if length(e)>254 or e !~ '^[^ @]+@[^ @]+[.][^ @]+$' then raise exception 'E-mail inválido'; end if;
 insert into public.newsletter(email) values(lower(trim(e))) on conflict do nothing;
end $$;
-- Número para exibição. O código aleatório continua identificando as operações internas.
alter table public.orders add column if not exists public_code text generated always as
  ('EDEN-' || lpad(id::text,greatest(4,length(id::text)),'0')) stored;
create unique index if not exists eden_order_public_code on public.orders(public_code);

create or replace function public.eden_track(c text,e text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('code',o.public_code,'status',o.status,'totalCents',o.total_cents,'date',o.created_at,
 'items',(select jsonb_agg(jsonb_build_object('name',product_name,'color',color,'size',size,'qty',quantity)) from public.order_items where order_id=o.id))
 from public.orders o where (o.public_code=upper(trim(c)) or o.code=upper(trim(c))) and o.customer_email=lower(trim(e));
$$;

alter table public.orders add column if not exists request_id uuid unique;
alter table public.orders add column if not exists expires_at timestamptz;
create index if not exists eden_expiry on public.orders(expires_at) where status='Pendente';
create or replace function eden_private.change_status(c text,s text) returns void language plpgsql security definer set search_path='' as $$
declare o public.orders; i record;
begin
 select * into strict o from public.orders where code=c for update;
 if o.status=s then return; end if;
 if s is null or not ((o.status='Pendente' and s in ('Pago','Cancelado')) or
 (o.status='Pago' and s in ('Enviado','Cancelado')) or (o.status='Enviado' and s='Entregue')) then raise exception 'Transição inválida'; end if;
 if s='Pago' and o.expires_at<=now() then raise exception 'Reserva expirada'; end if;
 if s='Cancelado' then
   for i in select * from public.order_items where order_id=o.id order by product_id,color,size loop
     update public.variants set stock=stock+i.quantity where product_id=i.product_id and color=i.color and size=i.size;
     if not found then raise exception 'Variante ausente'; end if;
   end loop;
 end if;
 update public.orders set status=s,expires_at=null where id=o.id;
end $$;
create or replace function public.eden_status(c text,s text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.eden_admin() then raise exception 'Acesso negado'; end if;
 perform eden_private.change_status(c,s);
end $$;
revoke all on function public.eden_status(text,text),public.eden_product(jsonb) from public,anon;
grant execute on function public.eden_status(text,text),public.eden_product(jsonb) to authenticated;
create or replace function public.eden_checkout(
  p_name text, p_email text, p_phone text, p_cep text, p_address text,
  p_freight text, p_request uuid,p_total integer, p_items jsonb, p_coupon text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  item jsonb; v record; order_id bigint; order_code text;
  subtotal integer := 0; discount integer := 0; shipping integer := 0;
  free_above integer; coupon_percent integer; coupon_code text;
begin
  if length(trim(coalesce(p_name,''))) not between 2 and 150
     or length(trim(coalesce(p_email,''))) not between 3 and 254
     or p_email !~ '^[^ @]+@[^ @]+\.[^ @]+$'
     or p_freight is null or p_freight in ('pac','sedex') and coalesce(p_cep,'') !~ '^[0-9]{8}$'
     or length(trim(coalesce(p_address,''))) not between 3 and 500
     or length(coalesce(p_phone,'')) > 40
     or p_request is null or p_total is null
     or p_freight not in ('pac','sedex','retirada','local')
     or (p_freight='local' and regexp_replace(coalesce(p_phone,''),'[^0-9]','','g') !~ '^(55)?[1-9][0-9]{9,10}$')
     or jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Dados do pedido inválidos';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
  select public_code,total_cents into order_code,subtotal from public.orders where request_id=p_request;
  if found then return jsonb_build_object('code',order_code,'totalCents',subtotal); end if;
  subtotal := 0;
  perform pg_advisory_xact_lock(hashtextextended(lower(trim(p_email)),1));
  if (select count(*) from public.orders where customer_email=lower(trim(p_email)) and status='Pendente' and expires_at>now())>=3 then raise exception 'Limite de reservas atingido'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) i
    group by (i->>'id')::bigint, i->>'color', i->>'size' having count(*) > 1) then
    raise exception 'Itens duplicados';
  end if;
  for item in select value from jsonb_array_elements(p_items)
    order by (value->>'id')::bigint, value->>'color', value->>'size'
  loop
    if coalesce((item->>'qty')::integer,0) not between 1 and 100 then
      raise exception 'Quantidade inválida';
    end if;
    select pr.id, pr.name, pr.price_cents, va.stock, va.id as variant_id
      into v from public.products pr join public.variants va on va.product_id = pr.id
      where pr.id = (item->>'id')::bigint and pr.active
        and va.color = item->>'color' and va.size = item->>'size'
      for update of pr,va;
    if not found or v.price_cents is distinct from (item->>'price')::int or v.stock < (item->>'qty')::integer then
      raise exception 'Estoque insuficiente ou produto indisponível';
    end if;
    subtotal := subtotal + v.price_cents * (item->>'qty')::integer;
  end loop;
  select percent, code into coupon_percent, coupon_code from public.coupons
    where active and upper(code) = upper(trim(p_coupon));
  if p_coupon is not null and coupon_percent is null then raise exception 'Cupom inválido ou inativo'; end if;
  discount := round(subtotal * coalesce(coupon_percent, 0)::numeric / 100)::integer;
  select free_above_cents into free_above from public.settings where id = 1;
  if p_freight in ('pac','sedex') and subtotal - discount < coalesce(free_above,19900) then
    shipping := case p_freight when 'pac' then 1490 else 2490 end;
  end if;
  if subtotal-discount+shipping<>p_total then raise exception 'Valor alterado'; end if;
  order_code := 'EDEN-' || upper(replace(gen_random_uuid()::text,'-',''));
  insert into public.customers(name,email,phone) values(trim(p_name),lower(trim(p_email)),p_phone)
    on conflict(email) do nothing;
  insert into public.orders(code,customer_name,customer_email,status,subtotal_cents,
    shipping_cents,discount_cents,total_cents,coupon_code,cep,address,payment_method,request_id,expires_at)
  values(order_code,trim(p_name),lower(trim(p_email)),'Pendente',subtotal,shipping,
    discount,subtotal-discount+shipping,coupon_code,p_cep,
    jsonb_build_object('text',trim(p_address),'method',p_freight,'phone',trim(coalesce(p_phone,''))),'whatsapp',p_request,now()+interval '30 minutes')
  returning id,public_code into order_id,order_code;
  for item in select value from jsonb_array_elements(p_items)
    order by (value->>'id')::bigint, value->>'color', value->>'size'
  loop
    select pr.id,pr.name,pr.price_cents,va.id as variant_id into v
      from public.products pr join public.variants va on va.product_id=pr.id
      where pr.id=(item->>'id')::bigint and va.color=item->>'color' and va.size=item->>'size';
    update public.variants set stock=stock-(item->>'qty')::integer where id=v.variant_id;
    insert into public.order_items(order_id,product_id,product_name,color,size,quantity,price_cents)
      values(order_id,v.id,v.name,item->>'color',item->>'size',(item->>'qty')::integer,v.price_cents);
  end loop;
  return jsonb_build_object('code',order_code,'totalCents',subtotal-discount+shipping);
end;
$$;

grant execute on function public.eden_checkout(text,text,text,text,text,text,uuid,integer,jsonb,text),
 public.eden_admin(),public.eden_track(text,text),public.eden_news(text),public.eden_coupon(text) to anon,authenticated;
create extension if not exists pg_cron;
select cron.schedule('eden-expirar','* * * * *',
 $job$select eden_private.change_status(code,'Cancelado') from public.orders
 where status='Pendente' and expires_at<=now() order by id for update skip locked$job$);
commit;
