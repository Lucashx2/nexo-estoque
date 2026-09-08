# Alinhamento à documentação final

Referência: `TCC_Nexo_Estoque.docx`, recebido em 07/09/2026. O arquivo Word não foi alterado.

## Escopo do acesso

As seções 4.7, 4.9.6 e 7.1 e a regra BR11 concentram a operação no vendedor responsável. A criação de outros usuários, a distribuição de papéis e a manutenção administrativa de credenciais ficam para uma evolução futura. O UC02 passa a tratar dos dados do negócio.

Foram retirados do código da aplicação:

- Tela e ações de criação, edição, ativação, desativação e atribuição de papéis de usuários.
- Tela Minha conta, alteração de senha e solicitação de mudança de e-mail.
- Recuperação antiga por código informado na mesma página.

Login, logout, tema claro/escuro, vínculo com a empresa e identificação do responsável nas operações foram preservados. As mensagens não apresentam mais perfis separados como parte da rotina do vendedor. Os parâmetros do negócio continuam em Relatórios, na seção Configurações de controle.

Em 08/09/2026 foi solicitado um complemento posterior ao documento: autocadastro do vendedor e recuperação de senha por link. O login passou a oferecer os dois acessos. A página Recuperar senha apenas solicita o e-mail; a definição da nova senha ocorre em `/redefinir-senha`, após a validação do link pelo Supabase. Cada autocadastro cria uma nova empresa e vincula seu responsável ao papel técnico `administrador`, sem reabrir a gestão de outros usuários.

Os campos de senha do login, do cadastro e da criação da nova senha agora permitem visualizar e ocultar o conteúdo. A página que solicita a recuperação contém somente o e-mail, portanto não possui campo de senha. Os erros de envio passaram a diferenciar limite temporário, URL de retorno não autorizada e falha genérica, sem informar se o endereço está cadastrado.

O serviço padrão de e-mail do Supabase é indicado apenas para testes, envia somente para endereços pertencentes à equipe do projeto e possui limite conjunto de dois e-mails por hora. Para uso contínuo em produção, deve ser configurado um servidor SMTP próprio. A URL informada ao método de recuperação também precisa constar nas URLs de redirecionamento permitidas do projeto Supabase.

Os testes exclusivos dos fluxos retirados foram substituídos por testes de escopo e de login com dependências simuladas. Isso não equivale a testes de integração com o Supabase.

## Banco e publicação

As contas existentes, os vínculos internos e os registros de auditoria não foram apagados. A conta responsável continua usando o vínculo técnico `administrador`, necessário para as regras já instaladas. Não foram concedidas permissões extras a outras contas.

As migrations 0016 e 0020 permanecem como histórico de evolução do banco. Não devem ser reescritas nem executadas isoladamente para desfazer esta revisão. A nova migration 0021 revoga a manutenção de usuários e papéis pela API e remove o complemento de auditoria de credenciais, sem alterar a auditoria de estoque. Ela não desativa funcionalidades nativas do Supabase Auth.

A migration 0021 foi aplicada no projeto Supabase correto, conforme confirmação do responsável. A aplicação ainda não foi publicada nem enviada ao repositório remoto. Se houver outras contas já cadastradas, seus acessos existentes não são removidos automaticamente.

As migrations 0022, 0023 e 0024 foram preparadas localmente. Elas corrigem a finalização do inventário, atualizam a política de reposição após saídas e devoluções de clientes e usam o custo padrão enquanto o produto ainda não possui custo médio. A validação integrada depende da execução dessas migrations no Supabase.

A migration 0025 foi criada para preparar a empresa, o estoque principal e o vínculo do responsável quando o cadastro nasce no Supabase Auth. O envio real dos e-mails também depende das URLs e dos modelos de e-mail configurados no projeto Supabase.

A migration 0026 simplifica o pedido de compra para o responsável único. Novos pedidos passam diretamente de `rascunho` para `enviado`, sem revisão, aprovação ou rejeição por outro perfil. Os status antigos foram mantidos no tipo do banco para preservar dados existentes; pedidos que já estejam nesses estados podem seguir para envio ou cancelamento.

## Módulos preservados

Cadastros, fornecedores, produtos, importação CSV, movimentações, lotes/FEFO, inventário, reposição, compras, painel e relatórios permanecem com as regras existentes. O painel passou a permitir filtros por período, categoria e fornecedor, conforme o UC24. O texto da exportação JSON foi corrigido para não chamá-la de cópia completa restaurável.

No inventário, a expressão visível “aprovação gerencial” foi substituída por “confirmação adicional”. O limite de divergência continua existindo como proteção operacional, mas a confirmação é feita pelo próprio responsável. Os nomes técnicos das colunas e funções do banco foram preservados para não quebrar o histórico de migrations.

O relatório CSV de compras deixou de apresentar a coluna Aprovação. A identificação do responsável continua nas movimentações, nos pedidos e na trilha de auditoria porque pertence à rastreabilidade do negócio, não à gestão de múltiplos usuários. As verificações técnicas de permissão também foram mantidas para proteger operações sensíveis e o isolamento entre empresas.

