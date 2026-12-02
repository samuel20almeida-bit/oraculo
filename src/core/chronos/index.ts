/**
 * NÚCLEO 02 — CHRONOS · Motor de simulação
 *
 * Gêmeo digital de um globo de sorteio: um sistema caótico determinístico
 * (Lorenz) cujo estado, lido a intervalos fixos, escolhe a próxima bola.
 * É um ambiente experimental SIMULADO — não representa nenhum sorteio real.
 */
import { createHash } from "node:crypto";
import { advance, type Vec3 } from "../laplace";
import { gameKey, poolSize, type DrawResult, type Game, type Modality } from "../modalities";
import { hypergeomMean } from "../math/stats";
import { seededRng, type Rng } from "../math/rng";

export const TWIN = {
  version: "gemeo-lorenz-v1",
  burnInSteps: 2000,
  stepsPerBall: 150,
  gain: 32,
} as const;

/** Estado inicial do concurso simulado, derivado da semente do universo. */
export function initialState(universeSeed: string, modalityId: string, contestNumber: number): Vec3 {
  const h = createHash("sha256").update(`${universeSeed}|${modalityId}|${contestNumber}`).digest();
  const u = (i: number) => h.readUInt32BE(i * 4) / 2 ** 32;
  const s = Float64Array.from([-15 + 30 * u(0), -20 + 40 * u(1), 10 + 30 * u(2)]);
  advance(s, TWIN.burnInSteps); // relaxa até o atrator
  return [s[0], s[1], s[2]];
}

/** Compromisso criptográfico com o estado inicial (commit–reveal). */
export function commitState(state: Vec3): string {
  const buf = Buffer.alloc(24);
  state.forEach((v, i) => buf.writeDoubleBE(v, i * 8));
  return createHash("sha256").update(buf).digest("hex");
}

/** Executa o sorteio simulado a partir de um estado inicial. Determinístico. */
export function twinDraw(state: Vec3, m: Modality): DrawResult {
  const s = Float64Array.from(state);
  const draws: DrawResult = [];
  for (let d = 0; d < m.drawsPerContest; d++) {
    const game: Game = [];
    for (const p of m.pools) {
      const remaining: number[] = [];
      for (let v = p.min; v <= p.max; v++) remaining.push(v);
      const picked: number[] = [];
      for (let k = 0; k < p.drawn; k++) {
        advance(s, TWIN.stepsPerBall);
        const v = s[0] * TWIN.gain;
        const u = v - Math.floor(v);
        const idx = Math.min(remaining.length - 1, Math.floor(u * remaining.length));
        picked.push(remaining.splice(idx, 1)[0]);
      }
      game.push(picked.sort((a, b) => a - b));
    }
    draws.push(game);
  }
  return draws;
}

/**
 * Reconstrução Causal (dispositivo ficcional): devolve o estado inicial
 * "medido" com precisão ε. ε = 0 é o acesso perfeito postulado pelo filme.
 */
export function reconstructState(trueState: Vec3, epsilon: number, salt: string): Vec3 {
  if (epsilon === 0) return [...trueState] as Vec3;
  const rng = seededRng(`observacao|${salt}`);
  return trueState.map((v) => v + epsilon * (2 * rng.float() - 1)) as Vec3;
}

export interface EnsembleForecast {
  members: number;
  epsilon: number;
  /** Previsão da trajetória central (estado observado, sem perturbação). */
  central: DrawResult;
  /** Combinações distintas do ensemble, da mais para a menos frequente. */
  candidates: { game: Game; frequency: number }[];
  /** Fração dos membros que reproduz exatamente a previsão central (1º sorteio). */
  agreement: number;
}

/** Previsão por ensemble: perturba o estado observado dentro de ±ε. */
export function ensembleForecast(observed: Vec3, epsilon: number, m: Modality, members: number, rng: Rng): EnsembleForecast {
  const central = twinDraw(observed, m);
  const counts = new Map<string, { game: Game; n: number }>();
  const centralKey = gameKey(central[0]);
  let agree = 0;
  const n = epsilon === 0 ? 1 : members;
  for (let i = 0; i < n; i++) {
    const st = (i === 0 ? observed : observed.map((v) => v + epsilon * (2 * rng.float() - 1))) as Vec3;
    const result = i === 0 ? central : twinDraw(st, m);
    if (gameKey(result[0]) === centralKey) agree++;
    for (const g of result) {
      const key = gameKey(g);
      const cur = counts.get(key);
      if (cur) cur.n++;
      else counts.set(key, { game: g, n: 1 });
    }
  }
  const candidates = [...counts.values()]
    .sort((a, b) => b.n - a.n)
    .map((c) => ({ game: c.game, frequency: c.n / n }));
  return { members: n, epsilon, central, candidates, agreement: agree / n };
}

export function countHits(game: number[], drawn: number[]): number {
  const set = new Set(drawn);
  let h = 0;
  for (const n of game) if (set.has(n)) h++;
  return h;
}

export interface PrecisionSweepRow {
  epsilon: number;
  /** Média de acertos no pool principal (1º sorteio). */
  meanHits: number;
  /** Fração de concursos com a combinação principal exata. */
  exactRate: number;
}

export interface PrecisionSweep {
  modalityId: string;
  trials: number;
  chanceMeanHits: number;
  maxHits: number;
  rows: PrecisionSweepRow[];
}

/**
 * Experimento de sensibilidade: para cada precisão de medição ε, simula
 * `trials` concursos e mede quanto a previsão determinística acerta.
 */
export function precisionSweep(m: Modality, epsilons: number[], trials: number, seed: string): PrecisionSweep {
  const p = m.pools[0];
  const rows = epsilons.map((epsilon) => {
    let hits = 0, exact = 0;
    for (let t = 0; t < trials; t++) {
      const truth = initialState(`${seed}|sweep`, m.id, t + 1);
      const actual = twinDraw(truth, m)[0][0];
      const predicted = twinDraw(reconstructState(truth, epsilon, `${seed}|${t}`), m)[0][0];
      const h = countHits(predicted, actual);
      hits += h;
      if (h === p.drawn) exact++;
    }
    return { epsilon, meanHits: hits / trials, exactRate: exact / trials };
  });
  return {
    modalityId: m.id,
    trials,
    chanceMeanHits: hypergeomMean(poolSize(p), p.drawn, p.drawn),
    maxHits: p.drawn,
    rows,
  };
}

/** Histórico de sorteios do gêmeo digital (pool principal, 1º sorteio). */
export function twinHistory(m: Modality, count: number, seed: string): number[][] {
  const out: number[][] = [];
  for (let i = 1; i <= count; i++) out.push(twinDraw(initialState(seed, m.id, i), m)[0][0]);
  return out;
}
