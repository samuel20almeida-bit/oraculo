/**
 * LABORATÓRIO MONTE CARLO
 *
 * Gera N combinações independentes por amostragem uniforme e conta quantos
 * números cada uma tem em comum com um sorteio de referência (também
 * simulado). Compara a distribuição observada com a teórica (hipergeométrica).
 * Demonstra a lei dos grandes números — não prevê nada.
 */
import { sampleWithoutReplacement, seededRng } from "../math/rng";
import { chi2Sf, hypergeomPmf } from "../math/stats";
import { poolSize, type Modality } from "../modalities";

export interface MonteCarloRow {
  hits: number;
  observed: number;
  observedShare: number;
  theoreticalShare: number;
}

export interface MonteCarloReport {
  modalityId: string;
  trials: number;
  seed: string;
  reference: number[];
  rows: MonteCarloRow[];
  meanHits: number;
  theoreticalMean: number;
  /** Qui-quadrado de aderência (categorias com esperado < 5 agrupadas). */
  chiSquare: number;
  degreesOfFreedom: number;
  pValue: number;
}

export const MAX_TRIALS = 200_000;

export function monteCarlo(m: Modality, trials: number, seed: string): MonteCarloReport {
  if (!Number.isInteger(trials) || trials < 100 || trials > MAX_TRIALS) throw new RangeError(`Experimentos: entre 100 e ${MAX_TRIALS}.`);
  const p = m.pools[0];
  const size = poolSize(p);
  const rng = seededRng(`montecarlo|${seed}|${m.id}`);
  const reference = sampleWithoutReplacement(rng, p.min, p.max, p.drawn);
  const refSet = new Set(reference);
  const maxHits = Math.min(p.pick, p.drawn);
  const counts = new Array<number>(maxHits + 1).fill(0);
  let total = 0;
  for (let t = 0; t < trials; t++) {
    let h = 0;
    for (const n of sampleWithoutReplacement(rng, p.min, p.max, p.pick)) if (refSet.has(n)) h++;
    counts[h]++;
    total += h;
  }
  const rows = counts.map((observed, hits) => ({
    hits, observed, observedShare: observed / trials, theoreticalShare: hypergeomPmf(size, p.drawn, p.pick, hits),
  }));
  // Aderência: agrupa categorias raras para manter o esperado ≥ 5.
  const cells: { obs: number; exp: number }[] = [];
  let accObs = 0, accExp = 0;
  for (const r of rows) {
    accObs += r.observed;
    accExp += r.theoreticalShare * trials;
    if (accExp >= 5) { cells.push({ obs: accObs, exp: accExp }); accObs = 0; accExp = 0; }
  }
  if (accExp > 0) {
    if (cells.length) { cells[cells.length - 1].obs += accObs; cells[cells.length - 1].exp += accExp; }
    else cells.push({ obs: accObs, exp: accExp });
  }
  const chi = cells.reduce((acc, c) => acc + (c.obs - c.exp) ** 2 / c.exp, 0);
  const df = Math.max(1, cells.length - 1);
  return {
    modalityId: m.id, trials, seed, reference, rows,
    meanHits: total / trials,
    theoreticalMean: (p.pick * p.drawn) / size,
    chiSquare: chi, degreesOfFreedom: df, pValue: chi2Sf(chi, df),
  };
}
