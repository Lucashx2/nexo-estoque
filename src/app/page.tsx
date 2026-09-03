import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
      <section className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-sm dark:bg-slate-900">
        <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          Nexo Estoque
        </span>

        <h1 className="mt-3 text-3xl font-bold text-slate-900 dark:text-slate-100">
          Sistema de controle de estoque
        </h1>

        <p className="mt-3 leading-7 text-slate-600 dark:text-slate-300">
          Gestão simples e inteligente para pequenos vendedores.
        </p>

        <Link
          href="/login"
          className="mt-6 inline-block rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"
        >
          Acessar o sistema
        </Link>
      </section>
    </main>
  );
}