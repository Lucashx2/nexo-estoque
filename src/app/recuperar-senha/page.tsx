import Link from "next/link";
import { CampoAcesso, FormularioAcesso } from "@/components/conta/formulario-acesso";
import { redefinirSenha, solicitarRecuperacao } from "./actions";

export default async function RecuperarSenha({ searchParams }: {
  searchParams: Promise<{ erro?: string; sucesso?: string }>;
}) {
  const mensagens = await searchParams;
  return (
    <main className="min-h-screen bg-slate-100 px-6 py-20 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-xl space-y-6">
        <h1 className="text-3xl font-bold">Recuperar senha</h1>
        <p>Solicite um código no e-mail cadastrado e informe uma nova senha.</p>
        {mensagens.erro && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-800 dark:bg-red-950 dark:text-red-200">{mensagens.erro}</p>}
        {mensagens.sucesso && <p role="status" className="rounded-lg bg-emerald-50 p-4 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{mensagens.sucesso}</p>}
        <section className="space-y-5 rounded-xl bg-white p-6 shadow-sm dark:bg-slate-900">
          <h2 className="text-xl font-semibold">1. Receber código</h2>
          <FormularioAcesso action={solicitarRecuperacao} texto="Enviar código">
            <CampoAcesso nome="email" titulo="E-mail cadastrado" tipo="email" autoComplete="email" />
          </FormularioAcesso>
        </section>
        <section className="space-y-5 rounded-xl bg-white p-6 shadow-sm dark:bg-slate-900">
          <h2 className="text-xl font-semibold">2. Definir nova senha</h2>
          <p className="text-sm">Use de 8 a 72 caracteres, com letras e números. O código só pode ser usado uma vez.</p>
          <FormularioAcesso action={redefinirSenha} texto="Salvar nova senha">
            <CampoAcesso nome="email" titulo="E-mail cadastrado" tipo="email" autoComplete="email" />
            <CampoAcesso nome="codigo" titulo="Código recebido por e-mail" autoComplete="one-time-code" minLength={6} maxLength={10} />
            <CampoAcesso nome="senha" titulo="Nova senha" tipo="password" autoComplete="new-password" minLength={8} maxLength={72} />
            <CampoAcesso nome="confirmacao" titulo="Confirme a nova senha" tipo="password" autoComplete="new-password" minLength={8} maxLength={72} />
          </FormularioAcesso>
        </section>
        <Link href="/login" className="inline-block font-semibold text-emerald-700 dark:text-emerald-400">Voltar ao login</Link>
      </div>
    </main>
  );
}
