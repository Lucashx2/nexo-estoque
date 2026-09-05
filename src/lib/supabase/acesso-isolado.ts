import "server-only";
import { createClient } from "@supabase/supabase-js";

// Valida credenciais sem substituir a sessão aberta no navegador.
export function criarAcessoIsolado() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
}

export function urlAplicacao() {
  const endereco = process.env.APP_URL;
  if (!endereco) throw new Error("Configure APP_URL no servidor.");
  const url = new URL(endereco);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("APP_URL inválida.");
  }
  return url.origin;
}
