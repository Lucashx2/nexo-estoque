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

async function clienteAutenticado() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims?.sub) {
    redirect("/login");
  }

  return supabase;
}

function mensagemBanco(
  erro: { message: string; details?: string | null },
  mensagemPadrao: string,
) {
  const detalhes =
    `${erro.message} ${erro.details ?? ""}`.toLowerCase();

  const mensagens = [
    ["sem permissão", "Seu usuário não possui permissão para esta ação."],
    ["perfil gestor", "A reconciliação deve ser realizada por um gestor."],
    ["itens sem contagem", "Registre a contagem de todos os itens antes de finalizar."],
    ["quantidade fracionada", "A unidade desse produto não permite quantidade fracionada."],
    ["produto bloqueado", "O produto está bloqueado por um inventário em andamento."],
    ["lote encontrado", "Informe o lote encontrado durante a contagem."],
    ["validade do lote", "Informe uma validade válida para o lote."],
    ["saldo negativo", "A reconciliação deixaria o saldo negativo."],
    ["lote negativo", "A reconciliação deixaria o saldo do lote negativo."],
  ];

  return (
    mensagens.find(([trecho]) =>
      detalhes.includes(trecho),
    )?.[1] ?? mensagemPadrao
  );
}

export async function criarInventario(
  formData: FormData,
) {
  const titulo = String(
    formData.get("titulo") ?? "",
  ).trim();

  const localId = String(
    formData.get("localId") ?? "",
  );

  const tipo = String(
    formData.get("tipo") ?? "ciclico",
  );

  const agendadaPara = String(
    formData.get("agendadaPara") ?? "",
  );

  const observacao = String(
    formData.get("observacao") ?? "",
  ).trim();

  const produtoIds = formData
    .getAll("produtoIds")
    .map(String)
    .filter(Boolean);

  const voltar = (mensagem: string): never => {
    redirect(
      `/inventario/novo?erro=${mensagemUrl(
        mensagem,
      )}`,
    );
  };

  if (titulo.length < 3 || titulo.length > 150) {
    voltar("Informe um título entre 3 e 150 caracteres.");
  }

  if (!localId) {
    voltar("Selecione o local de estoque.");
  }

  if (
    !["ciclico", "geral", "extraordinario"].includes(
      tipo,
    )
  ) {
    voltar("Selecione um tipo de inventário válido.");
  }

  if (!produtoIds.length) {
    voltar("Selecione ao menos um produto.");
  }

  const supabase = await clienteAutenticado();

  const { data, error } = await supabase.rpc(
    "criar_inventario",
    {
      p_titulo: titulo,
      p_local_id: localId,
      p_tipo: tipo,
      p_agendada_para: agendadaPara || null,
      p_observacao: observacao || null,
      p_produto_ids: produtoIds,
    },
  );

  if (error) {
    voltar(
      mensagemBanco(
        error,
        "Não foi possível iniciar o inventário.",
      ),
    );
  }

  revalidatePath("/inventario");
  redirect(`/inventario/${data}`);
}

export async function registrarContagem(
  itemId: string,
  inventarioId: string,
  formData: FormData,
) {
  const quantidadeContada = numero(
    formData,
    "quantidadeContada",
  );

  const voltar = (mensagem: string): never => {
    redirect(
      `/inventario/${inventarioId}?erro=${mensagemUrl(
        mensagem,
      )}`,
    );
  };

  if (
    !Number.isFinite(quantidadeContada) ||
    quantidadeContada < 0
  ) {
    voltar("Informe uma quantidade contada válida.");
  }

  const supabase = await clienteAutenticado();
  const { error } = await supabase.rpc(
    "registrar_contagem_inventario",
    {
      p_item_id: itemId,
      p_quantidade_contada: quantidadeContada,
    },
  );

  if (error) {
    voltar(
      mensagemBanco(
        error,
        "Não foi possível registrar a contagem.",
      ),
    );
  }

  revalidatePath(`/inventario/${inventarioId}`);
  redirect(
    `/inventario/${inventarioId}?sucesso=${mensagemUrl(
      "Contagem registrada.",
    )}`,
  );
}

export async function finalizarContagem(
  inventarioId: string,
) {
  const supabase = await clienteAutenticado();
  const { error } = await supabase.rpc(
    "finalizar_contagem_inventario",
    {
      p_inventario_id: inventarioId,
    },
  );

  if (error) {
    redirect(
      `/inventario/${inventarioId}?erro=${mensagemUrl(
        mensagemBanco(
          error,
          "Não foi possível finalizar a contagem.",
        ),
      )}`,
    );
  }

  revalidatePath("/inventario");
  revalidatePath(`/inventario/${inventarioId}`);
  redirect(
    `/inventario/${inventarioId}?sucesso=${mensagemUrl(
      "Contagem finalizada. As divergências estão prontas para reconciliação.",
    )}`,
  );
}

export async function reconciliarItem(
  itemId: string,
  inventarioId: string,
  formData: FormData,
) {
  const causa = String(
    formData.get("causa") ?? "",
  );

  const observacao = String(
    formData.get("observacao") ?? "",
  ).trim();

  const numeroLote = String(
    formData.get("numeroLote") ?? "",
  ).trim();

  const validade = String(
    formData.get("validade") ?? "",
  );

  const voltar = (mensagem: string): never => {
    redirect(
      `/inventario/${inventarioId}?erro=${mensagemUrl(
        mensagem,
      )}`,
    );
  };

  if (!causa) {
    voltar("Selecione a causa da divergência.");
  }

  if (!observacao) {
    voltar("Explique a causa e a decisão do ajuste.");
  }

  const supabase = await clienteAutenticado();
  const { error } = await supabase.rpc(
    "reconciliar_item_inventario",
    {
      p_item_id: itemId,
      p_causa: causa,
      p_observacao: observacao,
      p_numero_lote: numeroLote || null,
      p_validade: validade || null,
    },
  );

  if (error) {
    voltar(
      mensagemBanco(
        error,
        "Não foi possível reconciliar o item.",
      ),
    );
  }

  revalidatePath("/inventario");
  revalidatePath(`/inventario/${inventarioId}`);
  revalidatePath("/movimentacoes");
  revalidatePath("/painel");

  redirect(
    `/inventario/${inventarioId}?sucesso=${mensagemUrl(
      "Divergência reconciliada e saldo ajustado.",
    )}`,
  );
}
