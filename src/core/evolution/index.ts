/**
 * NÚCLEO 07 — EVOLUTION · Motor de experimentação contínua
 *
 * Mantém o registro de versões de modelos e decide substituições.
 * Um desafiante só substitui o campeão com evidência verificável:
 * amostra mínima, significância corrigida e replicação independente.
 */
import { ALPHA, MIN_SAMPLE } from "../quantum";

export type Dataset = "oficial" | "gemeo-digital" | "controle-uniforme";

export interface EvaluationRecord {
  modelVersion: string;
  dataset: Dataset;
  n: number;
  meanHits: number;
  chanceMeanHits: number;
  z: number;
  pAdjusted: number;
}

export interface PromotionDecision {
  modelVersion: string;
  promote: boolean;
  reason: string;
}

export const REQUIRED_REPLICATIONS = 2;

/**
 * Decide se um desafiante pode substituir o campeão do ambiente real.
 * Só contam avaliações em dados oficiais: desempenho no gêmeo digital
 * ou em dados de controle nunca justifica uma promoção no mundo real.
 */
export function decidePromotion(modelVersion: string, evaluations: EvaluationRecord[]): PromotionDecision {
  const official = evaluations.filter((e) => e.modelVersion === modelVersion && e.dataset === "oficial");
  if (!official.length) {
    return { modelVersion, promote: false, reason: "Sem avaliações em resultados oficiais." };
  }
  const valid = official.filter((e) => e.n >= MIN_SAMPLE);
  if (!valid.length) {
    return { modelVersion, promote: false, reason: `Nenhuma avaliação atingiu a amostra mínima de ${MIN_SAMPLE} sorteios.` };
  }
  const wins = valid.filter((e) => e.z > 0 && e.pAdjusted < ALPHA).length;
  if (wins >= REQUIRED_REPLICATIONS && wins === valid.length) {
    return { modelVersion, promote: true, reason: `Vantagem replicada em ${wins} avaliações independentes.` };
  }
  if (wins > 0) {
    return { modelVersion, promote: false, reason: `Desvio favorável em ${wins} de ${valid.length} avaliações — coincidência não descartada; exige ${REQUIRED_REPLICATIONS} replicações sem falhas.` };
  }
  return { modelVersion, promote: false, reason: "Desempenho indistinguível do acaso." };
}
