const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function carregar(arquivo, dependencias = {}) {
  const fonte = fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8');
  const codigo = ts.transpileModule(fonte, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const contexto = { exports: {}, require: nome => {
    if (!(nome in dependencias)) throw new Error(`Dependência inesperada: ${nome}`);
    return dependencias[nome];
  }};
  vm.runInNewContext(codigo, contexto, { filename: arquivo });
  return contexto.exports;
}

const validacao = carregar('src/lib/auth/validacao.ts');
function ambiente(opcoes = {}) {
  const chamadas = [];
  const perfil = opcoes.perfil === undefined ? { ativo: true, email: 'pessoa@example.com' } : opcoes.perfil;
  const cliente = {
    auth: {
      resetPasswordForEmail: async email => { chamadas.push(['envio', email]); return { error: opcoes.erroEnvio }; },
      verifyOtp: async dados => { chamadas.push(['codigo', dados]); return opcoes.codigoInvalido ? { error: {} } : { data: { user: { id: 'titular' }, session: {} } }; },
      updateUser: async dados => { chamadas.push(['alteracao', dados]); return { error: opcoes.erroAlteracao }; },
      signOut: async dados => { chamadas.push(['sair', dados]); return {}; },
      signInWithPassword: async () => ({ data: { user: { id: opcoes.outroTitular ? 'outra-pessoa' : 'titular' } }, error: opcoes.senhaIncorreta ? {} : null }),
      getUser: async () => ({ data: { user: opcoes.semSessao ? null : { id: 'titular', email: 'pessoa@example.com' } } }),
      getClaims: async () => ({ data: { claims: { sub: 'administrador' } } }),
    },
    from: () => {
      const consulta = { select: () => consulta, eq: (campo, valor) => { chamadas.push(['filtro', campo, valor]); return consulta; }, maybeSingle: async () => ({ data: perfil }) };
      return consulta;
    },
    rpc: async nome => ({ data: nome === 'empresa_atual' ? 'empresa-1' : !opcoes.semPermissao }),
  };
  const deps = {
    'next/navigation': { redirect: destino => { throw new Error(`REDIRECT ${decodeURIComponent(destino)}`); } },
    'next/cache': { revalidatePath: () => {} },
    '@/lib/auth/validacao': validacao,
    '@/lib/supabase/server': { createClient: async () => cliente },
    '@/lib/supabase/acesso-isolado': { criarAcessoIsolado: () => cliente, urlAplicacao: () => 'http://localhost:3000' },
    '@supabase/supabase-js': { createClient: () => cliente },
  };
  return { chamadas, deps };
}

function formulario(valores = {}) {
  return new Map(Object.entries({ email: 'pessoa@example.com', codigo: '123456', senha: 'SenhaNova123', confirmacao: 'SenhaNova123', senhaAtual: 'SenhaAntiga123', ...valores }));
}
const recuperacao = 'src/app/recuperar-senha/actions.ts';
const conta = 'src/app/(sistema)/conta/actions.ts';

test('senhas divergentes e e-mails malformados são rejeitados', () => {
  assert.equal(validacao.emailValido('errado'), false);
  assert.equal(validacao.emailValido('pessoa@example.com'), true);
  assert.ok(validacao.erroNovaSenha('Senha1234', 'diferente'));
  assert.ok(validacao.erroNovaSenha('12345678', '12345678'));
});
test('resposta pública é igual quando o provedor aceita ou recusa envio', async () => {
  const resultados = [];
  for (const erroEnvio of [null, { status: 429 }]) {
    const a = ambiente({ erroEnvio });
    try { await carregar(recuperacao, a.deps).solicitarRecuperacao(formulario()); } catch (e) { resultados.push(e.message); }
  }
  assert.equal(resultados[0], resultados[1]);
  assert.match(resultados[0], /Se o endereço estiver cadastrado/);
});
test('código inválido não altera credenciais', async () => {
  const a = ambiente({ codigoInvalido: true });
  await assert.rejects(carregar(recuperacao, a.deps).redefinirSenha(formulario()), /Código inválido/);
  assert.equal(a.chamadas.some(c => c[0] === 'alteracao'), false);
});
test('conta inativa não recupera acesso', async () => {
  const a = ambiente({ perfil: { ativo: false } });
  await assert.rejects(carregar(recuperacao, a.deps).redefinirSenha(formulario()), /Conta sem acesso ativo/);
  assert.equal(a.chamadas.some(c => c[0] === 'alteracao'), false);
});
test('recuperação usa tipo recovery e solicita revogação global', async () => {
  const a = ambiente();
  await assert.rejects(carregar(recuperacao, a.deps).redefinirSenha(formulario()), /Senha alterada/);
  assert.equal(a.chamadas.find(c => c[0] === 'codigo')[1].type, 'recovery');
  assert.equal(a.chamadas.find(c => c[0] === 'alteracao')[1].password, 'SenhaNova123');
  assert.equal(a.chamadas.find(c => c[0] === 'sair')[1].scope, 'global');
});
test('senha atual incorreta impede a alteração de e-mail', async () => {
  const a = ambiente({ senhaIncorreta: true });
  await assert.rejects(carregar(conta, a.deps).alterarMeuEmail(formulario({ email: 'novo@example.com' })), /confirmar sua senha/);
  assert.equal(a.chamadas.some(c => c[0] === 'alteracao'), false);
});
test('identidade diferente da sessão impede alteração', async () => {
  const a = ambiente({ outroTitular: true });
  await assert.rejects(carregar(conta, a.deps).alterarMinhaSenha(formulario()), /confirmar sua senha/);
  assert.equal(a.chamadas.some(c => c[0] === 'alteracao'), false);
});
test('sem sessão não é possível alterar a senha', async () => {
  const a = ambiente({ semSessao: true });
  await assert.rejects(carregar(conta, a.deps).alterarMinhaSenha(formulario()), /REDIRECT \/login/);
  assert.equal(a.chamadas.some(c => c[0] === 'alteracao'), false);
});
test('troca de e-mail passa pelo provedor e aguarda confirmação', async () => {
  const a = ambiente();
  await assert.rejects(carregar(conta, a.deps).alterarMeuEmail(formulario({ email: 'novo@example.com' })), /confirme pelos links/);
  assert.equal(a.chamadas.find(c => c[0] === 'alteracao')[1].email, 'novo@example.com');
});
test('perfil não administrativo não envia recuperação para terceiros', async () => {
  const a = ambiente({ semPermissao: true });
  const actions = carregar('src/app/(sistema)/usuarios/actions.ts', a.deps);
  await assert.rejects(actions.enviarRecuperacaoUsuario(formulario({ usuarioId: 'alvo' })), /exige perfil administrador/);
  assert.equal(a.chamadas.some(c => c[0] === 'envio'), false);
});
test('destinatário é resolvido pelo ID e pela empresa, não pelo e-mail do formulário', async () => {
  const a = ambiente();
  const actions = carregar('src/app/(sistema)/usuarios/actions.ts', a.deps);
  await assert.rejects(actions.enviarRecuperacaoUsuario(formulario({ usuarioId: 'alvo', email: 'intruso@example.com' })), /Recuperação solicitada/);
  assert.ok(a.chamadas.some(c => c[0] === 'filtro' && c[1] === 'empresa_id' && c[2] === 'empresa-1'));
  assert.equal(a.chamadas.find(c => c[0] === 'envio')[1], 'pessoa@example.com');
  assert.equal(a.chamadas.some(c => c[0] === 'sair'), false);
});
test('alvo fora da empresa ou inexistente não recebe recuperação', async () => {
  const a = ambiente({ perfil: null });
  const actions = carregar('src/app/(sistema)/usuarios/actions.ts', a.deps);
  await assert.rejects(actions.enviarRecuperacaoUsuario(formulario({ usuarioId: 'outra-empresa' })), /usuário ativo da sua empresa/);
  assert.equal(a.chamadas.some(c => c[0] === 'envio'), false);
});
