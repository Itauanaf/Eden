# EDEN — Sistema (versão estática / front-end)

Esta pasta é a **versão estática** da loja EDEN — Christian Streetwear,
preparada para abrir direto no navegador, sem servidor e sem etapa de build.
Ela **não é** o sistema completo com servidor e banco de dados compartilhado.

## O que está nesta pasta

- `eden.html` — a loja completa em um único arquivo: vitrine, catálogo,
  página de produto, sacola, checkout, rastreio, conta, pesquisa,
  newsletter e painel administrativo local. O catálogo padrão usa os
  arquivos SVG da pasta `imagens/`.
- `imagens/` — 24 arquivos SVG das camisetas: os 6 produtos, nas cores
  Preto e Off-white, frente e costas. São as artes vetoriais originais
  da EDEN, não fotografias. Para usar fotos reais, faça upload no painel
  ou substitua esses arquivos e ligue o `imageUrl` de cada produto.
- `imagens/secoes/` — imagens da apresentação, campanha, coleção e
  manifesto, incluindo as imagens em `referencias-enviadas/`.
- `eden-banco.json` — catálogo e configurações da vitrine exportados do
  sistema hospedado (6 produtos do DROP 001, preços, cores, tamanhos,
  estoque e referências bíblicas).
- `eden-schema.sql` — esquema **sugerido** para recriar o banco compartilhado
  no Supabase / PostgreSQL. Não é um dump do banco interno do sistema
  hospedado; revise RLS, índices e autenticação antes de usar em produção.

## Como abrir

1. Descompacte a pasta.
2. Abra `eden.html` com dois cliques em qualquer navegador moderno.
   Não é preciso instalar nada nem rodar um servidor.
3. Para disponibilizar a demonstração, hospede `eden.html` e toda a pasta
   `imagens/`, preservando a estrutura de diretórios.

## Como os dados funcionam nesta versão

- Tudo fica salvo **apenas no navegador de quem está usando**, via
  `localStorage`: sacola, favoritos, pedidos, clientes, cupons, newsletter,
  produtos editados e senha do admin local.
- **Não há banco compartilhado.** Um pedido feito em um navegador não
  aparece em outro aparelho, e alterações feitas no admin local não
  aparecem para outros visitantes.
- Ao limpar os dados do navegador, os dados locais desta versão são apagados.
- O botão "Restaurar catálogo padrão" no admin local volta aos 6 produtos
  originais do DROP 001.

## Pagamento e frete: MODO DE TESTE

- Pix e cartão são **simulados**. Nenhuma cobrança real é feita.
  Não informe dados reais de cartão.
- O frete por CEP usa uma **tabela fixa de simulação** (PAC R$ 14,90 /
  SEDEX R$ 24,90, grátis acima do valor configurado na vitrine).
- Não há integração real com Mercado Pago nem com Melhor Envio nesta
  versão. Para vendas reais, crie o projeto com back-end, configure as
  credenciais em variáveis de ambiente no servidor (nunca no navegador)
  e use os arquivos `eden-banco.json` e `eden-schema.sql` como base de dados.

## Painel administrativo local

- Acesse pelo rodapé ("Área da loja") ou pelo menu.
- No primeiro uso, **crie uma senha local** (mínimo 6 caracteres). Ela fica
  salva apenas neste navegador e não é a senha de nenhum outro sistema.
  Não foi incluída nenhuma senha existente.
- O painel permite editar produtos, enviar foto (salva localmente como
  data URL), preços, estoque por cor/tamanho, pedidos, clientes, cupons,
  textos da vitrine e ver um relatório simples de vendas locais.
- As alterações refletem na vitrine deste navegador imediatamente.

## Identidade visual

Paleta: preto `#111111`, off-white `#F1F0EC`, vermelho `#E52B24`,
cinza `#777777`, branco `#FFFFFF`. Barra de menu transparente, absoluta
no topo (não fixa — rola junto com a página), logotipo EDEN centralizado,
catálogo minimalista, sem glassmorphism e sem degradê no cabeçalho.
As estampas são artes vetoriais originais renderizadas na peça; nenhuma
arte ou logotipo de terceiros foi copiada. Nenhum contato comercial ou
avaliação de cliente foi inventado.

## Para recriar o sistema completo (compartilhado)

1. Crie um projeto no Supabase (PostgreSQL) e rode `eden-schema.sql`.
2. Importe `eden-banco.json` (produtos e variantes) como seed.
3. Construa o back-end/front-end (por exemplo, Next.js + React + Tailwind),
   ligando catálogo, estoque, pedidos e admin a essas tabelas.
4. Integre Mercado Pago (modo de testes primeiro) e Melhor Envio com
   suas próprias chaves, no servidor.
5. Teste o fluxo completo antes de publicar.
