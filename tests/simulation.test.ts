import { describe, expect, it } from "vitest";
import { choose, formatBig, rankCombination, unrankCombination } from "@/core/math/combinatorics";
import { seededRng, systemRng } from "@/core/math/rng";
import { getModality, listModalities, validateGame } from "@/core/modalities";
import { monteCarlo } from "@/core/montecarlo";
import { entropyBits, hitsDistribution, modalityMath, runSimulation } from "@/core/simulation";

describe("combinatória exata — C(n, k)", () => {
  it("valores conhecidos", () => {
    expect(choose(60, 6)).toBe(50_063_860n);
    expect(choose(25, 15)).toBe(3_268_760n);
    expect(choose(80, 5)).toBe(24_040_016n);
    expect(choose(50, 6)).toBe(15_890_700n);
    expect(choose(100, 50)).toBe(100891344545564193334812497256n);
    expect(choose(5, 0)).toBe(1n);
    expect(choose(5, 5)).toBe(1n);
    expect(choose(5, 6)).toBe(0n);
    expect(() => choose(-1, 2)).toThrow();
  });
  it("satisfaz a regra de Pascal e a simetria", () => {
    for (let n = 1; n <= 40; n++) for (let k = 1; k < n; k++) {
      expect(choose(n, k)).toBe(choose(n - 1, k - 1) + choose(n - 1, k));
      expect(choose(n, k)).toBe(choose(n, n - k));
    }
  });
  it("posição lexicográfica: primeira, última e inversa", () => {
    expect(rankCombination([1, 2, 3, 4, 5, 6], 1, 60)).toBe(1n);
    expect(rankCombination([55, 56, 57, 58, 59, 60], 1, 60)).toBe(50_063_860n);
    expect(rankCombination([1, 2, 3, 4, 5, 7], 1, 60)).toBe(2n);
    // Enumeração completa de C(7, 3) = 35: posições 1…35, sem repetição, em ordem.
    const all: number[][] = [];
    for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) for (let c = b + 1; c < 7; c++) all.push([a, b, c]);
    expect(all.map((x) => rankCombination(x, 0, 7))).toEqual(all.map((_, i) => BigInt(i + 1)));
    const rng = seededRng("rank");
    for (let i = 0; i < 200; i++) {
      const r = BigInt(1 + rng.int(50_063_860));
      expect(rankCombination(unrankCombination(r, 1, 60, 6), 1, 60)).toBe(r);
    }
    expect(formatBig(50_063_860n)).toBe("50.063.860");
  });
});

describe("espaço combinatório e probabilidade teórica por modalidade", () => {
  it("coincide com os valores publicados", () => {
    const oneIn = (id: string) => modalityMath(getModality(id)).oneIn;
    expect(oneIn("mega-sena")).toBe(50_063_860n);
    expect(oneIn("lotofacil")).toBe(3_268_760n);
    expect(oneIn("quina")).toBe(24_040_016n);
    expect(oneIn("dupla-sena")).toBe(15_890_700n);
    expect(oneIn("lotomania")).toBe(11_372_636n); // C(100,20)/C(50,20) = 11.372.635,9: 20 sorteados dentro de 50 escolhidos
    expect(oneIn("mais-milionaria")).toBe(238_360_500n);
    expect(oneIn("dia-de-sorte")).toBe(31_554_900n);
    expect(oneIn("powerball")).toBe(292_201_338n);
    expect(oneIn("euromillions")).toBe(139_838_160n);
  });
  it("a distribuição de acertos soma 1", () => {
    for (const m of listModalities()) {
      const rows = hitsDistribution(m);
      expect(rows.reduce((a, r) => a + r.probability, 0)).toBeCloseTo(1, 9);
      expect(rows.at(-1)!.probability).toBeCloseTo(Number(1) / Number(modalityMath({ ...m, pools: [m.pools[0]] }).oneIn), 12);
    }
  });
});

describe("simulação — quatro estágios reais", () => {
  it("gera combinação válida e estágios coerentes em toda modalidade", () => {
    for (const m of listModalities()) {
      const r = runSimulation(m, systemRng);
      expect(validateGame(m, r.combination)).toEqual([]);
      r.combination.forEach((nums) => expect([...nums].sort((a, b) => a - b)).toEqual(nums));
      expect(r.stages.map((s) => `${s.numeral} ${s.module}`)).toEqual(["I LAPLACE", "II CHRONOS", "III HORIZON", "IV VERITAS"]);
      expect(r.space).toBe(modalityMath(m).space.toString());
      r.pools.forEach((pm, i) => {
        expect(BigInt(pm.space)).toBe(choose(pm.n, pm.k));
        expect(BigInt(pm.rank)).toBe(rankCombination(r.combination[i], m.pools[i].min, pm.n));
        expect(BigInt(pm.rank) >= 1n && BigInt(pm.rank) <= BigInt(pm.space)).toBe(true);
      });
      // O que a interface exibe vem dos valores calculados.
      expect(r.stages[1].lines.join(" ")).toContain(`1 em ${formatBig(r.oneIn)}`);
      expect(r.stages[3].lines.join(" ")).toContain(formatBig(r.pools[0].rank));
      expect(r.probability).toBeCloseTo(Number(r.oddsNumerator) / Number(r.oddsDenominator), 15);
    }
  });
  it("Mega-Sena: texto dos estágios", () => {
    const r = runSimulation(getModality("mega-sena"), seededRng("texto"));
    expect(r.stages[0].lines[0]).toBe("6 números distintos de 01 a 60");
    expect(r.stages[1].lines).toEqual(["C(60, 6) = 50.063.860", "Probabilidade teórica: 1 em 50.063.860"]);
    expect(r.stages[2].lines[0]).toMatch(/semeado/);
    expect(r.stages[2].lines[1]).toBe("Entropia do espaço: 25,6 bits"); // log2(50.063.860) = 25,58
    expect(entropyBits(1024n)).toBe("10,0");
    expect(entropyBits(2n ** 96n)).toBe("96,0");
    expect(runSimulation(getModality("mega-sena"), seededRng("texto")).combination).toEqual(r.combination);
  });
  it("a amostragem é uniforme sobre o espaço inteiro (posições espalhadas)", () => {
    const m = getModality("mega-sena");
    const rng = seededRng("posicoes");
    const buckets = new Array(10).fill(0);
    const T = 5000;
    for (let i = 0; i < T; i++) {
      const rank = BigInt(runSimulation(m, rng).pools[0].rank);
      buckets[Number(((rank - 1n) * 10n) / 50_063_860n)]++;
    }
    const chi = buckets.reduce((a, c) => a + (c - T / 10) ** 2 / (T / 10), 0);
    expect(chi).toBeLessThan(27.9); // qui-quadrado, 9 g.l., p = 0,001
  });
});

describe("laboratório Monte Carlo", () => {
  it("a distribuição observada converge para a teórica e é reproduzível", () => {
    const m = getModality("mega-sena");
    const a = monteCarlo(m, 50_000, "s");
    expect(a.rows.reduce((x, r) => x + r.observed, 0)).toBe(50_000);
    expect(Math.abs(a.meanHits - a.theoreticalMean)).toBeLessThan(0.02);
    for (const r of a.rows) expect(Math.abs(r.observedShare - r.theoreticalShare)).toBeLessThan(0.01);
    expect(a.pValue).toBeGreaterThan(0.001);
    expect(monteCarlo(m, 50_000, "s")).toEqual(a);
    expect(monteCarlo(m, 50_000, "outra").rows).not.toEqual(a.rows);
    expect(() => monteCarlo(m, 10, "s")).toThrow(RangeError);
  });
});
