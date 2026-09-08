import Link from "next/link";
import {
  CampoAcesso,
  FormularioAcesso,
} from "@/components/conta/formulario-acesso";
import { entrar } from "./actions";

type LoginPageProps = {
  searchParams: Promise<{
    erro?: string;
    sucesso?: string;
  }>;
};

export default async function LoginPage({
  searchParams,
}: LoginPageProps) {
  const parametros = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm dark:bg-slate-900">
        <div className="mb-8">
          <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
            Nexo Estoque
          </span>

          <h1 className="mt-3 text-3xl font-bold text-slate-900 dark:text-slate-100">
            Entre na sua conta
          </h1>

          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Acesse o sistema utilizando seu e-mail e senha.
          </p>
        </div>

        <FormularioAcesso action={entrar} texto="Entrar">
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
            autoComplete="current-password"
          />

          {parametros.erro && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {parametros.erro}
            </p>
          )}

          {parametros.sucesso && (
            <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
              {parametros.sucesso}
            </p>
          )}

          <div className="text-right">
            <Link
              href="/recuperar-senha"
              className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Esqueci minha senha
            </Link>
          </div>

        </FormularioAcesso>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-300">
          Ainda não tem uma conta?{" "}
          <Link
            href="/registro"
            className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            Criar conta
          </Link>
        </p>
      </section>
    </main>
  );
}
