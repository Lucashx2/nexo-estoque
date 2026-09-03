"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { registrarSaida } from "./actions";

type Produto = {
  id: string;
  sku: string;
  descricao: string;
  controlaLote: boolean;
  unidadeSigla: string;
  permiteFracionamento: boolean;
};

type LocalEstoque = {
  id: string;
  nome: string;
};

type Saldo = {
  produtoId: string;
  localId: string;
  quantidade: number;
};

type Lote = {
  id: string;
  produtoId: string;
  localId: string;
  numero: string;
  validade: string | null;
  quantidade: number;
};

type FormularioSaidaProps = {
  produtos: Produto[];
  locais: LocalEstoque[];
  saldos: Saldo[];
  lotes: Lote[];
};

const formatadorQuantidade =
  new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });

function loteVencido(validade: string | null) {
  if (!validade) {
    return false;
  }

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  return (
    new Date(`${validade}T00:00:00`) < hoje
  );
}

function formatarValidade(
  validade: string | null,
) {
  if (!validade) {
    return "sem validade";
  }

  return new Intl.DateTimeFormat(
    "pt-BR",
  ).format(
    new Date(`${validade}T00:00:00`),
  );
}

function BotaoConfirmar() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending
        ? "Registrando..."
        : "Confirmar saída"}
    </button>
  );
}

export function FormularioSaida({
  produtos,
  locais,
  saldos,
  lotes,
}: FormularioSaidaProps) {
  const [produtoId, setProdutoId] =
    useState("");

  const [localId, setLocalId] =
    useState("");

  const [loteId, setLoteId] =
    useState("");

  const produtoSelecionado = produtos.find(
    (produto) => produto.id === produtoId,
  );

  // Mostra apenas locais com saldo para o produto.
  const locaisDisponiveis = useMemo(
    () =>
      locais.filter((local) =>
        saldos.some(
          (saldo) =>
            saldo.produtoId === produtoId &&
            saldo.localId === local.id &&
            saldo.quantidade > 0,
        ),
      ),
    [locais, produtoId, saldos],
  );

  const saldoSelecionado = saldos.find(
    (saldo) =>
      saldo.produtoId === produtoId &&
      saldo.localId === localId,
  );

  // Lista os lotes do produto e local escolhidos.
  const lotesDisponiveis = useMemo(
    () =>
      lotes.filter(
        (lote) =>
          lote.produtoId === produtoId &&
          lote.localId === localId &&
          lote.quantidade > 0,
      ),
    [lotes, produtoId, localId],
  );

  const primeiroLoteFefo =
  lotesDisponiveis.find(
    (lote) => !loteVencido(lote.validade),
  );

  const loteSelecionado =
    lotesDisponiveis.find(
      (lote) => lote.id === loteId,
    );

  const quantidadeMaxima =
    produtoSelecionado?.controlaLote &&
    loteSelecionado
      ? Math.min(
          saldoSelecionado?.quantidade ?? 0,
          loteSelecionado.quantidade,
        )
      : saldoSelecionado?.quantidade;

  const quantidadeDesabilitada =
    !saldoSelecionado ||
    (produtoSelecionado?.controlaLote &&
      !loteSelecionado);

  return (
    <form
      action={registrarSaida}
      className="space-y-6"
    >
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">
          Produto e saldo
        </h2>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <label
              htmlFor="produtoId"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Produto
            </label>

            <select
              id="produtoId"
              name="produtoId"
              required
              value={produtoId}
              onChange={(event) => {
                setProdutoId(event.target.value);
                setLocalId("");
                setLoteId("");
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">
                Selecione o produto
              </option>

              {produtos.map((produto) => (
                <option
                  key={produto.id}
                  value={produto.id}
                >
                  {produto.sku} —{" "}
                  {produto.descricao}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="localId"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Local de estoque
            </label>

            <select
              id="localId"
              name="localId"
              required
              value={localId}
              disabled={!produtoId}
              onChange={(event) => {
                setLocalId(event.target.value);
                setLoteId("");
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">
                Selecione o local
              </option>

              {locaisDisponiveis.map(
                (local) => (
                  <option
                    key={local.id}
                    value={local.id}
                  >
                    {local.nome}
                  </option>
                ),
              )}
            </select>
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Saldo disponível
            </span>

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
              {saldoSelecionado
                ? `${formatadorQuantidade.format(
                    saldoSelecionado.quantidade,
                  )} ${
                    produtoSelecionado
                      ?.unidadeSigla ?? ""
                  }`
                : "Selecione o produto e o local"}
            </div>
          </div>

          {produtoSelecionado?.controlaLote && (
            <div className="md:col-span-2">
              <label
                htmlFor="loteId"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Lote
              </label>

              <select
                id="loteId"
                name="loteId"
                required
                value={loteId}
                disabled={!localId}
                onChange={(event) =>
                  setLoteId(event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">
                  Selecione o lote
                </option>

                {lotesDisponiveis.map((lote) => {
                  const vencido = loteVencido(
                    lote.validade,
                  );

                  const bloqueadoFefo =
                    !vencido &&
                    lote.id !== primeiroLoteFefo?.id;

                  return (
                    <option
                      key={lote.id}
                      value={lote.id}
                      disabled={vencido || bloqueadoFefo}
                    >
                      {lote.numero} —{" "}
                      {formatadorQuantidade.format(
                        lote.quantidade,
                      )}{" "}
                      disponível —{" "}
                      {formatarValidade(
                        lote.validade,
                      )}
                      {vencido
                        ? " — vencido"
                        : bloqueadoFefo
                            ? " — aguarda lote anterior"
                            : " — próximo pela FEFO"}
                    </option>
                  );
                })}
              </select>

              {!lotesDisponiveis.length &&
                localId && (
                  <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">
                    Não existem lotes disponíveis
                    nesse local.
                  </p>
                )}
            </div>
          )}

          <div>
            <label
              htmlFor="quantidade"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Quantidade da saída
            </label>

            <input
              id="quantidade"
              name="quantidade"
              type="number"
              min={
                produtoSelecionado
                  ?.permiteFracionamento
                  ? "0.001"
                  : "1"
              }
              max={quantidadeMaxima}
              step={
                produtoSelecionado
                  ?.permiteFracionamento
                  ? "0.001"
                  : "1"
              }
              required
              disabled={quantidadeDesabilitada}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="documentoOrigem"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Documento de origem
            </label>

            <input
              id="documentoOrigem"
              name="documentoOrigem"
              required
              maxLength={100}
              placeholder="Venda, requisição ou ordem"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="justificativa"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Justificativa
            </label>

            <textarea
              id="justificativa"
              name="justificativa"
              required
              rows={4}
              maxLength={500}
              placeholder="Informe o motivo da saída."
              className="w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <Link
          href="/movimentacoes"
          className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Cancelar
        </Link>

        <BotaoConfirmar />
      </div>
    </form>
  );
}