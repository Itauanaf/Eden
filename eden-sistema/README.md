# EDEN — loja e painel

A Vercel publica a vitrine gerada por `node publicar.cjs` e a função `api/gestao.js`. Não publique os fontes, ZIPs antigos ou a pasta do projeto em hospedagem estática. A chave de entrada de 32 bytes aleatórios, codificada em hexadecimal, fica fora do projeto. Somente o SHA-256 do texto sem quebra de linha fica em `painel.sha256`. Para trocar a chave gere outra, substitua o resumo e publique novamente.

## Ativar o Supabase

1. Confirme o projeto da EDEN. Em `loja.js`, confira `project` e `apiKey` com a URL e a chave pública do mesmo projeto. Nunca use chave secreta ou service_role no site.
2. Use um projeto dedicado. Se já houver tabelas, revise o esquema, as permissões e faça backup antes de aplicar a migração. O script ajusta permissões das tabelas da EDEN.
3. Em uma instalação nova execute [loja.sql](../eden-banco/loja.sql) e em seguida [protecao.sql](../eden-banco/protecao.sql). A segunda etapa é obrigatória antes de autorizar qualquer conta. Não reaplique o instalador em produção. Ele inclui produtos de demonstração e a versão inicial das permissões.
4. Em Authentication, crie o usuário da loja com e-mail e senha. Confira a identidade e copie o UUID. Desative cadastro público se não for usado. No SQL Editor, substitua o marcador pelo UUID da conta autorizada e execute

```sql
insert into eden_private.admins(user_id)
values ('UUID-DA-CONTA-ADMIN'::uuid) on conflict do nothing;
```

5. Abra `/api/gestao`, use a chave de entrada, o e-mail e a senha. No primeiro acesso cadastre o QR no aplicativo autenticador e confirme os seis dígitos. O painel sai após 15 minutos de inatividade ou ao expirar o token. Para revogar o acesso remova o UUID da tabela privada. Se perder o celular, recupere o fator pelo painel de autenticação do Supabase após confirmar a identidade do titular.
6. Teste uma reserva de retirada em outro navegador. Confira o código no painel, cancele e verifique o estoque. Teste também a expiração após 30 minutos e a próxima execução por minuto do agendador. Verifique o envio e a exibição de uma foto. Valide o WhatsApp da loja e os valores de frete antes da divulgação.

## Operação

- Em Produtos, envie frente e costas para cada cor. A troca de cor mantém o lado selecionado. A URL única de produtos antigos é tratada como frente da primeira cor. As novas fotos são salvas no campo de texto `image_url` como um mapa JSON com chaves como `Preto:front` e `Off-white:back`. Publique as atualizações da loja e do painel juntas antes de cadastrar fotos.

- Os produtos existentes no banco são preservados. Alterações antigas salvas apenas no navegador não são importadas automaticamente. Confira esses registros antes de limpar o navegador.
- Estoque representa o saldo disponível, já descontadas as reservas. O painel recusa gravações de estoque desatualizado. Ocultar mantém o histórico e permite reativar o produto em Editar.
- No checkout, o banco confere preços, cupom e saldo. Reservas pendentes expiram em 30 minutos. A confirmação de pagamento é manual. Marque Pago só depois de conferir o recebimento. Cancelar um pedido pendente ou pago repõe o saldo e não efetua estorno financeiro.
- Retirada gratuita ou entrega regional com taxa combinada pelo WhatsApp. O total registrado inclui os produtos com desconto. Confirme o pagamento manualmente no painel. A newsletter registra inscrições sem disparar e-mails.
- Para atualizar uma instalação anterior, execute `eden-banco/entrega-local.sql` uma vez. O painel consulta pedidos a cada 30 segundos nas telas de acompanhamento enquanto estiver visível e ocioso.
- Sem acesso inicial ao banco, a vitrine permite consultas pelo WhatsApp sem confirmar reserva. Se ocorrer erro durante o envio, confira os pedidos antes de repetir.
- A consulta de pedidos exige código e e-mail. Há limite de três reservas pendentes por e-mail. Antes de campanhas de tráfego alto, configure proteção adicional contra cadastros automatizados e abuso de reservas.
- Sacola, favoritos e código de cupom ficam no navegador. Pedidos, clientes, produtos, imagens, cupons, inscrições e vitrine passam pelo Supabase.

## Testes locais

Com Node, @electric-sql/pglite, playwright-core e Edge disponíveis, execute da raiz do repositório

```sh
node eden-banco/verificar.cjs
node eden-banco/interface.cjs
```

O primeiro teste usa PostgreSQL isolado com estruturas simuladas de Auth e Storage e executa a consulta de expiração diretamente. O segundo usa Edge com respostas HTTP simuladas e intercepta a abertura do WhatsApp. Nenhum teste altera a loja online.
