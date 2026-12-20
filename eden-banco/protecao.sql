begin;
create or replace function public.eden_member() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from eden_private.admins where user_id=auth.uid());
$$;
revoke all on function public.eden_member() from public,anon;
grant execute on function public.eden_member() to authenticated;
create or replace function public.eden_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce(auth.jwt()->>'aal'='aal2',false)
    and public.eden_member()
    and exists(select 1 from auth.sessions s where s.user_id=auth.uid()
      and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>now()))
    and exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid()
      and f.factor_type='totp' and f.status='verified');
$$;
create or replace function eden_private.reservation_limit() returns trigger
language plpgsql security definer set search_path='' as $$
declare phone_key text:=regexp_replace(regexp_replace(coalesce(new.address->>'phone',''),'[^0-9]','','g'),'^55(?=[0-9]{10,11}$)','');
begin
  if phone_key !~ '^[1-9][0-9]{9,10}$' then raise exception 'Informe o telefone com DDD';end if;
  perform pg_advisory_xact_lock(hashtextextended(phone_key,1));
  if (select count(*) from public.orders o where o.created_at>now()-interval '30 minutes'
    and regexp_replace(regexp_replace(o.address->>'phone','[^0-9]','','g'),'^55(?=[0-9]{10,11}$)','')=phone_key)>=3
  then raise exception 'Limite de reservas atingido. Aguarde 30 minutos ou fale com a loja.';end if;
  return new;
end $$;
revoke all on function eden_private.reservation_limit() from public,anon,authenticated;
create index if not exists eden_orders_time on public.orders(created_at);
create or replace trigger eden_reservation_limit before insert on public.orders
for each row execute function eden_private.reservation_limit();
notify pgrst,'reload schema';
commit;
