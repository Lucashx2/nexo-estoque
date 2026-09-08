import Link from "next/link";
import {
  CampoAcesso,
  FormularioAcesso,
} from "@/components/conta/formulario-acesso";
import { cadastrar } from "./actions";

type RegistroPageProps = {
  searchParams: Promise<{
    erro?: string;
    sucesso?: string;
  }>;
};

export default async function RegistroPage({
  searchParams,
}: RegistroPageProps) {
  const mensagens = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
      <section className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-sm dark:bg-slate-900">
        <div className="mb-8">
          <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
            Nexo Estoque
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900 dark:text-slate-100">
            Crie sua conta
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Cadastre o responsável e o negócio que será controlado no sistema.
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

        <FormularioAcesso action={cadastrar} texto="Criar conta">
          <CampoAcesso
            nome="nome"
            titulo="Nome completo"
            autoComplete="name"
            minLength={2}
            maxLength={100}
          />
          <CampoAcesso
            nome="empresa"
            titulo="Nome do negócio"
            autoComplete="organization"
            minLength={2}
            maxLength={150}
          />
          <CampoAcesso
            nome="email"
            titulo="E-mail"
            tipo="email"
            autoComplete="email"
          />
          <CampoAcesso
            nome="senha"
            titulo="Senha"
            tipo="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
          />
          <CampoAcesso
            nome="confirmacao"
            titulo="Confirme a senha"
            tipo="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
          />
        </FormularioAcesso>

        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
          A senha deve ter de 8 a 72 caracteres, com letras e números.
        </p>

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
