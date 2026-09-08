import { headers } from "next/headers";

export async function obterOrigemAplicacao() {
  const urlConfigurada = process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (urlConfigurada) {
    return urlConfigurada.replace(/\/+$/, "");
  }

  const cabecalhos = await headers();
  const origem = cabecalhos.get("origin");

  if (origem) {
    return origem.replace(/\/+$/, "");
  }

  const host = cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host");
  const protocolo = cabecalhos.get("x-forwarded-proto") ?? "http";

  if (!host) {
    throw new Error("Não foi possível identificar a URL da aplicação.");
  }

  return `${protocolo}://${host}`;
}
