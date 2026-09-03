"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function mensagemUrl(mensagem: string) {
  return encodeURIComponent(mensagem);
}

function limparDocumento(documento: string) {
  return documento.replace(/\D/g, "");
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
      `/fornecedores?erro=${mensagemUrl(
        "Não foi possível identificar a empresa.",
      )}`,
    );
  }

  return {
    supabase,
    empresaId: empresa.id,
  };
}

export async function cadastrarFornecedor(
  formData: FormData,
) {
  const razaoSocial = String(
    formData.get("razaoSocial") ?? "",
  ).trim();

  const nomeFantasia = String(
    formData.get("nomeFantasia") ?? "",
  ).trim();

  const documentoInformado = String(
    formData.get("documento") ?? "",
  ).trim();

  const documento = limparDocumento(
    documentoInformado,
  );

  const email = String(
    formData.get("email") ?? "",
  ).trim();

  const telefone = String(
    formData.get("telefone") ?? "",
  ).trim();

  const leadTime = Number(
    formData.get("leadTime") ?? 0,
  );

  const condicoesCompra = String(
    formData.get("condicoesCompra") ?? "",
  ).trim();

  if (
    razaoSocial.length < 2 ||
    razaoSocial.length > 150
  ) {
    redirect(
      `/fornecedores?erro=${mensagemUrl(
        "A razão social deve possuir entre 2 e 150 caracteres.",
      )}`,
    );
  }

  if (
    documento &&
    documento.length !== 11 &&
    documento.length !== 14
  ) {
    redirect(
      `/fornecedores?erro=${mensagemUrl(
        "Informe um CPF ou CNPJ válido.",
      )}`,
    );
  }

  if (
    !Number.isInteger(leadTime) ||
    leadTime < 0 ||
    leadTime > 365
  ) {
    redirect(
      `/fornecedores?erro=${mensagemUrl(
        "O lead time deve ser um número inteiro entre 0 e 365.",
      )}`,
    );
  }

  const { supabase, empresaId } =
    await obterEmpresa();

  const { error } = await supabase
    .from("fornecedores")
    .insert({
      empresa_id: empresaId,
      razao_social: razaoSocial,
      nome_fantasia: nomeFantasia || null,
      documento: documento || null,
      email: email || null,
      telefone: telefone || null,
      lead_time_padrao: leadTime,
      condicoes_compra:
        condicoesCompra || null,
    });

  if (error) {
    const mensagem =
      error.code === "23505"
        ? "Já existe um fornecedor com esse documento."
        : "Não foi possível cadastrar o fornecedor.";

    redirect(
      `/fornecedores?erro=${mensagemUrl(
        mensagem,
      )}`,
    );
  }

  revalidatePath("/fornecedores");

  redirect(
    `/fornecedores?sucesso=${mensagemUrl(
      "Fornecedor cadastrado com sucesso.",
    )}`,
  );
}

export async function alterarStatusFornecedor(
  formData: FormData,
) {
  const id = String(formData.get("id") ?? "");
  const ativo = formData.get("ativo") === "true";

  const { supabase } = await obterEmpresa();
  const { data: fornecedor } = await supabase
    .from("fornecedores")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!fornecedor) {
    redirect(
      `/fornecedores?erro=${mensagemUrl(
        "Fornecedor não encontrado.",
      )}`,
    );
  }

  const { error } = await supabase.rpc(
    "atualizar_fornecedor",
    {
      p_fornecedor_id: id,
      p_razao_social: fornecedor.razao_social,
      p_nome_fantasia: fornecedor.nome_fantasia,
      p_documento: fornecedor.documento,
      p_email: fornecedor.email,
      p_telefone: fornecedor.telefone,
      p_lead_time_padrao: fornecedor.lead_time_padrao,
      p_condicoes_compra: fornecedor.condicoes_compra,
      p_ativo: !ativo,
    },
  );

  if (error) {
    redirect(
      `/fornecedores?erro=${mensagemUrl(
        "Não foi possível alterar o fornecedor.",
      )}`,
    );
  }

  revalidatePath("/fornecedores");

  redirect(
    `/fornecedores?sucesso=${mensagemUrl(
      ativo
        ? "Fornecedor desativado."
        : "Fornecedor ativado.",
    )}`,
  );
}

export async function atualizarFornecedor(
  formData: FormData,
) {
  const id = String(formData.get("id") ?? "");
  const razaoSocial = String(
    formData.get("razaoSocial") ?? "",
  ).trim();
  const nomeFantasia = String(
    formData.get("nomeFantasia") ?? "",
  ).trim();
  const documento = limparDocumento(
    String(formData.get("documento") ?? ""),
  );
  const email = String(formData.get("email") ?? "").trim();
  const telefone = String(
    formData.get("telefone") ?? "",
  ).trim();
  const leadTime = Number(formData.get("leadTime") ?? 0);
  const condicoesCompra = String(
    formData.get("condicoesCompra") ?? "",
  ).trim();
  const ativo = formData.get("ativo") === "on";

  const voltar = (mensagem: string): never => {
    redirect(
      `/fornecedores/${id}/editar?erro=${mensagemUrl(mensagem)}`,
    );
  };

  if (razaoSocial.length < 2 || razaoSocial.length > 150) {
    voltar("Informe uma razão social válida.");
  }

  if (
    documento &&
    documento.length !== 11 &&
    documento.length !== 14
  ) {
    voltar("Informe um CPF ou CNPJ válido.");
  }

  if (!Number.isInteger(leadTime) || leadTime < 0 || leadTime > 365) {
    voltar("O lead time deve estar entre 0 e 365 dias.");
  }

  const { supabase } = await obterEmpresa();
  const { error } = await supabase.rpc("atualizar_fornecedor", {
    p_fornecedor_id: id,
    p_razao_social: razaoSocial,
    p_nome_fantasia: nomeFantasia || null,
    p_documento: documento || null,
    p_email: email || null,
    p_telefone: telefone || null,
    p_lead_time_padrao: leadTime,
    p_condicoes_compra: condicoesCompra || null,
    p_ativo: ativo,
  });

  if (error) {
    voltar(
      error.code === "23505"
        ? "Já existe outro fornecedor com esse documento."
        : "Não foi possível atualizar o fornecedor.",
    );
  }

  revalidatePath("/fornecedores");
  revalidatePath("/compras");
  redirect(
    `/fornecedores?sucesso=${mensagemUrl(
      "Fornecedor atualizado.",
    )}`,
  );
}
