import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  History,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";

type MovimentacoesPageProps = {
  searchParams: Promise<{
    sucesso?: string;
    erro?: string;
  }>;
};

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const quantidade = new Intl.NumberFormat(
  "pt-BR",
  {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  },
);

const dataHora = new Intl.DateTimeFormat(
  "pt-BR",
  {
    dateStyle: "short",
    timeStyle: "short",
  },
);

const nomesMovimentos: Record<string, string> = {
  saldo_inicial: "Saldo inicial",
  entrada: "Entrada",
  saida: "Saída",
  devolucao_cliente: "Devolução de cliente",
  devolucao_fornecedor:
    "Devolução ao fornecedor",
  ajuste_entrada: "Ajuste de entrada",
  ajuste_saida: "Ajuste de saída",
};

const coresMovimentos: Record<string, string> = {
  saldo_inicial:
    "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  entrada:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  devolucao_cliente:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  saida:
    "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  devolucao_fornecedor:
    "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  ajuste_entrada:
    "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  ajuste_saida:
    "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
};

function primeiraRelacao<T>(
  relacao: T | T[] | null,
) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function MovimentacoesPage({
  searchParams,
}: MovimentacoesPageProps) {
  const parametros = await searchParams;
  const supabase = await createClient();

  const { data: movimentos } = await supabase
    .from("movimentos_estoque")
    .select(`
      id,
      tipo,
      quantidade,
      saldo_anterior,
      saldo_posterior,
      custo_unitario,
      documento_origem,
      criado_em,
      produtos (
        sku,
        descricao
      ),
      locais_estoque (
        nome
      ),
      fornecedores (
        razao_social,
        nome_fantasia
      ),
      lotes (
        numero_lote,
        validade
      )
    `)
    .order("criado_em", {
      ascending: false,
    })
    .limit(100);

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
            Controle de estoque
          </p>

          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
            Movimentações
          </h1>

          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Consulte entradas, saídas e ajustes
            realizados.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/movimentacoes/entrada"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
          >
            <ArrowDownToLine size={19} />
            Registrar entrada
          </Link>

          <Link
            href="/movimentacoes/saida"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-700 px-5 py-3 font-semibold text-white hover:bg-red-800"
          >
            <ArrowUpFromLine size={19} />
            Registrar saída
          </Link>

          <Link
            href="/movimentacoes/devolucao"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw size={19} />
            Devolução
          </Link>

          <Link
            href="/movimentacoes/ajuste"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-300 px-5 py-3 font-semibold text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950"
          >
            <SlidersHorizontal size={19} />
            Ajuste
          </Link>
        </div>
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

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 p-6 dark:border-slate-800">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Histórico
          </h2>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Últimas {movimentos?.length ?? 0}{" "}
            movimentações
          </p>
        </div>

        {!movimentos?.length ? (
          <div className="p-12 text-center">
            <History
              size={38}
              className="mx-auto text-slate-400"
            />

            <p className="mt-4 font-medium text-slate-700 dark:text-slate-300">
              Nenhuma movimentação registrada
            </p>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Registre uma entrada para iniciar o
              controle do estoque.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">
                    Data
                  </th>
                  <th className="px-6 py-4">
                    Produto
                  </th>
                  <th className="px-6 py-4">
                    Movimento
                  </th>
                  <th className="px-6 py-4">
                    Quantidade
                  </th>
                  <th className="px-6 py-4">
                    Saldo
                  </th>
                  <th className="px-6 py-4">
                    Custo
                  </th>
                  <th className="px-6 py-4">
                    Documento
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {movimentos.map((movimento) => (
                  <tr key={movimento.id}>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {dataHora.format(
                        new Date(
                          movimento.criado_em,
                        ),
                      )}
                    </td>

                    <td className="px-6 py-4">
                      <strong className="block text-sm text-slate-900 dark:text-slate-100">
                        {primeiraRelacao(
                          movimento.produtos,
                        )?.descricao}
                      </strong>

                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {primeiraRelacao(
                          movimento.produtos,
                        )?.sku}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          coresMovimentos[
                            movimento.tipo
                          ] ?? coresMovimentos.saldo_inicial
                        }`}
                      >
                        {nomesMovimentos[
                          movimento.tipo
                        ] ?? movimento.tipo}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {quantidade.format(
                        Number(
                          movimento.quantidade,
                        ),
                      )}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {quantidade.format(
                        Number(
                          movimento.saldo_anterior,
                        ),
                      )}{" "}
                      →{" "}
                      {quantidade.format(
                        Number(
                          movimento.saldo_posterior,
                        ),
                      )}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {moeda.format(
                        Number(
                          movimento.custo_unitario ??
                            0,
                        ),
                      )}
                    </td>

                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {movimento.documento_origem ||
                        "—"}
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
