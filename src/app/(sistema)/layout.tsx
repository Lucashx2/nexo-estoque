import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SistemaShell } from "@/components/layout/sistema-shell";

type SistemaLayoutProps = {
  children: ReactNode;
};

export default async function SistemaLayout({
  children,
}: SistemaLayoutProps) {
  const supabase = await createClient();

  const { data: autenticacao } =
    await supabase.auth.getClaims();

  const usuarioId = autenticacao?.claims?.sub;

  if (!usuarioId) {
    redirect("/login");
  }

  const [
    { data: usuario },
    { data: empresa },
  ] = await Promise.all([
    supabase
      .from("usuarios")
      .select("nome, email")
      .eq("id", usuarioId)
      .single(),

    supabase
      .from("empresas")
      .select("nome")
      .single(),
  ]);

  if (!usuario || !empresa) {
    redirect("/login");
  }

  return (
    <SistemaShell
      usuarioNome={usuario.nome}
      usuarioEmail={usuario.email}
      empresaNome={empresa.nome}
    >
      {children}
    </SistemaShell>
  );
}