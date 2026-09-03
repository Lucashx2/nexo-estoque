import Link from "next/link";
import {
  Package,
  Plus,
  Search,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";

type ProdutosPageProps = {
  searchParams: Promise<{
    busca?: string;
    sucesso?: string;
    erro?: string;
  }>;
};

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function primeiraRelacao<T>(
  relacao: T | T[] | null,
) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function ProdutosPage({
  searchParams,
}: ProdutosPageProps) {
  const parametros = await searchParams;
  const busca = String(
    parametros.busca ?? "",
  ).trim();

  const supabase = await createClient();

  let consulta = supabase
    .from("produtos")
    .select(`
      id,
      sku,
      gtin,
      descricao,
      custo_padrao,
      estoque_minimo,
      controla_lote,
      controla_validade,
      ativo,
      categorias (
        nome
      ),
      unidades_medida (
        sigla
      )
    `)
    .order("descricao");

  if (busca) {
    const texto = busca.replace(
      /[,%_()]/g,
      " ",
    );

    consulta = consulta.or(
      [
        `sku.ilike.%${texto}%`,
        `descricao.ilike.%${texto}%`,
        `gtin.ilike.%${texto}%`,
      ].join(","),
    );
  }

  const { data: produtos } = await consulta;

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
            Cadastro mestre
          </p>

          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
            Produtos
          </h1>

          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Consulte e gerencie os itens do estoque.
          </p>
        </div>

        <Link
          href="/produtos/novo"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
        >
          <Plus size={19} />
          Novo produto
        </Link>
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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Produtos cadastrados
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {produtos?.length ?? 0} resultado(s)
              </p>
            </div>

            <form method="get" className="flex gap-2">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-3 text-slate-400"
                />

                <input
                  name="busca"
                  defaultValue={busca}
                  placeholder="SKU, descrição ou GTIN"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:w-72"
                />
              </div>

              <button
                type="submit"
                className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600"
              >
                Buscar
              </button>

              {busca && (
                <Link
                  href="/produtos"
                  aria-label="Limpar busca"
                  className="rounded-lg border border-slate-300 p-2.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <X size={18} />
                </Link>
              )}
            </form>
          </div>
        </div>

        {!produtos?.length ? (
          <div className="p-12 text-center">
            <Package
              size={36}
              className="mx-auto text-slate-400"
            />

            <p className="mt-4 font-medium text-slate-700 dark:text-slate-300">
              Nenhum produto encontrado
            </p>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Cadastre o primeiro item do estoque.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">
                    Produto
                  </th>
                  <th className="px-6 py-4">
                    Categoria
                  </th>
                  <th className="px-6 py-4">
                    Custo
                  </th>
                  <th className="px-6 py-4">
                    Estoque mínimo
                  </th>
                  <th className="px-6 py-4">
                    Controle
                  </th>
                  <th className="px-6 py-4">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {produtos.map((produto) => (
                  <tr key={produto.id}>
                    <td className="px-6 py-4">
                      <Link
                        href={`/produtos/${produto.id}`}
                        className="block text-sm font-semibold text-slate-900 hover:text-emerald-700 dark:text-slate-100 dark:hover:text-emerald-400"
                      >
                        {produto.descricao}
                      </Link>

                      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                        SKU: {produto.sku}
                        {produto.gtin
                          ? ` • GTIN: ${produto.gtin}`
                          : ""}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {primeiraRelacao(
                        produto.categorias,
                      )?.nome}
                    </td>

                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {moeda.format(
                        Number(produto.custo_padrao),
                      )}
                    </td>

                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {produto.estoque_minimo}{" "}
                      {primeiraRelacao(
                        produto.unidades_medida,
                      )?.sigla}
                    </td>

                    <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
                      {produto.controla_validade
                        ? "Lote e validade"
                        : produto.controla_lote
                          ? "Lote"
                          : "Simples"}
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          produto.ativo
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {produto.ativo
                          ? "Ativo"
                          : "Inativo"}
                      </span>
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
