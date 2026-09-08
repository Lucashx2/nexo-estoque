"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function mensagemUrl(mensagem: string) {
  return encodeURIComponent(mensagem);
}

function separarCsv(conteudo: string, delimitador: string) {
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let entreAspas = false;

  for (let indice = 0; indice < conteudo.length; indice += 1) {
    const caractere = conteudo[indice];
    const proximo = conteudo[indice + 1];

    if (caractere === '"' && entreAspas && proximo === '"') {
      campo += '"';
      indice += 1;
    } else if (caractere === '"') {
      entreAspas = !entreAspas;
    } else if (caractere === delimitador && !entreAspas) {
      linha.push(campo.trim());
      campo = "";
    } else if ((caractere === "\n" || caractere === "\r") && !entreAspas) {
      if (caractere === "\r" && proximo === "\n") {
        indice += 1;
      }
      linha.push(campo.trim());
      if (linha.some(Boolean)) {
        linhas.push(linha);
      }
      linha = [];
      campo = "";
    } else {
      campo += caractere;
    }
  }

  linha.push(campo.trim());
  if (linha.some(Boolean)) {
    linhas.push(linha);
  }

  return linhas;
}

function normalizar(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function numero(valor: string, padrao = 0) {
  if (!valor.trim()) {
    return padrao;
  }

  const convertido = Number(valor.trim().replace(",", "."));
  return Number.isFinite(convertido) ? convertido : Number.NaN;
}

function booleano(valor: string) {
  return ["1", "sim", "s", "true", "x"].includes(normalizar(valor));
}

export async function importarProdutos(formData: FormData) {
  const arquivoRecebido = formData.get("arquivo");

  const voltar = (mensagem: string): never => {
    redirect(`/importacao?erro=${mensagemUrl(mensagem)}`);
  };

  if (!(arquivoRecebido instanceof File) || arquivoRecebido.size === 0) {
    voltar("Selecione um arquivo CSV.");
  }

  const arquivo = arquivoRecebido as File;

  if (arquivo.size > 1024 * 1024) {
    voltar("O arquivo deve possuir no máximo 1 MB.");
  }

  if (!arquivo.name.toLowerCase().endsWith(".csv")) {
    voltar("Utilize um arquivo no formato CSV.");
  }

  const supabase = await createClient();
  const { data: autenticacao } = await supabase.auth.getClaims();

  if (!autenticacao?.claims?.sub) {
    redirect("/login");
  }

  const { data: administrador } = await supabase.rpc(
    "usuario_tem_papel",
    { codigo_papel: "administrador" },
  );

  if (!administrador) {
    voltar("A conta não está autorizada a importar produtos neste negócio.");
  }

  const conteudo = (await arquivo.text()).replace(/^\uFEFF/, "");
  const primeiraLinha = conteudo.split(/\r?\n/, 1)[0] ?? "";
  const delimitador = primeiraLinha.includes(";") ? ";" : ",";
  const linhas = separarCsv(conteudo, delimitador);

  if (linhas.length < 2) {
    voltar("O arquivo não possui registros para importar.");
  }

  if (linhas.length > 501) {
    voltar("Importe no máximo 500 produtos por arquivo.");
  }

  const cabecalho = linhas[0].map(normalizar);
  const obrigatorios = [
    "sku",
    "descricao",
    "categoria",
    "unidade",
    "custo_padrao",
    "estoque_minimo",
  ];

  if (obrigatorios.some((campo) => !cabecalho.includes(campo))) {
    voltar("O cabeçalho não corresponde ao modelo de importação.");
  }

  const [{ data: categorias }, { data: unidades }, { data: fornecedores }] =
    await Promise.all([
      supabase
        .from("categorias")
        .select("id, nome")
        .eq("ativo", true),
      supabase
        .from("unidades_medida")
        .select("id, sigla, nome")
        .eq("ativo", true),
      supabase
        .from("fornecedores")
        .select("id, documento, razao_social, nome_fantasia")
        .eq("ativo", true),
    ]);

  const categoriasPorNome = new Map(
    categorias?.map((item) => [normalizar(item.nome), item.id]) ?? [],
  );
  const unidadesPorNome = new Map<string, string>();
  for (const unidade of unidades ?? []) {
    unidadesPorNome.set(normalizar(unidade.sigla), unidade.id);
    unidadesPorNome.set(normalizar(unidade.nome), unidade.id);
  }
  const fornecedoresPorChave = new Map<string, string>();
  for (const fornecedor of fornecedores ?? []) {
    if (fornecedor.documento) {
      fornecedoresPorChave.set(
        fornecedor.documento.replace(/\D/g, ""),
        fornecedor.id,
      );
    }
    fornecedoresPorChave.set(
      normalizar(fornecedor.razao_social),
      fornecedor.id,
    );
    if (fornecedor.nome_fantasia) {
      fornecedoresPorChave.set(
        normalizar(fornecedor.nome_fantasia),
        fornecedor.id,
      );
    }
  }

  const indice = (nome: string) => cabecalho.indexOf(nome);
  const valor = (linha: string[], nome: string) => {
    const posicao = indice(nome);
    return posicao >= 0 ? linha[posicao] ?? "" : "";
  };

  let importados = 0;
  const erros: string[] = [];

  for (let linhaIndice = 1; linhaIndice < linhas.length; linhaIndice += 1) {
    const linha = linhas[linhaIndice];
    const numeroLinha = linhaIndice + 1;
    const categoriaId = categoriasPorNome.get(
      normalizar(valor(linha, "categoria")),
    );
    const unidadeId = unidadesPorNome.get(
      normalizar(valor(linha, "unidade")),
    );
    const fornecedorInformado = valor(linha, "fornecedor");
    const chaveFornecedor = fornecedorInformado.replace(/\D/g, "").length >= 11
      ? fornecedorInformado.replace(/\D/g, "")
      : normalizar(fornecedorInformado);
    const fornecedorId = fornecedorInformado
      ? fornecedoresPorChave.get(chaveFornecedor)
      : null;
    const custoPadrao = numero(valor(linha, "custo_padrao"));
    const estoqueMinimo = numero(valor(linha, "estoque_minimo"));
    const custoAtual = valor(linha, "custo_atual")
      ? numero(valor(linha, "custo_atual"))
      : null;
    const loteMinimo = numero(valor(linha, "lote_minimo"), 1);
    const leadTime = valor(linha, "lead_time_dias")
      ? numero(valor(linha, "lead_time_dias"))
      : null;

    if (!categoriaId) {
      erros.push(`Linha ${numeroLinha}: categoria não encontrada.`);
      continue;
    }

    if (!unidadeId) {
      erros.push(`Linha ${numeroLinha}: unidade não encontrada.`);
      continue;
    }

    if (fornecedorInformado && !fornecedorId) {
      erros.push(`Linha ${numeroLinha}: fornecedor não encontrado.`);
      continue;
    }

    if (
      [custoPadrao, estoqueMinimo, loteMinimo]
        .concat(custoAtual ?? [], leadTime ?? [])
        .some((item) => !Number.isFinite(item))
    ) {
      erros.push(`Linha ${numeroLinha}: valor numérico inválido.`);
      continue;
    }

    const { error } = await supabase.rpc("cadastrar_produto", {
      p_sku: valor(linha, "sku"),
      p_gtin: valor(linha, "gtin") || null,
      p_descricao: valor(linha, "descricao"),
      p_categoria_id: categoriaId,
      p_unidade_medida_id: unidadeId,
      p_custo_padrao: custoPadrao,
      p_estoque_minimo: estoqueMinimo,
      p_controla_lote: booleano(valor(linha, "controla_lote")),
      p_controla_validade: booleano(
        valor(linha, "controla_validade"),
      ),
      p_fornecedor_id: fornecedorId,
      p_codigo_fornecedor:
        valor(linha, "codigo_fornecedor") || null,
      p_custo_atual: custoAtual,
      p_lote_minimo: loteMinimo,
      p_lead_time_dias: leadTime,
    });

    if (error) {
      const duplicado =
        error.code === "23505" ||
        error.message.toLowerCase().includes("duplicate");
      erros.push(
        `Linha ${numeroLinha}: ${
          duplicado
            ? "SKU ou GTIN já cadastrado"
            : error.message
        }.`,
      );
    } else {
      importados += 1;
    }
  }

  revalidatePath("/produtos");
  revalidatePath("/compras");

  const resumo = [
    `${importados} produto(s) importado(s).`,
    erros.length ? `${erros.length} linha(s) com erro.` : "",
    ...erros.slice(0, 3),
  ]
    .filter(Boolean)
    .join(" ");

  redirect(`/importacao?sucesso=${mensagemUrl(resumo)}`);
}
