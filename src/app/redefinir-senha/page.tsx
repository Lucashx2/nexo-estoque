import Link from "next/link";
import {
  CampoAcesso,
  FormularioAcesso,
} from "@/components/conta/formulario-acesso";
import { createClient } from "@/lib/supabase/server";
import { redefinirSenha } from "./actions";

type RedefinirSenhaPageProps = {
  searchParams: Promise<{
    erro?: string;
  }>;
};

export default async function RedefinirSenhaPage({
  searchParams,
}: RedefinirSenhaPageProps) {
  const mensagens = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const linkValido = Boolean(data?.claims?.sub);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm dark:bg-slate-900">
        <div className="mb-8">
          <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
            Nexo Estoque
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900 dark:text-slate-100">
            Criar nova senha
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Escolha uma senha diferente para voltar a acessar sua conta.
          </p>
        </div>

        {mensagens.erro && (
          <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {mensagens.erro}
          </p>
        )}

        {linkValido ? (
          <>
            <FormularioAcesso action={redefinirSenha} texto="Salvar nova senha">
              <CampoAcesso
                nome="senha"
                titulo="Nova senha"
                tipo="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
              />
              <CampoAcesso
                nome="confirmacao"
                titulo="Confirme a nova senha"
                tipo="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
              />
            </FormularioAcesso>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
              Use de 8 a 72 caracteres, com letras e números.
            </p>
          </>
        ) : (
          <div className="space-y-4">
            <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              O link é inválido, expirou ou já foi utilizado.
            </p>
            <Link
              href="/recuperar-senha"
              className="inline-block font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Solicitar outro link
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
