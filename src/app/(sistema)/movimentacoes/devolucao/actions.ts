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

export async function registrarDevolucao(
  formData: FormData,
) {
  const tipo = String(formData.get("tipo") ?? "");
  const movimentoOrigemId = String(
    formData.get("movimentoOrigemId") ?? "",
  );
  const quantidade = numero(formData, "quantidade");
  const documentoOrigem = String(
    formData.get("documentoOrigem") ?? "",
  ).trim();
  const justificativa = String(
    formData.get("justificativa") ?? "",
  ).trim();

  const voltar = (mensagem: string): never => {
    redirect(
      `/movimentacoes/devolucao?erro=${mensagemUrl(
        mensagem,
      )}`,
    );
  };

  if (
    tipo !== "cliente" &&
    tipo !== "fornecedor"
  ) {
    voltar("Tipo de devolução inválido.");
  }

  if (!movimentoOrigemId) {
    voltar("Selecione o movimento de origem.");
  }

  if (!Number.isFinite(quantidade) || quantidade <= 0) {
    voltar("Informe uma quantidade válida.");
  }

  if (!documentoOrigem) {
    voltar("Informe o documento da devolução.");
  }

  if (!justificativa) {
    voltar("Informe o motivo da devolução.");
  }

  const supabase = await createClient();
  const { data: autenticacao } =
    await supabase.auth.getClaims();

  if (!autenticacao?.claims?.sub) {
    redirect("/login");
  }

  const funcao =
    tipo === "cliente"
      ? "registrar_devolucao_cliente"
      : "registrar_devolucao_fornecedor";

  const { error } = await supabase.rpc(funcao, {
    p_movimento_origem_id: movimentoOrigemId,
    p_quantidade: quantidade,
    p_documento_origem: documentoOrigem,
    p_justificativa: justificativa,
  });

  if (error) {
    const detalhes =
      `${error.message} ${error.details ?? ""}`.toLowerCase();
    let mensagem =
      "Não foi possível registrar a devolução.";

    if (detalhes.includes("sem permissão")) {
      mensagem =
        "Seu usuário não possui permissão para essa devolução.";
    } else if (detalhes.includes("movimento de")) {
      mensagem =
        "O movimento de origem não está mais disponível.";
    } else if (detalhes.includes("saldo devolvível")) {
      mensagem =
        "A quantidade é maior que o saldo ainda devolvível.";
    } else if (detalhes.includes("saldo insuficiente")) {
      mensagem =
        "O estoque atual não é suficiente para devolver ao fornecedor.";
    } else if (detalhes.includes("fracionada")) {
      mensagem =
        "Esse produto não permite quantidade fracionada.";
    } else if (detalhes.includes("inventário")) {
      mensagem =
        "O produto está bloqueado por um inventário em andamento.";
    }

    voltar(mensagem);
  }

  revalidatePath("/movimentacoes");
  revalidatePath("/movimentacoes/devolucao");
  revalidatePath("/produtos");
  revalidatePath("/painel");

  redirect(
    `/movimentacoes?sucesso=${mensagemUrl(
      "Devolução registrada com sucesso.",
    )}`,
  );
}
