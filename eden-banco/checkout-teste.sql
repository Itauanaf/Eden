-- Checkout de teste: calcula preços e baixa estoque numa única transação.
create or replace function public.eden_checkout_test(
  p_name text, p_email text, p_phone text, p_cep text, p_address text,
  p_freight text, p_payment text, p_items jsonb, p_coupon text default null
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
     or coalesce(p_cep,'') !~ '^[0-9]{8}$'
     or length(trim(coalesce(p_address,''))) not between 3 and 500
     or length(coalesce(p_phone,'')) > 40
     or p_payment not in ('pix','card')
     or p_freight not in ('pac','sedex','retirada')
     or jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Dados do pedido inválidos';
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) i
    group by i->>'id', i->>'color', i->>'size' having count(*) > 1) then
    raise exception 'Itens duplicados';
  end if;
  for item in select value from jsonb_array_elements(p_items)
    order by (value->>'id')::bigint, value->>'color', value->>'size'
  loop
    if (item->>'qty')::integer not between 1 and 100 then
      raise exception 'Quantidade inválida';
    end if;
    select pr.id, pr.name, pr.price_cents, va.stock, va.id as variant_id
      into v from public.products pr join public.variants va on va.product_id = pr.id
      where pr.id = (item->>'id')::bigint and pr.active
        and va.color = item->>'color' and va.size = item->>'size'
      for update of va;
    if not found or v.stock < (item->>'qty')::integer then
      raise exception 'Estoque insuficiente ou produto indisponível';
    end if;
    subtotal := subtotal + v.price_cents * (item->>'qty')::integer;
  end loop;
  select percent, code into coupon_percent, coupon_code from public.coupons
    where active and upper(code) = upper(trim(p_coupon));
  discount := round(subtotal * coalesce(coupon_percent, 0)::numeric / 100)::integer;
  select free_above_cents into free_above from public.settings where id = 1;
  if p_freight <> 'retirada' and subtotal - discount < coalesce(free_above,19900) then
    shipping := case p_freight when 'pac' then 1490 else 2490 end;
  end if;
  order_code := 'EDEN-' || upper(encode(extensions.gen_random_bytes(8), 'hex'));
  insert into public.orders(code,customer_name,customer_email,status,subtotal_cents,
    shipping_cents,discount_cents,total_cents,coupon_code,cep,address,payment_method)
  values(order_code,trim(p_name),lower(trim(p_email)),'Pendente',subtotal,shipping,
    discount,subtotal-discount+shipping,coupon_code,p_cep,
    jsonb_build_object('text',trim(p_address),'phone',trim(coalesce(p_phone,''))),p_payment)
  returning id into order_id;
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
revoke all on function public.eden_checkout_test(text,text,text,text,text,text,text,jsonb,text) from public;
-- O acesso público permanece desabilitado até existir um backend protegido.
revoke execute on function public.eden_checkout_test(text,text,text,text,text,text,text,jsonb,text) from anon, authenticated;
