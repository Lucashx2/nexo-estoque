import { createClient } from "@/lib/supabase/server";

function primeiraRelacao<T>(relacao: T | T[] | null) {
  return Array.isArray(relacao)
    ? relacao[0] ?? null
    : relacao;
}

function campoCsv(valor: unknown) {
  const texto = valor === null || valor === undefined
    ? ""
    : String(valor);

  return `"${texto.replaceAll('"', '""')}"`;
}

function gerarCsv(cabecalho: string[], linhas: unknown[][]) {
  return [
    cabecalho.map(campoCsv).join(";"),
    ...linhas.map((linha) => linha.map(campoCsv).join(";")),
  ].join("\r\n");
}

export async function GET(
  _request: Request,
  context: RouteContext<"/relatorios/exportar/[tipo]">,
) {
  const { tipo } = await context.params;
  const supabase = await createClient();
  const { data: autenticacao } =
    await supabase.auth.getClaims();

  if (!autenticacao?.claims?.sub) {
    return new Response("Não autorizado", { status: 401 });
  }

  if (tipo === "backup") {
    const { data: administrador } = await supabase.rpc(
      "usuario_tem_papel",
      { codigo_papel: "administrador" },
    );

    if (!administrador) {
      return new Response("Acesso restrito", { status: 403 });
    }

    const tabelas = [
      "empresas",
      "usuarios",
      "papeis",
      "usuario_papeis",
      "categorias",
      "unidades_medida",
      "fornecedores",
      "produtos",
      "produtos_fornecedores",
      "locais_estoque",
      "saldos_estoque",
      "lotes",
      "movimentos_estoque",
      "inventarios",
      "inventario_itens",
      "parametros_estoque",
      "pedidos_compra",
      "pedidos_compra_itens",
      "logs_auditoria",
    ];

    const conteudo: Record<string, unknown[]> = {};

    for (const tabela of tabelas) {
      const { data, error } = await supabase
        .from(tabela)
        .select("*");

      if (error) {
        return new Response(
          "Não foi possível gerar o backup",
          { status: 500 },
        );
      }

      conteudo[tabela] = data ?? [];
    }

    const resumo = Object.fromEntries(
      Object.entries(conteudo).map(
        ([tabela, registros]) => [
          tabela,
          registros.length,
        ],
      ),
    );
    const { error: erroAuditoria } = await supabase.rpc(
      "registrar_exportacao_backup",
      { p_resumo: resumo },
    );

    if (erroAuditoria) {
      return new Response(
        "Não foi possível registrar o backup",
        { status: 500 },
      );
    }

    const agora = new Date();
    const dataArquivo = agora.toISOString().slice(0, 10);
    const backup = JSON.stringify(
      {
        sistema: "Nexo Estoque",
        versao: 1,
        gerado_em: agora.toISOString(),
        dados: conteudo,
      },
      null,
      2,
    );

    return new Response(backup, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition":
          `attachment; filename="nexo-backup-${dataArquivo}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  let cabecalho: string[] = [];
  let linhas: unknown[][] = [];

  if (tipo === "estoque") {
    const { data } = await supabase
      .from("visao_posicao_estoque")
      .select("*")
      .order("descricao");

    cabecalho = [
      "SKU", "GTIN", "Descrição", "Categoria", "Unidade",
      "Classe ABC", "Saldo", "Reservado", "Disponível",
      "Estoque mínimo", "Custo médio", "Valor em estoque",
      "Situação", "Última movimentação",
    ];
    linhas = data?.map((item) => [
      item.sku,
      item.gtin,
      item.descricao,
      item.categoria,
      item.unidade_sigla,
      item.classe_abc,
      item.quantidade_atual,
      item.quantidade_reservada,
      item.quantidade_disponivel,
      item.estoque_minimo,
      item.custo_medio,
      item.valor_estoque,
      item.situacao,
      item.ultima_movimentacao,
    ]) ?? [];
  } else if (tipo === "movimentos") {
    const { data } = await supabase
      .from("movimentos_estoque")
      .select(`
        criado_em, tipo, quantidade, saldo_anterior,
        saldo_posterior, custo_unitario, documento_origem,
        justificativa, produtos (sku, descricao),
        locais_estoque (nome), usuarios (nome),
        lotes (numero_lote)
      `)
      .order("criado_em", { ascending: false });

    cabecalho = [
      "Data", "Tipo", "SKU", "Produto", "Local", "Lote",
      "Quantidade", "Saldo anterior", "Saldo posterior", "Custo",
      "Documento", "Justificativa", "Responsável",
    ];
    linhas = data?.map((item) => {
      const produto = primeiraRelacao(item.produtos);
      return [
        item.criado_em,
        item.tipo,
        produto?.sku,
        produto?.descricao,
        primeiraRelacao(item.locais_estoque)?.nome,
        primeiraRelacao(item.lotes)?.numero_lote,
        item.quantidade,
        item.saldo_anterior,
        item.saldo_posterior,
        item.custo_unitario,
        item.documento_origem,
        item.justificativa,
        primeiraRelacao(item.usuarios)?.nome,
      ];
    }) ?? [];
  } else if (tipo === "inventarios") {
    const { data } = await supabase
      .from("inventario_itens")
      .select(`
        saldo_sistema, quantidade_contada, divergencia,
        percentual_divergencia, valor_divergencia, status,
        causa_divergencia, observacao_reconciliacao,
        produtos (sku, descricao),
        inventarios (titulo, tipo, status, agendada_para,
          locais_estoque (nome))
      `);

    cabecalho = [
      "Inventário", "Tipo", "Status", "Data planejada", "Local",
      "SKU", "Produto", "Saldo do sistema", "Contagem", "Divergência",
      "Divergência percentual", "Valor da divergência", "Situação do item",
      "Causa", "Observação",
    ];
    linhas = data?.map((item) => {
      const inventario = primeiraRelacao(item.inventarios);
      const produto = primeiraRelacao(item.produtos);
      return [
        inventario?.titulo,
        inventario?.tipo,
        inventario?.status,
        inventario?.agendada_para,
        primeiraRelacao(inventario?.locais_estoque ?? null)?.nome,
        produto?.sku,
        produto?.descricao,
        item.saldo_sistema,
        item.quantidade_contada,
        item.divergencia,
        item.percentual_divergencia,
        item.valor_divergencia,
        item.status,
        item.causa_divergencia,
        item.observacao_reconciliacao,
      ];
    }) ?? [];
  } else if (tipo === "compras") {
    const { data } = await supabase
      .from("pedidos_compra")
      .select(`
        numero, status, previsao_entrega, valor_total, criado_em,
        aprovado_em, enviado_em, primeiro_recebimento_em,
        recebido_em, encerrado_em, fornecedores (
          razao_social, nome_fantasia
        )
      `)
      .order("criado_em", { ascending: false });

    cabecalho = [
      "Número", "Fornecedor", "Status", "Valor", "Previsão",
      "Criação", "Aprovação", "Envio", "Primeiro recebimento",
      "Recebimento total", "Encerramento",
    ];
    linhas = data?.map((item) => {
      const fornecedor = primeiraRelacao(item.fornecedores);
      return [
        item.numero,
        fornecedor?.nome_fantasia || fornecedor?.razao_social,
        item.status,
        item.valor_total,
        item.previsao_entrega,
        item.criado_em,
        item.aprovado_em,
        item.enviado_em,
        item.primeiro_recebimento_em,
        item.recebido_em,
        item.encerrado_em,
      ];
    }) ?? [];
  } else if (tipo === "auditoria") {
    const { data } = await supabase
      .from("logs_auditoria")
      .select(`
        criado_em, acao, tabela_alvo, registro_id,
        dados_anteriores, dados_novos, justificativa,
        usuarios (nome, email)
      `)
      .order("criado_em", { ascending: false });

    cabecalho = [
      "Data", "Responsável", "E-mail", "Ação", "Tabela",
      "Registro", "Dados anteriores", "Dados novos", "Justificativa",
    ];
    linhas = data?.map((item) => {
      const usuario = primeiraRelacao(item.usuarios);
      return [
        item.criado_em,
        usuario?.nome,
        usuario?.email,
        item.acao,
        item.tabela_alvo,
        item.registro_id,
        JSON.stringify(item.dados_anteriores),
        JSON.stringify(item.dados_novos),
        item.justificativa,
      ];
    }) ?? [];
  } else {
    return new Response("Relatório não encontrado", { status: 404 });
  }

  const csv = `\uFEFF${gerarCsv(cabecalho, linhas)}`;
  const dataArquivo = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        `attachment; filename="nexo-${tipo}-${dataArquivo}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
