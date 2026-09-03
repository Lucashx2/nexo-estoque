import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims?.sub) {
    return new Response("Não autorizado", { status: 401 });
  }

  const cabecalho = [
    "sku",
    "gtin",
    "descricao",
    "categoria",
    "unidade",
    "custo_padrao",
    "estoque_minimo",
    "controla_lote",
    "controla_validade",
    "fornecedor",
    "codigo_fornecedor",
    "custo_atual",
    "lote_minimo",
    "lead_time_dias",
  ].join(";");
  const exemplo = [
    "PROD-001",
    "",
    "Produto de exemplo",
    "Geral",
    "UN",
    "10,50",
    "5",
    "não",
    "não",
    "",
    "",
    "",
    "1",
    "",
  ].join(";");
  const csv = `\uFEFF${cabecalho}\r\n${exemplo}\r\n`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="modelo-importacao-produtos.csv"',
      "Cache-Control": "no-store",
    },
  });
}
