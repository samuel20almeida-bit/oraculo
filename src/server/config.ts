import "server-only";

/** Acesso pago conceitual. Nenhuma cobrança real é feita por esta aplicação. */
export const ACCESS = {
  priceCents: 9700,
  currency: "BRL",
  /** Só pode ser ativado após definição de termos comerciais e autorização expressa. */
  billingEnabled: false,
} as const;

/**
 * Semente do universo simulado (ambiente ficcional). Determina o estado
 * inicial de cada concurso do gêmeo digital. Em produção, defina
 * ORACULO_UNIVERSE_SEED com um valor secreto.
 */
export function universeSeed(): string {
  return process.env.ORACULO_UNIVERSE_SEED ?? "laplace-universo-dev";
}

export const ENSEMBLE_MEMBERS = 64;

/** Precisões de medição disponíveis para a Reconstrução Causal (ficcional). */
export const PRECISIONS = [0, 1e-12, 1e-9, 1e-6, 1e-3] as const;
