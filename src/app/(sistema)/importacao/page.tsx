import {
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import { importarProdutos } from "./actions";

type ImportacaoPageProps = {
  searchParams: Promise<{
    sucesso?: string;
    erro?: string;
  }>;
};

export default async function ImportacaoPage({
  searchParams,
}: ImportacaoPageProps) {
  const parametros = await searchParams;

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-8">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Cadastro mestre
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
          Importação de produtos
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Cadastre produtos em lote a partir de uma planilha CSV.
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

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <Upload size={20} />
            </span>
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Enviar arquivo
            </h2>
          </div>

          <form action={importarProdutos} className="mt-6 space-y-5">
            <label className="block cursor-pointer rounded-xl border-2 border-dashed border-slate-300 p-10 text-center hover:border-emerald-400 dark:border-slate-700 dark:hover:border-emerald-800">
              <FileSpreadsheet className="mx-auto text-slate-400" size={40} />
              <strong className="mt-4 block text-slate-700 dark:text-slate-300">
                Selecione o arquivo CSV
              </strong>
              <span className="mt-2 block text-sm text-slate-500 dark:text-slate-400">
                Até 500 produtos e 1 MB
              </span>
              <input
                type="file"
                name="arquivo"
                accept=".csv,text/csv"
                required
                className="mt-5 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-4 file:py-2 file:font-semibold file:text-white dark:text-slate-300"
              />
            </label>

            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
            >
              Importar produtos
            </button>
          </form>
        </section>

        <aside className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Modelo da planilha
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Use o cabeçalho e a ordem sugeridos para evitar erros.
            </p>
            <a
              href="/importacao/modelo"
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download size={18} />
              Baixar modelo CSV
            </a>
          </section>

          <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950">
            <h2 className="font-semibold text-amber-900 dark:text-amber-200">
              Antes de importar
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-amber-800 dark:text-amber-300">
              <li>Cadastre categorias e unidades usadas no arquivo.</li>
              <li>O fornecedor é opcional, mas deve existir no sistema.</li>
              <li>SKU e GTIN não podem se repetir.</li>
              <li>Use “sim” ou “não” nos campos de controle.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
