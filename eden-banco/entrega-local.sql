begin;
-- Número para exibição. O código aleatório continua identificando as operações internas.
alter table public.orders add column if not exists public_code text generated always as
  ('EDEN-' || lpad(id::text,greatest(4,length(id::text)),'0')) stored;
create unique index if not exists eden_order_public_code on public.orders(public_code);

create or replace function public.eden_track(c text,e text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('code',o.public_code,'status',o.status,'totalCents',o.total_cents,'date',o.created_at,
 'items',(select jsonb_agg(jsonb_build_object('name',product_name,'color',color,'size',size,'qty',quantity)) from public.order_items where order_id=o.id))
 from public.orders o where (o.public_code=upper(trim(c)) or o.code=upper(trim(c))) and o.customer_email=lower(trim(e));
$$;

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

commit;
