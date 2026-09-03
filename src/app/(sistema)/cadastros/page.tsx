import Link from "next/link";
import {
  Power,
  PowerOff,
  Ruler,
  Tags,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  alterarStatusCategoria,
  alterarStatusUnidade,
  cadastrarCategoria,
  cadastrarUnidade,
} from "./actions";

type CadastrosPageProps = {
  searchParams: Promise<{
    aba?: string;
    sucesso?: string;
    erro?: string;
  }>;
};

export default async function CadastrosPage({
  searchParams,
}: CadastrosPageProps) {
  const parametros = await searchParams;
  const aba =
    parametros.aba === "unidades"
      ? "unidades"
      : "categorias";

  const supabase = await createClient();

  const [
    { data: categorias },
    { data: unidades },
  ] = await Promise.all([
    supabase
      .from("categorias")
      .select("id, nome, descricao, ativo")
      .order("nome"),

    supabase
      .from("unidades_medida")
      .select(
        "id, sigla, nome, permite_fracionamento, ativo",
      )
      .order("nome"),
  ]);

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-8">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Estrutura
        </p>

        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
          Cadastros básicos
        </h1>

        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Organize categorias e unidades utilizadas
          no cadastro de produtos.
        </p>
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

      <nav className="mb-6 flex gap-2 border-b border-slate-200 dark:border-slate-800">
        <Link
          href="/cadastros?aba=categorias"
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${
            aba === "categorias"
              ? "border-emerald-700 text-emerald-700 dark:border-emerald-400 dark:text-emerald-400"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          }`}
        >
          <Tags size={18} />
          Categorias
        </Link>

        <Link
          href="/cadastros?aba=unidades"
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${
            aba === "unidades"
              ? "border-emerald-700 text-emerald-700 dark:border-emerald-400 dark:text-emerald-400"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          }`}
        >
          <Ruler size={18} />
          Unidades
        </Link>
      </nav>

      {aba === "categorias" ? (
        <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Nova categoria
            </h2>

            <form
              action={cadastrarCategoria}
              className="mt-6 space-y-5"
            >
              <div>
                <label
                  htmlFor="nomeCategoria"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Nome
                </label>

                <input
                  id="nomeCategoria"
                  name="nome"
                  required
                  minLength={2}
                  maxLength={100}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="descricaoCategoria"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Descrição
                </label>

                <textarea
                  id="descricaoCategoria"
                  name="descricao"
                  rows={4}
                  className="w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
              >
                Cadastrar categoria
              </button>
            </form>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 p-6 dark:border-slate-800">
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Categorias cadastradas
              </h2>
            </div>

            {!categorias?.length ? (
              <p className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Nenhuma categoria cadastrada.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-4">
                        Categoria
                      </th>
                      <th className="px-6 py-4">
                        Status
                      </th>
                      <th className="px-6 py-4 text-right">
                        Ação
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {categorias.map((categoria) => (
                      <tr key={categoria.id}>
                        <td className="px-6 py-4">
                          <strong className="block text-sm text-slate-900 dark:text-slate-100">
                            {categoria.nome}
                          </strong>

                          <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                            {categoria.descricao ||
                              "Sem descrição"}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              categoria.ativo
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {categoria.ativo
                              ? "Ativa"
                              : "Inativa"}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-right">
                          <form
                            action={
                              alterarStatusCategoria
                            }
                          >
                            <input
                              type="hidden"
                              name="id"
                              value={categoria.id}
                            />

                            <input
                              type="hidden"
                              name="ativo"
                              value={String(
                                categoria.ativo,
                              )}
                            />

                            <button
                              type="submit"
                              className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
                            >
                              {categoria.ativo ? (
                                <PowerOff size={17} />
                              ) : (
                                <Power size={17} />
                              )}

                              {categoria.ativo
                                ? "Desativar"
                                : "Ativar"}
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
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Nova unidade
            </h2>

            <form
              action={cadastrarUnidade}
              className="mt-6 space-y-5"
            >
              <div>
                <label
                  htmlFor="siglaUnidade"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Sigla
                </label>

                <input
                  id="siglaUnidade"
                  name="sigla"
                  required
                  maxLength={10}
                  placeholder="UN"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 uppercase text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="nomeUnidade"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Nome
                </label>

                <input
                  id="nomeUnidade"
                  name="nome"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Unidade"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  name="permiteFracionamento"
                  className="mt-1 h-4 w-4 accent-emerald-700"
                />

                <span>
                  <strong className="block text-sm text-slate-700 dark:text-slate-300">
                    Permitir fracionamento
                  </strong>

                  <small className="text-xs text-slate-500 dark:text-slate-400">
                    Exemplo: 1,5 kg ou 2,75 m
                  </small>
                </span>
              </label>

              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
              >
                Cadastrar unidade
              </button>
            </form>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 p-6 dark:border-slate-800">
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Unidades cadastradas
              </h2>
            </div>

            {!unidades?.length ? (
              <p className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Nenhuma unidade cadastrada.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-4">
                        Unidade
                      </th>
                      <th className="px-6 py-4">
                        Fracionamento
                      </th>
                      <th className="px-6 py-4">
                        Status
                      </th>
                      <th className="px-6 py-4 text-right">
                        Ação
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {unidades.map((unidade) => (
                      <tr key={unidade.id}>
                        <td className="px-6 py-4">
                          <strong className="block text-sm text-slate-900 dark:text-slate-100">
                            {unidade.nome}
                          </strong>

                          <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                            {unidade.sigla}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                          {unidade.permite_fracionamento
                            ? "Permitido"
                            : "Não permitido"}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              unidade.ativo
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {unidade.ativo
                              ? "Ativa"
                              : "Inativa"}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-right">
                          <form
                            action={
                              alterarStatusUnidade
                            }
                          >
                            <input
                              type="hidden"
                              name="id"
                              value={unidade.id}
                            />

                            <input
                              type="hidden"
                              name="ativo"
                              value={String(
                                unidade.ativo,
                              )}
                            />

                            <button
                              type="submit"
                              className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
                            >
                              {unidade.ativo ? (
                                <PowerOff size={17} />
                              ) : (
                                <Power size={17} />
                              )}

                              {unidade.ativo
                                ? "Desativar"
                                : "Ativar"}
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
        </div>
      )}
    </div>
  );
}