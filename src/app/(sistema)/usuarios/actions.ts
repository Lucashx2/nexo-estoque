"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { criarAcessoIsolado } from "@/lib/supabase/acesso-isolado";

function mensagemUrl(mensagem: string) {
  return encodeURIComponent(mensagem);
}

function papeisSelecionados(formData: FormData) {
  return formData
    .getAll("papeis")
    .map(String)
    .filter(Boolean);
}

async function administradorAutenticado() {
  const supabase = await createClient();
  const { data: autenticacao } =
    await supabase.auth.getClaims();

  if (!autenticacao?.claims?.sub) {
    redirect("/login");
  }

  const { data: administrador } = await supabase.rpc(
    "usuario_tem_papel",
    { codigo_papel: "administrador" },
  );

  if (!administrador) {
    redirect(
      `/usuarios?erro=${mensagemUrl(
        "Esta operação exige perfil administrador.",
      )}`,
    );
  }

  return supabase;
}

export async function cadastrarUsuario(formData: FormData) {
  const nome = String(formData.get("nome") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  const papeis = papeisSelecionados(formData);

  const voltar = (mensagem: string): never => {
    redirect(`/usuarios?erro=${mensagemUrl(mensagem)}`);
  };

  if (nome.length < 2) {
    voltar("Informe o nome completo do usuário.");
  }

  if (!email.includes("@")) {
    voltar("Informe um e-mail válido.");
  }

  if (
    senha.length < 8 ||
    !/[A-Za-z]/.test(senha) ||
    !/[0-9]/.test(senha)
  ) {
    voltar("A senha deve ter 8 caracteres, letras e números.");
  }

  if (!papeis.length) {
    voltar("Selecione ao menos um perfil.");
  }

  const supabase = await administradorAutenticado();

  const { data: existente } = await supabase
    .from("usuarios")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (existente) {
    voltar("Já existe um usuário com esse e-mail.");
  }

  const clienteCadastro = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );

  const { data, error } = await clienteCadastro.auth.signUp({
    email,
    password: senha,
    options: {
      data: { nome },
    },
  });

  if (
    error ||
    !data.user ||
    data.user.identities?.length === 0
  ) {
    voltar(
      error?.message.toLowerCase().includes("rate")
        ? "Aguarde alguns minutos antes de cadastrar outro usuário."
        : "Não foi possível criar o acesso. Verifique se o e-mail já está cadastrado.",
    );
  }

  const usuarioCriadoId = data.user?.id;

  if (!usuarioCriadoId) {
    redirect(
      `/usuarios?erro=${mensagemUrl(
        "Não foi possível identificar o novo usuário.",
      )}`,
    );
  }

  const { error: erroPerfil } = await supabase.rpc(
    "cadastrar_perfil_usuario",
    {
      p_usuario_id: usuarioCriadoId,
      p_nome: nome,
      p_email: email,
      p_papeis: papeis,
    },
  );

  if (erroPerfil) {
    voltar("O acesso foi criado, mas o perfil interno não pôde ser concluído.");
  }

  revalidatePath("/usuarios");
  redirect(
    `/usuarios?sucesso=${mensagemUrl(
      "Usuário cadastrado. Se a confirmação de e-mail estiver ativa, ele deverá confirmá-la antes do primeiro acesso.",
    )}`,
  );
}

export async function atualizarUsuario(formData: FormData) {
  const usuarioId = String(formData.get("usuarioId") ?? "");
  const nome = String(formData.get("nome") ?? "").trim();
  const ativo = formData.get("ativo") === "on";
  const papeis = papeisSelecionados(formData);

  const supabase = await administradorAutenticado();
  const { error } = await supabase.rpc(
    "atualizar_perfil_usuario",
    {
      p_usuario_id: usuarioId,
      p_nome: nome,
      p_ativo: ativo,
      p_papeis: papeis,
    },
  );

  if (error) {
    const detalhes = error.message.toLowerCase();
    let mensagem = "Não foi possível atualizar o usuário.";

    if (detalhes.includes("próprio")) {
      mensagem =
        "Você não pode desativar seu acesso nem remover seu próprio perfil administrador.";
    } else if (detalhes.includes("manter um administrador")) {
      mensagem =
        "A empresa deve manter pelo menos um administrador ativo.";
    } else if (detalhes.includes("selecione")) {
      mensagem = "Selecione ao menos um perfil.";
    }

    redirect(`/usuarios?erro=${mensagemUrl(mensagem)}`);
  }

  revalidatePath("/usuarios");
  redirect(
    `/usuarios?sucesso=${mensagemUrl("Usuário atualizado.")}`,
  );
}

export async function enviarRecuperacaoUsuario(formData: FormData) {
  const supabase = await administradorAutenticado();
  const usuarioId = String(formData.get("usuarioId") ?? "");
  const { data: empresaId, error: erroEmpresa } = await supabase.rpc("empresa_atual");
  if (erroEmpresa || !empresaId) {
    redirect(`/usuarios?erro=${mensagemUrl("Não foi possível identificar sua empresa.")}`);
  }
  const { data: usuario, error } = await supabase
    .from("usuarios").select("email, ativo")
    .eq("id", usuarioId).eq("empresa_id", empresaId).maybeSingle();
  if (error || !usuario?.ativo) {
    redirect(`/usuarios?erro=${mensagemUrl("Selecione um usuário ativo da sua empresa.")}`);
  }
  const cliente = criarAcessoIsolado();
  const { error: erroEnvio } = await cliente.auth.resetPasswordForEmail(usuario.email);
  if (erroEnvio) {
    redirect(`/usuarios?erro=${mensagemUrl("Não foi possível enviar agora. Aguarde e verifique o serviço de e-mail se o problema persistir.")}`);
  }
  redirect(`/usuarios?sucesso=${mensagemUrl("Recuperação solicitada para o e-mail cadastrado. O usuário deve conferir a caixa de entrada e o spam.")}`);
}
