"use server";

import { redirect } from "next/navigation";
import { erroNovaSenha } from "@/lib/auth/validacao";
import { createClient } from "@/lib/supabase/server";

function voltarComErro(mensagem: string): never {
  redirect(`/redefinir-senha?erro=${encodeURIComponent(mensagem)}`);
}

export async function redefinirSenha(formData: FormData) {
  const senha = String(formData.get("senha") ?? "");
  const confirmacao = String(formData.get("confirmacao") ?? "");
  const erroValidacao = erroNovaSenha(senha, confirmacao);

  if (erroValidacao) {
    voltarComErro(erroValidacao);
  }

  const supabase = await createClient();
  const { data: autenticacao } = await supabase.auth.getClaims();
  const usuarioId = autenticacao?.claims?.sub;

  if (!usuarioId) {
    redirect(
      "/recuperar-senha?erro=" +
        encodeURIComponent("O link expirou ou já foi usado. Solicite um novo e-mail."),
    );
  }

  const { data: usuario } = await supabase
    .from("usuarios")
    .select("ativo")
    .eq("id", usuarioId)
    .maybeSingle();

  if (!usuario?.ativo) {
    await supabase.auth.signOut();
    redirect(
      "/login?erro=" +
        encodeURIComponent("Esta conta está inativa ou sem acesso ao sistema."),
    );
  }

  const { error } = await supabase.auth.updateUser({ password: senha });

  if (error) {
    voltarComErro("Não foi possível salvar a nova senha. Tente novamente.");
  }

  await supabase.auth.signOut({ scope: "global" });
  redirect(
    "/login?sucesso=" +
      encodeURIComponent("Senha alterada. Entre com a sua nova senha."),
  );
}
