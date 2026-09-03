import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  PackageCheck,
  Send,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  alterarStatusPedido,
  receberItemPedido,
} from "../actions";

type PedidoPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    sucesso?: string;
    erro?: string;
  }>;
};

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const quantidade = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 3,
});

const data = new Intl.DateTimeFormat("pt-BR");
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

const nomesStatus: Record<string, string> = {
  rascunho: "Rascunho",
  em_revisao: "Em revisão",
  aprovado: "Aprovado",
  rejeitado: "Rejeitado",
  enviado: "Enviado",
  parcialmente_recebido: "Parcialmente recebido",
  recebido: "Recebido",
  cancelado: "Cancelado",
  encerrado: "Encerrado",
};

function primeiraRelacao<T>(relacao: T | T[] | null) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function PedidoPage({
  params,
  searchParams,
}: PedidoPageProps) {
  const { id } = await params;
  const parametros = await searchParams;
  const supabase = await createClient();

  const [
    { data: pedido },
    { data: itens },
    { data: locais },
  ] = await Promise.all([
    supabase
      .from("pedidos_compra")
      .select(`
        id,
        numero,
        status,
        previsao_entrega,
        condicoes_compra,
        observacao,
        valor_total,
        criado_por,
        aprovado_por,
        aprovado_em,
        enviado_em,
        primeiro_recebimento_em,
        recebido_em,
        encerrado_em,
        cancelado_em,
        criado_em,
        fornecedores (
          razao_social,
          nome_fantasia,
          documento,
          email,
          telefone
        )
      `)
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("pedidos_compra_itens")
      .select(`
        id,
        produto_id,
        quantidade,
        quantidade_recebida,
        custo_unitario,
        subtotal,
        produtos (
          sku,
          descricao,
          controla_lote,
          controla_validade,
          unidades_medida (
            sigla,
            permite_fracionamento
          )
        )
      `)
      .eq("pedido_id", id),
    supabase
      .from("locais_estoque")
      .select("id, nome")
      .eq("ativo", true)
      .order("nome"),
  ]);

  if (!pedido) {
    notFound();
  }

  const idsUsuarios = [pedido.criado_por, pedido.aprovado_por].filter(
    (usuarioId): usuarioId is string => Boolean(usuarioId),
  );
  const { data: usuarios } = idsUsuarios.length
    ? await supabase
        .from("usuarios")
        .select("id, nome")
        .in("id", idsUsuarios)
    : { data: [] };
  const nomesUsuarios = new Map(
    usuarios?.map((usuario) => [usuario.id, usuario.nome]) ?? [],
  );
  const fornecedor = primeiraRelacao(pedido.fornecedores);
  const podeReceber = ["enviado", "parcialmente_recebido"].includes(
    pedido.status,
  );

  const acoesSimples: Record<
    string,
    Array<{ status: string; rotulo: string; destaque?: boolean }>
  > = {
    rascunho: [
      { status: "em_revisao", rotulo: "Enviar para revisão", destaque: true },
    ],
    em_revisao: [
      { status: "aprovado", rotulo: "Aprovar", destaque: true },
    ],
    rejeitado: [
      { status: "rascunho", rotulo: "Retornar ao rascunho", destaque: true },
    ],
    aprovado: [
      { status: "enviado", rotulo: "Marcar como enviado", destaque: true },
    ],
    recebido: [
      { status: "encerrado", rotulo: "Encerrar pedido", destaque: true },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl">
      <Link
        href="/compras"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
      >
        <ArrowLeft size={18} />
        Voltar às compras
      </Link>

      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              Pedido de compra
            </p>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {nomesStatus[pedido.status] ?? pedido.status}
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
            {pedido.numero}
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            {fornecedor?.nome_fantasia || fornecedor?.razao_social}
          </p>
        </div>
        <strong className="text-2xl text-slate-900 dark:text-slate-100">
          {moeda.format(Number(pedido.valor_total))}
        </strong>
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

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            Criado em
          </span>
          <strong className="mt-2 block text-slate-900 dark:text-slate-100">
            {dataHora.format(new Date(pedido.criado_em))}
          </strong>
          <small className="text-slate-500 dark:text-slate-400">
            {nomesUsuarios.get(pedido.criado_por) ?? "—"}
          </small>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            Previsão de entrega
          </span>
          <strong className="mt-2 block text-slate-900 dark:text-slate-100">
            {pedido.previsao_entrega
              ? data.format(
                  new Date(`${pedido.previsao_entrega}T00:00:00`),
                )
              : "Não informada"}
          </strong>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            Aprovação
          </span>
          <strong className="mt-2 block text-slate-900 dark:text-slate-100">
            {pedido.aprovado_em
              ? dataHora.format(new Date(pedido.aprovado_em))
              : "Pendente"}
          </strong>
          <small className="text-slate-500 dark:text-slate-400">
            {pedido.aprovado_por
              ? nomesUsuarios.get(pedido.aprovado_por)
              : "—"}
          </small>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-sm text-slate-500 dark:text-slate-400">
            Recebimento
          </span>
          <strong className="mt-2 block text-slate-900 dark:text-slate-100">
            {pedido.recebido_em
              ? dataHora.format(new Date(pedido.recebido_em))
              : pedido.primeiro_recebimento_em
                ? "Parcial"
                : "Pendente"}
          </strong>
        </div>
      </section>

      <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 p-6 dark:border-slate-800">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Itens do pedido
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-6 py-4">Produto</th>
                <th className="px-6 py-4">Pedido</th>
                <th className="px-6 py-4">Recebido</th>
                <th className="px-6 py-4">Custo</th>
                <th className="px-6 py-4">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {itens?.map((item) => {
                const produto = primeiraRelacao(item.produtos);
                const unidade = primeiraRelacao(
                  produto?.unidades_medida ?? null,
                );
                return (
                  <tr key={item.id}>
                    <td className="px-6 py-4">
                      <Link
                        href={`/produtos/${item.produto_id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-emerald-700 dark:text-slate-100 dark:hover:text-emerald-400"
                      >
                        {produto?.descricao}
                      </Link>
                      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                        {produto?.sku}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {quantidade.format(Number(item.quantidade))}{" "}
                      {unidade?.sigla}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {quantidade.format(
                        Number(item.quantidade_recebida),
                      )}{" "}
                      {unidade?.sigla}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                      {moeda.format(Number(item.custo_unitario))}
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-900 dark:text-slate-100">
                      {moeda.format(Number(item.subtotal))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {podeReceber && (
        <section className="mb-6 overflow-hidden rounded-xl border border-emerald-200 bg-white shadow-sm dark:border-emerald-900 dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-emerald-200 p-6 dark:border-emerald-900">
            <PackageCheck className="text-emerald-700 dark:text-emerald-400" />
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Registrar recebimento
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Cada confirmação gera uma entrada de estoque.
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {itens
              ?.filter(
                (item) =>
                  Number(item.quantidade_recebida) <
                  Number(item.quantidade),
              )
              .map((item) => {
                const produto = primeiraRelacao(item.produtos);
                const unidade = primeiraRelacao(
                  produto?.unidades_medida ?? null,
                );
                const pendente =
                  Number(item.quantidade) -
                  Number(item.quantidade_recebida);

                return (
                  <details key={item.id} className="p-6">
                    <summary className="cursor-pointer list-none font-semibold text-slate-900 dark:text-slate-100">
                      {produto?.descricao} — pendente{" "}
                      {quantidade.format(pendente)} {unidade?.sigla}
                    </summary>
                    <form
                      action={receberItemPedido}
                      className="mt-5 grid gap-4 rounded-lg bg-slate-50 p-5 md:grid-cols-2 dark:bg-slate-950"
                    >
                      <input type="hidden" name="pedidoId" value={pedido.id} />
                      <input type="hidden" name="itemId" value={item.id} />
                      <div>
                        <label
                          htmlFor={`local-${item.id}`}
                          className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                        >
                          Local de estoque
                        </label>
                        <select
                          id={`local-${item.id}`}
                          name="localId"
                          required
                          defaultValue={locais?.length === 1 ? locais[0].id : ""}
                          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {locais?.length !== 1 && (
                            <option value="">Selecione o local</option>
                          )}
                          {locais?.map((local) => (
                            <option key={local.id} value={local.id}>
                              {local.nome}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`quantidade-${item.id}`}
                          className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                        >
                          Quantidade recebida
                        </label>
                        <input
                          id={`quantidade-${item.id}`}
                          name="quantidadeRecebida"
                          type="number"
                          min={
                            unidade?.permite_fracionamento ? "0.001" : "1"
                          }
                          step={
                            unidade?.permite_fracionamento ? "0.001" : "1"
                          }
                          max={pendente}
                          required
                          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`documento-${item.id}`}
                          className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                        >
                          Documento de origem
                        </label>
                        <input
                          id={`documento-${item.id}`}
                          name="documentoOrigem"
                          required
                          maxLength={100}
                          placeholder="NF-e ou romaneio"
                          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                      {produto?.controla_lote && (
                        <>
                          <div>
                            <label
                              htmlFor={`lote-${item.id}`}
                              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                            >
                              Número do lote
                            </label>
                            <input
                              id={`lote-${item.id}`}
                              name="numeroLote"
                              required
                              maxLength={100}
                              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 uppercase text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`validade-${item.id}`}
                              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                            >
                              Validade
                            </label>
                            <input
                              id={`validade-${item.id}`}
                              name="validade"
                              type="date"
                              required={produto.controla_validade}
                              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                            />
                          </div>
                        </>
                      )}
                      <div className="md:col-span-2">
                        <label
                          htmlFor={`justificativa-${item.id}`}
                          className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                        >
                          Observação do recebimento
                        </label>
                        <textarea
                          id={`justificativa-${item.id}`}
                          name="justificativa"
                          required
                          rows={3}
                          maxLength={500}
                          className="w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div className="md:col-span-2 md:text-right">
                        <button
                          type="submit"
                          className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
                        >
                          Confirmar recebimento
                        </button>
                      </div>
                    </form>
                  </details>
                );
              })}
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Informações comerciais
          </h2>
          <dl className="mt-5 space-y-3 text-sm">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Condições</dt>
              <dd className="mt-1 text-slate-700 dark:text-slate-300">
                {pedido.condicoes_compra || "Não informadas"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Observações</dt>
              <dd className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-300">
                {pedido.observacao || "Nenhuma observação"}
              </dd>
            </div>
          </dl>
        </section>

        {!['cancelado', 'encerrado'].includes(pedido.status) && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Ações do pedido
            </h2>
            <div className="mt-5 flex flex-wrap gap-3">
              {acoesSimples[pedido.status]?.map((acao) => (
                <form key={acao.status} action={alterarStatusPedido}>
                  <input type="hidden" name="pedidoId" value={pedido.id} />
                  <input type="hidden" name="novoStatus" value={acao.status} />
                  <button
                    type="submit"
                    className={
                      acao.destaque
                        ? "inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
                        : "rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                    }
                  >
                    {acao.status === "em_revisao" && <Clock3 size={18} />}
                    {acao.status === "aprovado" && <CheckCircle2 size={18} />}
                    {acao.status === "enviado" && <Send size={18} />}
                    {acao.rotulo}
                  </button>
                </form>
              ))}
            </div>

            {pedido.status === "em_revisao" && (
              <form action={alterarStatusPedido} className="mt-5">
                <input type="hidden" name="pedidoId" value={pedido.id} />
                <input type="hidden" name="novoStatus" value="rejeitado" />
                <label
                  htmlFor="motivoRejeicao"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Motivo da rejeição
                </label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    id="motivoRejeicao"
                    name="observacao"
                    required
                    maxLength={500}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-red-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 px-5 py-3 font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                  >
                    <XCircle size={18} />
                    Rejeitar
                  </button>
                </div>
              </form>
            )}

            {pedido.status === "parcialmente_recebido" && (
              <form action={alterarStatusPedido} className="mt-5">
                <input type="hidden" name="pedidoId" value={pedido.id} />
                <input type="hidden" name="novoStatus" value="encerrado" />
                <label
                  htmlFor="motivoEncerramento"
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Motivo para encerrar com saldo pendente
                </label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    id="motivoEncerramento"
                    name="observacao"
                    required
                    maxLength={500}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-amber-300 px-5 py-3 font-semibold text-amber-800 hover:bg-amber-50 dark:border-amber-900 dark:text-amber-300 dark:hover:bg-amber-950"
                  >
                    Encerrar pendência
                  </button>
                </div>
              </form>
            )}

            {["rascunho", "em_revisao", "rejeitado", "aprovado", "enviado"].includes(
              pedido.status,
            ) && (
              <details className="mt-5">
                <summary className="cursor-pointer text-sm font-medium text-red-700 dark:text-red-400">
                  Cancelar pedido
                </summary>
                <form action={alterarStatusPedido} className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <input type="hidden" name="pedidoId" value={pedido.id} />
                  <input type="hidden" name="novoStatus" value="cancelado" />
                  <input
                    name="observacao"
                    required
                    maxLength={500}
                    placeholder="Informe o motivo do cancelamento"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-red-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-red-700 px-5 py-3 font-semibold text-white hover:bg-red-800"
                  >
                    Confirmar cancelamento
                  </button>
                </form>
              </details>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
