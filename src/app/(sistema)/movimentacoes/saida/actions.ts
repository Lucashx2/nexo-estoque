"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function mensagemUrl(mensagem: string) {
  return encodeURIComponent(mensagem);
}

// Converte campos numéricos do formulário.
function numero(formData: FormData, campo: string) {
  const valor = String(
    formData.get(campo) ?? "",
  )
    .trim()
    .replace(",", ".");

  return Number(valor);
}

export async function registrarSaida(
  formData: FormData,
) {
  const produtoId = String(
    formData.get("produtoId") ?? "",
  );

  const localId = String(
    formData.get("localId") ?? "",
  );

  const loteInformado = String(
    formData.get("loteId") ?? "",
  );

  const loteId = loteInformado || null;

  const quantidade = numero(
    formData,
    "quantidade",
  );

  const documentoOrigem = String(
    formData.get("documentoOrigem") ?? "",
  ).trim();

  const justificativa = String(
    formData.get("justificativa") ?? "",
  ).trim();

  const voltar = (
    mensagem: string,
  ): never => {
    redirect(
      `/movimentacoes/saida?erro=${mensagemUrl(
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

  if (
    !Number.isFinite(quantidade) ||
    quantidade <= 0
  ) {
    voltar("Informe uma quantidade válida.");
  }

  if (!documentoOrigem) {
    voltar("Informe o documento de origem.");
  }

  if (!justificativa) {
    voltar("Informe a justificativa da saída.");
  }

  const supabase = await createClient();

  const { data: autenticacao } =
    await supabase.auth.getClaims();

  if (!autenticacao?.claims?.sub) {
    redirect("/login");
  }

  const { error } = await supabase.rpc(
    "registrar_saida_estoque",
    {
      p_produto_id: produtoId,
      p_local_id: localId,
      p_lote_id: loteId,
      p_quantidade: quantidade,
      p_documento_origem: documentoOrigem,
      p_justificativa: justificativa,
    },
  );

  if (error) {
    const detalhes =
      `${error.message} ${error.details ?? ""}`.toLowerCase();

    let mensagem =
      "Não foi possível registrar a saída.";

    if (detalhes.includes("sem permissão")) {
      mensagem =
        "Seu usuário não possui permissão para registrar saídas.";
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
        "O local selecionado não está disponível.";
    } else if (
      detalhes.includes(
        "produto sem saldo",
      )
    ) {
      mensagem =
        "O produto não possui saldo nesse local.";
    } else if (
      detalhes.includes("saldo insuficiente")
    ) {
      mensagem =
        "A quantidade solicitada é maior que o saldo disponível.";
    } else if (
      detalhes.includes("fracionada")
    ) {
      mensagem =
        "Esse produto não permite quantidade fracionada.";
    } else if (
      detalhes.includes("lote obrigatório")
    ) {
      mensagem =
        "Selecione o lote para realizar a saída.";
    } else if (
        detalhes.includes("fefo")
        ) {
        mensagem =
            "Utilize primeiro o lote com vencimento mais próximo.";
    } else if (
      detalhes.includes("lote inválido")
    ) {
      mensagem =
        "O lote selecionado não está disponível.";
    } else if (
      detalhes.includes(
        "quantidade insuficiente no lote",
      )
    ) {
      mensagem =
        "A quantidade solicitada é maior que o saldo do lote.";
    } else if (
      detalhes.includes("lote vencido")
    ) {
      mensagem =
        "Não é permitida a saída de um lote vencido.";
    }

    voltar(mensagem);
  }

  revalidatePath("/movimentacoes");
  revalidatePath("/produtos");
  revalidatePath("/painel");

  redirect(
    `/movimentacoes?sucesso=${mensagemUrl(
      "Saída registrada com sucesso.",
    )}`,
  );
}