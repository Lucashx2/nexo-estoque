import {
  Archive,
  Download,
  FileClock,
  PackageSearch,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { limparLogs, salvarConfiguracoes } from "./actions";

type RelatoriosPageProps = {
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

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

function primeiraRelacao<T>(relacao: T | T[] | null) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

export default async function RelatoriosPage({
  searchParams,
}: RelatoriosPageProps) {
  const parametros = await searchParams;
  const supabase = await createClient();

  const [
    { data: posicoes },
    { data: lotes },
    { data: logs },
    { data: empresa },
    { data: podeGerarBackup },
  ] = await Promise.all([
    supabase
      .from("visao_posicao_estoque")
      .select("*")
      .order("situacao")
      .order("descricao"),
    supabase
      .from("lotes")
      .select(`
        id,
        numero_lote,
        validade,
        quantidade_disponivel,
        produtos (sku, descricao),
        locais_estoque (nome)
      `)
      .gt("quantidade_disponivel", 0)
      .not("validade", "is", null)
      .order("validade")
      .limit(100),
    supabase
      .from("logs_auditoria")
      .select(`
        id,
        acao,
        tabela_alvo,
        registro_id,
        justificativa,
        criado_em,
        usuarios (nome, email)
      `)
      .order("criado_em", { ascending: false })
      .limit(100),
    supabase
      .from("empresas")
      .select(`
        dias_alerta_validade,
        dias_sem_movimento,
        retencao_logs_dias,
        limite_aprovacao_inventario
      `)
      .single(),
    supabase.rpc("usuario_tem_papel", {
      codigo_papel: "administrador",
    }),
  ]);

  const hoje = new Date();
  const limiteValidade = new Date(hoje);
  limiteValidade.setDate(
    limiteValidade.getDate() +
      (empresa?.dias_alerta_validade ?? 30),
  );
  const lotesAlerta =
    lotes?.filter(
      (lote) =>
        lote.validade &&
        new Date(`${lote.validade}T23:59:59`) <= limiteValidade,
    ) ?? [];
  const limiteSemMovimento = new Date(hoje);
  limiteSemMovimento.setDate(
    limiteSemMovimento.getDate() -
      (empresa?.dias_sem_movimento ?? 90),
  );
  const semMovimento =
    posicoes?.filter(
      (item) =>
        !item.ultima_movimentacao ||
        new Date(item.ultima_movimentacao) < limiteSemMovimento,
    ) ?? [];
  const capital =
    posicoes?.reduce(
      (total, item) => total + Number(item.valor_estoque),
      0,
    ) ?? 0;

  const exportacoes = [
    ["estoque", "Posição de estoque", "Saldos, custos e situação dos produtos."],
    ["movimentos", "Movimentações", "Entradas, saídas, devoluções e ajustes."],
    ["inventarios", "Inventários", "Contagens, divergências e reconciliações."],
    ["compras", "Pedidos de compra", "Pedidos, fornecedores, valores e status."],
    ["auditoria", "Trilha de auditoria", "Ações, responsáveis e justificativas."],
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-8">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Análise e controle
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
          Relatórios e auditoria
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Consulte exceções, exporte dados e acompanhe a trilha de
          alterações.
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

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Capital em estoque", moeda.format(capital)],
          ["Ruptura", String(posicoes?.filter((item) => item.situacao === "ruptura").length ?? 0)],
          ["Lotes em alerta", String(lotesAlerta.length)],
          ["Sem movimentação", String(semMovimento.length)],
        ].map(([titulo, valor]) => (
          <article
            key={titulo}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {titulo}
            </p>
            <strong className="mt-2 block text-2xl text-slate-900 dark:text-slate-100">
              {valor}
            </strong>
          </article>
        ))}
      </section>

      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <Download className="text-emerald-700 dark:text-emerald-400" />
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Exportações em CSV
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Arquivos compatíveis com Excel e ferramentas de análise.
            </p>
          </div>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {exportacoes.map(([tipo, titulo, descricao]) => (
            <a
              key={tipo}
              href={`/relatorios/exportar/${tipo}`}
              className="rounded-lg border border-slate-200 p-4 hover:border-emerald-300 hover:bg-emerald-50 dark:border-slate-700 dark:hover:border-emerald-900 dark:hover:bg-emerald-950"
            >
              <strong className="text-sm text-slate-900 dark:text-slate-100">
                {titulo}
              </strong>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {descricao}
              </p>
            </a>
          ))}
        </div>

        {podeGerarBackup && (
          <div className="mt-6 flex flex-col gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div>
              <strong className="text-sm text-slate-900 dark:text-slate-100">
                Exportação dos dados do negócio
              </strong>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Baixe os dados em JSON. O arquivo não inclui a estrutura do banco nem as credenciais de acesso.
              </p>
            </div>

            {/* O link comum evita duas requisições no download. */}
            <a
              href="/relatorios/exportar/backup"
              download
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              <Download size={17} />
              Baixar backup
            </a>
          </div>
        )}
      </section>

      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
            <PackageSearch className="text-amber-700 dark:text-amber-400" />
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Validade
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Vencidos ou nos próximos {empresa?.dias_alerta_validade ?? 30} dias.
              </p>
            </div>
          </div>
          {!lotesAlerta.length ? (
            <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
              Nenhum lote em alerta.
            </p>
          ) : (
            <div className="max-h-96 divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800">
              {lotesAlerta.map((lote) => {
                const produto = primeiraRelacao(lote.produtos);
                const local = primeiraRelacao(lote.locais_estoque);
                return (
                  <div key={lote.id} className="flex justify-between gap-4 p-5">
                    <div>
                      <strong className="block text-sm text-slate-900 dark:text-slate-100">
                        {produto?.descricao}
                      </strong>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Lote {lote.numero_lote} · {local?.nome}
                      </span>
                    </div>
                    <div className="text-right text-sm">
                      <strong className="block text-amber-700 dark:text-amber-400">
                        {new Date(`${lote.validade}T00:00:00`).toLocaleDateString("pt-BR")}
                      </strong>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {quantidade.format(Number(lote.quantidade_disponivel))}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
            <FileClock className="text-indigo-700 dark:text-indigo-400" />
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Itens sem movimentação
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Sem atividade há {empresa?.dias_sem_movimento ?? 90} dias.
              </p>
            </div>
          </div>
          {!semMovimento.length ? (
            <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
              Nenhum produto parado.
            </p>
          ) : (
            <div className="max-h-96 divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800">
              {semMovimento.slice(0, 100).map((item) => (
                <div key={item.produto_id} className="flex justify-between gap-4 p-5">
                  <div>
                    <strong className="block text-sm text-slate-900 dark:text-slate-100">
                      {item.descricao}
                    </strong>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {item.sku} · Classe {item.classe_abc ?? "—"}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {moeda.format(Number(item.valor_estoque))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
          <ShieldCheck className="text-emerald-700 dark:text-emerald-400" />
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Trilha de auditoria
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Últimas operações registradas no seu negócio.
            </p>
          </div>
        </div>
        {!logs?.length ? (
          <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
            Nenhum registro disponível para consulta.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">Data</th>
                  <th className="px-6 py-4">Responsável</th>
                  <th className="px-6 py-4">Ação</th>
                  <th className="px-6 py-4">Registro</th>
                  <th className="px-6 py-4">Justificativa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {logs.map((log) => {
                  const usuario = primeiraRelacao(log.usuarios);
                  return (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                        {dataHora.format(new Date(log.criado_em))}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                        {usuario?.nome || "Sistema"}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {log.acao}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
                        {log.tabela_alvo}
                        {log.registro_id ? ` · ${log.registro_id}` : ""}
                      </td>
                      <td className="max-w-xs px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                        {log.justificativa || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {empresa && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <Settings className="text-emerald-700 dark:text-emerald-400" />
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Configurações de controle
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Parâmetros de controle do seu negócio.
              </p>
            </div>
          </div>
          <form action={salvarConfiguracoes} className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <label htmlFor="diasAlertaValidade" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Alerta de validade (dias)
              </label>
              <input id="diasAlertaValidade" name="diasAlertaValidade" type="number" min={1} max={365} required defaultValue={empresa.dias_alerta_validade} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="diasSemMovimento" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Item parado (dias)
              </label>
              <input id="diasSemMovimento" name="diasSemMovimento" type="number" min={1} max={3650} required defaultValue={empresa.dias_sem_movimento} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="retencaoLogs" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Retenção dos logs (dias)
              </label>
              <input id="retencaoLogs" name="retencaoLogs" type="number" min={30} max={3650} required defaultValue={empresa.retencao_logs_dias} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="limiteAprovacao" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Limite para confirmação (R$)
              </label>
              <input id="limiteAprovacao" name="limiteAprovacao" type="number" min={0} step="0.01" required defaultValue={empresa.limite_aprovacao_inventario} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div className="md:col-span-2 xl:col-span-4 flex flex-wrap justify-end gap-3">
              <button type="submit" className="rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800">
                Salvar configurações
              </button>
            </div>
          </form>
          <div className="mt-6 flex flex-col gap-4 rounded-lg border border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
            <div className="flex gap-3">
              <Archive className="shrink-0 text-slate-500" />
              <div>
                <strong className="text-sm text-slate-900 dark:text-slate-100">
                  Rotina de retenção
                </strong>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Remove logs anteriores ao período configurado e registra a execução.
                </p>
              </div>
            </div>
            <form action={limparLogs}>
              <button type="submit" className="whitespace-nowrap rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                Executar agora
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
