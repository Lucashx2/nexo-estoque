"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function mensagemUrl(mensagem: string) {
  return encodeURIComponent(mensagem);
}

function numero(formData: FormData, campo: string) {
  const valor = String(
    formData.get(campo) ?? "",
  )
    .trim()
    .replace(",", ".");

  return Number(valor);
}

export async function registrarEntrada(
  formData: FormData,
) {
  const produtoId = String(
    formData.get("produtoId") ?? "",
  );

  const localId = String(
    formData.get("localId") ?? "",
  );

  const fornecedorId = String(
    formData.get("fornecedorId") ?? "",
  );

  const quantidade = numero(
    formData,
    "quantidade",
  );

  const custoUnitario = numero(
    formData,
    "custoUnitario",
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

  const validade = String(
    formData.get("validade") ?? "",
  );

  const voltar = (
    mensagem: string,
  ): never => {
    redirect(
      `/movimentacoes/entrada?erro=${mensagemUrl(
        mensagem,
      )}`,
    );
  };

  if (!produtoId) {
    voltar("Selecione o produto.");
  }

  if (!localId) {
    voltar("Selecione o local de estoque.");
  }

  if (!fornecedorId) {
    voltar("Selecione o fornecedor.");
  }

  if (
    !Number.isFinite(quantidade) ||
    quantidade <= 0
  ) {
    voltar("Informe uma quantidade válida.");
  }

  if (
    !Number.isFinite(custoUnitario) ||
    custoUnitario < 0
  ) {
    voltar("Informe um custo unitário válido.");
  }

  if (!documentoOrigem) {
    voltar("Informe o documento de origem.");
  }

  if (!justificativa) {
    voltar("Informe a justificativa da entrada.");
  }

  const supabase = await createClient();

  const { data: autenticacao } =
    await supabase.auth.getClaims();

  if (!autenticacao?.claims?.sub) {
    redirect("/login");
  }

  const { error } = await supabase.rpc(
    "registrar_entrada_estoque",
    {
      p_produto_id: produtoId,
      p_local_id: localId,
      p_fornecedor_id: fornecedorId,
      p_quantidade: quantidade,
      p_custo_unitario: custoUnitario,
      p_documento_origem: documentoOrigem,
      p_justificativa: justificativa,
      p_numero_lote: numeroLote || null,
      p_validade: validade || null,
    },
  );

  if (error) {
    const detalhes =
      `${error.message} ${error.details ?? ""}`.toLowerCase();

    let mensagem =
      "Não foi possível registrar a entrada.";

    if (detalhes.includes("sem permissão")) {
      mensagem =
        "Seu usuário não possui permissão para registrar entradas.";
    } else if (
      detalhes.includes("produto inválido")
    ) {
      mensagem =
        "O produto selecionado não está disponível.";
    } else if (
      detalhes.includes(
        "local de estoque inválido",
      )
    ) {
      mensagem =
        "O local de estoque selecionado não está disponível.";
    } else if (
      detalhes.includes("fornecedor inválido")
    ) {
      mensagem =
        "O fornecedor selecionado não está disponível.";
    } else if (
      detalhes.includes("fracionada")
    ) {
      mensagem =
        "Esse produto não permite quantidade fracionada.";
    } else if (
      detalhes.includes(
        "número do lote obrigatório",
      )
    ) {
      mensagem =
        "Informe o número do lote desse produto.";
    } else if (
      detalhes.includes("validade obrigatória")
    ) {
      mensagem =
        "Informe a validade do lote.";
    } else if (
      detalhes.includes("lote vencido")
    ) {
      mensagem =
        "Não é permitido receber um lote vencido.";
    }

    voltar(mensagem);
  }

  revalidatePath("/movimentacoes");
  revalidatePath("/produtos");
  revalidatePath("/painel");

  redirect(
    `/movimentacoes?sucesso=${mensagemUrl(
      "Entrada registrada com sucesso.",
    )}`,
  );
}