import { describe, expect, it } from "vitest";
import { getModality } from "@/core/modalities";
import { whatIf } from "@/core/whatif";

describe("E se eu tivesse jogado?", () => {
  const mega = getModality("mega-sena");
  const game = [[4, 11, 17, 28, 33, 52]];

  it("conta todos os sorteios e é reproduzível pela semente", () => {
    const a = whatIf(mega, game, 20_000, "teste");
    const b = whatIf(mega, game, 20_000, "teste");
    expect(a).toEqual(b);
    expect(a.rows.reduce((n, r) => n + r.observed, 0)).toBe(20_000);
    expect(a.rows).toHaveLength(7);
    expect(a.rows.reduce((n, r) => n + r.theoreticalShare, 0)).toBeCloseTo(1, 9);
    expect(whatIf(mega, game, 20_000, "outra").rows).not.toEqual(a.rows);
  });

  it("a frequência simulada acompanha a teoria", () => {
    const r = whatIf(mega, game, 100_000, "lei-dos-grandes-numeros");
    expect(r.theoreticalMean).toBeCloseTo(0.6, 9);
    expect(Math.abs(r.meanHits - r.theoreticalMean)).toBeLessThan(0.01);
    for (const row of r.rows.slice(0, 3)) expect(Math.abs(row.observedShare - row.theoreticalShare)).toBeLessThan(0.01);
  });

  it("o melhor sorteio confere com a combinação", () => {
    const r = whatIf(mega, game, 5_000, "melhor");
    const hits = r.bestDraw.filter((n) => game[0].includes(n)).length;
    expect(hits).toBe(r.best);
    expect(r.rows[r.best].observed).toBeGreaterThan(0);
    expect(r.rows.slice(r.best + 1).every((x) => x.observed === 0)).toBe(true);
    expect(r.bestAt).toBeGreaterThanOrEqual(1);
  });

  it("converte os concursos em tempo e custo", () => {
    const r = whatIf(mega, game, 10_000, "tempo");
    expect(r.years).toBeCloseTo(10_000 / (mega.drawWeekdays.length * 52.1775), 6);
    expect(r.costCents).toBe(10_000 * mega.priceCents);
  });

  it("modalidade com dois grupos: só conta prêmio máximo com tudo certo", () => {
    const m = getModality("mais-milionaria");
    const r = whatIf(m, [[1, 2, 3, 4, 5, 6], [1, 2]], 2_000, "trevos");
    expect(r.jackpots).toBeLessThanOrEqual(r.rows[r.rows.length - 1].observed);
  });

  it("recusa combinação inválida e quantidade fora do limite", () => {
    expect(() => whatIf(mega, [[1, 2, 3]], 1_000, "x")).toThrow(RangeError);
    expect(() => whatIf(mega, [[1, 2, 3, 4, 5, 61]], 1_000, "x")).toThrow(RangeError);
    expect(() => whatIf(mega, game, 10, "x")).toThrow(RangeError);
  });
});
