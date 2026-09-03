import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpFromLine,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { FormularioSaida } from "./formulario-saida";

type SaidaPageProps = {
  searchParams: Promise<{
    erro?: string;
  }>;
};

function primeiraRelacao<T>(
  relacao: T | T[] | null,
) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function SaidaPage({
  searchParams,
}: SaidaPageProps) {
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
      .select(
        "produto_id, local_id, quantidade_atual",
      )
      .gt("quantidade_atual", 0),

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
      .gt("quantidade_disponivel", 0)
      .order("validade", {
        ascending: true,
        nullsFirst: false,
      }),
  ]);

  const produtosComSaldo = new Set(
    saldos?.map(
      (saldo) => saldo.produto_id,
    ) ?? [],
  );

  const produtosFormulario =
    produtos
      ?.filter((produto) =>
        produtosComSaldo.has(produto.id),
      )
      .map((produto) => {
        const unidade = primeiraRelacao(
          produto.unidades_medida,
        );

        return {
          id: produto.id,
          sku: produto.sku,
          descricao: produto.descricao,
          controlaLote:
            produto.controla_lote,
          unidadeSigla: unidade?.sigla ?? "",
          permiteFracionamento:
            unidade?.permite_fracionamento ??
            false,
        };
      }) ?? [];

  const locaisFormulario =
    locais?.map((local) => ({
      id: local.id,
      nome: local.nome,
    })) ?? [];

  const saldosFormulario =
    saldos?.map((saldo) => ({
      produtoId: saldo.produto_id,
      localId: saldo.local_id,
      quantidade: Number(
        saldo.quantidade_atual,
      ),
    })) ?? [];

  const lotesFormulario =
    lotes?.map((lote) => ({
      id: lote.id,
      produtoId: lote.produto_id,
      localId: lote.local_id,
      numero: lote.numero_lote,
      validade: lote.validade,
      quantidade: Number(
        lote.quantidade_disponivel,
      ),
    })) ?? [];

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
          <span className="rounded-lg bg-red-100 p-2 text-red-700 dark:bg-red-950 dark:text-red-300">
            <ArrowUpFromLine size={20} />
          </span>

          <div>
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              Controle de estoque
            </p>

            <h1 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-100">
              Registrar saída
            </h1>
          </div>
        </div>

        <p className="mt-4 text-slate-600 dark:text-slate-300">
          Registre a retirada e atualize o saldo
          disponível do produto.
        </p>
      </header>

      {parametros.erro && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {parametros.erro}
        </div>
      )}

      {!produtosFormulario.length ? (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950">
          <h2 className="font-semibold text-amber-900 dark:text-amber-200">
            Nenhum saldo disponível
          </h2>

          <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">
            Registre uma entrada antes de realizar
            uma saída.
          </p>

          <Link
            href="/movimentacoes/entrada"
            className="mt-5 inline-block rounded-lg bg-amber-700 px-5 py-3 text-sm font-semibold text-white hover:bg-amber-800"
          >
            Registrar entrada
          </Link>
        </section>
      ) : (
        <FormularioSaida
          produtos={produtosFormulario}
          locais={locaisFormulario}
          saldos={saldosFormulario}
          lotes={lotesFormulario}
        />
      )}
    </div>
  );
}
