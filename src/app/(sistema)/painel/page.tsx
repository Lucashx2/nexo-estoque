import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  Filter,
  PackageX,
  RotateCcw,
  ShoppingCart,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  calcularAcuraciaEstoque,
  calcularCoberturaDias,
  calcularGiroPeriodo,
  definirPeriodoPainel,
} from "@/lib/painel/indicadores";

type PainelPageProps = {
  searchParams: Promise<{
    periodo?: string;
    categoria?: string;
    fornecedor?: string;
  }>;
};

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const decimal = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 1,
});

function diferencaDias(inicio: string, fim: string) {
  return (
    (new Date(fim).getTime() - new Date(inicio).getTime()) /
    (1000 * 60 * 60 * 24)
  );
}

function primeiraRelacao<T>(relacao: T | T[] | null) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function PainelPage({
  searchParams,
}: PainelPageProps) {
  const parametros = await searchParams;
  const periodo = definirPeriodoPainel(parametros.periodo);
  const supabase = await createClient();
  const hoje = new Date();
  const inicioPeriodo = new Date(hoje);
  inicioPeriodo.setDate(inicioPeriodo.getDate() - periodo);

  const [
    { data: posicoes },
    { data: produtos },
    { data: categorias },
    { data: fornecedores },
    { data: vinculosFornecedores },
    { data: movimentosPeriodo },
    { data: itensInventario },
    { data: pedidos },
    { data: lotes },
    { data: sugestoes },
    { data: empresa },
  ] = await Promise.all([
    supabase.from("visao_posicao_estoque").select("*"),
    supabase
      .from("produtos")
      .select("id, categoria_id")
      .eq("ativo", true),
    supabase
      .from("categorias")
      .select("id, nome")
      .order("nome"),
    supabase
      .from("fornecedores")
      .select("id, razao_social, nome_fantasia")
      .order("razao_social"),
    supabase
      .from("produtos_fornecedores")
      .select("produto_id, fornecedor_id"),
    supabase
      .from("movimentos_estoque")
      .select("produto_id, tipo, quantidade, custo_unitario")
      .gte("criado_em", inicioPeriodo.toISOString()),
    supabase
      .from("inventario_itens")
      .select(`
        produto_id,
        saldo_sistema,
        divergencia,
        status,
        inventarios (iniciado_em)
      `)
      .in("status", ["conferido", "reconciliado"]),
    supabase
      .from("pedidos_compra")
      .select(`
        id,
        numero,
        status,
        previsao_entrega,
        enviado_em,
        primeiro_recebimento_em,
        fornecedor_id,
        pedidos_compra_itens (produto_id)
      `)
      .order("criado_em", { ascending: false }),
    supabase
      .from("lotes")
      .select("id, produto_id, validade, quantidade_disponivel")
      .gt("quantidade_disponivel", 0)
      .not("validade", "is", null)
      .order("validade"),
    supabase
      .from("visao_sugestoes_compra")
      .select("produto_id, fornecedor_id")
      .gt("quantidade_sugerida", 0),
    supabase
      .from("empresas")
      .select("dias_alerta_validade, dias_sem_movimento")
      .single(),
  ]);

  const categoriaSelecionada = categorias?.find(
    (categoria) => categoria.id === parametros.categoria,
  );
  const fornecedorSelecionado = fornecedores?.find(
    (fornecedor) => fornecedor.id === parametros.fornecedor,
  );
  const produtosDoFornecedor = new Set(
    vinculosFornecedores
      ?.filter(
        (vinculo) =>
          !fornecedorSelecionado ||
          vinculo.fornecedor_id === fornecedorSelecionado.id,
      )
      .map((vinculo) => vinculo.produto_id) ?? [],
  );
  const produtosSelecionados = new Set(
    produtos
      ?.filter(
        (produto) =>
          (!categoriaSelecionada ||
            produto.categoria_id === categoriaSelecionada.id) &&
          (!fornecedorSelecionado ||
            produtosDoFornecedor.has(produto.id)),
      )
      .map((produto) => produto.id) ?? [],
  );
  const filtrarProduto = (produtoId: string) =>
    produtosSelecionados.has(produtoId);
  const posicoesFiltradas =
    posicoes?.filter((item) => filtrarProduto(item.produto_id)) ?? [];
  const movimentosFiltrados =
    movimentosPeriodo?.filter((movimento) =>
      filtrarProduto(movimento.produto_id),
    ) ?? [];
  const itensInventarioFiltrados =
    itensInventario?.filter((item) => {
      const inventario = primeiraRelacao(item.inventarios);
      return (
        filtrarProduto(item.produto_id) &&
        inventario?.iniciado_em &&
        new Date(inventario.iniciado_em) >= inicioPeriodo
      );
    }) ?? [];
  const pedidosFiltrados =
    pedidos?.filter((pedido) => {
      if (
        fornecedorSelecionado &&
        pedido.fornecedor_id !== fornecedorSelecionado.id
      ) {
        return false;
      }

      if (!categoriaSelecionada) {
        return true;
      }

      return pedido.pedidos_compra_itens?.some((item) =>
        filtrarProduto(item.produto_id),
      );
    }) ?? [];
  const lotesFiltrados =
    lotes?.filter((lote) => filtrarProduto(lote.produto_id)) ?? [];
  const sugestoesFiltradas =
    sugestoes?.filter(
      (sugestao) =>
        filtrarProduto(sugestao.produto_id) &&
        (!fornecedorSelecionado ||
          sugestao.fornecedor_id === fornecedorSelecionado.id),
    ) ?? [];

  const capitalEstoque =
    posicoesFiltradas.reduce(
      (total, item) => total + Number(item.valor_estoque),
      0,
    );
  const produtosAtivos = posicoesFiltradas.length;
  const rupturas =
    posicoesFiltradas.filter((item) => item.situacao === "ruptura");
  const estoquesBaixos =
    posicoesFiltradas.filter((item) => item.situacao === "baixo");
  const taxaRuptura = produtosAtivos
    ? (rupturas.length / produtosAtivos) * 100
    : 0;

  const totalSistema =
    itensInventarioFiltrados.reduce(
      (total, item) => total + Math.abs(Number(item.saldo_sistema)),
      0,
    );
  const totalDivergencia =
    itensInventarioFiltrados.reduce(
      (total, item) => total + Math.abs(Number(item.divergencia ?? 0)),
      0,
    );
  const acuracia = calcularAcuraciaEstoque(
    totalSistema,
    totalDivergencia,
    itensInventarioFiltrados.length,
  );

  const pedidosAbertos =
    pedidosFiltrados.filter((pedido) =>
      [
        "rascunho",
        "em_revisao",
        "aprovado",
        "rejeitado",
        "enviado",
        "parcialmente_recebido",
      ].includes(pedido.status),
    );
  const saidasPeriodo =
    movimentosFiltrados.reduce(
      (total, movimento) =>
        total +
        (movimento.tipo === "saida"
          ? Number(movimento.quantidade)
          : movimento.tipo === "devolucao_cliente"
            ? -Number(movimento.quantidade)
            : 0),
      0,
    );
  const saldoDisponivel =
    posicoesFiltradas.reduce(
      (total, item) => total + Number(item.quantidade_disponivel),
      0,
    );
  const coberturaDias = calcularCoberturaDias(
    saldoDisponivel,
    saidasPeriodo,
    periodo,
  );
  const custoSaidasPeriodo =
    movimentosFiltrados.reduce(
      (total, movimento) =>
        total +
        (movimento.tipo === "saida"
          ? Number(movimento.quantidade) *
            Number(movimento.custo_unitario ?? 0)
          : movimento.tipo === "devolucao_cliente"
            ? -Number(movimento.quantidade) *
              Number(movimento.custo_unitario ?? 0)
            : 0),
      0,
    );
  const giro = calcularGiroPeriodo(
    custoSaidasPeriodo,
    capitalEstoque,
  );
  const perdasAjustes =
    movimentosFiltrados.reduce(
      (total, movimento) =>
        total +
        (["ajuste_entrada", "ajuste_saida"].includes(movimento.tipo)
          ? Number(movimento.quantidade) *
            Number(movimento.custo_unitario ?? 0)
          : 0),
      0,
    );

  const prazosReais =
    pedidosFiltrados
      .filter(
        (pedido) =>
          pedido.enviado_em &&
          pedido.primeiro_recebimento_em &&
          new Date(pedido.primeiro_recebimento_em) >= inicioPeriodo,
      )
      .map((pedido) =>
        diferencaDias(
          pedido.enviado_em!,
          pedido.primeiro_recebimento_em!,
        ),
      );
  const leadTimeReal = prazosReais.length
    ? prazosReais.reduce((total, prazo) => total + prazo, 0) /
      prazosReais.length
    : 0;

  const limiteSemMovimento = new Date(hoje);
  limiteSemMovimento.setDate(
    limiteSemMovimento.getDate() -
      (empresa?.dias_sem_movimento ?? 90),
  );
  const semMovimento =
    posicoesFiltradas.filter(
      (item) =>
        !item.ultima_movimentacao ||
        new Date(item.ultima_movimentacao) < limiteSemMovimento,
    );
  const limiteValidade = new Date(hoje);
  limiteValidade.setDate(
    limiteValidade.getDate() +
      (empresa?.dias_alerta_validade ?? 30),
  );
  const lotesEmAlerta =
    lotesFiltrados.filter(
      (lote) =>
        lote.validade &&
        new Date(`${lote.validade}T23:59:59`) <= limiteValidade,
    );
  const pedidosAtrasados = pedidosAbertos.filter(
    (pedido) =>
      pedido.previsao_entrega &&
      new Date(`${pedido.previsao_entrega}T23:59:59`) < hoje &&
      ["enviado", "parcialmente_recebido"].includes(pedido.status),
  );

  const indicadores = [
    {
      titulo: "Valor em estoque",
      valor: moeda.format(capitalEstoque),
      descricao: `${produtosAtivos} produto(s) ativo(s)`,
    },
    {
      titulo: "Estoque baixo",
      valor: String(estoquesBaixos.length + rupturas.length),
      descricao: `${decimal.format(taxaRuptura)}% em ruptura`,
    },
    {
      titulo: "Acurácia",
      valor: itensInventarioFiltrados.length
        ? `${decimal.format(acuracia)}%`
        : "—",
      descricao:
        `${itensInventarioFiltrados.length} item(ns) ` +
        "conferido(s) no período",
    },
    {
      titulo: "Pedidos em aberto",
      valor: String(pedidosAbertos.length),
      descricao: `${sugestoesFiltradas.length} sugestão(ões) de compra`,
    },
  ];

  const indicadoresOperacionais = [
    [
      "Cobertura",
      saidasPeriodo > 0
        ? `${decimal.format(coberturaDias)} dias`
        : "—",
    ],
    [
      `Giro (${periodo} dias)`,
      capitalEstoque > 0 ? `${decimal.format(giro)}x` : "—",
    ],
    [`Perdas e ajustes (${periodo} dias)`, moeda.format(perdasAjustes)],
    [
      `Lead time real (${periodo} dias)`,
      prazosReais.length
        ? `${decimal.format(leadTimeReal)} dias`
        : "—",
    ],
    ["Sem movimentação", String(semMovimento.length)],
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-8">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Visão geral
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
          Painel de estoque
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Acompanhe os principais indicadores e prioridades da
          operação.
        </p>
      </header>

      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
          <Filter
            size={18}
            className="text-emerald-700 dark:text-emerald-400"
          />
          <h2 className="font-semibold">Filtros do painel</h2>
        </div>
        <form
          method="get"
          className="mt-4 grid gap-4 md:grid-cols-3 xl:grid-cols-[1fr_1.4fr_1.4fr_auto] xl:items-end"
        >
          <div>
            <label
              htmlFor="periodo"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Período
            </label>
            <select
              id="periodo"
              name="periodo"
              defaultValue={String(periodo)}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
              <option value="365">Últimos 365 dias</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="categoria"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Categoria
            </label>
            <select
              id="categoria"
              name="categoria"
              defaultValue={categoriaSelecionada?.id ?? ""}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Todas as categorias</option>
              {categorias?.map((categoria) => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="fornecedor"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Fornecedor
            </label>
            <select
              id="fornecedor"
              name="fornecedor"
              defaultValue={fornecedorSelecionado?.id ?? ""}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Todos os fornecedores</option>
              {fornecedores?.map((fornecedor) => (
                <option key={fornecedor.id} value={fornecedor.id}>
                  {fornecedor.nome_fantasia || fornecedor.razao_social}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 md:col-span-3 xl:col-span-1">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Aplicar
            </button>
            {(periodo !== 30 || categoriaSelecionada || fornecedorSelecionado) && (
              <Link
                href="/painel"
                aria-label="Limpar filtros"
                className="rounded-lg border border-slate-300 p-2.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw size={18} />
              </Link>
            )}
          </div>
        </form>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          O período é usado nos indicadores históricos. Categoria e
          fornecedor também filtram os saldos e alertas atuais.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {indicadores.map((indicador) => (
          <article
            key={indicador.titulo}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {indicador.titulo}
            </p>
            <strong className="mt-3 block text-3xl text-slate-900 dark:text-slate-100">
              {indicador.valor}
            </strong>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              {indicador.descricao}
            </p>
          </article>
        ))}
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {indicadoresOperacionais.map(([titulo, valor]) => (
          <article
            key={titulo}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {titulo}
            </p>
            <strong className="mt-2 block text-lg text-slate-900 dark:text-slate-100">
              {valor}
            </strong>
          </article>
        ))}
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Itens que precisam de atenção
          </h2>
          <div className="mt-5 space-y-3">
            <Link
              href="/produtos"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-4 hover:border-red-300 dark:border-slate-800 dark:hover:border-red-900"
            >
              <span className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
                <PackageX className="text-red-600" size={20} />
                Ruptura e estoque baixo
              </span>
              <strong className="text-red-700 dark:text-red-400">
                {rupturas.length + estoquesBaixos.length}
              </strong>
            </Link>
            <Link
              href="/relatorios"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-4 hover:border-amber-300 dark:border-slate-800 dark:hover:border-amber-900"
            >
              <span className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
                <CalendarClock className="text-amber-600" size={20} />
                Lotes vencidos ou próximos
              </span>
              <strong className="text-amber-700 dark:text-amber-400">
                {lotesEmAlerta.length}
              </strong>
            </Link>
            <Link
              href="/compras"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-4 hover:border-indigo-300 dark:border-slate-800 dark:hover:border-indigo-900"
            >
              <span className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
                <ShoppingCart className="text-indigo-600" size={20} />
                Pedidos com entrega atrasada
              </span>
              <strong className="text-indigo-700 dark:text-indigo-400">
                {pedidosAtrasados.length}
              </strong>
            </Link>
          </div>
        </article>

        <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Prioridades de compra
          </h2>
          {!sugestoesFiltradas.length ? (
            <div className="mt-5 rounded-lg border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Nenhuma sugestão ativa.
              </p>
            </div>
          ) : (
            <div className="mt-5">
              <div className="flex items-center gap-3 rounded-lg bg-emerald-50 p-5 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                <AlertTriangle size={22} />
                <div>
                  <strong>{sugestoesFiltradas.length} item(ns)</strong>
                  <p className="text-sm">
                    Atingiram o ponto de reposição.
                  </p>
                </div>
              </div>
              <Link
                href="/compras"
                className="mt-4 inline-block text-sm font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400"
              >
                Abrir planejamento de compras
              </Link>
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