## Uso como aplicativo no celular

A aplicação recebeu manifesto PWA, ícones, registro de service worker, cabeçalhos de segurança e uma página para falta de conexão. Em produção com HTTPS, o navegador pode oferecer a instalação na tela inicial do celular. As páginas e os dados autenticados não são gravados no cache: sem internet, o sistema informa a indisponibilidade em vez de apresentar saldo antigo ou permitir uma movimentação insegura.

O layout principal já possui menu lateral adaptado para telas menores, formulários responsivos e rolagem horizontal nas tabelas. O PWA não substitui a publicação; o celular precisa acessar a versão hospedada por HTTPS.

O filtro de período oferece 30, 90 e 365 dias. Ele afeta acurácia, cobertura, giro do período, perdas/ajustes e lead time. Categoria e fornecedor também limitam saldos, alertas atuais, sugestões e pedidos mostrados nos indicadores. As políticas de reposição, os saldos, os pedidos, as contagens e os dados de teste não foram alterados para reproduzir valores de imagens. A seção 6.3 esclarece que os números das capturas são apenas uma fotografia do momento.

## Limites de correspondência

Não é correto afirmar correspondência integral entre todos os trechos do documento e o software. O texto mistura comportamento implementado, requisitos conceituais e pendências conhecidas:

- Inventário: a falha de conversão do status foi corrigida localmente na migration 0022. As seções 4.9.3, 6.4 e 7.1 devem ser atualizadas depois da execução e do novo teste no Supabase.
- Reposição: alguns trechos associam a previsão diretamente ao ponto de pedido. A função atual calcula a demanda diária pela demanda anual cadastrada dividida por 365; a previsão mensal é um resultado separado. A demanda anual no EOQ corresponde à BR08. A migration 0023 acrescenta o recálculo após saídas e devoluções de clientes, e a 0024 corrige o custo usado no lote econômico antes da primeira entrada.
- ABC e contagem: o recálculo ABC é manual e considera 365 dias. As frequências semanal, quinzenal e mensal são recomendações, não uma agenda automática implementada.
- Backup e retenção: as ações da aplicação são manuais. O documento menciona rotina, mas não foi verificado agendamento no provedor. Restauração segue não validada.
- Importação e fuso horário: as limitações da seção 6.4 permanecem sem nova validação nesta revisão.
- Compras: os trechos que descrevem revisão, aprovação e rejeição de pedidos por perfis distintos precisam ser substituídos pelo fluxo `rascunho → enviado → parcialmente recebido/recebido → encerrado`, com cancelamento quando aplicável.
- Inventário: a regra de aprovação gerencial acima do limite deve ser descrita como confirmação adicional do próprio responsável.
- Acesso: a documentação precisa incluir autocadastro, visualização de senha e recuperação por link com uma página separada para criar a nova senha.
- PWA: deve ser acrescentado o uso instalável em celular, a exigência de HTTPS e a limitação intencional do modo offline.

Esses pontos precisam de decisão entre ajustar a especificação ou alterar e testar os módulos correspondentes. Os diagramas não foram usados como obrigação de implementar recursos extras: o próprio documento os classifica como modelagem inicial e evolução futura.

## Verificação desta revisão

- Vinte e quatro testes aprovados em `tests/escopo-vendedor.test.mjs`, incluindo login, visualização de senha, tratamento da recuperação, PWA, fluxo simplificado de compras, autocadastro, períodos, cálculos do painel, migrations de correção e renderização do painel filtrado. As dependências de autenticação e banco são simuladas.
- `npm run lint` concluído sem erros.
- `npm run build` concluído sem erros, com 28 rotas geradas. O build foi direcionado temporariamente a outra pasta porque o servidor de desenvolvimento mantinha o cache padrão em uso; essa pasta de validação foi removida depois do teste.
- Na versão compilada, `/login`, `/registro`, `/recuperar-senha` e `/redefinir-senha` responderam 200. A última só apresenta o formulário quando existe uma sessão autenticada pelo link.
- `git diff --check` não apontou erros de espaços.
- As quatro páginas públicas foram consultadas na aplicação compilada. O envio real dos formulários não foi executado porque a migration 0025 e os modelos de e-mail ainda precisam ser configurados no Supabase.
- A migration 0021 foi executada conforme confirmação do responsável. Não houve confirmação nesta revisão sobre a execução das migrations 0022, 0023, 0024 e 0025. A migration 0026 ainda precisa ser executada; não houve commit, push ou publicação desta revisão.

Os arquivos retirados e as versões anteriores dos arquivos modificados foram preservados em `C:/Users/lucas/OneDrive/Documentos/ChatGPT/Tcc/alinhamento-documentacao/backup-anterior`. O cache de tipos foi movido para `cache-tipos-anterior` nessa mesma pasta. Nenhuma exclusão de conta ou histórico foi realizada.
