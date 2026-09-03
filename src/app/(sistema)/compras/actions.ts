"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function mensagemUrl(mensagem: string) {
  return encodeURIComponent(mensagem);
}

function numero(formData: FormData, campo: string) {
  return Number(
    String(formData.get(campo) ?? "")
      .trim()
      .replace(",", "."),
  );
}

async function clienteAutenticado() {
  const supabase = await createClient();
  const { data: autenticacao } =
    await supabase.auth.getClaims();

  if (!autenticacao?.claims?.sub) {
    redirect("/login");
  }

  return supabase;
}

function erroCompra(detalhesOriginais: string) {
  const detalhes = detalhesOriginais.toLowerCase();

  if (detalhes.includes("sem permissão")) {
    return "Seu usuário não possui permissão para esta operação.";
  }

  if (detalhes.includes("perfil gestor")) {
    return "A aprovação ou rejeição exige perfil de gestor.";
  }

  if (detalhes.includes("transição")) {
    return "Esta mudança não é permitida no estado atual do pedido.";
  }

  if (detalhes.includes("lote mínimo")) {
    return "Um item está abaixo do lote mínimo do fornecedor.";
  }

  if (detalhes.includes("não vinculado")) {
    return "Um produto não está vinculado ao fornecedor selecionado.";
  }

  if (detalhes.includes("fracionada")) {
    return "Um produto não permite quantidade fracionada.";
  }

  if (detalhes.includes("recebimento inválida")) {
    return "A quantidade recebida é maior que o saldo pendente.";
  }

  if (detalhes.includes("inventário")) {
    return "O produto está bloqueado por inventário em andamento.";
  }

  if (detalhes.includes("lote vencido")) {
    return "Não é permitido receber um lote vencido.";
  }

  return "Não foi possível concluir a operação.";
}

export async function salvarParametrosEstoque(
  formData: FormData,
) {
  const produtoId = String(
    formData.get("produtoId") ?? "",
  );
  const metodo = String(formData.get("metodo") ?? "");
  const mesesMedia = numero(formData, "mesesMedia");
  const alfa = numero(formData, "alfa");
  const fatorServico = numero(formData, "fatorServico");
  const demandaAnual = numero(formData, "demandaAnual");
  const custoPedido = numero(formData, "custoPedido");
  const taxaManutencao =
    numero(formData, "taxaManutencao") / 100;

  const voltar = (mensagem: string): never => {
    redirect(
      `/compras/parametros/${produtoId}?erro=${mensagemUrl(
        mensagem,
      )}`,
    );
  };

  if (!produtoId) {
    redirect(
      `/compras?erro=${mensagemUrl("Produto inválido.")}`,
    );
  }

  if (
    metodo !== "media_movel" &&
    metodo !== "suavizacao_exponencial"
  ) {
    voltar("Selecione o método de previsão.");
  }

  if (
    !Number.isInteger(mesesMedia) ||
    mesesMedia < 2 ||
    mesesMedia > 12
  ) {
    voltar("O período deve possuir entre 2 e 12 meses.");
  }

  if (!Number.isFinite(alfa) || alfa <= 0 || alfa > 1) {
    voltar("O alfa deve estar entre 0,01 e 1.");
  }

  if (
    !Number.isFinite(fatorServico) ||
    fatorServico < 0 ||
    fatorServico > 5
  ) {
    voltar("Informe um fator de serviço válido.");
  }

  if (!Number.isFinite(demandaAnual) || demandaAnual <= 0) {
    voltar("Informe a demanda anual estimada.");
  }

  if (!Number.isFinite(custoPedido) || custoPedido < 0) {
    voltar("Informe um custo de pedido válido.");
  }

  if (
    !Number.isFinite(taxaManutencao) ||
    taxaManutencao <= 0 ||
    taxaManutencao > 1
  ) {
    voltar("A taxa de manutenção deve estar entre 0,01% e 100%.");
  }

  const supabase = await clienteAutenticado();
  const { error } = await supabase.rpc(
    "salvar_parametros_estoque",
    {
      p_produto_id: produtoId,
      p_metodo: metodo,
      p_meses_media: mesesMedia,
      p_alfa: alfa,
      p_fator_servico: fatorServico,
      p_demanda_anual: demandaAnual,
      p_custo_pedido: custoPedido,
      p_taxa_manutencao_anual: taxaManutencao,
    },
  );

  if (error) {
    voltar(erroCompra(`${error.message} ${error.details ?? ""}`));
  }

  revalidatePath("/compras");
  revalidatePath(`/produtos/${produtoId}`);

  redirect(
    `/compras?sucesso=${mensagemUrl(
      "Política de estoque atualizada.",
    )}`,
  );
}

export async function recalcularCurvaAbc() {
  const supabase = await clienteAutenticado();
  const { error } = await supabase.rpc("recalcular_curva_abc");

  if (error) {
    redirect(
      `/compras?erro=${mensagemUrl(
        erroCompra(`${error.message} ${error.details ?? ""}`),
      )}`,
    );
  }

  revalidatePath("/compras");
  revalidatePath("/produtos");

  redirect(
    `/compras?sucesso=${mensagemUrl(
      "Curva ABC recalculada.",
    )}`,
  );
}

