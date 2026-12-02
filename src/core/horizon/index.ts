/**
 * NÚCLEO 05 — HORIZON · Motor de geração numérica
 *
 * Produz combinações completas e válidas para uma modalidade.
 *  · Ambiente real: amostragem aleatória uniforme (CSPRNG) — simulação.
 *  · Ambiente ficcional: previsão a partir dos estados do simulador causal.
 */
import type { EnsembleForecast } from "../chronos";
import { gameKey, validateGame, type Game, type Modality } from "../modalities";
import { sampleWithoutReplacement, weightedSampleWithoutReplacement, type Rng } from "../math/rng";
import type { NumberModel } from "../quantum";

export type GenerationMethod =
  | "amostragem-uniforme"
  | "modelo-ponderado"
  | "causal-trajetoria-central"
  | "causal-ensemble"
  | "complemento-uniforme";

export interface GeneratedGame {
  numbers: Game;
  method: GenerationMethod;
  /** Frequência da combinação no ensemble (apenas ambiente ficcional). */
  ensembleFrequency?: number;
}

export const MAX_GAMES_PER_CONSULTATION = 50;

export function assertQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_GAMES_PER_CONSULTATION) {
    throw new Error(`Quantidade de jogos deve estar entre 1 e ${MAX_GAMES_PER_CONSULTATION}.`);
  }
}

function uniformGame(m: Modality, rng: Rng): Game {
  return m.pools.map((p) => sampleWithoutReplacement(rng, p.min, p.max, p.pick));
}

/** Valida e elimina duplicatas; lança erro se algum jogo violar as regras. */
export function finalize(m: Modality, games: GeneratedGame[]): GeneratedGame[] {
  const seen = new Set<string>();
  const out: GeneratedGame[] = [];
  for (const g of games) {
    const errors = validateGame(m, g.numbers);
    if (errors.length) throw new Error(`Combinação inválida: ${errors.join("; ")}`);
    const key = gameKey(g.numbers);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(g);
  }
  return out;
}

function fill(m: Modality, games: GeneratedGame[], quantity: number, rng: Rng, method: GenerationMethod): GeneratedGame[] {
  let out = finalize(m, games).slice(0, quantity);
  let guard = 0;
  while (out.length < quantity && guard++ < quantity * 200) {
    out = finalize(m, [...out, { numbers: uniformGame(m, rng), method }]);
  }
  if (out.length < quantity) throw new Error("Não há combinações distintas suficientes para a quantidade pedida.");
  return out;
}

/** Ambiente real: amostragem aleatória uniforme. */
export function generateUniform(m: Modality, quantity: number, rng: Rng): GeneratedGame[] {
  assertQuantity(quantity);
  return fill(m, [], quantity, rng, "amostragem-uniforme");
}

/**
 * Geração por modelo ponderado. Só é usada se o EVOLUTION tiver promovido
 * um modelo com evidência prospectiva — o que não ocorreu até aqui.
 */
export function generateWeighted(m: Modality, quantity: number, model: NumberModel, history: number[][], rng: Rng): GeneratedGame[] {
  assertQuantity(quantity);
  const games: GeneratedGame[] = [];
  for (let i = 0; i < quantity * 3 && games.length < quantity * 2; i++) {
    const numbers = m.pools.map((p, idx) => {
      if (idx > 0) return sampleWithoutReplacement(rng, p.min, p.max, p.pick);
      const values = Array.from({ length: p.max - p.min + 1 }, (_, k) => p.min + k);
      return weightedSampleWithoutReplacement(rng, values, model.weights(history, p.min, p.max), p.pick);
    });
    games.push({ numbers, method: "modelo-ponderado" });
  }
  return fill(m, games, quantity, rng, "amostragem-uniforme");
}

/** Converte um resultado previsto em aposta (ex.: Lotomania marca 50, sorteia 20). */
export function drawToBet(m: Modality, predicted: Game, rng: Rng): Game {
  return m.pools.map((p, i) => {
    const base = predicted[i].slice(0, p.pick);
    if (base.length === p.pick) return [...base].sort((a, b) => a - b);
    const chosen = new Set(base);
    const rest: number[] = [];
    for (let v = p.min; v <= p.max; v++) if (!chosen.has(v)) rest.push(v);
    for (let k = base.length; k < p.pick; k++) {
      const j = rng.int(rest.length);
      chosen.add(rest.splice(j, 1)[0]);
    }
    return [...chosen].sort((a, b) => a - b);
  });
}

/**
 * Ambiente ficcional: o 1º jogo segue a trajetória central do simulador;
 * os seguintes vêm das combinações mais frequentes do ensemble. Se a
 * reconstrução convergir para menos combinações que o pedido, o restante
 * é completado por amostragem uniforme e identificado como tal.
 */
export function generateCausal(m: Modality, quantity: number, forecast: EnsembleForecast, rng: Rng): GeneratedGame[] {
  assertQuantity(quantity);
  const freq = new Map(forecast.candidates.map((c) => [gameKey(c.game), c.frequency]));
  const games: GeneratedGame[] = forecast.central.map((g) => ({
    numbers: drawToBet(m, g, rng),
    method: "causal-trajetoria-central" as const,
    ensembleFrequency: freq.get(gameKey(g)),
  }));
  const centralKeys = new Set(forecast.central.map(gameKey));
  for (const c of forecast.candidates) {
    if (games.length >= quantity) break;
    if (centralKeys.has(gameKey(c.game))) continue;
    games.push({ numbers: drawToBet(m, c.game, rng), method: "causal-ensemble", ensembleFrequency: c.frequency });
  }
  return fill(m, games, quantity, rng, "complemento-uniforme");
}
