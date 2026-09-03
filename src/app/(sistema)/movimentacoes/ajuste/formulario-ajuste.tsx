"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { registrarAjuste } from "./actions";

type Produto = {
  id: string;
  sku: string;
  descricao: string;
  controlaLote: boolean;
  controlaValidade: boolean;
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

type FormularioAjusteProps = {
  produtos: Produto[];
  locais: LocalEstoque[];
  saldos: Saldo[];
  lotes: Lote[];
};

const formatarQuantidade = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 3,
});

function BotaoConfirmar() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-amber-700 px-6 py-3 font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Registrando..." : "Confirmar ajuste"}
    </button>
  );
}

export function FormularioAjuste({
  produtos,
  locais,
  saldos,
  lotes,
}: FormularioAjusteProps) {
  const [natureza, setNatureza] = useState("entrada");
  const [produtoId, setProdutoId] = useState("");
  const [localId, setLocalId] = useState("");
  const [loteId, setLoteId] = useState("");

  const produtoSelecionado = produtos.find(
    (produto) => produto.id === produtoId,
  );

  const saldoSelecionado = saldos.find(
    (saldo) =>
      saldo.produtoId === produtoId &&
      saldo.localId === localId,
  );

  const locaisDisponiveis = useMemo(() => {
    if (natureza === "entrada") {
      return locais;
    }

    return locais.filter((local) =>
      saldos.some(
        (saldo) =>
          saldo.produtoId === produtoId &&
          saldo.localId === local.id &&
          saldo.quantidade > 0,
      ),
    );
  }, [locais, natureza, produtoId, saldos]);

  const lotesDisponiveis = useMemo(
    () =>
      lotes.filter(
        (lote) =>
          lote.produtoId === produtoId &&
          lote.localId === localId &&
          (natureza === "entrada" || lote.quantidade > 0),
      ),
    [lotes, natureza, produtoId, localId],
  );

  const loteSelecionado = lotesDisponiveis.find(
    (lote) => lote.id === loteId,
  );

  const quantidadeMaxima =
    natureza === "saida"
      ? produtoSelecionado?.controlaLote
        ? Math.min(
            saldoSelecionado?.quantidade ?? 0,
            loteSelecionado?.quantidade ?? 0,
          )
        : saldoSelecionado?.quantidade
      : undefined;

  const novoLote =
    natureza === "entrada" && loteId === "novo";

  return (
    <form action={registrarAjuste} className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">
          Dados do ajuste
        </h2>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="natureza"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Natureza
            </label>
            <select
              id="natureza"
              name="natureza"
              value={natureza}
              onChange={(event) => {
                setNatureza(event.target.value);
                setLocalId("");
                setLoteId("");
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="entrada">Entrada</option>
              <option value="saida">Saída</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="causa"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Causa
            </label>
            <select
              id="causa"
              name="causa"
              required
              defaultValue=""
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="" disabled>
                Selecione a causa
              </option>
              <option value="erro_lancamento">
                Erro de lançamento
              </option>
              <option value="perda">Perda</option>
              <option value="furto">Furto</option>
              <option value="avaria">Avaria</option>
              <option value="validade">Validade</option>
              <option value="falha_cadastro">
                Falha de cadastro
              </option>
              <option value="outro">Outro</option>
            </select>
          </div>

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
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Selecione o produto</option>
              {produtos.map((produto) => (
                <option key={produto.id} value={produto.id}>
                  {produto.sku} — {produto.descricao}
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
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Selecione o local</option>
              {locaisDisponiveis.map((local) => (
                <option key={local.id} value={local.id}>
                  {local.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Saldo atual
            </span>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
              {localId
                ? `${formatarQuantidade.format(
                    saldoSelecionado?.quantidade ?? 0,
                  )} ${produtoSelecionado?.unidadeSigla ?? ""}`
                : "Selecione o produto e o local"}
            </div>
          </div>

          {produtoSelecionado?.controlaLote && localId && (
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
                onChange={(event) => setLoteId(event.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">Selecione o lote</option>
                {natureza === "entrada" && (
                  <option value="novo">Cadastrar novo lote</option>
                )}
                {lotesDisponiveis.map((lote) => (
                  <option key={lote.id} value={lote.id}>
                    {lote.numero} — {formatarQuantidade.format(
                      lote.quantidade,
                    )}{" "}
                    disponível
                  </option>
                ))}
              </select>
            </div>
          )}

          {novoLote && (
            <>
              <div>
                <label
                  htmlFor="numeroLote"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Número do novo lote
                </label>
                <input
                  id="numeroLote"
                  name="numeroLote"
                  required
                  maxLength={100}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 uppercase text-slate-900 outline-none focus:border-amber-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="validade"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Validade
                </label>
                <input
                  id="validade"
                  name="validade"
                  type="date"
                  required={
                    produtoSelecionado?.controlaValidade ?? false
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="quantidade"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Quantidade do ajuste
            </label>
            <input
              id="quantidade"
              name="quantidade"
              type="number"
              min={
                produtoSelecionado?.permiteFracionamento
                  ? "0.001"
                  : "1"
              }
              step={
                produtoSelecionado?.permiteFracionamento
                  ? "0.001"
                  : "1"
              }
              max={quantidadeMaxima}
              required
              disabled={!localId || quantidadeMaxima === 0}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="documentoOrigem"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Documento de referência
            </label>
            <input
              id="documentoOrigem"
              name="documentoOrigem"
              required
              maxLength={100}
              placeholder="Relatório, ocorrência ou autorização"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
              placeholder="Descreva o motivo e a conferência realizada."
              className="w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
