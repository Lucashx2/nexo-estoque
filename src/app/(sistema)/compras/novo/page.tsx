import Link from "next/link";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { FormularioPedido } from "./formulario-pedido";

type NovoPedidoPageProps = {
  searchParams: Promise<{ erro?: string }>;
};

function primeiraRelacao<T>(relacao: T | T[] | null) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function NovoPedidoPage({
  searchParams,
}: NovoPedidoPageProps) {
  const parametros = await searchParams;
  const supabase = await createClient();

  const [{ data: fornecedores }, { data: vinculos }] =
    await Promise.all([
      supabase
        .from("fornecedores")
        .select("id, razao_social, nome_fantasia, condicoes_compra")
        .eq("ativo", true)
        .order("razao_social"),
      supabase
        .from("produtos_fornecedores")
        .select(`
          fornecedor_id,
          produto_id,
          custo_atual,
          lote_minimo,
          produtos (
            sku,
            descricao,
            ativo,
            unidades_medida (
              sigla,
              permite_fracionamento
            )
          )
        `),
    ]);

  const produtos =
    vinculos
      ?.map((vinculo) => {
        const produto = primeiraRelacao(vinculo.produtos);
        const unidade = primeiraRelacao(
          produto?.unidades_medida ?? null,
        );

        if (!produto?.ativo) {
          return null;
        }

        return {
          fornecedorId: vinculo.fornecedor_id,
          produtoId: vinculo.produto_id,
          sku: produto.sku,
          descricao: produto.descricao,
          unidadeSigla: unidade?.sigla ?? "",
          permiteFracionamento:
            unidade?.permite_fracionamento ?? false,
          loteMinimo: Number(vinculo.lote_minimo),
          custoAtual: Number(vinculo.custo_atual ?? 0),
        };
      })
      .filter((produto) => produto !== null) ?? [];

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href="/compras"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
      >
        <ArrowLeft size={18} />
        Voltar às compras
      </Link>

      <header className="mb-8">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <ShoppingCart size={20} />
          </span>
          <div>
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              Compras
            </p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-100">
              Novo pedido
            </h1>
          </div>
        </div>
        <p className="mt-4 text-slate-600 dark:text-slate-300">
          Monte o pedido com os produtos vinculados ao fornecedor.
        </p>
      </header>

      {parametros.erro && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {parametros.erro}
        </div>
      )}

      {!fornecedores?.length || !produtos.length ? (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950">
          <h2 className="font-semibold text-amber-900 dark:text-amber-200">
            Vínculos de fornecimento necessários
          </h2>
          <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">
            Cadastre um fornecedor e vincule produtos antes de criar
            pedidos.
          </p>
        </section>
      ) : (
        <FormularioPedido
          fornecedores={fornecedores.map((fornecedor) => ({
            id: fornecedor.id,
            nome:
              fornecedor.nome_fantasia || fornecedor.razao_social,
            condicoesCompra: fornecedor.condicoes_compra,
          }))}
          produtos={produtos}
        />
      )}
    </div>
  );
}
