import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calculator } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { salvarParametrosEstoque } from "../../actions";

type ParametrosPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string }>;
};

function primeiraRelacao<T>(relacao: T | T[] | null) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function ParametrosPage({
  params,
  searchParams,
}: ParametrosPageProps) {
  const { id } = await params;
  const parametrosUrl = await searchParams;
  const supabase = await createClient();

  const [{ data: produto }, { data: politica }] =
    await Promise.all([
      supabase
        .from("produtos")
        .select(`
          id,
          sku,
          descricao,
          custo_medio,
          unidades_medida (sigla),
          produtos_fornecedores (
            custo_atual,
            lead_time_dias,
            fornecedor_padrao,
            fornecedores (
              razao_social,
              nome_fantasia,
              lead_time_padrao
            )
          )
        `)
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("parametros_estoque")
        .select("*")
        .eq("produto_id", id)
        .maybeSingle(),
    ]);

  if (!produto) {
    notFound();
  }

  const unidade = primeiraRelacao(produto.unidades_medida);
  const vinculoPadrao = produto.produtos_fornecedores?.find(
    (vinculo) => vinculo.fornecedor_padrao,
  );
  const fornecedor = primeiraRelacao(
    vinculoPadrao?.fornecedores ?? null,
  );
  const leadTime =
    vinculoPadrao?.lead_time_dias ??
    fornecedor?.lead_time_padrao ??
    0;

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        href="/compras"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
      >
        <ArrowLeft size={18} />
        Voltar às compras
      </Link>

      <header className="mb-8">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Calculator size={20} />
          </span>
          <div>
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              {produto.sku}
            </p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-100">
              Política de estoque
            </h1>
          </div>
        </div>
        <p className="mt-4 text-slate-600 dark:text-slate-300">
          {produto.descricao} · custo atual R${" "}
          {Number(
            vinculoPadrao?.custo_atual ?? produto.custo_medio,
          ).toFixed(2)}{" "}
          · lead time {leadTime} dia(s)
        </p>
      </header>

      {parametrosUrl.erro && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {parametrosUrl.erro}
        </div>
      )}

      <form action={salvarParametrosEstoque} className="space-y-6">
        <input type="hidden" name="produtoId" value={produto.id} />

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Parâmetros de cálculo
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="metodo"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Método de previsão
              </label>
              <select
                id="metodo"
                name="metodo"
                defaultValue={politica?.metodo_previsao ?? "media_movel"}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="media_movel">Média móvel</option>
                <option value="suavizacao_exponencial">
                  Suavização exponencial simples
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="mesesMedia"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Meses considerados
              </label>
              <input
                id="mesesMedia"
                name="mesesMedia"
                type="number"
                min={2}
                max={12}
                required
                defaultValue={politica?.meses_media ?? 3}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="alfa"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Alfa da suavização
              </label>
              <input
                id="alfa"
                name="alfa"
                type="number"
                min="0.01"
                max="1"
                step="0.01"
                required
                defaultValue={politica?.alfa ?? 0.3}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Usado apenas na suavização exponencial.
              </p>
            </div>

            <div>
              <label
                htmlFor="fatorServico"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Fator de serviço
              </label>
              <input
                id="fatorServico"
                name="fatorServico"
                type="number"
                min="0"
                max="5"
                step="0.01"
                required
                defaultValue={politica?.fator_servico ?? 1.65}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                1,65 representa aproximadamente 95% de serviço.
              </p>
            </div>

            <div>
              <label
                htmlFor="demandaAnual"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Demanda anual estimada ({unidade?.sigla})
              </label>
              <input
                id="demandaAnual"
                name="demandaAnual"
                type="number"
                min="0.001"
                step="0.001"
                required
                defaultValue={politica?.demanda_anual ?? ""}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="custoPedido"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Custo por pedido (R$)
              </label>
              <input
                id="custoPedido"
                name="custoPedido"
                type="number"
                min="0"
                step="0.01"
                required
                defaultValue={politica?.custo_pedido ?? 0}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="taxaManutencao"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Taxa anual de manutenção (%)
              </label>
              <input
                id="taxaManutencao"
                name="taxaManutencao"
                type="number"
                min="0.01"
                max="100"
                step="0.01"
                required
                defaultValue={
                  politica
                    ? Number(politica.taxa_manutencao_anual) * 100
                    : 20
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        </section>

        {politica && (
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Previsão mensal", politica.previsao_demanda_mensal],
              ["Estoque de segurança", politica.estoque_seguranca],
              ["Ponto de reposição", politica.ponto_reposicao],
              ["Lote econômico", politica.lote_economico],
            ].map(([titulo, valor]) => (
              <article
                key={titulo}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {titulo}
                </p>
                <strong className="mt-2 block text-xl text-slate-900 dark:text-slate-100">
                  {Number(valor).toLocaleString("pt-BR", {
                    maximumFractionDigits: 3,
                  })}{" "}
                  {unidade?.sigla}
                </strong>
              </article>
            ))}
          </section>
        )}

        <div className="flex justify-end gap-3">
          <Link
            href="/compras"
            className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            className="rounded-lg bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800"
          >
            Calcular e salvar
          </button>
        </div>
      </form>
    </div>
  );
}
