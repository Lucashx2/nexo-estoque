import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const raiz = new URL("../", import.meta.url);
const ler = (caminho) => readFileSync(new URL(caminho, raiz), "utf8");

function carregarModuloTypeScript(caminho) {
  const modulo = { exports: {} };
  const compilado = ts.transpileModule(ler(caminho), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  vm.runInNewContext(compilado, {
    exports: modulo.exports,
    module: modulo,
  });

  return modulo.exports;
}

function prepararLogin({ ativo = true, erro = null } = {}) {
  const chamadas = { clientes: 0, saidas: 0, atualizacoes: [] };
  const cliente = {
    auth: {
      signInWithPassword: async () => ({
        data: { user: { id: "responsavel-teste" } },
        error: erro,
      }),
      signOut: async () => { chamadas.saidas += 1; },
    },
    from: (tabela) => {
      assert.equal(tabela, "usuarios");
      return {
        select: () => ({
          eq: (campo, valor) => {
            assert.equal(campo, "id");
            assert.equal(valor, "responsavel-teste");
            return { maybeSingle: async () => ({ data: ativo === null ? null : { ativo } }) };
          },
        }),
      };
    },
  };
  const dependencias = {
    "next/cache": { revalidatePath: (...args) => chamadas.atualizacoes.push(args) },
    "next/navigation": {
      redirect: (url) => { throw new Error(`REDIRECT:${url}`); },
    },
    "@/lib/supabase/server": {
      createClient: async () => { chamadas.clientes += 1; return cliente; },
    },
  };
  const modulo = { exports: {} };
  const compilado = ts.transpileModule(ler("src/app/login/actions.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(compilado, {
    exports: modulo.exports,
    module: modulo,
    require: (nome) => {
      assert.ok(nome in dependencias, `Dependência inesperada: ${nome}`);
      return dependencias[nome];
    },
  }, { filename: fileURLToPath(new URL("src/app/login/actions.ts", raiz)) });
  return { entrar: modulo.exports.entrar, chamadas };
}

function formularioLogin() {
  const dados = new FormData();
  dados.set("email", "vendedor@example.test");
  dados.set("senha", "Senha-ficticia-123");
  return dados;
}

test("o menu mantém os módulos de estoque e não oferece administração de contas", () => {
  const menu = ler("src/components/layout/sistema-shell.tsx");
  for (const rota of ["painel", "cadastros", "fornecedores", "produtos", "importacao", "movimentacoes", "inventario", "compras", "relatorios"]) {
    assert.ok(menu.includes(`href: "/${rota}"`));
  }
  assert.doesNotMatch(menu, /\/usuarios|\/conta|Minha conta/);
  assert.match(menu, /action="\/auth\/logout" method="post"/);
});

test("o acesso oferece cadastro e recuperação sem reabrir a gestão de usuários", () => {
  for (const pasta of ["src/app/(sistema)/usuarios", "src/app/(sistema)/conta"]) {
    for (const arquivo of ["page.tsx", "actions.ts"]) {
      assert.equal(existsSync(new URL(`${pasta}/${arquivo}`, raiz)), false);
    }
  }

  for (const pasta of ["src/app/registro", "src/app/recuperar-senha", "src/app/redefinir-senha"]) {
    for (const arquivo of ["page.tsx", "actions.ts"]) {
      assert.equal(existsSync(new URL(`${pasta}/${arquivo}`, raiz)), true);
    }
  }

  const login = ler("src/app/login/page.tsx");
  assert.match(login, /href="\/registro"/);
  assert.match(login, /href="\/recuperar-senha"/);

  const recuperacao = ler("src/app/recuperar-senha/page.tsx");
  assert.doesNotMatch(recuperacao, /Definir nova senha|name="senha"/i);
  assert.match(ler("src/app/redefinir-senha/page.tsx"), /Criar nova senha/);
});

test("os formulários de senha permitem visualizar e ocultar o conteúdo", () => {
  const campo = ler("src/components/conta/formulario-acesso.tsx");
  const login = ler("src/app/login/page.tsx");
  const registro = ler("src/app/registro/page.tsx");
  const redefinicao = ler("src/app/redefinir-senha/page.tsx");

  assert.match(campo, /Eye, EyeOff/);
  assert.match(campo, /senhaVisivel/);
  assert.match(campo, /Visualizar senha/);
  assert.match(campo, /Ocultar senha/);
  assert.match(login, /tipo="password"/);
  assert.match(registro, /tipo="password"/);
  assert.match(redefinicao, /tipo="password"/);
});

test("a recuperação diferencia limite de envio e erro de redirecionamento", () => {
  const action = ler("src/app/recuperar-senha/actions.ts");

  assert.match(action, /status === 429/);
  assert.match(action, /limite temporário de e-mails/);
  assert.match(action, /email address not authorized/);
  assert.match(action, /URL|endereço de retorno/);
  assert.match(action, /auth\/confirm\?next=\/redefinir-senha/);
});

test("o aplicativo possui manifesto e modo offline seguro", () => {
  for (const arquivo of [
    "src/app/manifest.ts",
    "src/components/pwa-registrar.tsx",
    "public/sw.js",
    "public/offline.html",
  ]) {
    assert.equal(existsSync(new URL(arquivo, raiz)), true);
  }

  const manifesto = ler("src/app/manifest.ts");
  const serviceWorker = ler("public/sw.js");

  assert.match(manifesto, /start_url: "\/painel"/);
  assert.match(manifesto, /192x192/);
  assert.match(manifesto, /512x512/);
  assert.match(serviceWorker, /requisicao\.method !== "GET"/);
  assert.match(serviceWorker, /requisicao\.mode === "navigate"/);
  assert.match(serviceWorker, /recursoEstatico/);
  assert.doesNotMatch(serviceWorker, /cache\.put\([^)]*navigate/);
});

test("pedidos seguem do rascunho ao envio sem aprovação intermediária", () => {
  const pagina = ler("src/app/(sistema)/compras/[id]/page.tsx");
  const exportacao = ler(
    "src/app/(sistema)/relatorios/exportar/[tipo]/route.ts",
  );
  const migration = ler(
    "src/lib/supabase/migrations/0026_simplificar_fluxo_compras.sql",
  );

  assert.match(pagina, /status: "enviado", rotulo: "Marcar como enviado"/);
  assert.doesNotMatch(pagina, /Enviar para revisão|Motivo da rejeição|>Aprovar<|>Rejeitar</);
  assert.match(migration, /'rascunho',[\s\S]*then p_novo_status in \('enviado', 'cancelado'\)/);
  assert.doesNotMatch(migration, /p_novo_status in \('aprovado', 'rejeitado'\)/);
  assert.match(migration, /usuario_tem_papel\('administrador'\)/);
  assert.doesNotMatch(exportacao, /"Aprovação"/);
  assert.doesNotMatch(
    ler("src/app/(sistema)/inventario/[id]/page.tsx"),
    /aprovação gerencial/i,
  );
});

test("cadastro e nova senha compartilham a mesma validação", () => {
  const { erroCadastro, erroNovaSenha } = carregarModuloTypeScript(
    "src/lib/auth/validacao.ts",
  );

  assert.equal(erroNovaSenha("Senha123", "Senha123"), null);
  assert.match(erroNovaSenha("curta1", "curta1"), /8 a 72/);
  assert.match(erroNovaSenha("Senha123", "Outra123"), /não coincidem/);
  assert.equal(
    erroCadastro({
      nome: "Lucas Silva",
      empresa: "Loja de teste",
      email: "lucas@example.test",
      senha: "Senha123",
      confirmacao: "Senha123",
    }),
    null,
  );
});

test("o retorno dos e-mails cria a sessão antes do redirecionamento", () => {
  const callback = ler("src/app/auth/confirm/route.ts");
  assert.match(callback, /auth\.verifyOtp/);
  assert.match(callback, /auth\.exchangeCodeForSession/);
  assert.match(callback, /\/redefinir-senha/);
  assert.match(callback, /destinosPermitidos/);
});

test("a proteção das rotas e a identificação do responsável permanecem", () => {
  const proxy = ler("src/lib/supabase/proxy.ts");
  assert.match(proxy, /auth\.getClaims\(\)/);
  assert.match(proxy, /!autenticado && rotaPrivada/);
  assert.match(ler("src/app/(sistema)/layout.tsx"), /usuarioNome=\{usuario\.nome\}/);
});

test("o painel oferece os três filtros descritos no UC24", () => {
  const painel = ler("src/app/(sistema)/painel/page.tsx");
  assert.match(painel, /name="periodo"/);
  assert.match(painel, /name="categoria"/);
  assert.match(painel, /name="fornecedor"/);
  assert.match(painel, /últimos 30 dias/i);
  assert.match(painel, /últimos 90 dias/i);
  assert.match(painel, /últimos 365 dias/i);
});

test("o painel rejeita períodos fora das opções apresentadas", () => {
  const { definirPeriodoPainel } = carregarModuloTypeScript(
    "src/lib/painel/indicadores.ts",
  );

  assert.equal(definirPeriodoPainel("30"), 30);
  assert.equal(definirPeriodoPainel("90"), 90);
  assert.equal(definirPeriodoPainel("365"), 365);
  assert.equal(definirPeriodoPainel("10"), 30);
  assert.equal(definirPeriodoPainel("texto"), 30);
});

test("cobertura e giro usam o período selecionado", () => {
  const {
    calcularCoberturaDias,
    calcularGiroPeriodo,
  } = carregarModuloTypeScript("src/lib/painel/indicadores.ts");

  assert.equal(calcularCoberturaDias(60, 30, 30), 60);
  assert.equal(calcularCoberturaDias(60, 0, 30), 0);
  assert.equal(calcularGiroPeriodo(300, 600), 0.5);
  assert.equal(calcularGiroPeriodo(300, 0), 0);
});

test("a acurácia considera divergências quando o saldo do sistema é zero", () => {
  const { calcularAcuraciaEstoque } = carregarModuloTypeScript(
    "src/lib/painel/indicadores.ts",
  );

  assert.equal(calcularAcuraciaEstoque(0, 5, 1), 0);
  assert.equal(calcularAcuraciaEstoque(0, 0, 1), 100);
  assert.equal(calcularAcuraciaEstoque(100, 5, 1), 95);
  assert.equal(calcularAcuraciaEstoque(0, 0, 0), 0);
});

test("o painel renderiza os filtros com dados do negócio", async () => {
  const jsx = require("react/jsx-runtime");
  const { renderToStaticMarkup } = require("react-dom/server");
  const agora = new Date().toISOString();
  const dados = {
    visao_posicao_estoque: [
      {
        produto_id: "produto-1",
        valor_estoque: 100,
        quantidade_disponivel: 40,
        situacao: "normal",
        ultima_movimentacao: agora,
      },
      {
        produto_id: "produto-2",
        valor_estoque: 900,
        quantidade_disponivel: 90,
        situacao: "baixo",
        ultima_movimentacao: agora,
      },
    ],
    produtos: [
      { id: "produto-1", categoria_id: "categoria-1" },
      { id: "produto-2", categoria_id: "categoria-2" },
    ],
    categorias: [
      { id: "categoria-1", nome: "Categoria selecionada" },
      { id: "categoria-2", nome: "Outra categoria" },
    ],
    fornecedores: [
      {
        id: "fornecedor-1",
        razao_social: "Fornecedor selecionado",
        nome_fantasia: null,
      },
    ],
    produtos_fornecedores: [
      { produto_id: "produto-1", fornecedor_id: "fornecedor-1" },
    ],
    movimentos_estoque: [
      {
        produto_id: "produto-1",
        tipo: "saida",
        quantidade: 10,
        custo_unitario: 2,
      },
      {
        produto_id: "produto-2",
        tipo: "saida",
        quantidade: 50,
        custo_unitario: 10,
      },
    ],
    inventario_itens: [
      {
        produto_id: "produto-1",
        saldo_sistema: 40,
        divergencia: 0,
        status: "conferido",
        inventarios: { iniciado_em: agora },
      },
    ],
    pedidos_compra: [
      {
        id: "pedido-1",
        numero: "PC-TESTE",
        status: "rascunho",
        previsao_entrega: null,
        enviado_em: null,
        primeiro_recebimento_em: null,
        fornecedor_id: "fornecedor-1",
        pedidos_compra_itens: [{ produto_id: "produto-1" }],
      },
    ],
    lotes: [],
    visao_sugestoes_compra: [
      { produto_id: "produto-1", fornecedor_id: "fornecedor-1" },
    ],
    empresas: {
      dias_alerta_validade: 30,
      dias_sem_movimento: 90,
    },
  };

  function consulta(tabela) {
    const resposta = { data: dados[tabela] };
    const construtor = {
      select: () => construtor,
      eq: () => construtor,
      order: () => construtor,
      gte: () => construtor,
      in: () => construtor,
      gt: () => construtor,
      not: () => construtor,
      single: () => construtor,
      then: (resolver, rejeitar) =>
        Promise.resolve(resposta).then(resolver, rejeitar),
    };
    return construtor;
  }

  const icone = () => jsx.jsx("span", {});
  const link = ({ href, children, ...props }) =>
    jsx.jsx("a", { href, ...props, children });
  const dependencias = {
    "react/jsx-runtime": jsx,
    "next/link": { __esModule: true, default: link },
    "lucide-react": {
      AlertTriangle: icone,
      CalendarClock: icone,
      Filter: icone,
      PackageX: icone,
      RotateCcw: icone,
      ShoppingCart: icone,
    },
    "@/lib/supabase/server": {
      createClient: async () => ({ from: consulta }),
    },
    "@/lib/painel/indicadores": carregarModuloTypeScript(
      "src/lib/painel/indicadores.ts",
    ),
  };
  const modulo = { exports: {} };
  const compilado = ts.transpileModule(
    ler("src/app/(sistema)/painel/page.tsx"),
    {
      compilerOptions: {
        esModuleInterop: true,
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;

  vm.runInNewContext(compilado, {
    Date,
    Intl,
    exports: modulo.exports,
    module: modulo,
    require: (nome) => {
      assert.ok(nome in dependencias, `Dependência inesperada: ${nome}`);
      return dependencias[nome];
    },
  });

  const pagina = await modulo.exports.default({
    searchParams: Promise.resolve({
      periodo: "90",
      categoria: "categoria-1",
      fornecedor: "fornecedor-1",
    }),
  });
  const html = renderToStaticMarkup(pagina);

  assert.match(html, /1 produto\(s\) ativo\(s\)/);
  assert.match(html, /1 sugestão\(ões\) de compra/);
  assert.match(html, /Giro \(90 dias\)/);
  assert.match(html, /Perdas e ajustes \(90 dias\)/);
  assert.match(html, /Categoria selecionada/);
  assert.match(html, /Fornecedor selecionado/);
});

test("a migration desabilita a manutenção sem excluir contas nem afrouxar RLS", () => {
  const sql = ler("src/lib/supabase/migrations/0021_escopo_vendedor.sql");
  assert.match(sql, /revoke execute on function public\.cadastrar_perfil_usuario/);
  assert.match(sql, /revoke execute on function public\.atualizar_perfil_usuario/);
  assert.match(sql, /revoke insert, update, delete on public\.usuarios/);
  assert.match(sql, /revoke insert, update, delete on public\.usuario_papeis/);
  assert.doesNotMatch(sql, /drop table|delete from|truncate|disable row level security|grant /i);
});

test("o autocadastro cria uma empresa isolada para o responsável", () => {
  const sql = ler("src/lib/supabase/migrations/0025_autocadastro.sql");
  assert.match(sql, /after insert on auth\.users/);
  assert.match(sql, /insert into public\.empresas/);
  assert.match(sql, /insert into public\.usuarios/);
  assert.match(sql, /insert into public\.usuario_papeis/);
  assert.match(sql, /papel\.codigo = 'administrador'/);
  assert.match(sql, /security definer/);
  assert.match(sql, /revoke all on function public\.preparar_novo_cadastro/);
});

test("a finalização do inventário usa os tipos de status do banco", () => {
  const sql = ler(
    "src/lib/supabase/migrations/0022_corrigir_finalizacao_inventario.sql",
  );

  assert.match(
    sql,
    /'reconciliado'::public\.status_item_inventario/,
  );
  assert.match(
    sql,
    /'contado'::public\.status_item_inventario/,
  );
  assert.match(sql, /FINALIZAR_CONTAGEM/);
  assert.match(sql, /registrar_auditoria/);
  assert.match(sql, /return v_novo_status/);
});

test("saídas e devoluções atualizam a política de reposição", () => {
  const sql = ler(
    "src/lib/supabase/migrations/0023_recalcular_reposicao_movimentos.sql",
  );

  assert.match(
    sql,
    /after insert\s+on public\.movimentos_estoque/,
  );
  assert.match(sql, /'saida'/);
  assert.match(sql, /'devolucao_cliente'/);
  assert.match(sql, /calcular_politica_produto/);
});

test("o custo padrão alimenta o lote econômico antes da primeira entrada", () => {
  const sql = ler(
    "src/lib/supabase/migrations/0024_corrigir_custo_reposicao.sql",
  );

  assert.match(
    sql,
    /nullif\(produto\.custo_medio, 0\)/,
  );
  assert.match(sql, /produto\.custo_padrao/);
});

test("login incompleto não consulta o provedor", async () => {
  const { entrar, chamadas } = prepararLogin();
  await assert.rejects(entrar(new FormData()), /REDIRECT:\/login\?erro=/);
  assert.equal(chamadas.clientes, 0);
});

test("senha incorreta não libera o painel", async () => {
  const { entrar, chamadas } = prepararLogin({ erro: { message: "Credenciais inválidas" } });
  await assert.rejects(entrar(formularioLogin()), /REDIRECT:\/login\?erro=/);
  assert.equal(chamadas.atualizacoes.length, 0);
});

for (const ativo of [false, null]) {
  test(`conta ${ativo === null ? "sem cadastro interno" : "inativa"} perde a sessão`, async () => {
    const { entrar, chamadas } = prepararLogin({ ativo });
    await assert.rejects(entrar(formularioLogin()), /REDIRECT:\/login\?erro=/);
    assert.equal(chamadas.saidas, 1);
    assert.equal(chamadas.atualizacoes.length, 0);
  });
}

test("conta ativa entra no painel", async () => {
  const { entrar, chamadas } = prepararLogin();
  await assert.rejects(entrar(formularioLogin()), /^Error: REDIRECT:\/painel$/);
  assert.equal(chamadas.saidas, 0);
  assert.deepEqual(chamadas.atualizacoes, [["/", "layout"]]);
});
