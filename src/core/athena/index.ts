/**
 * NÚCLEO 03 — ATHENA · Motor de descoberta
 *
 * Formula hipóteses sobre um histórico de sorteios e as confronta com o
 * acaso. Hipótese sem evidência é eliminada. Um p-valor baixo isolado é
 * tratado como "anomalia a replicar", nunca como descoberta.
 */
import { chi2Sf, twoSidedP } from "../math/stats";

export interface HypothesisResult {
  id: string;
  hypothesis: string;
  test: string;
  statistic: number;
  pValue: number;
  /** Nível de significância já corrigido por Bonferroni. */
  alpha: number;
  verdict: "eliminada" | "anomalia-a-replicar";
  detail: string;
}

export interface AthenaReport {
  draws: number;
  size: number;
  drawn: number;
  results: HypothesisResult[];
  summary: string;
}

const FAMILY_ALPHA = 0.01;

/**
 * @param history sorteios em ordem cronológica (cada um com `drawn` números distintos)
 * @param min menor número do intervalo
 * @param max maior número do intervalo
 */
export function investigate(history: number[][], min: number, max: number): AthenaReport {
  const N = max - min + 1;
  const K = history[0]?.length ?? 0;
  const T = history.length;
  if (T < 30 || K === 0) {
    return { draws: T, size: N, drawn: K, results: [], summary: "Dados insuficientes: são necessários ao menos 30 sorteios para qualquer teste." };
  }
  const tests: Omit<HypothesisResult, "alpha" | "verdict">[] = [];

  // H1 — alguns números saem mais que outros.
  const counts = new Array(N).fill(0);
  for (const d of history) for (const n of d) counts[n - min]++;
  const expected = (T * K) / N;
  let chi = 0;
  for (const c of counts) chi += (c - expected) ** 2 / expected;
  // Correção para sorteio sem reposição dentro de cada concurso.
  const chiAdj = (chi * (N - 1)) / (N - K);
  tests.push({
    id: "frequencia",
    hypothesis: "Alguns números são sorteados com mais frequência que outros.",
    test: "Qui-quadrado de aderência à uniforme",
    statistic: chiAdj,
    pValue: N > K ? chi2Sf(chiAdj, N - 1) : 1,
    detail: `Frequência esperada por número: ${expected.toFixed(1)}; observado entre ${Math.min(...counts)} e ${Math.max(...counts)}.`,
  });

  // H2 — o sorteio anterior influencia o seguinte (repetições).
  const p = K / N;
  const muOverlap = K * p;
  const varOverlap = K * p * (1 - p) * ((N - K) / (N - 1));
  let overlap = 0;
  for (let t = 1; t < T; t++) {
    const prev = new Set(history[t - 1]);
    for (const n of history[t]) if (prev.has(n)) overlap++;
  }
  const meanOverlap = overlap / (T - 1);
  const zOverlap = varOverlap > 0 ? (meanOverlap - muOverlap) / Math.sqrt(varOverlap / (T - 1)) : 0;
  tests.push({
    id: "dependencia-serial",
    hypothesis: "Os números de um sorteio dependem do sorteio anterior.",
    test: "Teste z das repetições entre sorteios consecutivos",
    statistic: zOverlap,
    pValue: twoSidedP(zOverlap),
    detail: `Repetições médias: ${meanOverlap.toFixed(3)}; esperado pelo acaso: ${muOverlap.toFixed(3)}.`,
  });

  // H3 — a soma das dezenas foge do esperado (viés para números altos/baixos).
  const muSum = (K * (min + max)) / 2;
  const varSum = (K * ((N * N - 1) / 12) * (N - K)) / (N - 1);
  const sums = history.map((d) => d.reduce((a, b) => a + b, 0));
  const meanSum = sums.reduce((a, b) => a + b, 0) / T;
  const zSum = varSum > 0 ? (meanSum - muSum) / Math.sqrt(varSum / T) : 0;
  tests.push({
    id: "soma",
    hypothesis: "Os sorteios favorecem números altos ou baixos.",
    test: "Teste z da soma das dezenas",
    statistic: zSum,
    pValue: twoSidedP(zSum),
    detail: `Soma média: ${meanSum.toFixed(2)}; esperado pelo acaso: ${muSum.toFixed(2)}.`,
  });

  // H4 — existem sequências (fases "quentes" e "frias") ao longo do tempo.
  const signs = sums.filter((s) => s !== muSum).map((s) => s > muSum);
  const n1 = signs.filter(Boolean).length;
  const n2 = signs.length - n1;
  let runs = signs.length ? 1 : 0;
  for (let i = 1; i < signs.length; i++) if (signs[i] !== signs[i - 1]) runs++;
  const muRuns = (2 * n1 * n2) / (n1 + n2) + 1;
  const varRuns = (2 * n1 * n2 * (2 * n1 * n2 - n1 - n2)) / ((n1 + n2) ** 2 * (n1 + n2 - 1));
  const zRuns = varRuns > 0 ? (runs - muRuns) / Math.sqrt(varRuns) : 0;
  tests.push({
    id: "sequencias",
    hypothesis: "Há fases em que os resultados se agrupam no tempo.",
    test: "Teste de sequências de Wald–Wolfowitz",
    statistic: zRuns,
    pValue: twoSidedP(zRuns),
    detail: `Sequências observadas: ${runs}; esperado pelo acaso: ${muRuns.toFixed(1)}.`,
  });

  const alpha = FAMILY_ALPHA / tests.length;
  const results = tests.map((t) => ({
    ...t,
    alpha,
    verdict: (t.pValue < alpha ? "anomalia-a-replicar" : "eliminada") as HypothesisResult["verdict"],
  }));
  const anomalies = results.filter((r) => r.verdict === "anomalia-a-replicar").length;
  return {
    draws: T,
    size: N,
    drawn: K,
    results,
    summary: anomalies === 0
      ? "Nenhuma hipótese resistiu ao confronto com o acaso. Todas foram eliminadas."
      : `${anomalies} hipótese(s) apresentaram desvio estatístico. Isso não é uma descoberta: exige replicação em dados novos antes de qualquer conclusão.`,
  };
}
