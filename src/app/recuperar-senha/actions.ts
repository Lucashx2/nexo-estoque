"use server";

import { redirect } from "next/navigation";
import { obterOrigemAplicacao } from "@/lib/auth/origem";
import { emailValido } from "@/lib/auth/validacao";
import { createClient } from "@/lib/supabase/server";

function voltar(tipo: "erro" | "sucesso", mensagem: string): never {
  redirect(`/recuperar-senha?${tipo}=${encodeURIComponent(mensagem)}`);
}

function mensagemErroRecuperacao(
  error: { code?: string; message: string; status?: number },
) {
  const detalhes = `${error.code ?? ""} ${error.message}`.toLowerCase();

  if (
    detalhes.includes("email address not authorized") ||
    detalhes.includes("email_address_not_authorized")
  ) {
    return "O serviço de e-mail padrão não autoriza esse destinatário. Adicione o endereço à equipe do projeto ou configure um SMTP próprio.";
  }

  if (error.status === 429 || detalhes.includes("rate limit")) {
    return "O limite temporário de e-mails foi atingido. Aguarde alguns minutos e tente novamente.";
  }

  if (
    detalhes.includes("redirect") &&
    (detalhes.includes("allow") || detalhes.includes("not allowed"))
  ) {
    return "O endereço de retorno não está autorizado no Supabase. Revise as URLs de redirecionamento do projeto.";
  }

  return "Não foi possível enviar o e-mail agora. Aguarde um pouco e tente novamente.";
}

export async function solicitarRecuperacao(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!emailValido(email)) {
    voltar("erro", "Informe um e-mail válido.");
  }

  const supabase = await createClient();
  const origem = await obterOrigemAplicacao();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origem}/auth/confirm?next=/redefinir-senha`,
  });

  if (error) {
    console.error("Falha ao solicitar recuperação de senha", {
      code: error.code,
      status: error.status,
      message: error.message,
    });
    voltar("erro", mensagemErroRecuperacao(error));
  }

  voltar(
    "sucesso",
    "Se o endereço estiver cadastrado, você receberá um link para criar uma nova senha. Confira também o spam.",
  );
}
