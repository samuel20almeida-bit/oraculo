/**
 * Estrutura extensível de modalidades lotéricas.
 *
 * Uma modalidade é descrita apenas por dados (configuração independente).
 * Para adicionar uma nova modalidade basta criar um objeto `Modality`
 * e registrá-lo em `registry.ts` — nenhum núcleo precisa ser alterado.
 */

/** Um conjunto de números do qual se sorteia sem reposição. */
export interface Pool {
  id: string;
  label: string;
  /** Menor número do intervalo (inclusive). */
  min: number;
  /** Maior número do intervalo (inclusive). */
  max: number;
  /** Quantidade de números marcados em uma aposta simples. */
  pick: number;
  /** Quantidade de números sorteados pelo operador. */
  drawn: number;
  /** Dígitos usados na exibição (ex.: 2 → "04"). */
  pad: number;
  /** Rótulos opcionais por valor (ex.: meses no Dia de Sorte). */
  valueLabels?: Record<number, string>;
}

export interface Modality {
  id: string;
  name: string;
  country: string;
  operator: string;
  pools: Pool[];
  /** Sorteios por concurso (Dupla Sena = 2). */
  drawsPerContest: number;
  /** Preço da aposta simples em centavos da moeda local. */
  priceCents: number;
  currency: "BRL" | "USD" | "EUR";
  /** Dias da semana com sorteio (0 = domingo). */
  drawWeekdays: number[];
  /** Horário local do sorteio, "HH:MM". */
  drawTime: string;
  timeZone: string;
  /** Slug na API pública de resultados do operador, quando existir. */
  officialApiSlug?: string;
  /** Data em que as regras foram conferidas com a fonte oficial. */
  rulesVerifiedAt: string;
  rulesSource: string;
  notes?: string;
}

/** Um jogo: para cada pool da modalidade, os números em ordem crescente. */
export type Game = number[][];

/** Resultado de um concurso: um `Game` por sorteio. */
export type DrawResult = Game[];
