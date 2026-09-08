import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  finalizarContagem,
  reconciliarItem,
  registrarContagem,
} from "../actions";

type InventarioDetalhePageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    sucesso?: string;
    erro?: string;
  }>;
};

const quantidade = new Intl.NumberFormat(
  "pt-BR",
  {
    maximumFractionDigits: 3,
  },
);

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const data = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
});

const nomesStatus: Record<string, string> = {
  em_contagem: "Em contagem",
  aguardando_reconciliacao:
    "Aguardando reconciliação",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

function primeiraRelacao<T>(
  relacao: T | T[] | null | undefined,
) {
  if (!relacao) {
    return null;
  }

  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function InventarioDetalhePage({
  params,
  searchParams,
}: InventarioDetalhePageProps) {
  const { id } = await params;
  const parametros = await searchParams;
  const supabase = await createClient();

  const [
    { data: inventario },
    { data: itens },
  ] = await Promise.all([
    supabase
      .from("inventarios")
      .select(`
        id,
        titulo,
        tipo,
        status,
        agendada_para,
        observacao,
        iniciado_em,
        contagem_finalizada_em,
        concluido_em,
        locais_estoque (
          nome
        )
      `)
      .eq("id", id)
      .single(),

    supabase
      .from("inventario_itens")
      .select(`
        id,
        lote_id,
        classe_abc_snapshot,
        saldo_sistema,
        quantidade_contada,
        divergencia,
        percentual_divergencia,
        valor_divergencia,
        status,
        exige_aprovacao,
        causa_divergencia,
        observacao_reconciliacao,
        produtos (
          sku,
          descricao,
          controla_lote,
          unidades_medida (
            sigla,
            permite_fracionamento
          )
        ),
        lotes (
          numero_lote,
          validade
        )
      `)
      .eq("inventario_id", id)
      .order("classe_abc_snapshot", {
        ascending: true,
        nullsFirst: false,
      }),
  ]);

  if (!inventario) {
    notFound();
  }

  const listaItens = itens ?? [];
  const itensContados = listaItens.filter(
    (item) => item.quantidade_contada !== null,
  ).length;

  const divergencias = listaItens.filter(
    (item) => Number(item.divergencia ?? 0) !== 0,
  ).length;

  const todosContados =
    listaItens.length > 0 &&
    itensContados === listaItens.length;

  const finalizar = finalizarContagem.bind(
    null,
    inventario.id,
  );

  return (
    <div className="mx-auto max-w-7xl">
      <Link
        href="/inventario"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
      >
        <ArrowLeft size={18} />
        Voltar ao inventário
      </Link>

      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
            {primeiraRelacao(
              inventario.locais_estoque,
            )?.nome}
          </p>

          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
            {inventario.titulo}
          </h1>

          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Iniciado em{" "}
            {data.format(
              new Date(inventario.iniciado_em),
            )}
            {inventario.agendada_para
              ? ` • Programado para ${data.format(
                  new Date(
                    `${inventario.agendada_para}T00:00:00`,
                  ),
                )}`
              : ""}
          </p>
        </div>

        <span className="w-fit rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
          {nomesStatus[inventario.status] ??
            inventario.status}
        </span>
      </header>

      {parametros.sucesso && (
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
          {parametros.sucesso}
        </div>
      )}

      {parametros.erro && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {parametros.erro}
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            Itens
          </span>
          <strong className="mt-2 block text-2xl text-slate-900 dark:text-slate-100">
            {listaItens.length}
          </strong>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            Contados
          </span>
          <strong className="mt-2 block text-2xl text-slate-900 dark:text-slate-100">
            {itensContados}/{listaItens.length}
          </strong>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            Divergências
          </span>
          <strong className="mt-2 block text-2xl text-slate-900 dark:text-slate-100">
            {divergencias}
          </strong>
        </div>
      </div>

      {inventario.status === "em_contagem" && (
        <section className="mb-6 rounded-xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-900 dark:bg-blue-950">
          <p className="text-sm text-blue-800 dark:text-blue-300">
            Os produtos desta lista ficam bloqueados
            para movimentação até o encerramento do
            inventário.
          </p>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-6 py-4">
                  Produto
                </th>
                <th className="px-6 py-4">
                  Lote
                </th>
                <th className="px-6 py-4">
                  Saldo do sistema
                </th>
                <th className="px-6 py-4">
                  Contagem física
                </th>
                <th className="px-6 py-4">
                  Divergência
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {listaItens.map((item) => {
                const produto = primeiraRelacao(
                  item.produtos,
                );

                const unidade = primeiraRelacao(
                  produto?.unidades_medida,
                );

                const lote = primeiraRelacao(
                  item.lotes,
                );

                const divergencia = Number(
                  item.divergencia ?? 0,
                );

                const salvarContagem =
                  registrarContagem.bind(
                    null,
                    item.id,
                    inventario.id,
                  );

                const reconciliar =
                  reconciliarItem.bind(
                    null,
                    item.id,
                    inventario.id,
                  );

                return (
                  <tr key={item.id}>
                    <td className="px-6 py-5 align-top">
                      <strong className="block text-sm text-slate-900 dark:text-slate-100">
                        {produto?.descricao}
                      </strong>

                      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                        SKU {produto?.sku}
                        {item.classe_abc_snapshot
                          ? ` • Classe ${item.classe_abc_snapshot}`
                          : ""}
                      </span>
                    </td>

                    <td className="px-6 py-5 align-top text-sm text-slate-600 dark:text-slate-300">
                      {lote ? (
                        <>
                          <span className="block">
                            {lote.numero_lote}
                          </span>
                          <small className="text-slate-500 dark:text-slate-400">
                            {lote.validade
                              ? `Validade ${data.format(
                                  new Date(
                                    `${lote.validade}T00:00:00`,
                                  ),
                                )}`
                              : "Sem validade"}
                          </small>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>

                    <td className="px-6 py-5 align-top text-sm text-slate-600 dark:text-slate-300">
                      {quantidade.format(
                        Number(item.saldo_sistema),
                      )}{" "}
                      {unidade?.sigla}
                    </td>

                    <td className="min-w-56 px-6 py-5 align-top">
                      {inventario.status ===
                      "em_contagem" ? (
                        <form
                          action={salvarContagem}
                          className="flex gap-2"
                        >
                          <input
                            name="quantidadeContada"
                            type="number"
                            min="0"
                            step={
                              unidade?.permite_fracionamento
                                ? "0.001"
                                : "1"
                            }
                            required
                            defaultValue={
                              item.quantidade_contada ??
                              ""
                            }
                            className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />

                          <button
                            type="submit"
                            className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-900 dark:bg-slate-700"
                          >
                            Salvar
                          </button>
                        </form>
                      ) : (
                        <span className="text-sm text-slate-700 dark:text-slate-200">
                          {quantidade.format(
                            Number(
                              item.quantidade_contada ??
                                0,
                            ),
                          )}{" "}
                          {unidade?.sigla}
                        </span>
                      )}
                    </td>

                    <td className="min-w-80 px-6 py-5 align-top">
                      {item.quantidade_contada ===
                      null ? (
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          Pendente
                        </span>
                      ) : divergencia === 0 ? (
                        <span className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 size={17} />
                          Sem divergência
                        </span>
                      ) : (
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-red-700 dark:text-red-400">
                              {divergencia > 0 ? "+" : ""}
                              {quantidade.format(
                                divergencia,
                              )}{" "}
                              {unidade?.sigla}
                            </span>

                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {Number(
                                item.percentual_divergencia ??
                                  0,
                              ).toFixed(2)}%
                              {" • "}
                              {moeda.format(
                                Number(
                                  item.valor_divergencia ??
                                    0,
                                ),
                              )}
                            </span>
                          </div>

                          {item.exige_aprovacao && (
                            <p className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                              <AlertTriangle size={15} />
                              Exige confirmação adicional
                            </p>
                          )}

                          {inventario.status ===
                            "aguardando_reconciliacao" &&
                          item.status !==
                            "reconciliado" ? (
                            <form
                              action={reconciliar}
                              className="mt-4 space-y-3"
                            >
                              <select
                                name="causa"
                                required
                                defaultValue=""
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                              >
                                <option value="">
                                  Selecione a causa
                                </option>
                                <option value="erro_lancamento">
                                  Erro de lançamento
                                </option>
                                <option value="perda">
                                  Perda
                                </option>
                                <option value="furto">
                                  Furto
                                </option>
                                <option value="avaria">
                                  Avaria
                                </option>
                                <option value="validade">
                                  Vencimento
                                </option>
                                <option value="falha_cadastro">
                                  Falha de cadastro
                                </option>
                                <option value="outro">
                                  Outro
                                </option>
                              </select>

                              {produto?.controla_lote &&
                                !lote &&
                                divergencia > 0 && (
                                  <div className="grid gap-3 sm:grid-cols-2">
                                    <input
                                      name="numeroLote"
                                      required
                                      placeholder="Lote encontrado"
                                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                                    />
                                    <input
                                      name="validade"
                                      type="date"
                                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                                    />
                                  </div>
                                )}

                              <textarea
                                name="observacao"
                                required
                                rows={2}
                                placeholder="Explique a causa e a decisão"
                                className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                              />

                              <button
                                type="submit"
                                className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
                              >
                                Confirmar e ajustar
                              </button>
                            </form>
                          ) : item.status ===
                            "reconciliado" ? (
                            <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
                              Reconciliado: {item.causa_divergencia}
                            </p>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {inventario.status === "em_contagem" && (
        <form
          action={finalizar}
          className="mt-6 flex justify-end"
        >
          <button
            type="submit"
            disabled={!todosContados}
            className="rounded-lg bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Finalizar contagem
          </button>
        </form>
      )}

      {inventario.status === "concluido" && (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
          Inventário concluído e saldos reconciliados.
        </div>
      )}
    </div>
  );
}
