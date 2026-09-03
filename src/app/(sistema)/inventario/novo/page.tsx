import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { criarInventario } from "../actions";

type NovoInventarioPageProps = {
  searchParams: Promise<{
    erro?: string;
  }>;
};

const quantidade = new Intl.NumberFormat(
  "pt-BR",
  {
    maximumFractionDigits: 3,
  },
);

export default async function NovoInventarioPage({
  searchParams,
}: NovoInventarioPageProps) {
  const parametros = await searchParams;
  const supabase = await createClient();

  const [
    { data: locais },
    { data: produtos },
    { data: saldos },
  ] = await Promise.all([
    supabase
      .from("locais_estoque")
      .select("id, nome")
      .eq("ativo", true)
      .order("nome"),

    supabase
      .from("produtos")
      .select("id, sku, descricao, classe_abc")
      .eq("ativo", true)
      .order("classe_abc", {
        ascending: true,
        nullsFirst: false,
      })
      .order("descricao"),

    supabase
      .from("saldos_estoque")
      .select("produto_id, quantidade_atual"),
  ]);

  const saldoPorProduto = new Map<string, number>();

  saldos?.forEach((saldo) => {
    const atual =
      saldoPorProduto.get(saldo.produto_id) ?? 0;

    saldoPorProduto.set(
      saldo.produto_id,
      atual + Number(saldo.quantidade_atual),
    );
  });

  const estruturaDisponivel =
    Boolean(locais?.length) &&
    Boolean(produtos?.length);

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/inventario"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
      >
        <ArrowLeft size={18} />
        Voltar ao inventário
      </Link>

      <header className="mb-8">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Contagem física
        </p>

        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
          Nova contagem
        </h1>

        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Escolha o local e os produtos que serão
          conferidos.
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
            Cadastre produtos e um local de estoque
            antes de iniciar a contagem.
          </p>
        </section>
      ) : (
        <form
          action={criarInventario}
          className="space-y-6"
        >
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Identificação
            </h2>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label
                  htmlFor="titulo"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Título da contagem
                </label>

                <input
                  id="titulo"
                  name="titulo"
                  required
                  minLength={3}
                  maxLength={150}
                  placeholder="Contagem semanal - itens prioritários"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="localId"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Local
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
                    <option value="">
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
                  htmlFor="tipo"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Tipo
                </label>

                <select
                  id="tipo"
                  name="tipo"
                  defaultValue="ciclico"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="ciclico">
                    Contagem cíclica
                  </option>
                  <option value="geral">
                    Inventário geral
                  </option>
                  <option value="extraordinario">
                    Auditoria extraordinária
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="agendadaPara"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Data programada
                </label>

                <input
                  id="agendadaPara"
                  name="agendadaPara"
                  type="date"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="observacao"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Observação
                </label>

                <textarea
                  id="observacao"
                  name="observacao"
                  rows={3}
                  maxLength={500}
                  className="w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 p-6 dark:border-slate-800">
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Produtos da contagem
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Itens A aparecem primeiro quando já
                classificados.
              </p>
            </div>

            <div className="max-h-[32rem] divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800">
              {produtos?.map((produto) => (
                <label
                  key={produto.id}
                  className="flex cursor-pointer items-center gap-4 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-950"
                >
                  <input
                    type="checkbox"
                    name="produtoIds"
                    value={produto.id}
                    className="h-4 w-4 accent-emerald-700"
                  />

                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm text-slate-900 dark:text-slate-100">
                      {produto.descricao}
                    </strong>

                    <small className="text-xs text-slate-500 dark:text-slate-400">
                      SKU {produto.sku} • Saldo total{" "}
                      {quantidade.format(
                        saldoPorProduto.get(
                          produto.id,
                        ) ?? 0,
                      )}
                    </small>
                  </span>

                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {produto.classe_abc
                      ? `Classe ${produto.classe_abc}`
                      : "Não classificado"}
                  </span>
                </label>
              ))}
            </div>
          </section>

          <div className="flex justify-end gap-3">
            <Link
              href="/inventario"
              className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancelar
            </Link>

            <button
              type="submit"
              className="rounded-lg bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800"
            >
              Iniciar contagem
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
