import Link from "next/link";
import { FormularioAcesso } from "@/components/conta/formulario-acesso";
import { ShieldAlert, UserPlus, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { atualizarUsuario, cadastrarUsuario, enviarRecuperacaoUsuario } from "./actions";

type UsuariosPageProps = {
  searchParams: Promise<{
    sucesso?: string;
    erro?: string;
  }>;
};

export default async function UsuariosPage({
  searchParams,
}: UsuariosPageProps) {
  const parametros = await searchParams;
  const supabase = await createClient();
  const { data: autenticacao } = await supabase.auth.getClaims();
  const usuarioAtualId = autenticacao?.claims?.sub;
  const { data: administrador } = await supabase.rpc(
    "usuario_tem_papel",
    { codigo_papel: "administrador" },
  );

  if (!administrador) {
    return (
      <div className="mx-auto max-w-3xl">
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-8 text-center dark:border-amber-900 dark:bg-amber-950">
          <ShieldAlert className="mx-auto text-amber-700 dark:text-amber-400" size={38} />
          <h1 className="mt-4 text-2xl font-bold text-amber-900 dark:text-amber-200">
            Acesso administrativo
          </h1>
          <p className="mt-2 text-amber-800 dark:text-amber-300">
            Somente administradores podem gerenciar usuários e perfis.
          </p>
        </section>
      </div>
    );
  }

  const [{ data: usuarios }, { data: papeis }] =
    await Promise.all([
      supabase
        .from("usuarios")
        .select(`
          id,
          nome,
          email,
          ativo,
          criado_em,
          usuario_papeis (
            papeis (codigo, nome)
          )
        `)
        .order("nome"),
      supabase
        .from("papeis")
        .select("codigo, nome, descricao")
        .order("id"),
    ]);

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-8">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Administração
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
          Usuários e perfis
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Controle o acesso conforme a responsabilidade de cada pessoa.
        </p>
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">O titular pode trocar senha e e-mail em <Link href="/conta" className="font-semibold text-emerald-700 dark:text-emerald-400">Minha conta</Link>. Para ajudar outro usuário, envie a recuperação ao e-mail cadastrado.</p>
      </header>

      {parametros.sucesso && (
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
          {parametros.sucesso}
        </div>
      )}
      {parametros.erro && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {parametros.erro}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[390px_1fr]">
        <section className="h-fit rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <UserPlus size={20} />
            </span>
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Novo usuário
            </h2>
          </div>
          <form action={cadastrarUsuario} className="mt-6 space-y-5">
            <div>
              <label htmlFor="nome" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Nome completo
              </label>
              <input id="nome" name="nome" required minLength={2} maxLength={150} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                E-mail
              </label>
              <input id="email" name="email" type="email" required autoComplete="off" className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
            </div>
            <div>
              <label htmlFor="senha" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Senha inicial
              </label>
              <input id="senha" name="senha" type="password" required minLength={8} autoComplete="new-password" className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Use pelo menos 8 caracteres, com letras e números.
              </p>
            </div>
            <fieldset>
              <legend className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                Perfis
              </legend>
              <div className="space-y-3">
                {papeis?.map((papel) => (
                  <label key={papel.codigo} className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                    <input type="checkbox" name="papeis" value={papel.codigo} className="mt-1 accent-emerald-700" />
                    <span>
                      <strong className="block text-sm text-slate-700 dark:text-slate-300">
                        {papel.nome}
                      </strong>
                      <small className="text-xs text-slate-500 dark:text-slate-400">
                        {papel.descricao}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="submit" className="w-full rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800">
              Cadastrar usuário
            </button>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 border-b border-slate-200 p-6 dark:border-slate-800">
            <Users className="text-emerald-700 dark:text-emerald-400" />
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                Usuários cadastrados
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {usuarios?.length ?? 0} usuário(s)
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {usuarios?.map((usuario) => {
              const codigos = new Set(
                usuario.usuario_papeis
                  ?.map((vinculo) => {
                    const relacao = Array.isArray(vinculo.papeis)
                      ? vinculo.papeis[0]
                      : vinculo.papeis;
                    return relacao?.codigo;
                  })
                  .filter(Boolean),
              );

              return (
                <details key={usuario.id} className="p-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                    <div>
                      <strong className="text-slate-900 dark:text-slate-100">
                        {usuario.nome}
                        {usuario.id === usuarioAtualId ? " (você)" : ""}
                      </strong>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {usuario.email}
                      </p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${usuario.ativo ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                      {usuario.ativo ? "Ativo" : "Inativo"}
                    </span>
                  </summary>
                  <form action={atualizarUsuario} className="mt-6 rounded-lg bg-slate-50 p-5 dark:bg-slate-950">
                    <input type="hidden" name="usuarioId" value={usuario.id} />
                    <div className="grid gap-5 md:grid-cols-2">
                      <div>
                        <label htmlFor={`nome-${usuario.id}`} className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                          Nome
                        </label>
                        <input id={`nome-${usuario.id}`} name="nome" required defaultValue={usuario.nome} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" />
                      </div>
                      <label className="flex items-center gap-3 self-end rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                        <input type="checkbox" name="ativo" defaultChecked={usuario.ativo} className="accent-emerald-700" />
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                          Usuário ativo
                        </span>
                      </label>
                    </div>
                    <fieldset className="mt-5">
                      <legend className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                        Perfis de acesso
                      </legend>
                      <div className="flex flex-wrap gap-3">
                        {papeis?.map((papel) => (
                          <label key={papel.codigo} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300">
                            <input type="checkbox" name="papeis" value={papel.codigo} defaultChecked={codigos.has(papel.codigo)} className="accent-emerald-700" />
                            {papel.nome}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <div className="mt-5 text-right">
                      <button type="submit" className="rounded-lg bg-slate-800 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600">
                        Salvar alterações
                      </button>
                    </div>
                  </form>
                  {usuario.ativo && <div className="mt-5">
                    <FormularioAcesso action={enviarRecuperacaoUsuario} texto="Enviar recuperação de senha">
                      <input type="hidden" name="usuarioId" value={usuario.id} />
                      <p className="text-sm text-slate-600 dark:text-slate-300">O código será enviado para {usuario.email}. O usuário define a nova senha na tela de recuperação.</p>
                    </FormularioAcesso>
                  </div>}
                </details>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
