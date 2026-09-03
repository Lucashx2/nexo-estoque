import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Truck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { atualizarFornecedor } from "../../actions";

type EditarFornecedorPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string }>;
};

export default async function EditarFornecedorPage({
  params,
  searchParams,
}: EditarFornecedorPageProps) {
  const { id } = await params;
  const parametros = await searchParams;
  const supabase = await createClient();
  const { data: fornecedor } = await supabase
    .from("fornecedores")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!fornecedor) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        href="/fornecedores"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
      >
        <ArrowLeft size={18} />
        Voltar aos fornecedores
      </Link>

      <header className="mb-8">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Truck size={20} />
          </span>
          <div>
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              Cadastro comercial
            </p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-100">
              Editar fornecedor
            </h1>
          </div>
        </div>
      </header>

      {parametros.erro && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {parametros.erro}
        </div>
      )}

      <form action={atualizarFornecedor} className="space-y-6">
        <input type="hidden" name="id" value={fornecedor.id} />
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <label htmlFor="razaoSocial" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Razão social</label>
              <input id="razaoSocial" name="razaoSocial" required minLength={2} maxLength={150} defaultValue={fornecedor.razao_social} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="nomeFantasia" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Nome fantasia</label>
              <input id="nomeFantasia" name="nomeFantasia" maxLength={150} defaultValue={fornecedor.nome_fantasia ?? ""} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="documento" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">CPF ou CNPJ</label>
              <input id="documento" name="documento" maxLength={18} defaultValue={fornecedor.documento ?? ""} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">E-mail</label>
              <input id="email" name="email" type="email" defaultValue={fornecedor.email ?? ""} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="telefone" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Telefone</label>
              <input id="telefone" name="telefone" maxLength={30} defaultValue={fornecedor.telefone ?? ""} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="leadTime" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Lead time padrão</label>
              <input id="leadTime" name="leadTime" type="number" min={0} max={365} required defaultValue={fornecedor.lead_time_padrao} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="condicoesCompra" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Condições de compra</label>
              <textarea id="condicoesCompra" name="condicoesCompra" rows={4} defaultValue={fornecedor.condicoes_compra ?? ""} className="w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <label className="flex items-center gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
              <input type="checkbox" name="ativo" defaultChecked={fornecedor.ativo} className="accent-emerald-700" />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Fornecedor ativo</span>
            </label>
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <Link href="/fornecedores" className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">Cancelar</Link>
          <button type="submit" className="rounded-lg bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800">Salvar fornecedor</button>
        </div>
      </form>
    </div>
  );
}
