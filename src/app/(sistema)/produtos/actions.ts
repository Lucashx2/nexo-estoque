"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function mensagemUrl(mensagem: string) {
  return encodeURIComponent(mensagem);
}

function numero(
  formData: FormData,
  campo: string,
  padrao: number,
) {
  const valor = String(
    formData.get(campo) ?? "",
  ).replace(",", ".");

  if (!valor) {
    return padrao;
  }

  return Number(valor);
}

export async function cadastrarProduto(
  formData: FormData,
) {
  const sku = String(
    formData.get("sku") ?? "",
  ).trim();

  const gtin = String(
    formData.get("gtin") ?? "",
  ).trim();

  const descricao = String(
    formData.get("descricao") ?? "",
  ).trim();

  const categoriaId = String(
    formData.get("categoriaId") ?? "",
  );

  const unidadeMedidaId = String(
    formData.get("unidadeMedidaId") ?? "",
  );

  const custoPadrao = numero(
    formData,
    "custoPadrao",
    0,
  );

  const estoqueMinimo = numero(
    formData,
    "estoqueMinimo",
    0,
  );

  const controlaLote =
    formData.get("controlaLote") === "on";

  const controlaValidade =
    formData.get("controlaValidade") === "on";

  const fornecedorInformado = String(
    formData.get("fornecedorId") ?? "",
  );

  const fornecedorId =
    fornecedorInformado || null;

  const codigoFornecedor = String(
    formData.get("codigoFornecedor") ?? "",
  ).trim();

  const custoAtualInformado = String(
    formData.get("custoAtual") ?? "",
  );

  const custoAtual = custoAtualInformado
    ? numero(formData, "custoAtual", 0)
    : null;

  const loteMinimo = numero(
    formData,
    "loteMinimo",
    1,
  );

  const leadTimeInformado = String(
    formData.get("leadTimeDias") ?? "",
  );

  const leadTimeDias = leadTimeInformado
    ? numero(formData, "leadTimeDias", 0)
    : null;

  if (sku.length < 1 || sku.length > 50) {
    redirect(
      `/produtos/novo?erro=${mensagemUrl(
        "O SKU deve possuir entre 1 e 50 caracteres.",
      )}`,
    );
  }

  if (
    descricao.length < 2 ||
    descricao.length > 200
  ) {
    redirect(
      `/produtos/novo?erro=${mensagemUrl(
        "A descrição deve possuir entre 2 e 200 caracteres.",
      )}`,
    );
  }

  if (!categoriaId || !unidadeMedidaId) {
    redirect(
      `/produtos/novo?erro=${mensagemUrl(
        "Selecione a categoria e a unidade.",
      )}`,
    );
  }

  if (
    !Number.isFinite(custoPadrao) ||
    custoPadrao < 0
  ) {
    redirect(
      `/produtos/novo?erro=${mensagemUrl(
        "Informe um custo padrão válido.",
      )}`,
    );
  }

  if (
    !Number.isFinite(estoqueMinimo) ||
    estoqueMinimo < 0
  ) {
    redirect(
      `/produtos/novo?erro=${mensagemUrl(
        "Informe um estoque mínimo válido.",
      )}`,
    );
  }

  if (controlaValidade && !controlaLote) {
    redirect(
      `/produtos/novo?erro=${mensagemUrl(
        "O controle de validade exige controle por lote.",
      )}`,
    );
  }

  const supabase = await createClient();

  const { data: autenticacao } =
    await supabase.auth.getClaims();

  if (!autenticacao?.claims?.sub) {
    redirect("/login");
  }

  const { error } = await supabase.rpc(
    "cadastrar_produto",
    {
      p_sku: sku,
      p_gtin: gtin || null,
      p_descricao: descricao,
      p_categoria_id: categoriaId,
      p_unidade_medida_id:
        unidadeMedidaId,
      p_custo_padrao: custoPadrao,
      p_estoque_minimo: estoqueMinimo,
      p_controla_lote: controlaLote,
      p_controla_validade:
        controlaValidade,
      p_fornecedor_id: fornecedorId,
      p_codigo_fornecedor:
        codigoFornecedor || null,
      p_custo_atual: custoAtual,
      p_lote_minimo: loteMinimo,
      p_lead_time_dias: leadTimeDias,
    },
  );

  if (error) {
    const detalhes =
      `${error.message} ${error.details ?? ""}`;

    let mensagem =
      "Não foi possível cadastrar o produto.";

    if (
      detalhes.includes(
        "produtos_empresa_sku_unico",
      )
    ) {
      mensagem =
        "Já existe um produto com esse SKU.";
    } else if (
      detalhes.includes(
        "produtos_empresa_gtin_unico",
      )
    ) {
      mensagem =
        "Já existe um produto com esse GTIN.";
    } else if (
      detalhes.includes(
        "produtos_gtin_valido",
      )
    ) {
      mensagem =
        "O GTIN informado não é válido.";
    } else if (
      detalhes.includes(
        "unidade não permite",
      )
    ) {
      mensagem =
        "A unidade selecionada não permite quantidades fracionadas.";
    }

    redirect(
      `/produtos/novo?erro=${mensagemUrl(
        mensagem,
      )}`,
    );
  }

  revalidatePath("/produtos");
  revalidatePath("/painel");

  redirect(
    `/produtos?sucesso=${mensagemUrl(
      "Produto cadastrado com sucesso.",
    )}`,
  );
}

