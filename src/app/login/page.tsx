import Link from "next/link";
import { entrar } from "./actions";

type LoginPageProps = {
  searchParams: Promise<{
    erro?: string;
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

        <form action={entrar} className="space-y-5">
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              E-mail
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="senha"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Senha
            </label>

            <input
              id="senha"
              name="senha"
              type="password"
              autoComplete="current-password"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {parametros.erro && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {parametros.erro}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
          >
            Entrar
          </button>
        </form>
        <Link href="/recuperar-senha" className="mt-5 block text-center text-sm font-semibold text-emerald-700 dark:text-emerald-400">Esqueci minha senha</Link>
      </section>
    </main>
  );
}