export async function criarPedidoSugerido(
  formData: FormData,
) {
  const fornecedorId = String(
    formData.get("fornecedorId") ?? "",
  );
  const produtoId = String(
    formData.get("produtoId") ?? "",
  );
  const quantidade = numero(formData, "quantidade");
  const custoUnitario = numero(formData, "custoUnitario");

  const supabase = await clienteAutenticado();
  const { data, error } = await supabase.rpc(
    "criar_pedido_compra",
    {
      p_fornecedor_id: fornecedorId,
      p_previsao_entrega: null,
      p_condicoes_compra: null,
      p_observacao: "Pedido criado a partir da sugestão de compra.",
      p_itens: [
        {
          produto_id: produtoId,
          quantidade,
          custo_unitario: custoUnitario,
        },
      ],
    },
  );

  if (error || !data) {
    redirect(
      `/compras?erro=${mensagemUrl(
        erroCompra(`${error?.message ?? ""} ${error?.details ?? ""}`),
      )}`,
    );
  }

  revalidatePath("/compras");
  redirect(`/compras/${data}?sucesso=${mensagemUrl("Pedido criado.")}`);
}

export async function criarPedidoCompra(formData: FormData) {
  const fornecedorId = String(
    formData.get("fornecedorId") ?? "",
  );
  const previsaoEntrega = String(
    formData.get("previsaoEntrega") ?? "",
  );
  const condicoesCompra = String(
    formData.get("condicoesCompra") ?? "",
  ).trim();
  const observacao = String(
    formData.get("observacao") ?? "",
  ).trim();
  const itensJson = String(formData.get("itensJson") ?? "[]");

  let itens: unknown;

  try {
    itens = JSON.parse(itensJson);
  } catch {
    redirect(
      `/compras/novo?erro=${mensagemUrl(
        "Não foi possível ler os itens do pedido.",
      )}`,
    );
  }

  if (!fornecedorId || !Array.isArray(itens) || !itens.length) {
    redirect(
      `/compras/novo?erro=${mensagemUrl(
        "Selecione o fornecedor e adicione pelo menos um item.",
      )}`,
    );
  }

  const supabase = await clienteAutenticado();
  const { data, error } = await supabase.rpc(
    "criar_pedido_compra",
    {
      p_fornecedor_id: fornecedorId,
      p_previsao_entrega: previsaoEntrega || null,
      p_condicoes_compra: condicoesCompra || null,
      p_observacao: observacao || null,
      p_itens: itens,
    },
  );

  if (error || !data) {
    redirect(
      `/compras/novo?erro=${mensagemUrl(
        erroCompra(`${error?.message ?? ""} ${error?.details ?? ""}`),
      )}`,
    );
  }

  revalidatePath("/compras");
  redirect(`/compras/${data}?sucesso=${mensagemUrl("Pedido criado.")}`);
}

export async function alterarStatusPedido(formData: FormData) {
  const pedidoId = String(formData.get("pedidoId") ?? "");
  const novoStatus = String(
    formData.get("novoStatus") ?? "",
  );
  const observacao = String(
    formData.get("observacao") ?? "",
  ).trim();

  const supabase = await clienteAutenticado();
  const { error } = await supabase.rpc(
    "alterar_status_pedido_compra",
    {
      p_pedido_id: pedidoId,
      p_novo_status: novoStatus,
      p_observacao: observacao || null,
    },
  );

  if (error) {
    redirect(
      `/compras/${pedidoId}?erro=${mensagemUrl(
        erroCompra(`${error.message} ${error.details ?? ""}`),
      )}`,
    );
  }

  revalidatePath("/compras");
  revalidatePath(`/compras/${pedidoId}`);

  redirect(
    `/compras/${pedidoId}?sucesso=${mensagemUrl(
      "Status atualizado.",
    )}`,
  );
}

export async function receberItemPedido(formData: FormData) {
  const pedidoId = String(formData.get("pedidoId") ?? "");
  const itemId = String(formData.get("itemId") ?? "");
  const localId = String(formData.get("localId") ?? "");
  const quantidadeRecebida = numero(
    formData,
    "quantidadeRecebida",
  );
  const documentoOrigem = String(
    formData.get("documentoOrigem") ?? "",
  ).trim();
  const justificativa = String(
    formData.get("justificativa") ?? "",
  ).trim();
  const numeroLote = String(
    formData.get("numeroLote") ?? "",
  ).trim();
  const validade = String(formData.get("validade") ?? "");

  const supabase = await clienteAutenticado();
  const { error } = await supabase.rpc(
    "receber_item_pedido_compra",
    {
      p_item_id: itemId,
      p_local_id: localId,
      p_quantidade: quantidadeRecebida,
      p_documento_origem: documentoOrigem,
      p_justificativa: justificativa,
      p_numero_lote: numeroLote || null,
      p_validade: validade || null,
    },
  );

  if (error) {
    redirect(
      `/compras/${pedidoId}?erro=${mensagemUrl(
        erroCompra(`${error.message} ${error.details ?? ""}`),
      )}`,
    );
  }

  revalidatePath("/compras");
  revalidatePath(`/compras/${pedidoId}`);
  revalidatePath("/movimentacoes");
  revalidatePath("/produtos");
  revalidatePath("/painel");

  redirect(
    `/compras/${pedidoId}?sucesso=${mensagemUrl(
      "Recebimento registrado.",
    )}`,
  );
}
