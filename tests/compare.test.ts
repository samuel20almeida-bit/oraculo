import { describe, expect, it } from "vitest";
import { compareGames, parseNumbers } from "@/core/compare";
import { getModality } from "@/core/modalities";

describe("comparador de resultados", () => {
  const mega = getModality("mega-sena");
  it("encontra os números em comum e os exclusivos de cada lado", () => {
    const r = compareGames(mega, [[4, 11, 17, 28, 33, 52]], [[4, 9, 17, 30, 41, 52]]);
    expect(r.pools[0].common).toEqual([4, 17, 52]);
    expect(r.pools[0].onlyA).toEqual([11, 28, 33]);
    expect(r.pools[0].onlyB).toEqual([9, 30, 41]);
    expect(r.totalCommon).toBe(3);
    expect(r.identical).toBe(false);
  });
  it("a distribuição das coincidências é a hipergeométrica e soma 1", () => {
    const r = compareGames(mega, [[1, 2, 3, 4, 5, 6]], [[7, 8, 9, 10, 11, 12]]);
    const d = r.pools[0].distribution;
    expect(d).toHaveLength(7);
    expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(r.pools[0].expected).toBeCloseTo(0.6, 10); // 6 × 6 / 60
    expect(d.reduce((a, p, k) => a + k * p, 0)).toBeCloseTo(0.6, 10);
    expect(r.pools[0].probability).toBeCloseTo(d[0], 12);
    expect(r.pools[0].probabilityAtLeast).toBeCloseTo(1, 10);
    expect(1 / d[6]).toBeCloseTo(50_063_860, -1); // idênticas: 1 em C(60, 6)
  });
  it("combinações idênticas e modalidades com dois grupos", () => {
    const same = compareGames(mega, [[4, 11, 17, 28, 33, 52]], [[4, 11, 17, 28, 33, 52]]);
    expect(same.identical).toBe(true);
    expect(same.totalCommon).toBe(6);
    const pb = getModality("powerball");
    const r = compareGames(pb, [[1, 2, 3, 4, 5], [7]], [[1, 2, 30, 40, 50], [7]]);
    expect(r.pools.map((p) => p.common)).toEqual([[1, 2], [7]]);
    expect(r.totalCommon).toBe(3);
    expect(r.pools[1].distribution).toHaveLength(2);
    expect(r.pools[1].probability).toBeCloseTo(1 / 26, 12);
  });
  it("Lotomania: 50 de 100 têm 25 em comum, em média", () => {
    const lm = getModality("lotomania");
    const a = Array.from({ length: 50 }, (_, i) => i);
    const b = Array.from({ length: 50 }, (_, i) => i + 25);
    const r = compareGames(lm, [a], [b]);
    expect(r.pools[0].common).toHaveLength(25);
    expect(r.pools[0].expected).toBe(25);
    expect(r.pools[0].distribution.reduce((x, y) => x + y, 0)).toBeCloseTo(1, 8);
  });
  it("recusa combinação inválida e lê números digitados de vários jeitos", () => {
    expect(() => compareGames(mega, [[1, 2, 3, 4, 5, 6]], [[1, 2, 3, 4, 5, 61]])).toThrow(/Combinação B inválida/);
    expect(() => compareGames(mega, [[1, 2, 3]], [[1, 2, 3, 4, 5, 6]])).toThrow(/Combinação A inválida/);
    expect(parseNumbers("52 4, 11-17;28  33")).toEqual([4, 11, 17, 28, 33, 52]);
    expect(parseNumbers("")).toEqual([]);
    expect(parseNumbers("04 04")).toEqual([4, 4]); // a repetição é barrada pela validação
  });
});
