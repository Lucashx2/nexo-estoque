import Link from "next/link";
import {
  Pencil,
  Power,
  PowerOff,
  Search,
  Truck,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  alterarStatusFornecedor,
  cadastrarFornecedor,
} from "./actions";

type FornecedoresPageProps = {
  searchParams: Promise<{
    busca?: string;
    sucesso?: string;
    erro?: string;
  }>;
};

function formatarDocumento(
  documento: string | null,
) {
  if (!documento) {
    return "Não informado";
  }

  if (documento.length === 11) {
    return documento.replace(
      /(\d{3})(\d{3})(\d{3})(\d{2})/,
      "$1.$2.$3-$4",
    );
  }

  if (documento.length === 14) {
    return documento.replace(
      /(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,
      "$1.$2.$3/$4-$5",
    );
  }

  return documento;
}

export default async function FornecedoresPage({
  searchParams,
}: FornecedoresPageProps) {
  const parametros = await searchParams;
  const busca = String(
    parametros.busca ?? "",
  ).trim();

  const supabase = await createClient();

  let consulta = supabase
    .from("fornecedores")
    .select(
      "id, razao_social, nome_fantasia, documento, email, telefone, lead_time_padrao, condicoes_compra, ativo",
    )
    .order("razao_social");

  if (busca) {
    const texto = busca.replace(
      /[,%_()]/g,
      " ",
    );

    const documento = busca.replace(/\D/g, "");

    const filtros = [
      `razao_social.ilike.%${texto}%`,
      `nome_fantasia.ilike.%${texto}%`,
    ];

    if (documento) {
      filtros.push(
        `documento.ilike.%${documento}%`,
      );
    }

    consulta = consulta.or(
      filtros.join(","),
    );
  }

  const { data: fornecedores } =
    await consulta;

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-8">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Cadastro comercial
        </p>

        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
          Fornecedores
        </h1>

        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Mantenha contatos, condições de compra e
          prazos médios de entrega.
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

      <div className="grid gap-6 xl:grid-cols-[400px_1fr]">
        <section className="h-fit rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <Truck size={20} />
            </span>

            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Novo fornecedor
            </h2>
          </div>

          <form
            action={cadastrarFornecedor}
            className="mt-6 space-y-5"
          >
            <div>
              <label
                htmlFor="razaoSocial"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Razão social
              </label>

              <input
                id="razaoSocial"
                name="razaoSocial"
                required
                minLength={2}
                maxLength={150}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="nomeFantasia"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Nome fantasia
              </label>

              <input
                id="nomeFantasia"
                name="nomeFantasia"
                maxLength={150}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="documento"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                CPF ou CNPJ
              </label>

              <input
                id="documento"
                name="documento"
                inputMode="numeric"
                maxLength={18}
                placeholder="Somente números ou formatado"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  E-mail
                </label>

                <input
                  id="email"
                  name="email"
                  type="email"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="telefone"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Telefone
                </label>

                <input
                  id="telefone"
                  name="telefone"
                  maxLength={30}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="leadTime"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Lead time padrão
              </label>

              <div className="relative">
                <input
                  id="leadTime"
                  name="leadTime"
                  type="number"
                  min={0}
                  max={365}
                  defaultValue={0}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 pr-14 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />

                <span className="absolute right-4 top-3 text-sm text-slate-500 dark:text-slate-400">
                  dias
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="condicoesCompra"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Condições de compra
              </label>

              <textarea
                id="condicoesCompra"
                name="condicoesCompra"
                rows={3}
                placeholder="Prazo, pedido mínimo e outras condições"
                className="w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
            >
              Cadastrar fornecedor
            </button>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 p-6 dark:border-slate-800">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                  Fornecedores cadastrados
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {fornecedores?.length ?? 0} resultado(s)
                </p>
              </div>

              <form
                method="get"
                className="flex gap-2"
              >
                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-3 text-slate-400"
                  />

                  <input
                    name="busca"
                    defaultValue={busca}
                    placeholder="Buscar fornecedor"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:w-64"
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
                    href="/fornecedores"
                    aria-label="Limpar busca"
                    className="rounded-lg border border-slate-300 p-2.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <X size={18} />
                  </Link>
                )}
              </form>
            </div>
          </div>

          {!fornecedores?.length ? (
            <p className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Nenhum fornecedor encontrado.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-6 py-4">
                      Fornecedor
                    </th>
                    <th className="px-6 py-4">
                      Contato
                    </th>
                    <th className="px-6 py-4">
                      Lead time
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
                  {fornecedores.map(
                    (fornecedor) => (
                      <tr key={fornecedor.id}>
                        <td className="px-6 py-4">
                          <strong className="block text-sm text-slate-900 dark:text-slate-100">
                            {fornecedor.nome_fantasia ||
                              fornecedor.razao_social}
                          </strong>

                          <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                            {fornecedor.nome_fantasia
                              ? fornecedor.razao_social
                              : formatarDocumento(
                                  fornecedor.documento,
                                )}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                          <span className="block">
                            {fornecedor.email ||
                              "Sem e-mail"}
                          </span>

                          <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                            {fornecedor.telefone ||
                              "Sem telefone"}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                          {fornecedor.lead_time_padrao} dias
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              fornecedor.ativo
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {fornecedor.ativo
                              ? "Ativo"
                              : "Inativo"}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-4">
                          <Link
                            href={`/fornecedores/${fornecedor.id}/editar`}
                            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
                          >
                            <Pencil size={17} />
                            Editar
                          </Link>
                          <form
                            action={
                              alterarStatusFornecedor
                            }
                          >
                            <input
                              type="hidden"
                              name="id"
                              value={fornecedor.id}
                            />

                            <input
                              type="hidden"
                              name="ativo"
                              value={String(
                                fornecedor.ativo,
                              )}
                            />

                            <button
                              type="submit"
                              className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
                            >
                              {fornecedor.ativo ? (
                                <PowerOff size={17} />
                              ) : (
                                <Power size={17} />
                              )}

                              {fornecedor.ativo
                                ? "Desativar"
                                : "Ativar"}
                            </button>
                          </form>
                          </div>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
