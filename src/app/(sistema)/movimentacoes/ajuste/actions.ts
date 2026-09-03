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

export async function registrarAjuste(
  formData: FormData,
) {
  const produtoId = String(
    formData.get("produtoId") ?? "",
  );
  const localId = String(formData.get("localId") ?? "");
  const loteInformado = String(
    formData.get("loteId") ?? "",
  );
  const loteId =
    loteInformado && loteInformado !== "novo"
      ? loteInformado
      : null;
  const natureza = String(
    formData.get("natureza") ?? "",
  );
  const quantidade = numero(formData, "quantidade");
  const causa = String(formData.get("causa") ?? "");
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

  const voltar = (mensagem: string): never => {
    redirect(
      `/movimentacoes/ajuste?erro=${mensagemUrl(mensagem)}`,
    );
  };

  if (!produtoId) {
    voltar("Selecione o produto.");
  }

  if (!localId) {
    voltar("Selecione o local de estoque.");
  }

  if (natureza !== "entrada" && natureza !== "saida") {
    voltar("Selecione a natureza do ajuste.");
  }

  if (!Number.isFinite(quantidade) || quantidade <= 0) {
    voltar("Informe uma quantidade válida.");
  }

  if (!causa) {
    voltar("Selecione a causa do ajuste.");
  }

  if (!documentoOrigem) {
    voltar("Informe o documento de referência.");
  }

  if (!justificativa) {
    voltar("Informe a justificativa do ajuste.");
  }

  const supabase = await createClient();
  const { data: autenticacao } =
    await supabase.auth.getClaims();

  if (!autenticacao?.claims?.sub) {
    redirect("/login");
  }

  const { error } = await supabase.rpc(
    "registrar_ajuste_estoque",
    {
      p_produto_id: produtoId,
      p_local_id: localId,
      p_lote_id: loteId,
      p_natureza: natureza,
      p_quantidade: quantidade,
      p_causa: causa,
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
      "Não foi possível registrar o ajuste.";

    if (detalhes.includes("perfil gestor")) {
      mensagem =
        "O ajuste manual exige perfil de gestor ou administrador.";
    } else if (detalhes.includes("saldo insuficiente")) {
      mensagem =
        "A quantidade é maior que o saldo disponível.";
    } else if (detalhes.includes("fracionada")) {
      mensagem =
        "Esse produto não permite quantidade fracionada.";
    } else if (detalhes.includes("selecione o lote")) {
      mensagem = "Selecione o lote que será ajustado.";
    } else if (detalhes.includes("número do lote")) {
      mensagem = "Informe o número do novo lote.";
    } else if (detalhes.includes("validade")) {
      mensagem =
        detalhes.includes("vencido")
          ? "Não é permitido incluir um lote vencido."
          : "Informe a validade do novo lote.";
    } else if (detalhes.includes("inventário")) {
      mensagem =
        "O produto está bloqueado por um inventário em andamento.";
    }

    voltar(mensagem);
  }

  revalidatePath("/movimentacoes");
  revalidatePath("/produtos");
  revalidatePath("/painel");

  redirect(
    `/movimentacoes?sucesso=${mensagemUrl(
      "Ajuste registrado com sucesso.",
    )}`,
  );
}
