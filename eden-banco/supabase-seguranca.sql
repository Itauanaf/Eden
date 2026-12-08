-- Permissões básicas para a loja. Dados pessoais ficam inacessíveis pela API.
alter table public.products enable row level security;
alter table public.variants enable row level security;
alter table public.settings enable row level security;
alter table public.coupons enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.newsletter enable row level security;

revoke all on public.products, public.variants, public.settings, public.coupons,
  public.customers, public.orders, public.order_items, public.newsletter from anon, authenticated;
grant select on public.products, public.variants, public.settings to anon, authenticated;

create policy products_public_read on public.products for select to anon, authenticated using (active);
create policy variants_public_read on public.variants for select to anon, authenticated
  using (exists (select 1 from public.products where products.id = variants.product_id and products.active));
create policy settings_public_read on public.settings for select to anon, authenticated using (true);
