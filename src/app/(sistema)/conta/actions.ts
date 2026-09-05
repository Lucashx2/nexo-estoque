"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { criarAcessoIsolado, urlAplicacao } from "@/lib/supabase/acesso-isolado";
import { emailValido, erroNovaSenha } from "@/lib/auth/validacao";

function voltar(tipo: "erro" | "sucesso", mensagem: string): never {
  redirect(`/conta?${tipo}=${encodeURIComponent(mensagem)}`);
}

async function confirmarIdentidade(senhaAtual: string) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user?.email) redirect("/login");
  const { data: perfil } = await supabase.from("usuarios").select("ativo").eq("id", user.id).maybeSingle();
  if (!perfil?.ativo) voltar("erro", "Seu acesso não está ativo. Procure o administrador.");
  if (!senhaAtual) voltar("erro", "Informe sua senha atual.");
  const cliente = criarAcessoIsolado();
  const { data, error: erroSenha } = await cliente.auth.signInWithPassword({ email: user.email, password: senhaAtual });
  if (erroSenha || data.user?.id !== user.id) {
    if (data.session) await cliente.auth.signOut({ scope: "local" });
    voltar("erro", "Não foi possível confirmar sua senha atual. Verifique os dados e tente novamente.");
  }
  return { supabase, cliente, user };
}

export async function alterarMinhaSenha(formData: FormData) {
  const senha = String(formData.get("senha") ?? "");
  const senhaAtual = String(formData.get("senhaAtual") ?? "");
  const erro = erroNovaSenha(senha, String(formData.get("confirmacao") ?? ""));
  if (erro) voltar("erro", erro);
  if (senha === senhaAtual) voltar("erro", "Escolha uma senha diferente da atual.");
  const { supabase, cliente } = await confirmarIdentidade(senhaAtual);
  const { error } = await cliente.auth.updateUser({ password: senha });
  if (error) {
    await cliente.auth.signOut({ scope: "local" });
    voltar("erro", "Não foi possível alterar a senha. Confira as regras e tente novamente.");
  }
  const { error: erroSaida } = await cliente.auth.signOut({ scope: "global" });
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect(`/recuperar-senha?sucesso=${encodeURIComponent(erroSaida
    ? "Senha alterada. Entre com a nova senha. Não foi possível encerrar as outras sessões agora."
    : "Senha alterada. Entre novamente com a nova senha.")}`);
}

export async function alterarMeuEmail(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!emailValido(email)) voltar("erro", "Informe um e-mail válido.");
  let origem: string;
  try { origem = urlAplicacao(); } catch { voltar("erro", "O endereço do sistema ainda precisa ser configurado pelo responsável técnico."); }
  const { cliente, user } = await confirmarIdentidade(String(formData.get("senhaAtual") ?? ""));
  if (email === user.email?.toLowerCase()) {
    await cliente.auth.signOut({ scope: "local" });
    voltar("erro", "Informe um endereço diferente do atual.");
  }
  const { error } = await cliente.auth.updateUser({ email }, { emailRedirectTo: `${origem}/conta` });
  await cliente.auth.signOut({ scope: "local" });
  if (error) voltar("erro", "Não foi possível solicitar a troca. Confira o endereço e tente novamente mais tarde.");
  revalidatePath("/conta");
  voltar("sucesso", "Solicitação registrada. Confira as mensagens no e-mail atual e no novo e confirme pelos links recebidos. O endereço só muda após as confirmações exigidas.");
}
