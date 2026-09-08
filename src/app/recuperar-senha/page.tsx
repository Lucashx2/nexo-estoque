import Link from "next/link";
import {
  CampoAcesso,
  FormularioAcesso,
} from "@/components/conta/formulario-acesso";
import { solicitarRecuperacao } from "./actions";

type RecuperarSenhaPageProps = {
  searchParams: Promise<{
    erro?: string;
    sucesso?: string;
  }>;
};

export default async function RecuperarSenhaPage({
  searchParams,
}: RecuperarSenhaPageProps) {
  const mensagens = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm dark:bg-slate-900">
        <div className="mb-8">
          <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
            Nexo Estoque
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900 dark:text-slate-100">
            Recuperar senha
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Informe o e-mail cadastrado para receber o link de recuperação.
          </p>
        </div>

        {mensagens.erro && (
          <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {mensagens.erro}
          </p>
        )}

        {mensagens.sucesso && (
          <p role="status" className="mb-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            {mensagens.sucesso}
          </p>
        )}

        <FormularioAcesso action={solicitarRecuperacao} texto="Enviar link">
          <CampoAcesso
            nome="email"
            titulo="E-mail cadastrado"
            tipo="email"
            autoComplete="email"
          />
        </FormularioAcesso>

        <Link
          href="/login"
          className="mt-6 inline-block font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
        >
          Voltar ao login
        </Link>
      </section>
    </main>
  );
}
