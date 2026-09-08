import Link from "next/link";
import { ArrowLeft, SlidersHorizontal } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { FormularioAjuste } from "./formulario-ajuste";

type AjustePageProps = {
  searchParams: Promise<{
    erro?: string;
  }>;
};

function primeiraRelacao<T>(relacao: T | T[] | null) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function AjustePage({
  searchParams,
}: AjustePageProps) {
  const parametros = await searchParams;
  const supabase = await createClient();

  const [
    { data: produtos },
    { data: locais },
    { data: saldos },
    { data: lotes },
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
      .from("saldos_estoque")
      .select("produto_id, local_id, quantidade_atual"),
    supabase
      .from("lotes")
      .select(`
        id,
        produto_id,
        local_id,
        numero_lote,
        validade,
        quantidade_disponivel
      `)
      .order("validade", {
        ascending: true,
        nullsFirst: false,
      }),
  ]);

  const produtosFormulario =
    produtos?.map((produto) => {
      const unidade = primeiraRelacao(
        produto.unidades_medida,
      );

      return {
        id: produto.id,
        sku: produto.sku,
        descricao: produto.descricao,
        controlaLote: produto.controla_lote,
        controlaValidade: produto.controla_validade,
        unidadeSigla: unidade?.sigla ?? "",
        permiteFracionamento:
          unidade?.permite_fracionamento ?? false,
      };
    }) ?? [];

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
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-amber-100 p-2 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
            <SlidersHorizontal size={20} />
          </span>
          <div>
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              Controle de estoque
            </p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-100">
              Ajuste manual
            </h1>
          </div>
        </div>
        <p className="mt-4 text-slate-600 dark:text-slate-300">
          Corrija uma diferença identificada fora do inventário.
          Informe o motivo para manter a correção registrada no histórico.
        </p>
      </header>

      {parametros.erro && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {parametros.erro}
        </div>
      )}

      {!produtosFormulario.length || !locais?.length ? (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950">
          <h2 className="font-semibold text-amber-900 dark:text-amber-200">
            Cadastros necessários
          </h2>
          <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">
            Cadastre um produto e um local de estoque antes de
            registrar ajustes.
          </p>
        </section>
      ) : (
        <FormularioAjuste
          produtos={produtosFormulario}
          locais={locais.map((local) => ({
            id: local.id,
            nome: local.nome,
          }))}
          saldos={
            saldos?.map((saldo) => ({
              produtoId: saldo.produto_id,
              localId: saldo.local_id,
              quantidade: Number(saldo.quantidade_atual),
            })) ?? []
          }
          lotes={
            lotes?.map((lote) => ({
              id: lote.id,
              produtoId: lote.produto_id,
              localId: lote.local_id,
              numero: lote.numero_lote,
              validade: lote.validade,
              quantidade: Number(lote.quantidade_disponivel),
            })) ?? []
          }
        />
      )}
    </div>
  );
}