export async function atualizarProduto(formData: FormData) {
  const produtoId = String(formData.get("produtoId") ?? "");
  const sku = String(formData.get("sku") ?? "").trim();
  const gtin = String(formData.get("gtin") ?? "").trim();
  const descricao = String(formData.get("descricao") ?? "").trim();
  const categoriaId = String(formData.get("categoriaId") ?? "");
  const unidadeMedidaId = String(
    formData.get("unidadeMedidaId") ?? "",
  );
  const custoPadrao = numero(formData, "custoPadrao", 0);
  const estoqueMinimo = numero(formData, "estoqueMinimo", 0);
  const controlaLote = formData.get("controlaLote") === "on";
  const controlaValidade =
    formData.get("controlaValidade") === "on";
  const ativo = formData.get("ativo") === "on";

  const voltar = (mensagem: string): never => {
    redirect(
      `/produtos/${produtoId}/editar?erro=${mensagemUrl(mensagem)}`,
    );
  };

  if (!produtoId || !sku || descricao.length < 2) {
    voltar("Preencha a identificação do produto.");
  }

  if (!categoriaId || !unidadeMedidaId) {
    voltar("Selecione a categoria e a unidade.");
  }

  if (
    !Number.isFinite(custoPadrao) ||
    custoPadrao < 0 ||
    !Number.isFinite(estoqueMinimo) ||
    estoqueMinimo < 0
  ) {
    voltar("Informe custos e estoque mínimo válidos.");
  }

  if (controlaValidade && !controlaLote) {
    voltar("O controle de validade exige controle por lote.");
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("atualizar_produto", {
    p_produto_id: produtoId,
    p_sku: sku,
    p_gtin: gtin || null,
    p_descricao: descricao,
    p_categoria_id: categoriaId,
    p_unidade_medida_id: unidadeMedidaId,
    p_custo_padrao: custoPadrao,
    p_estoque_minimo: estoqueMinimo,
    p_controla_lote: controlaLote,
    p_controla_validade: controlaValidade,
    p_ativo: ativo,
  });

  if (error) {
    const detalhes = error.message.toLowerCase();
    let mensagem = "Não foi possível atualizar o produto.";

    if (detalhes.includes("sku") || detalhes.includes("gtin")) {
      mensagem = "O SKU ou GTIN já pertence a outro produto.";
    } else if (detalhes.includes("não podem mudar")) {
      mensagem =
        "A unidade e o controle de lote não podem mudar após movimentações.";
    } else if (detalhes.includes("fracionado")) {
      mensagem = "A unidade não permite estoque mínimo fracionado.";
    }

    voltar(mensagem);
  }

  revalidatePath("/produtos");
  revalidatePath(`/produtos/${produtoId}`);
  revalidatePath("/compras");
  revalidatePath("/painel");
  redirect(
    `/produtos/${produtoId}?sucesso=${mensagemUrl(
      "Produto atualizado.",
    )}`,
  );
}

export async function salvarVinculoFornecedor(
  formData: FormData,
) {
  const produtoId = String(formData.get("produtoId") ?? "");
  const fornecedorId = String(
    formData.get("fornecedorId") ?? "",
  );
  const codigoFornecedor = String(
    formData.get("codigoFornecedor") ?? "",
  ).trim();
  const custoAtual = numero(formData, "custoAtual", 0);
  const loteMinimo = numero(formData, "loteMinimo", 1);
  const leadTimeInformado = String(
    formData.get("leadTimeDias") ?? "",
  );
  const leadTimeDias = leadTimeInformado
    ? numero(formData, "leadTimeDias", 0)
    : null;
  const fornecedorPadrao =
    formData.get("fornecedorPadrao") === "on";

  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "salvar_vinculo_fornecedor",
    {
      p_produto_id: produtoId,
      p_fornecedor_id: fornecedorId,
      p_codigo_fornecedor: codigoFornecedor || null,
      p_custo_atual: custoAtual,
      p_lote_minimo: loteMinimo,
      p_lead_time_dias: leadTimeDias,
      p_fornecedor_padrao: fornecedorPadrao,
    },
  );

  if (error) {
    redirect(
      `/produtos/${produtoId}/editar?erro=${mensagemUrl(
        error.message.toLowerCase().includes("fracionado")
          ? "A unidade não permite lote mínimo fracionado."
          : "Não foi possível salvar o vínculo do fornecedor.",
      )}`,
    );
  }

  revalidatePath(`/produtos/${produtoId}`);
  revalidatePath(`/produtos/${produtoId}/editar`);
  revalidatePath("/compras");
  redirect(
    `/produtos/${produtoId}/editar?sucesso=${mensagemUrl(
      "Fornecedor vinculado.",
    )}`,
  );
}

export async function removerVinculoFornecedor(
  formData: FormData,
) {
  const produtoId = String(formData.get("produtoId") ?? "");
  const fornecedorId = String(
    formData.get("fornecedorId") ?? "",
  );
  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "remover_vinculo_fornecedor",
    {
      p_produto_id: produtoId,
      p_fornecedor_id: fornecedorId,
    },
  );

  if (error) {
    redirect(
      `/produtos/${produtoId}/editar?erro=${mensagemUrl(
        error.message.toLowerCase().includes("pedido aberto")
          ? "Existe um pedido em aberto para este fornecedor."
          : "Não foi possível remover o vínculo.",
      )}`,
    );
  }

  revalidatePath(`/produtos/${produtoId}`);
  revalidatePath(`/produtos/${produtoId}/editar`);
  revalidatePath("/compras");
  redirect(
    `/produtos/${produtoId}/editar?sucesso=${mensagemUrl(
      "Vínculo removido.",
    )}`,
  );
}
