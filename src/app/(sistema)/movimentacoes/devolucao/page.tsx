import Link from "next/link";
import {
  ArrowLeft,
  RotateCcw,
  Truck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { registrarDevolucao } from "./actions";

type DevolucaoPageProps = {
  searchParams: Promise<{
    erro?: string;
  }>;
};

const formatarQuantidade = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 3,
});

const formatarData = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

function primeiraRelacao<T>(relacao: T | T[] | null) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function DevolucaoPage({
  searchParams,
}: DevolucaoPageProps) {
  const parametros = await searchParams;
  const supabase = await createClient();

  const [{ data: origens }, { data: devolucoes }] =
    await Promise.all([
      supabase
        .from("movimentos_estoque")
        .select(`
          id,
          tipo,
          quantidade,
          documento_origem,
          criado_em,
          produtos (
            sku,
            descricao,
            unidades_medida (
              sigla,
              permite_fracionamento
            )
          ),
          locais_estoque (
            nome
          ),
          fornecedores (
            razao_social,
            nome_fantasia
          ),
          lotes (
            numero_lote
          )
        `)
        .in("tipo", ["entrada", "saida"])
        .order("criado_em", { ascending: false })
        .limit(200),
      supabase
        .from("movimentos_estoque")
        .select("movimento_origem_id, tipo, quantidade")
        .in("tipo", [
          "devolucao_cliente",
          "devolucao_fornecedor",
        ]),
    ]);

  const devolvidoPorOrigem = new Map<string, number>();

  for (const devolucao of devolucoes ?? []) {
    if (!devolucao.movimento_origem_id) {
      continue;
    }

    const total =
      devolvidoPorOrigem.get(
        devolucao.movimento_origem_id,
      ) ?? 0;

    devolvidoPorOrigem.set(
      devolucao.movimento_origem_id,
      total + Number(devolucao.quantidade),
    );
  }

  const movimentos =
    origens
      ?.map((movimento) => ({
        ...movimento,
        quantidadeDisponivel:
          Number(movimento.quantidade) -
          (devolvidoPorOrigem.get(movimento.id) ?? 0),
      }))
      .filter(
        (movimento) => movimento.quantidadeDisponivel > 0,
      ) ?? [];

  const saidas = movimentos.filter(
    (movimento) => movimento.tipo === "saida",
  );
  const entradas = movimentos.filter(
    (movimento) => movimento.tipo === "entrada",
  );

  function listaMovimentos(
    itens: typeof movimentos,
    tipo: "cliente" | "fornecedor",
  ) {
    if (!itens.length) {
      return (
        <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
          Não há movimentos com quantidade disponível para
          devolução.
        </p>
      );
    }

    return (
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {itens.map((movimento) => {
          const produto = primeiraRelacao(movimento.produtos);
          const unidade = primeiraRelacao(
            produto?.unidades_medida ?? null,
          );
          const local = primeiraRelacao(
            movimento.locais_estoque,
          );
          const fornecedor = primeiraRelacao(
            movimento.fornecedores,
          );
          const lote = primeiraRelacao(movimento.lotes);

          return (
            <details key={movimento.id} className="group p-6">
              <summary className="flex cursor-pointer list-none flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <strong className="text-slate-900 dark:text-slate-100">
                    {produto?.sku} — {produto?.descricao}
                  </strong>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {formatarData.format(
                      new Date(movimento.criado_em),
                    )}{" "}
                    · {local?.nome}
                    {lote ? ` · lote ${lote.numero_lote}` : ""}
                  </p>
                  {tipo === "fornecedor" && fornecedor && (
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      {fornecedor.nome_fantasia ||
                        fornecedor.razao_social}
                    </p>
                  )}
                </div>

                <div className="text-left sm:text-right">
                  <span className="block font-semibold text-emerald-700 dark:text-emerald-400">
                    {formatarQuantidade.format(
                      movimento.quantidadeDisponivel,
                    )}{" "}
                    {unidade?.sigla} disponível
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {movimento.documento_origem ||
                      "Sem documento"}
                  </span>
                </div>
              </summary>

              <form
                action={registrarDevolucao}
                className="mt-6 grid gap-4 rounded-lg bg-slate-50 p-5 md:grid-cols-2 dark:bg-slate-950"
              >
                <input type="hidden" name="tipo" value={tipo} />
                <input
                  type="hidden"
                  name="movimentoOrigemId"
                  value={movimento.id}
                />

                <div>
                  <label
                    htmlFor={`quantidade-${movimento.id}`}
                    className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Quantidade
                  </label>
                  <input
                    id={`quantidade-${movimento.id}`}
                    name="quantidade"
                    type="number"
                    min={
                      unidade?.permite_fracionamento
                        ? "0.001"
                        : "1"
                    }
                    step={
                      unidade?.permite_fracionamento
                        ? "0.001"
                        : "1"
                    }
                    max={movimento.quantidadeDisponivel}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`documento-${movimento.id}`}
                    className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Documento da devolução
                  </label>
                  <input
                    id={`documento-${movimento.id}`}
                    name="documentoOrigem"
                    required
                    maxLength={100}
                    placeholder="Nota, venda ou protocolo"
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor={`justificativa-${movimento.id}`}
                    className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Motivo da devolução
                  </label>
                  <textarea
                    id={`justificativa-${movimento.id}`}
                    name="justificativa"
                    required
                    rows={3}
                    maxLength={500}
                    className="w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="md:col-span-2 md:text-right">
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
                  >
                    Confirmar devolução
                  </button>
                </div>
              </form>
            </details>
          );
        })}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href="/movimentacoes"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
      >
        <ArrowLeft size={18} />
        Voltar às movimentações
      </Link>

      <header className="mb-8">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Controle de estoque
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
          Registrar devolução
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Relacione a devolução ao movimento original para
          manter a rastreabilidade.
        </p>
      </header>

      {parametros.erro && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {parametros.erro}
        </div>
      )}

      <div className="space-y-6">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
            <RotateCcw className="text-emerald-700 dark:text-emerald-400" />
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Devolução de cliente
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Retorna ao estoque um item de uma saída.
              </p>
            </div>
          </div>
          {listaMovimentos(saidas, "cliente")}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
            <Truck className="text-amber-700 dark:text-amber-400" />
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Devolução ao fornecedor
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Retira do estoque um item de uma entrada.
              </p>
            </div>
          </div>
          {listaMovimentos(entradas, "fornecedor")}
        </section>
      </div>
    </div>
  );
}
