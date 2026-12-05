/**
 * Jogos de um bolão: quantos o dinheiro do grupo paga e quais marcar para que
 * nenhum se repita. Jogos diferentes não mudam a chance de cada um; só garantem
 * que o grupo não pague duas vezes pela mesma combinação.
 */
import { choose } from "../math/combinatorics";
import { sampleWithoutReplacement, type Rng } from "../math/rng";
import type { Modality } from "../modalities";

/** Máximo de jogos calculados de uma vez. */
export const MAX_PLAN_GAMES = 300;
/** Dezenas até aqui cabem em datas (dias do mês). */
export const DATE_MAX = 31;
/** Com "fugir das datas", cada jogo leva ao menos esta quantidade de dezenas acima de 31. */
export const MIN_ABOVE_DATES = 2;

/** Modalidades em que o gerador funciona: um só grupo de dezenas, aposta simples igual ao sorteio. */
export const canPlan = (m: Modality): boolean => m.pools.length === 1 && m.drawsPerContest === 1 && m.pools[0].pick === m.pools[0].drawn;
/** Só faz sentido fugir das datas quando sobram dezenas suficientes acima de 31. */
export const canAvoidDates = (m: Modality): boolean => canPlan(m) && m.pools[0].max - DATE_MAX >= MIN_ABOVE_DATES;
/** Total de combinações possíveis da aposta simples. */
export const combinations = (m: Modality): bigint => choose(m.pools[0].max - m.pools[0].min + 1, m.pools[0].pick);

export interface Budget { totalCents: number; games: number; costCents: number; leftoverCents: number }

/** Quantos jogos simples o dinheiro do grupo paga, e o que sobra. */
export function budget(people: number, perPersonCents: number, priceCents: number): Budget {
  const totalCents = people * perPersonCents;
  const games = Math.floor(totalCents / priceCents);
  return { totalCents, games, costCents: games * priceCents, leftoverCents: totalCents - games * priceCents };
}

export const gameId = (numbers: number[]) => numbers.join("-");

/**
 * Sorteia `count` jogos simples, todos diferentes entre si e diferentes dos já
 * registrados (`taken`). Devolve `null` se não houver combinações suficientes.
 */
export function distinctGames(m: Modality, count: number, opts: { avoidDates?: boolean; taken?: Iterable<string>; rng: Rng }): number[][] | null {
  const p = m.pools[0];
  const avoid = !!opts.avoidDates && canAvoidDates(m);
  const seen = new Set(opts.taken ?? []);
  const games: number[][] = [];
  for (let t = 0, limit = count * 200 + 1000; games.length < count && t < limit; t++) {
    const g = sampleWithoutReplacement(opts.rng, p.min, p.max, p.pick).sort((a, b) => a - b);
    if (avoid && g.filter((n) => n > DATE_MAX).length < MIN_ABOVE_DATES) continue;
    const id = gameId(g);
    if (seen.has(id)) continue;
    seen.add(id);
    games.push(g);
  }
  return games.length === count ? games : null;
}
