import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Settings, Truck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  atualizarProduto,
  removerVinculoFornecedor,
  salvarVinculoFornecedor,
} from "../../actions";

type EditarProdutoPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    sucesso?: string;
    erro?: string;
  }>;
};

export default async function EditarProdutoPage({
  params,
  searchParams,
}: EditarProdutoPageProps) {
  const { id } = await params;
  const parametros = await searchParams;
  const supabase = await createClient();

  const [
    { data: produto },
    { data: categorias },
    { data: unidades },
    { data: fornecedores },
    { data: vinculos },
  ] = await Promise.all([
    supabase.from("produtos").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("categorias")
      .select("id, nome")
      .eq("ativo", true)
      .order("nome"),
    supabase
      .from("unidades_medida")
      .select("id, sigla, nome")
      .eq("ativo", true)
      .order("nome"),
    supabase
      .from("fornecedores")
      .select("id, razao_social, nome_fantasia")
      .eq("ativo", true)
      .order("razao_social"),
    supabase
      .from("produtos_fornecedores")
      .select(`
        fornecedor_id,
        codigo_fornecedor,
        custo_atual,
        lote_minimo,
        lead_time_dias,
        fornecedor_padrao,
        fornecedores (razao_social, nome_fantasia)
      `)
      .eq("produto_id", id)
      .order("fornecedor_padrao", { ascending: false }),
  ]);

  if (!produto) {
    notFound();
  }

  const vinculados = new Set(
    vinculos?.map((vinculo) => vinculo.fornecedor_id) ?? [],
  );
  const disponiveis = fornecedores?.filter(
    (fornecedor) => !vinculados.has(fornecedor.id),
  );

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href={`/produtos/${id}`}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
      >
        <ArrowLeft size={18} />
        Voltar ao produto
      </Link>

      <header className="mb-8">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Settings size={20} />
          </span>
          <div>
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              {produto.sku}
            </p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-100">
              Editar produto
            </h1>
          </div>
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

      <form action={atualizarProduto} className="space-y-6">
        <input type="hidden" name="produtoId" value={produto.id} />
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Identificação e controle
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="sku" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">SKU</label>
              <input id="sku" name="sku" required maxLength={50} defaultValue={produto.sku} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 uppercase text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="gtin" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">GTIN/EAN</label>
              <input id="gtin" name="gtin" inputMode="numeric" maxLength={14} defaultValue={produto.gtin ?? ""} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="descricao" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Descrição</label>
              <input id="descricao" name="descricao" required minLength={2} maxLength={200} defaultValue={produto.descricao} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="categoriaId" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Categoria</label>
              <select id="categoriaId" name="categoriaId" required defaultValue={produto.categoria_id} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
                {categorias?.map((categoria) => <option key={categoria.id} value={categoria.id}>{categoria.nome}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="unidadeMedidaId" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Unidade</label>
              <select id="unidadeMedidaId" name="unidadeMedidaId" required defaultValue={produto.unidade_medida_id} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
                {unidades?.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome} ({unidade.sigla})</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="custoPadrao" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Custo padrão</label>
              <input id="custoPadrao" name="custoPadrao" type="number" min={0} step="0.01" required defaultValue={produto.custo_padrao} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="estoqueMinimo" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Estoque mínimo</label>
              <input id="estoqueMinimo" name="estoqueMinimo" type="number" min={0} step="0.001" required defaultValue={produto.estoque_minimo} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              ["controlaLote", "Controlar lotes", produto.controla_lote],
              ["controlaValidade", "Controlar validade", produto.controla_validade],
              ["ativo", "Produto ativo", produto.ativo],
            ].map(([nome, rotulo, marcado]) => (
              <label key={String(nome)} className="flex items-center gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                <input type="checkbox" name={String(nome)} defaultChecked={Boolean(marcado)} className="accent-emerald-700" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{String(rotulo)}</span>
              </label>
            ))}
          </div>
        </section>
        <div className="flex justify-end gap-3">
          <Link href={`/produtos/${id}`} className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">Cancelar</Link>
          <button type="submit" className="rounded-lg bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800">Salvar produto</button>
        </div>
      </form>

      <section className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
          <Truck className="text-emerald-700 dark:text-emerald-400" />
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">Fornecedores do produto</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">Custos, prazos e lote mínimo por fornecedor.</p>
          </div>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {vinculos?.map((vinculo) => {
            const relacao = Array.isArray(vinculo.fornecedores) ? vinculo.fornecedores[0] : vinculo.fornecedores;
            return (
              <details key={vinculo.fornecedor_id} className="p-6">
                <summary className="cursor-pointer list-none font-semibold text-slate-900 dark:text-slate-100">
                  {relacao?.nome_fantasia || relacao?.razao_social}
                  {vinculo.fornecedor_padrao ? " · padrão" : ""}
                </summary>
                <form action={salvarVinculoFornecedor} className="mt-5 grid gap-4 rounded-lg bg-slate-50 p-5 md:grid-cols-2 dark:bg-slate-950">
                  <input type="hidden" name="produtoId" value={produto.id} />
                  <input type="hidden" name="fornecedorId" value={vinculo.fornecedor_id} />
                  <div><label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Código no fornecedor</label><input name="codigoFornecedor" defaultValue={vinculo.codigo_fornecedor ?? ""} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900" /></div>
                  <div><label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Custo atual</label><input name="custoAtual" type="number" min={0} step="0.01" required defaultValue={vinculo.custo_atual ?? 0} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900" /></div>
                  <div><label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Lote mínimo</label><input name="loteMinimo" type="number" min="0.001" step="0.001" required defaultValue={vinculo.lote_minimo} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900" /></div>
                  <div><label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Lead time específico</label><input name="leadTimeDias" type="number" min={0} max={365} defaultValue={vinculo.lead_time_dias ?? ""} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900" /></div>
                  <label className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300"><input type="checkbox" name="fornecedorPadrao" defaultChecked={vinculo.fornecedor_padrao} className="accent-emerald-700" />Fornecedor padrão</label>
                  <div className="flex justify-end gap-3">
                    <button type="submit" className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white">Salvar vínculo</button>
                    <button formAction={removerVinculoFornecedor} type="submit" className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 dark:border-red-900 dark:text-red-300">Remover</button>
                  </div>
                </form>
              </details>
            );
          })}
          {!vinculos?.length && <p className="p-6 text-sm text-slate-500 dark:text-slate-400">Nenhum fornecedor vinculado.</p>}
        </div>
      </section>

      {disponiveis?.length ? (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Adicionar fornecedor</h2>
          <form action={salvarVinculoFornecedor} className="mt-5 grid gap-4 md:grid-cols-2">
            <input type="hidden" name="produtoId" value={produto.id} />
            <div className="md:col-span-2"><label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Fornecedor</label><select name="fornecedorId" required defaultValue="" className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950"><option value="" disabled>Selecione</option>{disponiveis.map((fornecedor) => <option key={fornecedor.id} value={fornecedor.id}>{fornecedor.nome_fantasia || fornecedor.razao_social}</option>)}</select></div>
            <div><label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Código no fornecedor</label><input name="codigoFornecedor" className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Custo atual</label><input name="custoAtual" type="number" min={0} step="0.01" required defaultValue={produto.custo_medio} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Lote mínimo</label><input name="loteMinimo" type="number" min="0.001" step="0.001" required defaultValue={1} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950" /></div>
            <div><label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Lead time específico</label><input name="leadTimeDias" type="number" min={0} max={365} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950" /></div>
            <label className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300"><input type="checkbox" name="fornecedorPadrao" defaultChecked={!vinculos?.length} className="accent-emerald-700" />Fornecedor padrão</label>
            <div className="text-right"><button type="submit" className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800">Adicionar vínculo</button></div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
