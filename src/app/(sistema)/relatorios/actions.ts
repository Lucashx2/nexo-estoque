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
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims?.sub) {
    redirect("/login");
  }

  return supabase;
}

export async function salvarConfiguracoes(
  formData: FormData,
) {
  const diasAlertaValidade = numero(
    formData,
    "diasAlertaValidade",
  );
  const diasSemMovimento = numero(
    formData,
    "diasSemMovimento",
  );
  const retencaoLogs = numero(formData, "retencaoLogs");
  const limiteAprovacao = numero(
    formData,
    "limiteAprovacao",
  );

  const supabase = await clienteAutenticado();
  const { error } = await supabase.rpc(
    "atualizar_configuracoes_empresa",
    {
      p_dias_alerta_validade: diasAlertaValidade,
      p_dias_sem_movimento: diasSemMovimento,
      p_retencao_logs_dias: retencaoLogs,
      p_limite_aprovacao_inventario: limiteAprovacao,
    },
  );

  if (error) {
    const detalhes = error.message.toLowerCase();
    const mensagem = detalhes.includes("administrador")
      ? "As configurações exigem perfil administrador."
      : "Não foi possível salvar as configurações.";

    redirect(`/relatorios?erro=${mensagemUrl(mensagem)}`);
  }

  revalidatePath("/relatorios");
  revalidatePath("/painel");
  redirect(
    `/relatorios?sucesso=${mensagemUrl(
      "Configurações atualizadas.",
    )}`,
  );
}

export async function limparLogs() {
  const supabase = await clienteAutenticado();
  const { data, error } = await supabase.rpc(
    "limpar_logs_auditoria",
  );

  if (error) {
    const mensagem = error.message
      .toLowerCase()
      .includes("administrador")
      ? "A limpeza exige perfil administrador."
      : "Não foi possível executar a retenção de logs.";

    redirect(`/relatorios?erro=${mensagemUrl(mensagem)}`);
  }

  revalidatePath("/relatorios");
  redirect(
    `/relatorios?sucesso=${mensagemUrl(
      `${data ?? 0} registro(s) antigo(s) removido(s).`,
    )}`,
  );
}
