-- EDEN — esquema SUGERIDO para recriar o banco no Supabase / PostgreSQL.
-- Não é um dump do banco interno do artefato. Foi reconstruído a partir
-- dos campos retornados pela ação pública getstore e das ações do painel.
-- Ajuste tipos, RLS e índices ao seu projeto antes de usar em produção.
-- Preços em centavos (9990 = R$ 99,90). Estoque por variante.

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
values (1, 'DROP 001 — THE BEGINNING', 'VISTA A SUA FÉ.', 'MAIS QUE UMA ESTAMPA. UMA IDENTIDADE ETERNA.', 'EDEN ✳ FAITH OVER FEAR ✳ CREATED WITH PURPOSE ✳ GENESIS 1:27 ✳ ', 19900)
on conflict (id) do nothing;

-- Produtos e variantes: importe eden-banco.json (products[]) pelo seu
-- script de seed, ou insira manualmente seguindo os campos acima.
-- Exemplo de produto:
-- insert into products (slug, name, category, collection, fit, description, meaning, bible_ref, price_cents, colors, print_key, active, sort)
-- values ('kingdom', 'Kingdom', 'Camisetas', 'DROP 001 — THE BEGINNING', 'Oversized', '...', '...', 'MATEUS 6:33', 9990, array['Preto','Off-white'], 'kingdom', true, 1);
