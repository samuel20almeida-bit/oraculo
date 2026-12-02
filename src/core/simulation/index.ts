/**
 * MOTOR MATEMÁTICO DO ORÁCULO 2.0
 *
 * Uma simulação percorre quatro estágios, cada um uma operação real:
 *   I   LAPLACE  valida as regras do experimento
 *   II  CHRONOS  calcula o espaço de possibilidades, C(n, k)
 *   III HORIZON  gera a combinação por amostragem uniforme
 *   IV  VERITAS  valida matematicamente o resultado
 *
 * Os textos de cada estágio são derivados dos valores calculados aqui;
 * a interface apenas os exibe. Não há uso de histórico nem alegação
 * de capacidade preditiva.
 */
import { choose, formatBig, gcd, rankCombination, roundDiv } from "../math/combinatorics";
import { sampleWithoutReplacement, type Rng } from "../math/rng";
import { hypergeomPmf } from "../math/stats";
import { formatNumber, poolSize, validateGame, validateModalityDefinition, type Game, type Modality, type Pool } from "../modalities";

export const ENGINE_VERSION = "oraculo-2.0";

export type StageId = "laplace" | "chronos" | "horizon" | "veritas";

export interface Stage {
  id: StageId;
  numeral: "I" | "II" | "III" | "IV";
  module: string;
  operation: string;
  /** Resultado da operação, em linguagem comum. */
  lines: string[];
}

export interface PoolMath {
  poolId: string;
  label: string;
  /** n: tamanho do intervalo. */
  n: number;
  /** k: quantos números compõem a combinação. */
  k: number;
  /** C(n, k): combinações possíveis neste grupo. */
  space: string;
  /** Posição da combinação gerada na ordem lexicográfica (1 … C(n, k)). */
  rank: string;
}

export interface SimulationResult {
  engineVersion: string;
  combination: Game;
  pools: PoolMath[];
  /** Total de combinações possíveis (produto dos grupos). */
  space: string;
  /** Probabilidade teórica de coincidir com um sorteio uniforme da mesma regra: num/den. */
  oddsNumerator: string;
  oddsDenominator: string;
  /** "1 em N", com N arredondado ao inteiro. */
  oneIn: string;
  probability: number;
  stages: Stage[];
}

export class SimulationError extends Error {}

/** log₂ do número de combinações: a informação necessária para apontar uma delas. */
export function entropyBits(space: bigint): string {
  const digits = space.toString();
  // log2(x) = log2(mantissa) + expoente·log2(10), estável para inteiros muito grandes.
  const bits = Math.log2(Number(digits.slice(0, 15))) + Math.max(0, digits.length - 15) * Math.log2(10);
  return bits.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

const rangeText = (p: Pool) => `${formatNumber(p, p.min)} a ${formatNumber(p, p.max)}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Espaço combinatório e probabilidade teórica de uma modalidade (sem gerar nada). */
export function modalityMath(m: Modality): { space: bigint; num: bigint; den: bigint; oneIn: bigint; probability: number } {
  let space = 1n, num = 1n, den = 1n;
  for (const p of m.pools) {
    const size = poolSize(p);
    space *= choose(size, p.pick);
    // P(todos os sorteados estarem entre os escolhidos) = C(pick, drawn) / C(size, drawn).
    num *= choose(p.pick, p.drawn);
    den *= choose(size, p.drawn);
  }
  const g = gcd(num, den);
  num /= g; den /= g;
  return { space, num, den, oneIn: roundDiv(den, num), probability: Number(num) / Number(den) };
}

export interface HitsRow { hits: number; probability: number }

/** Distribuição teórica de acertos no grupo principal (hipergeométrica). */
export function hitsDistribution(m: Modality): HitsRow[] {
  const p = m.pools[0];
  const rows: HitsRow[] = [];
  for (let h = 0; h <= Math.min(p.pick, p.drawn); h++) rows.push({ hits: h, probability: hypergeomPmf(poolSize(p), p.drawn, p.pick, h) });
  return rows;
}

export function runSimulation(m: Modality, rng: Rng): SimulationResult {
  const stages: Stage[] = [];

  // ESTÁGIO I — LAPLACE: validação das regras do experimento.
  const problems = validateModalityDefinition(m);
  if (problems.length) throw new SimulationError(`Regras inválidas: ${problems.join("; ")}`);
  stages.push({
    id: "laplace", numeral: "I", module: "LAPLACE", operation: "Validação das regras do experimento",
    lines: [
      ...m.pools.map((p) => `${plural(p.pick, "número distinto", "números distintos")} de ${rangeText(p)}${m.pools.length > 1 ? ` (${p.label.toLowerCase()})` : ""}`),
      `${plural(m.pools.length, "grupo verificado", "grupos verificados")}: limites e quantidades consistentes`,
    ],
  });

  // ESTÁGIO II — CHRONOS: cálculo do espaço de possibilidades.
  const math = modalityMath(m);
  stages.push({
    id: "chronos", numeral: "II", module: "CHRONOS", operation: "Cálculo do espaço de possibilidades",
    lines: [
      ...m.pools.map((p) => `C(${poolSize(p)}, ${p.pick}) = ${formatBig(choose(poolSize(p), p.pick))}`),
      ...(m.pools.length > 1 ? [`Total: ${formatBig(math.space)} combinações`] : []),
      `Probabilidade teórica: 1 em ${formatBig(math.oneIn)}`,
    ],
  });

  // ESTÁGIO III — HORIZON: geração uniforme da combinação.
  const combination: Game = m.pools.map((p) => sampleWithoutReplacement(rng, p.min, p.max, p.pick));
  stages.push({
    id: "horizon", numeral: "III", module: "HORIZON", operation: "Geração uniforme da combinação",
    lines: [
      `Sorteio sem reposição, ${rng.kind === "csprng" ? "gerador criptográfico do sistema" : "gerador semeado (reproduzível)"}`,
      `Entropia do espaço: ${entropyBits(math.space)} bits`,
    ],
  });

  // ESTÁGIO IV — VERITAS: validação matemática do resultado.
  const errors = validateGame(m, combination);
  if (errors.length) throw new SimulationError(`Combinação inválida: ${errors.join("; ")}`);
  const pools: PoolMath[] = m.pools.map((p, i) => {
    const n = poolSize(p);
    const space = choose(n, p.pick);
    const rank = rankCombination(combination[i], p.min, n);
    if (rank < 1n || rank > space) throw new SimulationError("Posição fora do espaço combinatório");
    return { poolId: p.id, label: p.label, n, k: p.pick, space: space.toString(), rank: rank.toString() };
  });
  stages.push({
    id: "veritas", numeral: "IV", module: "VERITAS", operation: "Validação matemática do resultado",
    lines: [
      "Quantidade, intervalo e unicidade conferidos",
      ...pools.map((pm) => `Posição ${formatBig(pm.rank)} de ${formatBig(pm.space)}${pools.length > 1 ? ` (${pm.label.toLowerCase()})` : ""}`),
    ],
  });

  return {
    engineVersion: ENGINE_VERSION,
    combination,
    pools,
    space: math.space.toString(),
    oddsNumerator: math.num.toString(),
    oddsDenominator: math.den.toString(),
    oneIn: math.oneIn.toString(),
    probability: math.probability,
    stages,
  };
}
