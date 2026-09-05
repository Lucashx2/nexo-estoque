# Complemento do módulo de usuários

Data: 05/09/2026.

## Texto sugerido para a documentação do TCC

O módulo de usuários contempla a manutenção do acesso durante o uso do sistema. Além do cadastro, edição de nome e perfis, ativação e desativação, o titular dispõe da área Minha conta para solicitar a alteração de e-mail e atualizar sua senha. Essas operações exigem a confirmação da senha atual. A alteração de e-mail depende das confirmações enviadas pelo provedor de autenticação aos endereços envolvidos; o cadastro interno acompanha o endereço efetivado, mantendo o identificador do usuário e suas associações ao histórico operacional.

Em caso de esquecimento da senha, a opção Esqueci minha senha permite solicitar um código ao e-mail cadastrado. O titular informa esse código e confirma uma nova senha. O código é validado pelo provedor de autenticação, possui validade limitada e não pode ser reutilizado. A resposta da solicitação pública não informa se o endereço está cadastrado. A recuperação não reativa usuários desativados nem concede novos perfis de acesso.

O administrador pode solicitar o envio da recuperação para usuários ativos da própria empresa. O endereço de destino é obtido do cadastro interno, e a nova senha é definida pelo titular. Alterações efetivadas de senha e e-mail geram registros de auditoria. Senhas, códigos de confirmação, tokens e hashes de senha não são incluídos nos registros da aplicação. A troca de senha solicita ao provedor a revogação das sessões; tokens de acesso já emitidos podem continuar válidos até sua expiração.

## Pontos a atualizar no TCC

- Seção 4.9.6: acrescentar a manutenção de credenciais e sua rastreabilidade.
- UC01: acrescentar o fluxo alternativo de recuperação de senha por código.
- UC02: acrescentar o envio administrativo da recuperação e a área Minha conta, disponível aos usuários ativos de todos os perfis.
- Diagrama de casos de uso: incluir Recuperar senha, Alterar própria senha e Solicitar alteração do próprio e-mail. O administrador participa de Solicitar recuperação para usuário da empresa.
- Regras complementares: confirmação da identidade para troca de credenciais; e-mail interno atualizado apenas após efetivação no provedor; preservação de perfis e histórico; proibição de armazenar credenciais em logs.

Esses itens são complementos propostos ao documento original. Os demais módulos, casos de uso e regras de movimentação permanecem como estavam.

## Configuração antes de testar

1. Executar `src/lib/supabase/migrations/0020_acesso_usuarios.sql` no SQL Editor do projeto correto do Supabase. Essa migration sincroniza alterações futuras de e-mail e audita mudanças futuras de credenciais. Não corrige divergências anteriores.
2. Adicionar `APP_URL=http://localhost:3000` ao `.env.local` e reiniciar o servidor. Na hospedagem, usar a origem HTTPS real do sistema. A aplicação exige esse endereço confiável para enviar a confirmação da troca de e-mail.
3. Em Authentication / URL Configuration, configurar Site URL e permitir o retorno para `http://localhost:3000/conta` (ou o equivalente HTTPS em produção).
4. Em Authentication / Email Templates / Reset Password, usar um modelo que mostre o código. Exemplo abaixo. A tela de recuperação utiliza código, não depende de cookies do navegador que pediu o envio.
5. Em Change Email Address, manter o link padrão `{{ .ConfirmationURL }}`. Manter Secure email change habilitado para confirmar a troca pelos dois endereços.
6. Verificar o envio por SMTP e os limites do projeto. O serviço padrão do Supabase pode restringir os destinatários aos integrantes da equipe; configure SMTP próprio para usuários externos.

Modelo de Reset Password:

```html
<h2>Recuperar senha — Nexo Estoque</h2>
<p>Informe este código na tela Recuperar senha:</p>
<p><strong>{{ .Token }}</strong></p>
<p>O código tem validade limitada e só pode ser usado uma vez.</p>
<p>Se você não solicitou a recuperação, ignore esta mensagem.</p>
```

## Limites do complemento

- A alteração de e-mail é realizada pelo titular em Minha conta. A tela administrativa não substitui diretamente o endereço de outra pessoa.
- Se o titular perdeu também o acesso ao e-mail antigo, é necessário atendimento pelo responsável do projeto e confirmação de identidade antes de qualquer intervenção no Supabase. Esse atendimento excepcional não foi automatizado.
- Nenhum usuário é excluído; IDs, perfis, movimentações e histórico são mantidos.
- A revogação das sessões não invalida instantaneamente os tokens de acesso já emitidos. O comportamento segue a validade configurada no Supabase.
- O novo trigger acompanha alterações feitas no provedor de autenticação. O `usuario_id` do evento identifica a conta afetada; intervenções administrativas externas devem ser investigadas também nos logs do Supabase Auth.

## Roteiro de teste integrado

1. Solicitar recuperação com e-mail conhecido e desconhecido: a resposta pública deve ser a mesma.
2. Informar código incorreto, expirado ou reutilizado: a senha não deve mudar.
3. Recuperar uma conta ativa: a nova senha deve funcionar e a antiga deve falhar.
4. Desativar uma conta de teste e tentar recuperá-la: o fluxo não deve reativar nem conceder acesso.
5. Alterar senha em Minha conta com senha atual incorreta: a operação deve ser recusada.
6. Alterar senha corretamente: conferir novo login, perfis mantidos e evento ALTERAR_SENHA sem credenciais no log.
7. Solicitar troca de e-mail: conferir indicação de pendência e permanência do e-mail anterior até completar as confirmações.
8. Confirmar ambos os endereços: conferir novo login e novo e-mail em Usuários, com o mesmo ID, vínculos e evento ALTERAR_EMAIL.
9. Testar endereço já utilizado: a operação não deve produzir dois usuários nem cadastros divergentes.
10. Como administrador, enviar recuperação para outro usuário: o destinatário deve receber o código e a sessão do administrador deve continuar sendo a dele.
11. Como operador ou com um ID de outra empresa, tentar a ação administrativa: a solicitação deve ser negada.
12. Conferir as telas em tema claro e escuro.

As validações locais não comprovam entrega de e-mail, configuração do projeto nem execução da migration. Esses passos exigem o teste integrado no Supabase.

Referências técnicas: [recuperação de senha](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail), [alteração de credenciais](https://supabase.com/docs/reference/javascript/auth-updateuser), [modelos de e-mail](https://supabase.com/docs/guides/auth/auth-email-templates).
