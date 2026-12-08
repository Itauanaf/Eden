# EDEN — banco para recriar depois

Este pacote contém os **dados do catálogo e da vitrine** da EDEN, exportados
em 2026-12-07 pela ação pública `getstore` do artefato hospedado. Ele não é
o arquivo do banco interno, nem o código do site.

## O que está dentro

- `eden-banco.json` — 6 produtos do DROP 001, com preço em centavos,
  cores, modelagem, descrição, significado da estampa, referência bíblica,
  chave da arte (`printKey`) e estoque por cor e tamanho (P, M, G, GG, XG),
  mais as configurações da vitrine (título do hero, subtítulo, marquee e
  frete grátis acima de R$ 199,00).
- `eden-schema.sql` — esquema **sugerido** para Supabase / PostgreSQL
  (products, variants, settings, coupons, customers, orders, order_items,
  newsletter). Não é um dump: foi reconstruído a partir dos campos
  retornados pelo sistema. Revise RLS, índices e autenticação antes de
  colocar em produção.

## O que NÃO está dentro

- Código do site (front-end, painel, checkout).
- Imagens e fotografias: `imageUrl` é nulo nos produtos. As estampas são
  artes vetoriais renderizadas na peça, identificadas por `printKey`
  (kingdom, grace, fear, shepherd, finished, creation). Para fotos reais,
  faça upload no painel ou hospede as imagens e preencha `image_url`.
- Pedidos, clientes, cupons e e-mails da newsletter: esses dados só saem
  pela ação `admindata`, que exige sessão administrativa válida. Não foram
  exportados aqui. Os pedidos de teste registrados na verificação eram
  zero, exceto o pedido de teste citado na entrega.
- Senha administrativa, token de sessão e credenciais de Mercado Pago
  ou Melhor Envio. Configure tudo de novo, em ambiente de testes, no
  seu próprio projeto. Nunca reutilize senha provisionada.
- Avaliações de clientes ou contatos comerciais: não foram inventados
  e não existem neste pacote.

## Como recriar

1. Crie um projeto no Supabase (PostgreSQL) e rode `eden-schema.sql`
   no SQL Editor.
2. Importe `eden-banco.json`: leia `products[]`, insira cada produto em
   `products` e cada item de `variants[]` em `variants`, preservando o
   estoque (12 por variante, exceto Faith Over Fear / Preto / XG = 0).
3. Insira as `settings` do JSON, ou use o `INSERT` já incluído no SQL.
4. Crie o front-end/painel no seu projeto (Next.js/React + Tailwind, por
   exemplo), ligando o catálogo a essas tabelas, o checkout ao Mercado
   Pago em modo de testes e o frete ao Melhor Envio, com suas próprias
   chaves em variáveis de ambiente. Nunca coloque chaves secretas no
   código do navegador.
5. Teste o fluxo completo com CEP e pagamento de teste antes de publicar.

## Catálogo (resumo)

- Kingdom — R$ 99,90 — MATEUS 6:33
- Saved by Grace — R$ 89,90 — EFÉSIOS 2:8
- Faith Over Fear — R$ 99,90 — ISAÍAS 41:10
- The Good Shepherd — R$ 99,90 — JOÃO 10:11
- It Is Finished — R$ 89,90 — JOÃO 19:30
- New Creation — R$ 89,90 — 2 CORÍNTIOS 5:17

Paleta da marca: preto #111111, off-white #F1F0EC, vermelho #E52B24,
cinza #777777, branco #FFFFFF.
