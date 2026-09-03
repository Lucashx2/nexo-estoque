import Link from "next/link";
import {
  ClipboardCheck,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const nomesStatus: Record<string, string> = {
  em_contagem: "Em contagem",
  aguardando_reconciliacao:
    "Aguardando reconciliação",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

const nomesTipos: Record<string, string> = {
  ciclico: "Cíclico",
  geral: "Geral",
  extraordinario: "Extraordinário",
};

const data = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
});

const frequenciaPorClasse = {
  A: 7,
  B: 14,
  C: 30,
} as const;

const descricaoFrequencia = {
  A: "Semanal",
  B: "Quinzenal",
  C: "Mensal",
} as const;

function primeiraRelacao<T>(
  relacao: T | T[] | null,
) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

function classeStatus(status: string) {
  if (status === "concluido") {
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
  }

  if (status === "aguardando_reconciliacao") {
    return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
  }

  if (status === "cancelado") {
    return "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  }

  return "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300";
}

export default async function InventarioPage() {
  const supabase = await createClient();

  const [
    { data: inventarios },
    { data: produtosClassificados },
    { data: contagensConcluidas },
  ] = await Promise.all([
    supabase
      .from("inventarios")
      .select(`
        id,
        titulo,
        tipo,
        status,
        agendada_para,
        iniciado_em,
        locais_estoque (
          nome
        ),
        inventario_itens (
          id,
          status,
          divergencia
        )
      `)
      .order("criado_em", {
        ascending: false,
      }),

    supabase
      .from("produtos")
      .select("id, classe_abc")
      .eq("ativo", true)
      .not("classe_abc", "is", null),

    supabase
      .from("inventario_itens")
      .select(`
        produto_id,
        inventarios!inner (
          status,
          concluido_em
        )
      `)
      .eq("inventarios.status", "concluido"),
  ]);

  const ultimaContagemPorProduto = new Map<
    string,
    string
  >();

  contagensConcluidas?.forEach((contagem) => {
    const inventario = primeiraRelacao(
      contagem.inventarios,
    );
    const concluidoEm = inventario?.concluido_em;

    if (!concluidoEm) {
      return;
    }

    const ultima = ultimaContagemPorProduto.get(
      contagem.produto_id,
    );

    if (!ultima || concluidoEm > ultima) {
      ultimaContagemPorProduto.set(
        contagem.produto_id,
        concluidoEm,
      );
    }
  });

  // A data é calculada uma vez na abertura da página.
  // eslint-disable-next-line react-hooks/purity
  const hoje = Date.now();
  const prioridades = {
    A: { total: 0, pendentes: 0 },
    B: { total: 0, pendentes: 0 },
    C: { total: 0, pendentes: 0 },
  };

  produtosClassificados?.forEach((produto) => {
    const classe = produto.classe_abc as
      | keyof typeof frequenciaPorClasse
      | null;

    if (!classe) {
      return;
    }

    prioridades[classe].total += 1;

    const ultima = ultimaContagemPorProduto.get(
      produto.id,
    );
    const prazo = ultima
      ? new Date(ultima).getTime() +
        frequenciaPorClasse[classe] * 86_400_000
      : 0;

    if (!ultima || prazo <= hoje) {
      prioridades[classe].pendentes += 1;
    }
  });

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
            Acurácia do estoque
          </p>

          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
            Inventário
          </h1>

          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Organize contagens cíclicas e trate
            divergências de forma rastreável.
          </p>
        </div>

        <Link
          href="/inventario/novo"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
        >
          <Plus size={19} />
          Nova contagem
        </Link>
      </header>

      <section className="mb-6 grid gap-4 md:grid-cols-3">
        {(["A", "B", "C"] as const).map(
          (classe) => (
            <article
              key={classe}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Classe {classe}
                </span>

                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {descricaoFrequencia[classe]}
                </span>
              </div>

              <strong className="mt-4 block text-2xl text-slate-900 dark:text-slate-100">
                {prioridades[classe].pendentes}
              </strong>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                de {prioridades[classe].total} produto(s)
                aguardando contagem
              </p>
            </article>
          ),
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 p-6 dark:border-slate-800">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Contagens registradas
          </h2>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {inventarios?.length ?? 0} inventário(s)
          </p>
        </div>

        {!inventarios?.length ? (
          <div className="p-12 text-center">
            <ClipboardCheck
              size={38}
              className="mx-auto text-slate-400"
            />

            <p className="mt-4 font-medium text-slate-700 dark:text-slate-300">
              Nenhuma contagem iniciada
            </p>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Crie uma lista para conferir o saldo
              físico dos produtos.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">
                    Contagem
                  </th>
                  <th className="px-6 py-4">
                    Local
                  </th>
                  <th className="px-6 py-4">
                    Tipo
                  </th>
                  <th className="px-6 py-4">
                    Itens
                  </th>
                  <th className="px-6 py-4">
                    Divergências
                  </th>
                  <th className="px-6 py-4">
                    Status
                  </th>
                  <th className="px-6 py-4" />
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {inventarios.map((inventario) => {
                  const itens =
                    inventario.inventario_itens ?? [];

                  const divergencias = itens.filter(
                    (item) =>
                      Number(item.divergencia ?? 0) !== 0,
                  ).length;

                  return (
                    <tr key={inventario.id}>
                      <td className="px-6 py-4">
                        <strong className="block text-sm text-slate-900 dark:text-slate-100">
                          {inventario.titulo}
                        </strong>

                        <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                          Iniciado em{" "}
                          {data.format(
                            new Date(
                              inventario.iniciado_em,
                            ),
                          )}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                        {primeiraRelacao(
                          inventario.locais_estoque,
                        )?.nome}
                      </td>

                      <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                        {nomesTipos[inventario.tipo] ??
                          inventario.tipo}
                      </td>

                      <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                        {itens.length}
                      </td>

                      <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                        {divergencias}
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${classeStatus(
                            inventario.status,
                          )}`}
                        >
                          {nomesStatus[
                            inventario.status
                          ] ?? inventario.status}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/inventario/${inventario.id}`}
                          className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400"
                        >
                          Abrir
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
