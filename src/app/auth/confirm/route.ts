import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const destinosPermitidos = new Set(["/painel", "/redefinir-senha"]);

export async function GET(request: NextRequest) {
  const parametros = request.nextUrl.searchParams;
  const destinoSolicitado = parametros.get("next") ?? "/painel";
  const destino = destinosPermitidos.has(destinoSolicitado)
    ? destinoSolicitado
    : "/painel";
  const tokenHash = parametros.get("token_hash");
  const tipo = parametros.get("type") as EmailOtpType | null;
  const codigo = parametros.get("code");
  const supabase = await createClient();
  let possuiErro = true;

  if (tokenHash && tipo) {
    const resultado = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: tipo,
    });
    possuiErro = Boolean(resultado.error);
  } else if (codigo) {
    const resultado = await supabase.auth.exchangeCodeForSession(codigo);
    possuiErro = Boolean(resultado.error);
  }

  if (!possuiErro) {
    return NextResponse.redirect(new URL(destino, request.url));
  }

  const paginaErro = destino === "/redefinir-senha"
    ? "/recuperar-senha"
    : "/login";
  const urlErro = new URL(paginaErro, request.url);
  urlErro.searchParams.set(
    "erro",
    "O link é inválido, expirou ou já foi utilizado.",
  );

  return NextResponse.redirect(urlErro);
}
