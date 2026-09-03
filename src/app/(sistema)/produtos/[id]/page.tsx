import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Boxes,
  CalendarClock,
  History,
  Truck,
  Pencil,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";

type ProdutoDetalhesPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    sucesso?: string;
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
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

const nomesMovimentos: Record<string, string> = {
  saldo_inicial: "Saldo inicial",
  entrada: "Entrada",
  saida: "Saída",
  devolucao_cliente: "Devolução de cliente",
  devolucao_fornecedor: "Devolução ao fornecedor",
  ajuste_entrada: "Ajuste de entrada",
  ajuste_saida: "Ajuste de saída",
};

function primeiraRelacao<T>(relacao: T | T[] | null) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

function diasAte(validade: string) {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const vencimento = new Date(`${validade}T00:00:00`);

  return Math.ceil(
    (vencimento.getTime() - hoje.getTime()) /
      (1000 * 60 * 60 * 24),
  );
}

export default async function ProdutoDetalhesPage({
  params,
  searchParams,
}: ProdutoDetalhesPageProps) {
  const { id } = await params;
  const parametros = await searchParams;
  const supabase = await createClient();

  const [
    { data: produto },
    { data: saldos },
    { data: lotes },
    { data: movimentos },
    { data: fornecedores },
  ] = await Promise.all([
    supabase
      .from("produtos")
      .select(`
        id,
        sku,
        gtin,
        descricao,
        custo_padrao,
        custo_medio,
        estoque_minimo,
        controla_lote,
        controla_validade,
        classe_abc,
        ativo,
        categorias (nome),
        unidades_medida (sigla)
      `)
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("saldos_estoque")
      .select(`
        quantidade_atual,
        quantidade_reservada,
        locais_estoque (nome)
      `)
      .eq("produto_id", id)
      .order("quantidade_atual", { ascending: false }),
    supabase
      .from("lotes")
      .select(`
        id,
        numero_lote,
        validade,
        quantidade_disponivel,
        locais_estoque (nome)
      `)
      .eq("produto_id", id)
      .order("validade", {
        ascending: true,
        nullsFirst: false,
      }),
    supabase
      .from("movimentos_estoque")
      .select(`
        id,
        tipo,
        quantidade,
        saldo_anterior,
        saldo_posterior,
        documento_origem,
        justificativa,
        criado_em,
        locais_estoque (nome),
        usuarios (nome),
        lotes (numero_lote)
      `)
      .eq("produto_id", id)
      .order("criado_em", { ascending: false })
      .limit(50),
    supabase
      .from("produtos_fornecedores")
      .select(`
        custo_atual,
        lote_minimo,
        lead_time_dias,
        fornecedor_padrao,
        codigo_fornecedor,
        fornecedores (
          razao_social,
          nome_fantasia
        )
      `)
      .eq("produto_id", id)
      .order("fornecedor_padrao", { ascending: false }),
  ]);

  if (!produto) {
    notFound();
  }

  const unidade = primeiraRelacao(produto.unidades_medida);
  const categoria = primeiraRelacao(produto.categorias);
  const saldoTotal =
    saldos?.reduce(
      (total, saldo) => total + Number(saldo.quantidade_atual),
      0,
    ) ?? 0;
  const custoMedio = Number(produto.custo_medio ?? 0);
  const capitalEmEstoque = saldoTotal * custoMedio;
  const abaixoDoMinimo = saldoTotal < Number(produto.estoque_minimo);
  const lotesComAlerta =
    lotes?.filter(
      (lote) =>
        lote.validade &&
        Number(lote.quantidade_disponivel) > 0 &&
        diasAte(lote.validade) <= 30,
    ) ?? [];

  return (
    <div className="mx-auto max-w-7xl">
      <Link
        href="/produtos"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
      >
        <ArrowLeft size={18} />
        Voltar aos produtos
      </Link>

      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              {produto.sku}
            </span>
            {produto.classe_abc && (
              <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                Classe {produto.classe_abc}
              </span>
            )}
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                produto.ativo
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                  : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {produto.ativo ? "Ativo" : "Inativo"}
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
            {produto.descricao}
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            {categoria?.nome} · {unidade?.sigla}
            {produto.gtin ? ` · GTIN ${produto.gtin}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href={`/produtos/${id}/editar`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Pencil size={18} />
            Editar
          </Link>
          <Link
            href="/movimentacoes/entrada"
            className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
          >
            Registrar entrada
          </Link>
          <Link
            href="/movimentacoes/saida"
            className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Registrar saída
          </Link>
        </div>
      </header>

      {parametros.sucesso && (
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
          {parametros.sucesso}
        </div>
      )}

      {(abaixoDoMinimo || lotesComAlerta.length > 0) && (
        <section className="mb-6 grid gap-4 md:grid-cols-2">
          {abaixoDoMinimo && (
            <div className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              <AlertTriangle className="shrink-0" />
              <div>
                <strong>Estoque abaixo do mínimo</strong>
                <p className="mt-1 text-sm">
                  Saldo de {quantidade.format(saldoTotal)}{" "}
                  {unidade?.sigla} para mínimo de{" "}
                  {quantidade.format(
                    Number(produto.estoque_minimo),
                  )}{" "}
                  {unidade?.sigla}.
                </p>
              </div>
            </div>
          )}

          {lotesComAlerta.length > 0 && (
            <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
              <CalendarClock className="shrink-0" />
              <div>
                <strong>Lotes próximos do vencimento</strong>
                <p className="mt-1 text-sm">
                  {lotesComAlerta.length} lote(s) vencido(s) ou
                  com validade nos próximos 30 dias.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Saldo total", `${quantidade.format(saldoTotal)} ${unidade?.sigla ?? ""}`],
          ["Custo médio", moeda.format(custoMedio)],
          ["Capital em estoque", moeda.format(capitalEmEstoque)],
          ["Estoque mínimo", `${quantidade.format(Number(produto.estoque_minimo))} ${unidade?.sigla ?? ""}`],
        ].map(([titulo, valor]) => (
          <div
            key={titulo}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <span className="text-sm text-slate-500 dark:text-slate-400">
              {titulo}
            </span>
            <strong className="mt-2 block text-xl text-slate-900 dark:text-slate-100">
              {valor}
            </strong>
          </div>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
            <Boxes className="text-emerald-700 dark:text-emerald-400" />
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Saldo por local
            </h2>
          </div>
          {!saldos?.length ? (
            <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
              Produto sem saldo registrado.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {saldos.map((saldo, indice) => (
                <div
                  key={indice}
                  className="flex items-center justify-between p-5"
                >
                  <span className="text-sm text-slate-600 dark:text-slate-300">
                    {primeiraRelacao(saldo.locais_estoque)?.nome}
                  </span>
                  <strong className="text-slate-900 dark:text-slate-100">
                    {quantidade.format(Number(saldo.quantidade_atual))}{" "}
                    {unidade?.sigla}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
            <Truck className="text-emerald-700 dark:text-emerald-400" />
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Fornecedores vinculados
            </h2>
          </div>
          {!fornecedores?.length ? (
            <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
              Nenhum fornecedor vinculado.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {fornecedores.map((vinculo, indice) => {
                const fornecedor = primeiraRelacao(
                  vinculo.fornecedores,
                );

                return (
                  <div key={indice} className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <strong className="text-sm text-slate-900 dark:text-slate-100">
                        {fornecedor?.nome_fantasia ||
                          fornecedor?.razao_social}
                      </strong>
                      {vinculo.fornecedor_padrao && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Padrão
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Custo {moeda.format(Number(vinculo.custo_atual ?? 0))}
                      {" · "}lote mínimo{" "}
                      {quantidade.format(Number(vinculo.lote_minimo))}
                      {" · "}prazo {vinculo.lead_time_dias ?? 0} dia(s)
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {produto.controla_lote && (
        <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
            <CalendarClock className="text-emerald-700 dark:text-emerald-400" />
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Lotes e validade
            </h2>
          </div>
          {!lotes?.length ? (
            <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
              Nenhum lote registrado.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-6 py-4">Lote</th>
                    <th className="px-6 py-4">Local</th>
                    <th className="px-6 py-4">Validade</th>
                    <th className="px-6 py-4">Disponível</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {lotes.map((lote) => {
                    const dias = lote.validade
                      ? diasAte(lote.validade)
                      : null;
                    return (
                      <tr key={lote.id}>
                        <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {lote.numero_lote}
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                          {primeiraRelacao(lote.locais_estoque)?.nome}
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                          {lote.validade
                            ? data.format(
                                new Date(`${lote.validade}T00:00:00`),
                              )
                            : "—"}
                          {dias !== null && dias < 0
                            ? " · vencido"
                            : dias !== null && dias <= 30
                              ? ` · ${dias} dia(s)`
                              : ""}
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {quantidade.format(
                            Number(lote.quantidade_disponivel),
                          )}{" "}
                          {unidade?.sigla}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
          <History className="text-emerald-700 dark:text-emerald-400" />
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Histórico do item
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Últimos 50 movimentos registrados.
            </p>
          </div>
        </div>
        {!movimentos?.length ? (
          <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
            Nenhuma movimentação registrada.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">Data</th>
                  <th className="px-6 py-4">Movimento</th>
                  <th className="px-6 py-4">Local</th>
                  <th className="px-6 py-4">Quantidade</th>
                  <th className="px-6 py-4">Saldo</th>
                  <th className="px-6 py-4">Responsável</th>
                  <th className="px-6 py-4">Documento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {movimentos.map((movimento) => (
                  <tr key={movimento.id}>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {dataHora.format(new Date(movimento.criado_em))}
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {nomesMovimentos[movimento.tipo] ?? movimento.tipo}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {primeiraRelacao(movimento.locais_estoque)?.nome}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {quantidade.format(Number(movimento.quantidade))}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {quantidade.format(Number(movimento.saldo_anterior))}
                      {" → "}
                      {quantidade.format(Number(movimento.saldo_posterior))}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {primeiraRelacao(movimento.usuarios)?.nome}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {movimento.documento_origem || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
