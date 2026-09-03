import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  PackageX,
  ShoppingCart,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";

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

export default async function PainelPage() {
  const supabase = await createClient();
  const hoje = new Date();
  const ha30Dias = new Date(hoje);
  ha30Dias.setDate(ha30Dias.getDate() - 30);
  const ha365Dias = new Date(hoje);
  ha365Dias.setDate(ha365Dias.getDate() - 365);

  const [
    { data: posicoes },
    { data: movimentos30 },
    { data: movimentosAno },
    { data: itensInventario },
    { data: pedidos },
    { data: lotes },
    { data: sugestoes },
    { data: empresa },
  ] = await Promise.all([
    supabase.from("visao_posicao_estoque").select("*"),
    supabase
      .from("movimentos_estoque")
      .select("tipo, quantidade, custo_unitario")
      .gte("criado_em", ha30Dias.toISOString()),
    supabase
      .from("movimentos_estoque")
      .select("tipo, quantidade, custo_unitario")
      .gte("criado_em", ha365Dias.toISOString()),
    supabase
      .from("inventario_itens")
      .select("saldo_sistema, divergencia, status")
      .in("status", ["conferido", "reconciliado"]),
    supabase
      .from("pedidos_compra")
      .select(`
        id,
        numero,
        status,
        previsao_entrega,
        enviado_em,
        primeiro_recebimento_em
      `)
      .order("criado_em", { ascending: false }),
    supabase
      .from("lotes")
      .select("id, validade, quantidade_disponivel")
      .gt("quantidade_disponivel", 0)
      .not("validade", "is", null)
      .order("validade"),
    supabase
      .from("visao_sugestoes_compra")
      .select("produto_id")
      .gt("quantidade_sugerida", 0),
    supabase
      .from("empresas")
      .select("dias_alerta_validade, dias_sem_movimento")
      .single(),
  ]);

  const capitalEstoque =
    posicoes?.reduce(
      (total, item) => total + Number(item.valor_estoque),
      0,
    ) ?? 0;
  const produtosAtivos = posicoes?.length ?? 0;
  const rupturas =
    posicoes?.filter((item) => item.situacao === "ruptura") ?? [];
  const estoquesBaixos =
    posicoes?.filter((item) => item.situacao === "baixo") ?? [];
  const taxaRuptura = produtosAtivos
    ? (rupturas.length / produtosAtivos) * 100
    : 0;

  const totalSistema =
    itensInventario?.reduce(
      (total, item) => total + Math.abs(Number(item.saldo_sistema)),
      0,
    ) ?? 0;
  const totalDivergencia =
    itensInventario?.reduce(
      (total, item) => total + Math.abs(Number(item.divergencia ?? 0)),
      0,
    ) ?? 0;
  const acuracia = totalSistema > 0
    ? Math.max(0, 100 - (totalDivergencia / totalSistema) * 100)
    : itensInventario?.length
      ? 100
      : 0;

  const pedidosAbertos =
    pedidos?.filter((pedido) =>
      [
        "rascunho",
        "em_revisao",
        "aprovado",
        "enviado",
        "parcialmente_recebido",
      ].includes(pedido.status),
    ) ?? [];
  const saidas30 =
    movimentos30?.reduce(
      (total, movimento) =>
        total +
        (movimento.tipo === "saida"
          ? Number(movimento.quantidade)
          : movimento.tipo === "devolucao_cliente"
            ? -Number(movimento.quantidade)
            : 0),
      0,
    ) ?? 0;
  const saldoDisponivel =
    posicoes?.reduce(
      (total, item) => total + Number(item.quantidade_disponivel),
      0,
    ) ?? 0;
  const coberturaDias = saidas30 > 0
    ? saldoDisponivel / (saidas30 / 30)
    : 0;
  const custoSaidasAno =
    movimentosAno?.reduce(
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
    ) ?? 0;
  const giro = capitalEstoque > 0
    ? custoSaidasAno / capitalEstoque
    : 0;
  const perdasAjustes =
    movimentos30?.reduce(
      (total, movimento) =>
        total +
        (["ajuste_entrada", "ajuste_saida"].includes(movimento.tipo)
          ? Number(movimento.quantidade) *
            Number(movimento.custo_unitario ?? 0)
          : 0),
      0,
    ) ?? 0;

  const prazosReais =
    pedidos
      ?.filter(
        (pedido) =>
          pedido.enviado_em && pedido.primeiro_recebimento_em,
      )
      .map((pedido) =>
        diferencaDias(
          pedido.enviado_em!,
          pedido.primeiro_recebimento_em!,
        ),
      ) ?? [];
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
    posicoes?.filter(
      (item) =>
        !item.ultima_movimentacao ||
        new Date(item.ultima_movimentacao) < limiteSemMovimento,
    ) ?? [];
  const limiteValidade = new Date(hoje);
  limiteValidade.setDate(
    limiteValidade.getDate() +
      (empresa?.dias_alerta_validade ?? 30),
  );
  const lotesEmAlerta =
    lotes?.filter(
      (lote) =>
        lote.validade &&
        new Date(`${lote.validade}T23:59:59`) <= limiteValidade,
    ) ?? [];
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
      valor: itensInventario?.length
        ? `${decimal.format(acuracia)}%`
        : "—",
      descricao: `${itensInventario?.length ?? 0} item(ns) conferido(s)`,
    },
    {
      titulo: "Pedidos em aberto",
      valor: String(pedidosAbertos.length),
      descricao: `${sugestoes?.length ?? 0} sugestão(ões) de compra`,
    },
  ];

  const indicadoresOperacionais = [
    ["Cobertura", saidas30 > 0 ? `${decimal.format(coberturaDias)} dias` : "—"],
    ["Giro anual", capitalEstoque > 0 ? `${decimal.format(giro)}x` : "—"],
    ["Perdas e ajustes (30 dias)", moeda.format(perdasAjustes)],
    ["Lead time real", prazosReais.length ? `${decimal.format(leadTimeReal)} dias` : "—"],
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
          {!sugestoes?.length ? (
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
                  <strong>{sugestoes.length} item(ns)</strong>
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
