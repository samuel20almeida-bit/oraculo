/**
 * NÚCLEO 04 — QUANTUM · Motor de inferência
 *
 * Reúne modelos probabilísticos concorrentes e mede cada um por desempenho
 * verificável (backtest walk-forward: o modelo só enxerga o passado).
 * Nenhum modelo recebe peso sem demonstrar vantagem sobre o acaso.
 */
import { hypergeomMean, hypergeomVar, normSf } from "../math/stats";
import { seededRng, weightedSampleWithoutReplacement } from "../math/rng";

export interface NumberModel {
  id: string;
  name: string;
  description: string;
  /** Peso (> 0) de cada número de [min, max], vendo apenas `history`. */
  weights(history: number[][], min: number, max: number): number[];
}

const range = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, i) => min + i);

export const MODELS: NumberModel[] = [
  {
    id: "uniforme-v1",
    name: "Uniforme",
    description: "Todos os números com a mesma probabilidade. É a referência de acaso puro.",
    weights: (_h, min, max) => range(min, max).map(() => 1),
  },
  {
    id: "frequencia-v1",
    name: "Frequência histórica",
    description: "Favorece os números que mais saíram (\"quentes\").",
    weights: (h, min, max) => {
      const w = range(min, max).map(() => 1);
      for (const d of h) for (const n of d) w[n - min] += 1;
      return w;
    },
  },
  {
    id: "atraso-v1",
    name: "Atraso",
    description: "Favorece os números há mais tempo sem sair (\"atrasados\").",
    weights: (h, min, max) => {
      const last = range(min, max).map(() => -1);
      h.forEach((d, t) => d.forEach((n) => (last[n - min] = t)));
      return last.map((t) => 1 + (h.length - 1 - t));
    },
  },
  {
    id: "bayes-dirichlet-v1",
    name: "Bayes (Dirichlet-multinomial)",
    description: "Média a posteriori das frequências com priori uniforme forte; encolhe em direção ao acaso.",
    weights: (h, min, max) => {
      const alpha = 50;
      const w = range(min, max).map(() => alpha);
      for (const d of h) for (const n of d) w[n - min] += 1;
      return w;
    },
  },
];

export const BASELINE_MODEL_ID = "uniforme-v1";

export function getModel(id: string): NumberModel | undefined {
  return MODELS.find((m) => m.id === id);
}

export interface BacktestRow {
  modelId: string;
  name: string;
  /** Sorteios avaliados (um jogo por sorteio, fora da amostra). */
  n: number;
  meanHits: number;
  chanceMeanHits: number;
  z: number;
  /** p-valor unilateral (modelo melhor que o acaso). */
  pValue: number;
  pAdjusted: number;
  verdict: "sem-vantagem" | "vantagem-a-replicar" | "referencia";
}

export interface QuantumReport {
  draws: number;
  warmup: number;
  rows: BacktestRow[];
  selectedModelId: string;
  rationale: string;
}

export const MIN_SAMPLE = 300;
export const ALPHA = 0.01;

export function evaluateModels(
  history: number[][], min: number, max: number, pick: number, seed: string, warmup = 50,
): QuantumReport {
  const N = max - min + 1;
  const K = history[0]?.length ?? 0;
  const values = range(min, max);
  const mu = hypergeomMean(N, K, pick);
  const sd = Math.sqrt(hypergeomVar(N, K, pick));
  const n = Math.max(0, history.length - warmup);
  const challengers = MODELS.length - 1;
  const rows: BacktestRow[] = MODELS.map((model) => {
    const rng = seededRng(`${seed}|${model.id}`);
    let hits = 0;
    for (let t = warmup; t < history.length; t++) {
      const game = weightedSampleWithoutReplacement(rng, values, model.weights(history.slice(0, t), min, max), pick);
      const drawn = new Set(history[t]);
      for (const x of game) if (drawn.has(x)) hits++;
    }
    const meanHits = n ? hits / n : 0;
    const z = n && sd > 0 ? (meanHits - mu) / (sd / Math.sqrt(n)) : 0;
    const pValue = n ? normSf(z) : 1;
    const isBaseline = model.id === BASELINE_MODEL_ID;
    const pAdjusted = isBaseline ? pValue : Math.min(1, pValue * challengers);
    return {
      modelId: model.id,
      name: model.name,
      n,
      meanHits,
      chanceMeanHits: mu,
      z,
      pValue,
      pAdjusted,
      verdict: isBaseline ? "referencia" : n >= MIN_SAMPLE && pAdjusted < ALPHA ? "vantagem-a-replicar" : "sem-vantagem",
    };
  });
  const flagged = rows.filter((r) => r.verdict === "vantagem-a-replicar");
  return {
    draws: history.length,
    warmup,
    rows,
    // A seleção operacional nunca muda aqui: promoções passam pelo EVOLUTION.
    selectedModelId: BASELINE_MODEL_ID,
    rationale: n < MIN_SAMPLE
      ? `Amostra de ${n} sorteios fora da amostra — abaixo do mínimo de ${MIN_SAMPLE}. Nenhuma conclusão possível; mantém-se a amostragem uniforme.`
      : flagged.length === 0
        ? "Nenhum modelo superou o acaso de forma estatisticamente verificável. Mantém-se a amostragem uniforme."
        : `${flagged.length} modelo(s) com desvio favorável. Não é evidência suficiente: o EVOLUTION exige replicação independente antes de qualquer substituição.`,
  };
}
