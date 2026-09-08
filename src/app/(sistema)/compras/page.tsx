import Link from "next/link";
import {
  BarChart3,
  Calculator,
  Plus,
  ShoppingCart,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  criarPedidoSugerido,
  recalcularCurvaAbc,
} from "./actions";

type ComprasPageProps = {
  searchParams: Promise<{
    sucesso?: string;
    erro?: string;
  }>;
};

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const quantidade = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 3,
});

const data = new Intl.DateTimeFormat("pt-BR");

const nomesStatus: Record<string, string> = {
  rascunho: "Rascunho",
  em_revisao: "Aguardando envio",
  aprovado: "Pronto para envio",
  rejeitado: "Revisão necessária",
  enviado: "Enviado",
  parcialmente_recebido: "Parcialmente recebido",
  recebido: "Recebido",
  cancelado: "Cancelado",
  encerrado: "Encerrado",
};

function primeiraRelacao<T>(relacao: T | T[] | null) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function ComprasPage({
  searchParams,
}: ComprasPageProps) {
  const parametrosUrl = await searchParams;
  const supabase = await createClient();

  const [
    { data: sugestoes },
    { data: pedidos },
    { data: produtos },
    { data: parametrosEstoque },
  ] = await Promise.all([
    supabase
      .from("visao_sugestoes_compra")
      .select("*")
      .gt("quantidade_sugerida", 0)
      .order("classe_abc")
      .order("descricao"),
    supabase
      .from("pedidos_compra")
      .select(`
        id,
        numero,
        status,
        valor_total,
        previsao_entrega,
        criado_em,
        fornecedores (
          razao_social,
          nome_fantasia
        )
      `)
      .order("criado_em", { ascending: false })
      .limit(50),
    supabase
      .from("produtos")
      .select("id, sku, descricao, classe_abc")
      .eq("ativo", true)
      .order("descricao"),
    supabase
      .from("parametros_estoque")
      .select(`
        produto_id,
        metodo_previsao,
        previsao_demanda_mensal,
        estoque_seguranca,
        ponto_reposicao,
        lote_economico,
        calculado_em
      `),
  ]);

  const parametrosPorProduto = new Map(
    parametrosEstoque?.map((item) => [item.produto_id, item]) ?? [],
  );
  const pedidosAbertos =
    pedidos?.filter((pedido) =>
      [
        "rascunho",
        "em_revisao",
        "aprovado",
        "rejeitado",
        "enviado",
        "parcialmente_recebido",
      ].includes(pedido.status),
    ).length ?? 0;

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
            Planejamento de estoque
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
            Compras e reposição
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Planeje a reposição e acompanhe os pedidos até o
            recebimento.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <form action={recalcularCurvaAbc}>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <BarChart3 size={19} />
              Recalcular ABC
            </button>
          </form>
          <Link
            href="/compras/novo"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
          >
            <Plus size={19} />
            Novo pedido
          </Link>
        </div>
      </header>

      {parametrosUrl.sucesso && (
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
          {parametrosUrl.sucesso}
        </div>
      )}

      {parametrosUrl.erro && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {parametrosUrl.erro}
        </div>
      )}

      <section className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          ["Sugestões ativas", sugestoes?.length ?? 0],
          ["Pedidos em aberto", pedidosAbertos],
          ["Políticas configuradas", parametrosEstoque?.length ?? 0],
        ].map(([titulo, valor]) => (
          <article
            key={titulo}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {titulo}
            </p>
            <strong className="mt-2 block text-3xl text-slate-900 dark:text-slate-100">
              {valor}
            </strong>
          </article>
        ))}
      </section>

      <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
          <ShoppingCart className="text-emerald-700 dark:text-emerald-400" />
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Sugestões de compra
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Considera saldo, pedidos abertos, ponto de reposição
              e lote mínimo.
            </p>
          </div>
        </div>

        {!sugestoes?.length ? (
          <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Nenhuma compra sugerida. Configure as políticas dos
            produtos para iniciar o cálculo.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">Produto</th>
                  <th className="px-6 py-4">Fornecedor</th>
                  <th className="px-6 py-4">Saldo + pedidos</th>
                  <th className="px-6 py-4">Ponto de reposição</th>
                  <th className="px-6 py-4">Sugestão</th>
                  <th className="px-6 py-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {sugestoes.map((sugestao) => (
                  <tr key={sugestao.produto_id}>
                    <td className="px-6 py-4">
                      <Link
                        href={`/produtos/${sugestao.produto_id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-emerald-700 dark:text-slate-100 dark:hover:text-emerald-400"
                      >
                        {sugestao.descricao}
                      </Link>
                      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                        {sugestao.sku} · Classe{" "}
                        {sugestao.classe_abc ?? "—"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {sugestao.fornecedor_nome_fantasia ||
                        sugestao.fornecedor_razao_social}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {quantidade.format(
                        Number(sugestao.saldo_disponivel),
                      )}{" "}
                      +{" "}
                      {quantidade.format(
                        Number(sugestao.quantidade_em_pedidos),
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {quantidade.format(
                        Number(sugestao.ponto_reposicao),
                      )}{" "}
                      {sugestao.unidade_sigla}
                    </td>
                    <td className="px-6 py-4">
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        {quantidade.format(
                          Number(sugestao.quantidade_sugerida),
                        )}{" "}
                        {sugestao.unidade_sigla}
                      </strong>
                      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                        {moeda.format(
                          Number(sugestao.custo_unitario) *
                            Number(sugestao.quantidade_sugerida),
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <form action={criarPedidoSugerido}>
                        <input
                          type="hidden"
                          name="fornecedorId"
                          value={sugestao.fornecedor_id}
                        />
                        <input
                          type="hidden"
                          name="produtoId"
                          value={sugestao.produto_id}
                        />
                        <input
                          type="hidden"
                          name="quantidade"
                          value={sugestao.quantidade_sugerida}
                        />
                        <input
                          type="hidden"
                          name="custoUnitario"
                          value={sugestao.custo_unitario}
                        />
                        <button
                          type="submit"
                          className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400"
                        >
                          Criar pedido
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
          <Calculator className="text-emerald-700 dark:text-emerald-400" />
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Políticas de estoque
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Previsão, estoque de segurança, ponto de reposição e
              lote econômico.
            </p>
          </div>
        </div>
        {!produtos?.length ? (
          <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
            Nenhum produto cadastrado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">Produto</th>
                  <th className="px-6 py-4">Previsão mensal</th>
                  <th className="px-6 py-4">Segurança</th>
                  <th className="px-6 py-4">Reposição</th>
                  <th className="px-6 py-4">LEC</th>
                  <th className="px-6 py-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {produtos.map((produto) => {
                  const politica = parametrosPorProduto.get(produto.id);
                  return (
                    <tr key={produto.id}>
                      <td className="px-6 py-4">
                        <strong className="block text-sm text-slate-900 dark:text-slate-100">
                          {produto.descricao}
                        </strong>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {produto.sku} · Classe {produto.classe_abc ?? "—"}
                        </span>
                      </td>
                      {["previsao_demanda_mensal", "estoque_seguranca", "ponto_reposicao", "lote_economico"].map(
                        (campo) => (
                          <td
                            key={campo}
                            className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300"
                          >
                            {politica
                              ? quantidade.format(
                                  Number(
                                    politica[
                                      campo as keyof typeof politica
                                    ],
                                  ),
                                )
                              : "—"}
                          </td>
                        ),
                      )}
                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/compras/parametros/${produto.id}`}
                          className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400"
                        >
                          {politica ? "Revisar" : "Configurar"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 p-6 dark:border-slate-800">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Pedidos de compra
          </h2>
        </div>
        {!pedidos?.length ? (
          <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Nenhum pedido cadastrado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">Pedido</th>
                  <th className="px-6 py-4">Fornecedor</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Previsão</th>
                  <th className="px-6 py-4">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {pedidos.map((pedido) => {
                  const fornecedor = primeiraRelacao(
                    pedido.fornecedores,
                  );
                  return (
                    <tr key={pedido.id}>
                      <td className="px-6 py-4">
                        <Link
                          href={`/compras/${pedido.id}`}
                          className="font-semibold text-slate-900 hover:text-emerald-700 dark:text-slate-100 dark:hover:text-emerald-400"
                        >
                          {pedido.numero}
                        </Link>
                        <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                          {data.format(new Date(pedido.criado_em))}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                        {fornecedor?.nome_fantasia ||
                          fornecedor?.razao_social}
                      </td>
                      <td className="px-6 py-4">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {nomesStatus[pedido.status] ?? pedido.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                        {pedido.previsao_entrega
                          ? data.format(
                              new Date(
                                `${pedido.previsao_entrega}T00:00:00`,
                              ),
                            )
                          : "—"}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {moeda.format(Number(pedido.valor_total))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
