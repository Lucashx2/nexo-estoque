"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { criarPedidoCompra } from "../actions";

type Fornecedor = {
  id: string;
  nome: string;
  condicoesCompra: string | null;
};

type ProdutoFornecedor = {
  fornecedorId: string;
  produtoId: string;
  sku: string;
  descricao: string;
  unidadeSigla: string;
  permiteFracionamento: boolean;
  loteMinimo: number;
  custoAtual: number;
};

type ItemPedido = {
  produtoId: string;
  quantidade: number;
  custoUnitario: number;
};

type FormularioPedidoProps = {
  fornecedores: Fornecedor[];
  produtos: ProdutoFornecedor[];
};

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function BotaoSalvar() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Salvando..." : "Criar pedido"}
    </button>
  );
}

export function FormularioPedido({
  fornecedores,
  produtos,
}: FormularioPedidoProps) {
  const [fornecedorId, setFornecedorId] = useState("");
  const [produtoId, setProdutoId] = useState("");
  const [itens, setItens] = useState<ItemPedido[]>([]);

  const fornecedor = fornecedores.find(
    (item) => item.id === fornecedorId,
  );

  const produtosDisponiveis = produtos.filter(
    (produto) =>
      produto.fornecedorId === fornecedorId &&
      !itens.some((item) => item.produtoId === produto.produtoId),
  );

  const total = useMemo(
    () =>
      itens.reduce(
        (soma, item) =>
          soma + item.quantidade * item.custoUnitario,
        0,
      ),
    [itens],
  );

  function adicionarItem() {
    const produto = produtos.find(
      (item) =>
        item.fornecedorId === fornecedorId &&
        item.produtoId === produtoId,
    );

    if (!produto) {
      return;
    }

    setItens((atuais) => [
      ...atuais,
      {
        produtoId: produto.produtoId,
        quantidade: produto.loteMinimo,
        custoUnitario: produto.custoAtual,
      },
    ]);
    setProdutoId("");
  }

  function atualizarItem(
    itemProdutoId: string,
    campo: "quantidade" | "custoUnitario",
    valor: number,
  ) {
    setItens((atuais) =>
      atuais.map((item) =>
        item.produtoId === itemProdutoId
          ? { ...item, [campo]: valor }
          : item,
      ),
    );
  }

  return (
    <form action={criarPedidoCompra} className="space-y-6">
      <input
        type="hidden"
        name="itensJson"
        value={JSON.stringify(
          itens.map((item) => ({
            produto_id: item.produtoId,
            quantidade: item.quantidade,
            custo_unitario: item.custoUnitario,
          })),
        )}
      />

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">
          Dados do pedido
        </h2>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <label
              htmlFor="fornecedorId"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Fornecedor
            </label>
            <select
              id="fornecedorId"
              name="fornecedorId"
              required
              value={fornecedorId}
              onChange={(event) => {
                setFornecedorId(event.target.value);
                setProdutoId("");
                setItens([]);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Selecione o fornecedor</option>
              {fornecedores.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="previsaoEntrega"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Previsão de entrega
            </label>
            <input
              id="previsaoEntrega"
              name="previsaoEntrega"
              type="date"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="condicoesCompra"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Condições de compra
            </label>
            <input
              id="condicoesCompra"
              name="condicoesCompra"
              key={fornecedorId}
              defaultValue={fornecedor?.condicoesCompra ?? ""}
              maxLength={500}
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

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="produtoAdicionar"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Adicionar produto
            </label>
            <select
              id="produtoAdicionar"
              value={produtoId}
              disabled={!fornecedorId}
              onChange={(event) => setProdutoId(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Selecione o produto</option>
              {produtosDisponiveis.map((produto) => (
                <option key={produto.produtoId} value={produto.produtoId}>
                  {produto.sku} — {produto.descricao}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={!produtoId}
            onClick={adicionarItem}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-800 px-5 py-3 font-semibold text-white hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            <Plus size={18} />
            Adicionar
          </button>
        </div>

        {!itens.length ? (
          <p className="mt-6 rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Adicione pelo menos um produto ao pedido.
          </p>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Produto</th>
                  <th className="px-4 py-3">Quantidade</th>
                  <th className="px-4 py-3">Custo unitário</th>
                  <th className="px-4 py-3">Subtotal</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {itens.map((item) => {
                  const produto = produtos.find(
                    (produtoAtual) =>
                      produtoAtual.fornecedorId === fornecedorId &&
                      produtoAtual.produtoId === item.produtoId,
                  );

                  if (!produto) {
                    return null;
                  }

                  return (
                    <tr key={item.produtoId}>
                      <td className="px-4 py-4">
                        <strong className="block text-sm text-slate-900 dark:text-slate-100">
                          {produto.descricao}
                        </strong>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {produto.sku} · mínimo{" "}
                          {produto.loteMinimo} {produto.unidadeSigla}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <input
                          aria-label={`Quantidade de ${produto.descricao}`}
                          type="number"
                          min={produto.loteMinimo}
                          step={
                            produto.permiteFracionamento ? "0.001" : "1"
                          }
                          required
                          value={item.quantidade}
                          onChange={(event) =>
                            atualizarItem(
                              item.produtoId,
                              "quantidade",
                              Number(event.target.value),
                            )
                          }
                          className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </td>
                      <td className="px-4 py-4">
                        <input
                          aria-label={`Custo de ${produto.descricao}`}
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={item.custoUnitario}
                          onChange={(event) =>
                            atualizarItem(
                              item.produtoId,
                              "custoUnitario",
                              Number(event.target.value),
                            )
                          }
                          className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </td>
                      <td className="px-4 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {moeda.format(item.quantidade * item.custoUnitario)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <button
                          type="button"
                          aria-label={`Remover ${produto.descricao}`}
                          onClick={() =>
                            setItens((atuais) =>
                              atuais.filter(
                                (itemAtual) =>
                                  itemAtual.produtoId !== item.produtoId,
                              ),
                            )
                          }
                          className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 dark:hover:text-red-300"
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-5 text-right font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Total
                  </td>
                  <td className="px-4 py-5 text-lg font-bold text-slate-900 dark:text-slate-100">
                    {moeda.format(total)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <div className="flex justify-end gap-3">
        <Link
          href="/compras"
          className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Cancelar
        </Link>
        <BotaoSalvar />
      </div>
    </form>
  );
}
