"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function redirecionarComErro(mensagem: string): never {
  redirect(`/login?erro=${encodeURIComponent(mensagem)}`);
}

export async function entrar(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");

  if (!email || !senha) {
    redirecionarComErro("Preencha todos os campos");
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
  });

  if (error) {
    redirecionarComErro("E-mail ou senha inválidos");
  }

  const { data: usuario } = await supabase
    .from("usuarios")
    .select("ativo")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!usuario?.ativo) {
    await supabase.auth.signOut();
    redirecionarComErro("Usuário inativo ou sem acesso");
  }

  revalidatePath("/", "layout");
  redirect("/painel");
}
