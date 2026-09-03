import Link from "next/link";
import {
  ArrowLeft,
  Barcode,
  PackagePlus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { cadastrarProduto } from "../actions";

type NovoProdutoPageProps = {
  searchParams: Promise<{
    erro?: string;
  }>;
};

export default async function NovoProdutoPage({
  searchParams,
}: NovoProdutoPageProps) {
  const parametros = await searchParams;
  const supabase = await createClient();

  const [
    { data: categorias },
    { data: unidades },
    { data: fornecedores },
  ] = await Promise.all([
    supabase
      .from("categorias")
      .select("id, nome")
      .eq("ativo", true)
      .order("nome"),

    supabase
      .from("unidades_medida")
      .select(
        "id, sigla, nome, permite_fracionamento",
      )
      .eq("ativo", true)
      .order("nome"),

    supabase
      .from("fornecedores")
      .select(
        "id, razao_social, nome_fantasia, lead_time_padrao",
      )
      .eq("ativo", true)
      .order("razao_social"),
  ]);

  const estruturaDisponivel =
    Boolean(categorias?.length) &&
    Boolean(unidades?.length);

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/produtos"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
      >
        <ArrowLeft size={18} />
        Voltar aos produtos
      </Link>

      <header className="mb-8">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Cadastro mestre
        </p>

        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
          Novo produto
        </h1>

        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Informe os dados de identificação,
          controle e fornecimento.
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
            Cadastro básico necessário
          </h2>

          <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">
            Cadastre pelo menos uma categoria e
            uma unidade antes de criar produtos.
          </p>

          <Link
            href="/cadastros"
            className="mt-5 inline-block rounded-lg bg-amber-700 px-5 py-3 text-sm font-semibold text-white hover:bg-amber-800"
          >
            Abrir cadastros
          </Link>
        </section>
      ) : (
        <form
          action={cadastrarProduto}
          className="space-y-6"
        >
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <PackagePlus size={20} />
              </span>

              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Identificação
              </h2>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="sku"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  SKU
                </label>

                <input
                  id="sku"
                  name="sku"
                  required
                  maxLength={50}
                  placeholder="PROD-001"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 uppercase text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="gtin"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  GTIN/EAN
                </label>

                <div className="relative">
                  <Barcode
                    size={18}
                    className="absolute left-3 top-3.5 text-slate-400"
                  />

                  <input
                    id="gtin"
                    name="gtin"
                    inputMode="numeric"
                    maxLength={14}
                    placeholder="7891234567895"
                    className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-4 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Opcional. O dígito verificador será validado.
                </p>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="descricao"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Descrição
                </label>

                <input
                  id="descricao"
                  name="descricao"
                  required
                  minLength={2}
                  maxLength={200}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="categoriaId"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Categoria
                </label>

                <select
                  id="categoriaId"
                  name="categoriaId"
                  required
                  defaultValue=""
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="" disabled>
                    Selecione
                  </option>

                  {categorias?.map((categoria) => (
                    <option
                      key={categoria.id}
                      value={categoria.id}
                    >
                      {categoria.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="unidadeMedidaId"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Unidade
                </label>

                <select
                  id="unidadeMedidaId"
                  name="unidadeMedidaId"
                  required
                  defaultValue=""
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="" disabled>
                    Selecione
                  </option>

                  {unidades?.map((unidade) => (
                    <option
                      key={unidade.id}
                      value={unidade.id}
                    >
                      {unidade.nome} ({unidade.sigla})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Controle de estoque
            </h2>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="custoPadrao"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Custo padrão
                </label>

                <input
                  id="custoPadrao"
                  name="custoPadrao"
                  type="number"
                  min={0}
                  step="0.01"
                  defaultValue="0.00"
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="estoqueMinimo"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Estoque mínimo
                </label>

                <input
                  id="estoqueMinimo"
                  name="estoqueMinimo"
                  type="number"
                  min={0}
                  step="0.001"
                  defaultValue="0"
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                <input
                  type="checkbox"
                  name="controlaLote"
                  className="mt-1 h-4 w-4 accent-emerald-700"
                />

                <span>
                  <strong className="block text-sm text-slate-700 dark:text-slate-300">
                    Controlar lotes
                  </strong>

                  <small className="text-xs text-slate-500 dark:text-slate-400">
                    Registra lote em entradas e saídas.
                  </small>
                </span>
              </label>

              <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                <input
                  type="checkbox"
                  name="controlaValidade"
                  className="mt-1 h-4 w-4 accent-emerald-700"
                />

                <span>
                  <strong className="block text-sm text-slate-700 dark:text-slate-300">
                    Controlar validade
                  </strong>

                  <small className="text-xs text-slate-500 dark:text-slate-400">
                    Exige que o controle por lote esteja ativo.
                  </small>
                </span>
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Fornecedor principal
            </h2>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Esta seção é opcional e pode ser preenchida posteriormente.
            </p>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label
                  htmlFor="fornecedorId"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Fornecedor
                </label>

                <select
                  id="fornecedorId"
                  name="fornecedorId"
                  defaultValue=""
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="">
                    Nenhum fornecedor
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
                  htmlFor="codigoFornecedor"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Código no fornecedor
                </label>

                <input
                  id="codigoFornecedor"
                  name="codigoFornecedor"
                  maxLength={100}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="custoAtual"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Custo atual
                </label>

                <input
                  id="custoAtual"
                  name="custoAtual"
                  type="number"
                  min={0}
                  step="0.01"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="loteMinimo"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Lote mínimo
                </label>

                <input
                  id="loteMinimo"
                  name="loteMinimo"
                  type="number"
                  min="0.001"
                  step="0.001"
                  defaultValue="1"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="leadTimeDias"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Lead time específico
                </label>

                <input
                  id="leadTimeDias"
                  name="leadTimeDias"
                  type="number"
                  min={0}
                  max={365}
                  placeholder="Usar padrão do fornecedor"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          </section>

          <div className="flex justify-end gap-3">
            <Link
              href="/produtos"
              className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancelar
            </Link>

            <button
              type="submit"
              className="rounded-lg bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800"
            >
              Cadastrar produto
            </button>
          </div>
        </form>
      )}
    </div>
  );
}