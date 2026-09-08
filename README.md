# Nexo Estoque

Sistema de controle de estoque para pequenos vendedores. O projeto reúne cadastros, movimentações, inventário, reposição, compras, indicadores e auditoria em uma única aplicação.

## Tecnologias

- Next.js 16 com App Router
- React 19 e TypeScript
- Tailwind CSS
- Supabase para banco de dados e autenticação

## Configuração local

1. Instale as dependências com `npm install`.
2. Crie o arquivo `.env.local`.
3. Informe a URL, a chave publicável do projeto Supabase e a URL pública da aplicação.
4. Execute as migrations de `src/lib/supabase/migrations` na ordem numérica.
5. Inicie o projeto com `npm run dev`.

A aplicação fica disponível em `http://localhost:3000`.

Variáveis esperadas:

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua-chave-publicavel
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

## Comandos

- `npm run dev`: inicia o ambiente de desenvolvimento.
- `npm run lint`: verifica o padrão do código.
- `npm test`: executa os testes automatizados do escopo atual.
- `npm run build`: gera a versão de produção.
- `npm start`: inicia a versão compilada.

## Acesso ao sistema

A versão atual é operada pelo vendedor responsável pelo negócio. O acesso exige e-mail e senha; as operações continuam vinculadas à conta autenticada e à sua empresa.

O próprio responsável pode criar uma conta para o seu negócio e recuperar a senha por e-mail. Cada cadastro cria uma empresa separada e vincula o responsável ao papel técnico `administrador`. Não há tela para cadastrar outros usuários ou distribuir perfis; a administração multiusuário continua sendo uma ampliação futura.

A estrutura interna de usuários e papéis permanece para preservar os vínculos de auditoria e as regras de segurança existentes. Isso não representa uma tela de administração de usuários. Não remova essas tabelas nem desative as políticas RLS.

As migrations são históricas e devem ser mantidas na ordem numérica. A migration `0021_escopo_vendedor.sql` desabilita a manutenção de usuários pela API sem apagar contas ou registros. A migration `0025_autocadastro.sql` prepara a empresa, o estoque principal e o vínculo do responsável após um cadastro no Supabase Auth. Em uma base existente, aplique somente as migrations ainda pendentes.

As migrations `0022_corrigir_finalizacao_inventario.sql`, `0023_recalcular_reposicao_movimentos.sql` e `0024_corrigir_custo_reposicao.sql` corrigem o encerramento do inventário e os cálculos de reposição. A migration `0026_simplificar_fluxo_compras.sql` remove a aprovação intermediária dos pedidos de compra sem apagar os status históricos.

## Uso no celular

O projeto possui manifesto PWA e pode ser instalado na tela inicial quando publicado com HTTPS. O modo offline apresenta uma mensagem de indisponibilidade; consultas e movimentações continuam exigindo conexão para evitar dados de estoque desatualizados.

## Operação

Os relatórios permitem exportar estoque, movimentações, inventários, compras e auditoria em CSV. A retenção dos logs é configurada no próprio sistema.

A exportação JSON contém dados do negócio, mas não é uma cópia completa restaurável do Supabase. O teste de restauração permanece pendente.

Consulte `docs/ALINHAMENTO_DOCUMENTACAO.md` para o escopo desta revisão e as limitações registradas no TCC.
