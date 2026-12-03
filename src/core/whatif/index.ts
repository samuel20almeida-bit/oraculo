/**
 * "E SE EU TIVESSE JOGADO?"
 *
 * Fixa uma combinação escolhida pela pessoa e simula N sorteios uniformes
 * e independentes da mesma modalidade. Conta quantos números teriam
 * coincidido em cada sorteio e compara com a distribuição teórica
 * (hipergeométrica). Os sorteios são simulados: descreve o acaso, não
 * resultados reais nem futuros.
 */
import { sampleWithoutReplacement, seededRng } from "../math/rng";
import { hypergeomPmf } from "../math/stats";
import { poolSize, validateGame, type Game, type Modality } from "../modalities";

export interface WhatIfRow {
  hits: number;
  /** Em quantos sorteios simulados houve exatamente esta quantidade de acertos. */
  observed: number;
  observedShare: number;
  theoreticalShare: number;
}

export interface WhatIfReport {
  modalityId: string;
  trials: number;
  seed: string;
  /** Acertos no grupo principal. */
  rows: WhatIfRow[];
  /** Maior quantidade de acertos vista em um único sorteio. */
  best: number;
  /** Primeiro sorteio (1 … N) em que o melhor resultado apareceu. */
  bestAt: number;
  /** Os números daquele sorteio, no grupo principal. */
  bestDraw: number[];
  /** Sorteios em que todos os grupos coincidiram por inteiro. */
  jackpots: number;
  meanHits: number;
  theoreticalMean: number;
  /** Anos de sorteios que N concursos representam no calendário da modalidade. */
  years: number;
  /** Custo de jogar a mesma aposta simples em todos os N concursos, em centavos. */
  costCents: number;
}

export const WHATIF_MIN = 100;
export const WHATIF_MAX = 100_000;

export function whatIf(m: Modality, game: Game, trials: number, seed: string): WhatIfReport {
  if (!Number.isInteger(trials) || trials < WHATIF_MIN || trials > WHATIF_MAX) throw new RangeError(`Sorteios: entre ${WHATIF_MIN} e ${WHATIF_MAX}.`);
  const errors = validateGame(m, game);
  if (errors.length) throw new RangeError(errors.join("; "));
  const rng = seededRng(`e-se|${seed}|${m.id}`);
  const main = m.pools[0];
  const sets = game.map((g) => new Set(g));
  const maxHits = Math.min(main.pick, main.drawn);
  const counts = new Array<number>(maxHits + 1).fill(0);
  let total = 0, best = -1, bestAt = 0, bestDraw: number[] = [], jackpots = 0;
  for (let t = 1; t <= trials; t++) {
    let mainHits = 0, full = true;
    let mainDraw: number[] = [];
    m.pools.forEach((p, i) => {
      const draw = sampleWithoutReplacement(rng, p.min, p.max, p.drawn);
      let h = 0;
      for (const n of draw) if (sets[i].has(n)) h++;
      if (i === 0) { mainHits = h; mainDraw = draw; }
      if (h < p.drawn) full = false;
    });
    counts[mainHits]++;
    total += mainHits;
    if (full) jackpots++;
    if (mainHits > best) { best = mainHits; bestAt = t; bestDraw = mainDraw; }
  }
  const size = poolSize(main);
  const perYear = (m.drawWeekdays.length || 1) * 52.1775;
  return {
    modalityId: m.id,
    trials,
    seed,
    rows: counts.map((observed, hits) => ({
      hits, observed, observedShare: observed / trials, theoreticalShare: hypergeomPmf(size, main.drawn, main.pick, hits),
    })),
    best,
    bestAt,
    bestDraw,
    jackpots,
    meanHits: total / trials,
    theoreticalMean: (main.pick * main.drawn) / size,
    years: trials / perYear,
    costCents: trials * m.priceCents,
  };
}
