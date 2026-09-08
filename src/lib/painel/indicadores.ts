export const PERIODOS_PAINEL = [30, 90, 365] as const;

export type PeriodoPainel = (typeof PERIODOS_PAINEL)[number];

export function definirPeriodoPainel(valor?: string): PeriodoPainel {
  const periodo = Number(valor);

  return PERIODOS_PAINEL.includes(periodo as PeriodoPainel)
    ? (periodo as PeriodoPainel)
    : 30;
}

export function calcularCoberturaDias(
  saldoDisponivel: number,
  saidas: number,
  periodo: PeriodoPainel,
) {
  return saidas > 0
    ? saldoDisponivel / (saidas / periodo)
    : 0;
}

export function calcularGiroPeriodo(
  custoSaidas: number,
  capitalEstoque: number,
) {
  return capitalEstoque > 0
    ? custoSaidas / capitalEstoque
    : 0;
}

export function calcularAcuraciaEstoque(
  totalSistema: number,
  totalDivergencia: number,
  quantidadeItens: number,
) {
  if (!quantidadeItens) {
    return 0;
  }

  if (totalSistema <= 0) {
    return totalDivergencia > 0 ? 0 : 100;
  }

  return Math.max(
    0,
    100 - (totalDivergencia / totalSistema) * 100,
  );
}
