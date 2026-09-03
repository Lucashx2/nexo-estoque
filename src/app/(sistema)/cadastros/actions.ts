"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function mensagemUrl(mensagem: string) {
  return encodeURIComponent(mensagem);
}

async function obterEmpresa() {
  const supabase = await createClient();

  const { data: autenticacao } =
    await supabase.auth.getClaims();

  if (!autenticacao?.claims?.sub) {
    redirect("/login");
  }

  const { data: empresa } = await supabase
    .from("empresas")
    .select("id")
    .single();

  if (!empresa) {
    redirect(
      `/cadastros?erro=${mensagemUrl(
        "Não foi possível identificar a empresa.",
      )}`,
    );
  }

  return {
    supabase,
    empresaId: empresa.id,
  };
}

export async function cadastrarCategoria(
  formData: FormData,
) {
  const nome = String(
    formData.get("nome") ?? "",
  ).trim();

  const descricao = String(
    formData.get("descricao") ?? "",
  ).trim();

  if (nome.length < 2 || nome.length > 100) {
    redirect(
      `/cadastros?aba=categorias&erro=${mensagemUrl(
        "O nome deve possuir entre 2 e 100 caracteres.",
      )}`,
    );
  }

  const { supabase, empresaId } =
    await obterEmpresa();

  const { error } = await supabase
    .from("categorias")
    .insert({
      empresa_id: empresaId,
      nome,
      descricao: descricao || null,
    });

  if (error) {
    const mensagem =
      error.code === "23505"
        ? "Já existe uma categoria com esse nome."
        : "Não foi possível cadastrar a categoria.";

    redirect(
      `/cadastros?aba=categorias&erro=${mensagemUrl(
        mensagem,
      )}`,
    );
  }

  revalidatePath("/cadastros");

  redirect(
    `/cadastros?aba=categorias&sucesso=${mensagemUrl(
      "Categoria cadastrada com sucesso.",
    )}`,
  );
}

export async function alterarStatusCategoria(
  formData: FormData,
) {
  const id = String(formData.get("id") ?? "");
  const ativo = formData.get("ativo") === "true";

  const { supabase } = await obterEmpresa();

  const { error } = await supabase
    .from("categorias")
    .update({
      ativo: !ativo,
    })
    .eq("id", id);

  if (error) {
    redirect(
      `/cadastros?aba=categorias&erro=${mensagemUrl(
        "Não foi possível alterar a categoria.",
      )}`,
    );
  }

  revalidatePath("/cadastros");

  redirect(
    `/cadastros?aba=categorias&sucesso=${mensagemUrl(
      ativo
        ? "Categoria desativada."
        : "Categoria ativada.",
    )}`,
  );
}

export async function cadastrarUnidade(
  formData: FormData,
) {
  const sigla = String(
    formData.get("sigla") ?? "",
  )
    .trim()
    .toUpperCase();

  const nome = String(
    formData.get("nome") ?? "",
  ).trim();

  const permiteFracionamento =
    formData.get("permiteFracionamento") === "on";

  if (sigla.length < 1 || sigla.length > 10) {
    redirect(
      `/cadastros?aba=unidades&erro=${mensagemUrl(
        "A sigla deve possuir entre 1 e 10 caracteres.",
      )}`,
    );
  }

  if (nome.length < 2 || nome.length > 100) {
    redirect(
      `/cadastros?aba=unidades&erro=${mensagemUrl(
        "O nome deve possuir entre 2 e 100 caracteres.",
      )}`,
    );
  }

  const { supabase, empresaId } =
    await obterEmpresa();

  const { error } = await supabase
    .from("unidades_medida")
    .insert({
      empresa_id: empresaId,
      sigla,
      nome,
      permite_fracionamento:
        permiteFracionamento,
    });

  if (error) {
    const mensagem =
      error.code === "23505"
        ? "Já existe uma unidade com esse nome ou sigla."
        : "Não foi possível cadastrar a unidade.";

    redirect(
      `/cadastros?aba=unidades&erro=${mensagemUrl(
        mensagem,
      )}`,
    );
  }

  revalidatePath("/cadastros");

  redirect(
    `/cadastros?aba=unidades&sucesso=${mensagemUrl(
      "Unidade cadastrada com sucesso.",
    )}`,
  );
}

export async function alterarStatusUnidade(
  formData: FormData,
) {
  const id = String(formData.get("id") ?? "");
  const ativo = formData.get("ativo") === "true";

  const { supabase } = await obterEmpresa();

  const { error } = await supabase
    .from("unidades_medida")
    .update({
      ativo: !ativo,
    })
    .eq("id", id);

  if (error) {
    redirect(
      `/cadastros?aba=unidades&erro=${mensagemUrl(
        "Não foi possível alterar a unidade.",
      )}`,
    );
  }

  revalidatePath("/cadastros");

  redirect(
    `/cadastros?aba=unidades&sucesso=${mensagemUrl(
      ativo
        ? "Unidade desativada."
        : "Unidade ativada.",
    )}`,
  );
}