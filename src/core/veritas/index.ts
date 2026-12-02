/**
 * NÚCLEO 06 — VERITAS · Motor de validação
 *
 * Registro encadeado por hash (evidência de adulteração), barreira contra
 * vazamento de informação futura e comparação com a referência exata de
 * acaso puro (distribuição hipergeométrica).
 */
import { sha256Hex } from "../math/rng";
import { hypergeomMean, hypergeomVar, twoSidedP } from "../math/stats";
import { poolSize, type DrawResult, type Game, type Modality } from "../modalities";

export const GENESIS_HASH = "GENESIS";

export interface LedgerPayload {
  prevHash: string;
  userId: string;
  environment: string;
  modalityId: string;
  contestNumber: number;
  generatedAt: string;
  modelVersion: string;
  method: string;
  games: Game[];
}

/** Hash do registro: SHA-256 de uma serialização canônica (chaves em ordem fixa). */
export function recordHash(p: LedgerPayload): string {
  return sha256Hex(JSON.stringify([
    p.prevHash, p.userId, p.environment, p.modalityId, p.contestNumber,
    p.generatedAt, p.modelVersion, p.method, p.games,
  ]));
}

export class LeakError extends Error {}

/** Uma combinação só é válida se registrada antes do sorteio. */
export function assertBeforeDraw(generatedAt: Date, drawAt: Date, contestResolved: boolean, strictClock: boolean): void {
  if (contestResolved) throw new LeakError("Este concurso já tem resultado. Registros posteriores ao sorteio não são aceitos.");
  if (strictClock && generatedAt.getTime() >= drawAt.getTime()) {
    throw new LeakError("A data do sorteio já passou. Registros posteriores ao sorteio não são aceitos.");
  }
}

export interface GameScore {
  /** Acertos por sorteio e por pool: hits[sorteio][pool]. */
  hits: number[][];
  /** Melhor número de acertos no pool principal entre os sorteios. */
  best: number;
}

export interface PredictionPerformance {
  scores: GameScore[];
  /** Média de acertos no pool principal por jogo e por sorteio. */
  meanHits: number;
  chanceMeanHits: number;
  bestHits: number;
  maxHits: number;
}

export function scorePrediction(m: Modality, games: Game[], result: DrawResult): PredictionPerformance {
  const main = m.pools[0];
  let total = 0;
  const scores = games.map((game) => {
    const hits = result.map((draw) =>
      m.pools.map((_, i) => {
        const set = new Set(draw[i]);
        return game[i].filter((n) => set.has(n)).length;
      }),
    );
    for (const h of hits) total += h[0];
    return { hits, best: Math.max(...hits.map((h) => h[0])) };
  });
  return {
    scores,
    meanHits: total / (games.length * result.length),
    chanceMeanHits: hypergeomMean(poolSize(main), main.drawn, main.pick),
    bestHits: Math.max(...scores.map((s) => s.best)),
    maxHits: Math.min(main.pick, main.drawn),
  };
}

export interface ScoredObservation {
  modalityId: string;
  /** Acertos no pool principal de um jogo em um sorteio. */
  hits: number;
}

export interface AggregatePerformance {
  observations: number;
  meanHits: number;
  chanceMeanHits: number;
  /** Desvio padronizado em relação ao acaso (Σ(h−μ)/√Σσ²). */
  z: number;
  pValue: number;
  verdict: "sem-dados" | "compativel-com-o-acaso" | "acima-do-acaso" | "abaixo-do-acaso";
}

/** Compara observações (possivelmente de várias modalidades) com o acaso puro. */
export function aggregate(observations: ScoredObservation[], getModality: (id: string) => Modality): AggregatePerformance {
  if (!observations.length) {
    return { observations: 0, meanHits: 0, chanceMeanHits: 0, z: 0, pValue: 1, verdict: "sem-dados" };
  }
  let sumHits = 0, sumMu = 0, sumVar = 0;
  for (const o of observations) {
    const p = getModality(o.modalityId).pools[0];
    sumHits += o.hits;
    sumMu += hypergeomMean(poolSize(p), p.drawn, p.pick);
    sumVar += hypergeomVar(poolSize(p), p.drawn, p.pick);
  }
  const z = sumVar > 0 ? (sumHits - sumMu) / Math.sqrt(sumVar) : 0;
  const pValue = twoSidedP(z);
  return {
    observations: observations.length,
    meanHits: sumHits / observations.length,
    chanceMeanHits: sumMu / observations.length,
    z,
    pValue,
    verdict: pValue >= 0.01 ? "compativel-com-o-acaso" : z > 0 ? "acima-do-acaso" : "abaixo-do-acaso",
  };
}
