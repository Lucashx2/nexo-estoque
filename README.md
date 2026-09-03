# Nexo Estoque

Sistema de controle de estoque para pequenos vendedores. O projeto reúne cadastros, movimentações, inventário, reposição, compras, indicadores e auditoria em uma única aplicação.

## Tecnologias

- Next.js 16 com App Router
- React 19 e TypeScript
- Tailwind CSS
- Supabase para banco de dados e autenticação

## Configuração local

1. Instale as dependências com `npm install`.
2. Crie o arquivo `.env.local` a partir de `.env.example`.
3. Informe a URL e a chave publicável do projeto Supabase.
4. Execute as migrations de `src/lib/supabase/migrations` na ordem numérica.
5. Inicie o projeto com `npm run dev`.

A aplicação fica disponível em `http://localhost:3000`.

## Comandos

- `npm run dev`: inicia o ambiente de desenvolvimento.
- `npm run lint`: verifica o padrão do código.
- `npm run build`: gera a versão de produção.
- `npm start`: inicia a versão compilada.

## Perfis de acesso

- Administrador: acesso completo, usuários e configurações.
- Gerente: aprova inventários e pedidos de compra.
- Comprador: cria e acompanha pedidos de compra.
- Operador: executa cadastros e movimentações de estoque.

As permissões também são aplicadas no banco por meio de Row Level Security e funções auditadas.

## Operação

Os relatórios permitem exportar estoque, movimentações, inventários, compras e auditoria em CSV. A retenção dos logs é configurada no próprio sistema.

Em produção, mantenha os backups agendados do Supabase ativos e teste periodicamente a restauração dos dados.
