"use server";

import { redirect } from "next/navigation";
import { criarAcessoIsolado } from "@/lib/supabase/acesso-isolado";
import { emailValido, erroNovaSenha } from "@/lib/auth/validacao";

function voltar(tipo: "erro" | "sucesso", mensagem: string): never {
  redirect(`/recuperar-senha?${tipo}=${encodeURIComponent(mensagem)}`);
}

export async function solicitarRecuperacao(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!emailValido(email)) voltar("erro", "Informe um e-mail válido.");
  const cliente = criarAcessoIsolado();
  await cliente.auth.resetPasswordForEmail(email);
  // A resposta não revela se o endereço pertence a um usuário.
  voltar("sucesso", "Se o endereço estiver cadastrado e o envio disponível, você receberá um código. Confira também o spam. Se não chegar, aguarde antes de tentar novamente ou procure o administrador.");
}

export async function redefinirSenha(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = String(formData.get("codigo") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");
  const erroSenha = erroNovaSenha(senha, String(formData.get("confirmacao") ?? ""));
  if (erroSenha) voltar("erro", erroSenha);
  if (!emailValido(email) || !/^[0-9]{6,10}$/.test(token)) {
    voltar("erro", "Informe o e-mail e o código recebido.");
  }
  const cliente = criarAcessoIsolado();
  const { data, error } = await cliente.auth.verifyOtp({ email, token, type: "recovery" });
  if (error || !data.user || !data.session) {
    voltar("erro", "Código inválido, expirado ou já utilizado. Solicite outro código.");
  }
  const { data: perfil } = await cliente.from("usuarios").select("ativo").eq("id", data.user.id).maybeSingle();
  if (!perfil?.ativo) {
    await cliente.auth.signOut({ scope: "local" });
    voltar("erro", "Conta sem acesso ativo. Procure o administrador.");
  }
  const { error: erroAtualizacao } = await cliente.auth.updateUser({ password: senha });
  if (erroAtualizacao) {
    await cliente.auth.signOut({ scope: "local" });
    voltar("erro", "Não foi possível salvar a senha. Use uma senha diferente que atenda às regras e solicite outro código.");
  }
  await cliente.auth.signOut({ scope: "global" });
  voltar("sucesso", "Senha alterada. Entre no sistema com a nova senha. Seu usuário e seu histórico foram preservados.");
}
