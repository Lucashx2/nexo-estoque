"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { obterOrigemAplicacao } from "@/lib/auth/origem";
import { erroCadastro } from "@/lib/auth/validacao";
import { createClient } from "@/lib/supabase/server";

function voltar(tipo: "erro" | "sucesso", mensagem: string): never {
  redirect(`/registro?${tipo}=${encodeURIComponent(mensagem)}`);
}

export async function cadastrar(formData: FormData) {
  const nome = String(formData.get("nome") ?? "").trim();
  const empresa = String(formData.get("empresa") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  const confirmacao = String(formData.get("confirmacao") ?? "");
  const erroValidacao = erroCadastro({
    nome,
    empresa,
    email,
    senha,
    confirmacao,
  });

  if (erroValidacao) {
    voltar("erro", erroValidacao);
  }

  const supabase = await createClient();
  const origem = await obterOrigemAplicacao();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: {
      data: {
        nome,
        empresa_nome: empresa,
      },
      emailRedirectTo: `${origem}/auth/confirm?next=/painel`,
    },
  });

  if (error || !data.user) {
    voltar(
      "erro",
      "Não foi possível criar a conta. Confira os dados ou tente novamente mais tarde.",
    );
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/painel");
  }

  voltar(
    "sucesso",
    "Cadastro recebido. Confira seu e-mail para confirmar a conta e acessar o sistema.",
  );
}
