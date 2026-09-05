import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CampoAcesso, FormularioAcesso } from "@/components/conta/formulario-acesso";
import { alterarMeuEmail, alterarMinhaSenha } from "./actions";

export default async function MinhaConta({ searchParams }: {
  searchParams: Promise<{ erro?: string; sucesso?: string }>;
}) {
  const mensagens = await searchParams;
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  const { data: perfil } = await supabase.from("usuarios").select("nome, ativo").eq("id", user.id).maybeSingle();
  if (!perfil?.ativo) redirect("/login");
  return (
    <div className="mx-auto max-w-4xl space-y-6 text-slate-900 dark:text-slate-100">
      <header><h1 className="text-3xl font-bold">Minha conta</h1><p className="mt-2">{perfil.nome} · {user.email}</p></header>
      {user.new_email && <p role="status" className="rounded-lg bg-amber-50 p-4 text-amber-900 dark:bg-amber-950 dark:text-amber-200">Troca pendente para {user.new_email}. Confira os links de confirmação nos dois endereços. Após confirmar, atualize esta página.</p>}
      {mensagens.erro && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-800 dark:bg-red-950 dark:text-red-200">{mensagens.erro}</p>}
      {mensagens.sucesso && <p role="status" className="rounded-lg bg-emerald-50 p-4 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{mensagens.sucesso}</p>}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl font-semibold">Alterar senha</h2>
          <p className="text-sm">Use de 8 a 72 caracteres, com letras e números. Você precisará entrar novamente após salvar.</p>
          <FormularioAcesso action={alterarMinhaSenha} texto="Alterar senha">
            <CampoAcesso nome="senhaAtual" titulo="Senha atual" tipo="password" autoComplete="current-password" />
            <CampoAcesso nome="senha" titulo="Nova senha" tipo="password" autoComplete="new-password" minLength={8} maxLength={72} />
            <CampoAcesso nome="confirmacao" titulo="Confirmar nova senha" tipo="password" autoComplete="new-password" minLength={8} maxLength={72} />
          </FormularioAcesso>
          <Link href="/recuperar-senha" className="inline-block text-sm font-semibold text-emerald-700 dark:text-emerald-400">Esqueci minha senha</Link>
        </section>
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl font-semibold">Alterar e-mail</h2>
          <p className="text-sm">Tenha acesso às duas caixas de e-mail para confirmar a troca. Seus perfis e registros serão mantidos.</p>
          <FormularioAcesso action={alterarMeuEmail} texto="Solicitar troca de e-mail">
            <CampoAcesso nome="email" titulo="Novo e-mail" tipo="email" autoComplete="email" maxLength={254} />
            <CampoAcesso nome="senhaAtual" titulo="Senha atual" tipo="password" autoComplete="current-password" />
          </FormularioAcesso>
          <p className="text-sm text-slate-600 dark:text-slate-300">Perdeu acesso ao e-mail antigo? Procure o administrador para verificar sua identidade e encaminhar a recuperação do acesso.</p>
        </section>
      </div>
    </div>
  );
}
