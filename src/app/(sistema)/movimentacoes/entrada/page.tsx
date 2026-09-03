import Link from "next/link";
import {
  ArrowLeft,
  PackagePlus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { registrarEntrada } from "./actions";

type EntradaPageProps = {
  searchParams: Promise<{
    erro?: string;
  }>;
};

export default async function EntradaPage({
  searchParams,
}: EntradaPageProps) {
  const parametros = await searchParams;
  const supabase = await createClient();

  const [
    { data: produtos },
    { data: locais },
    { data: fornecedores },
  ] = await Promise.all([
    supabase
      .from("produtos")
      .select(`
        id,
        sku,
        descricao,
        controla_lote,
        controla_validade,
        unidades_medida (
          sigla,
          permite_fracionamento
        )
      `)
      .eq("ativo", true)
      .order("descricao"),

    supabase
      .from("locais_estoque")
      .select("id, nome")
      .eq("ativo", true)
      .order("nome"),

    supabase
      .from("fornecedores")
      .select(
        "id, razao_social, nome_fantasia",
      )
      .eq("ativo", true)
      .order("razao_social"),
  ]);

  const estruturaDisponivel =
    Boolean(produtos?.length) &&
    Boolean(locais?.length) &&
    Boolean(fornecedores?.length);

  return (
    <div className="mx-auto max-w-5xl">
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
          Registrar entrada
        </h1>

        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Registre o recebimento e atualize o
          saldo e o custo médio do produto.
        </p>
      </header>

      {parametros.erro && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {parametros.erro}
        </div>
      )}

      {!estruturaDisponivel ? (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950">
          <h2 className="font-semibold text-amber-900 dark:text-amber-200">
            Cadastros necessários
          </h2>

          <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">
            Para registrar uma entrada é necessário
            possuir produto, fornecedor e local de
            estoque ativos.
          </p>
        </section>
      ) : (
        <form
          action={registrarEntrada}
          className="space-y-6"
        >
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <PackagePlus size={20} />
              </span>

              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Recebimento
              </h2>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label
                  htmlFor="produtoId"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Produto
                </label>

                <select
                  id="produtoId"
                  name="produtoId"
                  required
                  defaultValue=""
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="" disabled>
                    Selecione o produto
                  </option>

                  {produtos?.map((produto) => (
                    <option
                      key={produto.id}
                      value={produto.id}
                    >
                      {produto.sku} —{" "}
                      {produto.descricao}
                      {produto.controla_validade
                        ? " — lote e validade"
                        : produto.controla_lote
                          ? " — lote"
                          : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="localId"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Local de estoque
                </label>

                <select
                  id="localId"
                  name="localId"
                  required
                  defaultValue={
                    locais?.length === 1
                      ? locais[0].id
                      : ""
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {locais?.length !== 1 && (
                    <option value="" disabled>
                      Selecione o local
                    </option>
                  )}

                  {locais?.map((local) => (
                    <option
                      key={local.id}
                      value={local.id}
                    >
                      {local.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="fornecedorId"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Fornecedor
                </label>

                <select
                  id="fornecedorId"
                  name="fornecedorId"
                  required
                  defaultValue=""
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="" disabled>
                    Selecione o fornecedor
                  </option>

                  {fornecedores?.map(
                    (fornecedor) => (
                      <option
                        key={fornecedor.id}
                        value={fornecedor.id}
                      >
                        {fornecedor.nome_fantasia ||
                          fornecedor.razao_social}
                      </option>
                    ),
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="quantidade"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Quantidade recebida
                </label>

                <input
                  id="quantidade"
                  name="quantidade"
                  type="number"
                  min="0.001"
                  step="0.001"
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="custoUnitario"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Custo unitário
                </label>

                <input
                  id="custoUnitario"
                  name="custoUnitario"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="documentoOrigem"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Documento de origem
                </label>

                <input
                  id="documentoOrigem"
                  name="documentoOrigem"
                  required
                  maxLength={100}
                  placeholder="NF-e 12345"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="numeroLote"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Número do lote
                </label>

                <input
                  id="numeroLote"
                  name="numeroLote"
                  maxLength={100}
                  placeholder="Obrigatório quando aplicável"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 uppercase text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="validade"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Validade do lote
                </label>

                <input
                  id="validade"
                  name="validade"
                  type="date"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="justificativa"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Justificativa
                </label>

                <textarea
                  id="justificativa"
                  name="justificativa"
                  required
                  rows={4}
                  maxLength={500}
                  placeholder="Exemplo: recebimento referente à compra mensal."
                  className="w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          </section>

          <div className="flex justify-end gap-3">
            <Link
              href="/movimentacoes"
              className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancelar
            </Link>

            <button
              type="submit"
              className="rounded-lg bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800"
            >
              Confirmar entrada
            </button>
          </div>
        </form>
      )}
    </div>
  );
}