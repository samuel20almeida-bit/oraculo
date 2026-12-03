/**
 * COMPARADOR DE RESULTADOS
 *
 * Coloca duas combinações da mesma modalidade lado a lado e mede o que
 * têm em comum. A probabilidade exibida é a de duas combinações sorteadas
 * de modo independente e uniforme coincidirem em exatamente k números
 * (distribuição hipergeométrica) — descreve o acaso, não prevê nada.
 */
import { hypergeomPmf } from "../math/stats";
import { poolSize, validateGame, type Game, type Modality } from "../modalities";

export interface PoolComparison {
  poolId: string;
  label: string;
  common: number[];
  onlyA: number[];
  onlyB: number[];
  /** Chance de duas combinações independentes terem exatamente esta quantidade em comum. */
  probability: number;
  /** Chance de terem esta quantidade ou mais em comum. */
  probabilityAtLeast: number;
  /** Quantidade média de números em comum entre duas combinações ao acaso. */
  expected: number;
  /** Chance de cada quantidade possível, de 0 até o máximo. */
  distribution: number[];
}

export interface Comparison {
  pools: PoolComparison[];
  /** Total de números em comum, somando os grupos. */
  totalCommon: number;
  identical: boolean;
}

export function compareGames(m: Modality, a: Game, b: Game): Comparison {
  for (const [name, g] of [["A", a], ["B", b]] as const) {
    const errors = validateGame(m, g);
    if (errors.length) throw new RangeError(`Combinação ${name} inválida: ${errors.join("; ")}`);
  }
  const pools = m.pools.map((p, i): PoolComparison => {
    const setB = new Set(b[i]);
    const setA = new Set(a[i]);
    const common = a[i].filter((n) => setB.has(n));
    const size = poolSize(p);
    const distribution = Array.from({ length: p.pick + 1 }, (_, k) => hypergeomPmf(size, p.pick, p.pick, k));
    return {
      poolId: p.id,
      label: p.label,
      common,
      onlyA: a[i].filter((n) => !setB.has(n)),
      onlyB: b[i].filter((n) => !setA.has(n)),
      probability: distribution[common.length],
      probabilityAtLeast: distribution.slice(common.length).reduce((x, y) => x + y, 0),
      expected: (p.pick * p.pick) / size,
      distribution,
    };
  });
  return {
    pools,
    totalCommon: pools.reduce((n, p) => n + p.common.length, 0),
    identical: pools.every((p) => p.onlyA.length === 0 && p.onlyB.length === 0),
  };
}

/** Lê números digitados ("4 11, 17-28") para um grupo da modalidade; devolve ordenado e sem repetição tratada pela validação. */
export function parseNumbers(text: string): number[] {
  return (text.match(/\d+/g) ?? []).map(Number).sort((x, y) => x - y);
}
