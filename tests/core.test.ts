import { describe, expect, it } from "vitest";
import { investigate } from "@/core/athena";
import { commitState, ensembleForecast, initialState, precisionSweep, reconstructState, twinDraw } from "@/core/chronos";
import { decidePromotion } from "@/core/evolution";
import { divergenceCurve, lyapunovExponent, predictabilityHorizon } from "@/core/laplace";
import { sampleWithoutReplacement, seededRng } from "@/core/math/rng";
import { chi2Sf, hypergeomMean, hypergeomPmf, normSf } from "@/core/math/stats";
import { formatGame, getModality, listModalities, nextDrawDate, registerModality, validateGame, validateModalityDefinition } from "@/core/modalities";
import { BASELINE_MODEL_ID, evaluateModels } from "@/core/quantum";
import { runSimulation } from "@/core/simulation";

describe("modalidades", () => {
  it("todas as definições são consistentes", () => {
    const all = listModalities();
    expect(all.map((m) => m.id)).toEqual(expect.arrayContaining(["mega-sena", "lotofacil", "quina", "dupla-sena", "lotomania"]));
    for (const m of all) expect(validateModalityDefinition(m)).toEqual([]);
  });

  it("regras oficiais das cinco modalidades principais", () => {
    const rule = (id: string) => { const p = getModality(id).pools[0]; return [p.min, p.max, p.pick, p.drawn]; };
    expect(rule("mega-sena")).toEqual([1, 60, 6, 6]);
    expect(rule("lotofacil")).toEqual([1, 25, 15, 15]);
    expect(rule("quina")).toEqual([1, 80, 5, 5]);
    expect(rule("dupla-sena")).toEqual([1, 50, 6, 6]);
    expect(rule("lotomania")).toEqual([0, 99, 50, 20]);
    expect(getModality("dupla-sena").drawsPerContest).toBe(2);
  });

  it("valida quantidade, intervalo e unicidade", () => {
    const m = getModality("mega-sena");
    expect(validateGame(m, [[4, 17, 23, 36, 48, 59]])).toEqual([]);
    expect(validateGame(m, [[4, 17, 23, 36, 48]])).not.toEqual([]);
    expect(validateGame(m, [[4, 4, 23, 36, 48, 59]])).not.toEqual([]);
    expect(validateGame(m, [[0, 17, 23, 36, 48, 59]])).not.toEqual([]);
    expect(validateGame(m, [[4, 17, 23, 36, 48, 61]])).not.toEqual([]);
    expect(formatGame(m, [[4, 17, 23, 36, 48, 59]])).toBe("04 - 17 - 23 - 36 - 48 - 59");
  });

  it("aceita nova modalidade sem alterar os núcleos", () => {
    registerModality({
      id: "teste-5-de-40", name: "Teste", country: "XX", operator: "Teste",
      pools: [{ id: "n", label: "Números", min: 1, max: 40, pick: 5, drawn: 5, pad: 2 }],
      drawsPerContest: 1, priceCents: 100, currency: "BRL", drawWeekdays: [0], drawTime: "20:00",
      timeZone: "America/Sao_Paulo", rulesVerifiedAt: "2026-12-02", rulesSource: "teste",
    });
    const m = getModality("teste-5-de-40");
    expect(validateGame(m, runSimulation(m, seededRng("x")).combination)).toEqual([]);
    expect(twinDraw(initialState("s", m.id, 1), m)[0][0]).toHaveLength(5);
  });

  it("próximo sorteio respeita o calendário e o fuso", () => {
    const m = getModality("mega-sena");
    // Quarta-feira 02/12/2026 12:00 em Brasília → próxima é quinta 03/12 às 21:00 (00:00 UTC de 04/12).
    const d = nextDrawDate(m, new Date("2026-12-02T15:00:00Z"));
    expect(d.toISOString()).toBe("2026-12-04T00:00:00.000Z");
    // No próprio dia de sorteio, antes das 21:00 → mesmo dia.
    expect(nextDrawDate(m, new Date("2026-12-03T15:00:00Z")).toISOString()).toBe("2026-12-04T00:00:00.000Z");
    // Depois das 21:00 de quinta → sábado.
    expect(nextDrawDate(m, new Date("2026-12-04T00:30:00Z")).toISOString()).toBe("2026-12-06T00:00:00.000Z");
  });
});

describe("estatística", () => {
  it("hipergeométrica soma 1 e tem a média esperada", () => {
    let sum = 0, mean = 0;
    for (let k = 0; k <= 6; k++) { const p = hypergeomPmf(60, 6, 6, k); sum += p; mean += k * p; }
    expect(sum).toBeCloseTo(1, 10);
    expect(mean).toBeCloseTo(hypergeomMean(60, 6, 6), 10);
    expect(1 / hypergeomPmf(60, 6, 6, 6)).toBeCloseTo(50063860, -1);
  });
  it("caudas conhecidas", () => {
    expect(normSf(1.96)).toBeCloseTo(0.025, 3);
    expect(normSf(-1.96)).toBeCloseTo(0.975, 3);
    expect(normSf(0)).toBeCloseTo(0.5, 6);
    expect(chi2Sf(3.841, 1)).toBeCloseTo(0.05, 3);
    expect(chi2Sf(77.93, 59)).toBeCloseTo(0.05, 2);
  });
});

describe("LAPLACE e CHRONOS — simulador causal", () => {
  const m = getModality("mega-sena");
  it("é determinístico: mesmo estado, mesmo sorteio", () => {
    const s = initialState("u", m.id, 42);
    expect(twinDraw(s, m)).toEqual(twinDraw(s, m));
    expect(initialState("u", m.id, 42)).toEqual(s);
    expect(initialState("u", m.id, 43)).not.toEqual(s);
    expect(commitState(s)).toMatch(/^[0-9a-f]{64}$/);
    expect(validateGame(m, twinDraw(s, m)[0], "sorteio")).toEqual([]);
  });
  it("expoente de Lyapunov do atrator de Lorenz ≈ 0,9", () => {
    const lambda = lyapunovExponent([1, 1, 20]);
    expect(lambda).toBeGreaterThan(0.8);
    expect(lambda).toBeLessThan(1.0);
    expect(predictabilityHorizon(0, lambda)).toBe(Infinity);
    expect(predictabilityHorizon(1e-6, lambda)).toBeGreaterThan(predictabilityHorizon(1e-3, lambda));
  });
  it("erros iniciais crescem exponencialmente até saturar", () => {
    const curve = divergenceCurve(initialState("u", m.id, 1), 1e-9, 40, 1);
    expect(curve[0].log10Distance).toBeCloseTo(-9, 5);
    expect(curve.at(-1)!.log10Distance).toBeGreaterThan(-1);
  });
  it("com estado exato a previsão é perfeita; com erro, degrada até o acaso", () => {
    const sweep = precisionSweep(m, [0, 1e-6, 1], 150, "teste");
    const [exact, mid, blind] = sweep.rows;
    expect(exact.meanHits).toBe(6);
    expect(exact.exactRate).toBe(1);
    expect(mid.meanHits).toBeLessThan(6);
    expect(mid.meanHits).toBeGreaterThan(blind.meanHits);
    expect(Math.abs(blind.meanHits - sweep.chanceMeanHits)).toBeLessThan(0.25);
  });
  it("ensemble: ε = 0 converge em uma única trajetória; jogo 1 = sorteio simulado", () => {
    const truth = initialState("u", m.id, 9);
    const f = ensembleForecast(reconstructState(truth, 0, "x"), 0, m, 64, seededRng("e"));
    expect(f.agreement).toBe(1);
    expect(f.candidates).toHaveLength(1);
    expect(f.central).toEqual(twinDraw(truth, m));
    const noisy = ensembleForecast(reconstructState(truth, 1e-3, "x"), 1e-3, m, 64, seededRng("e"));
    expect(noisy.agreement).toBeLessThan(1);
    expect(noisy.candidates.length).toBeGreaterThan(1);
  });
  it("Dupla Sena: dois sorteios por concurso", () => {
    const ds = getModality("dupla-sena");
    const r = twinDraw(initialState("u", ds.id, 1), ds);
    expect(r).toHaveLength(2);
    r.forEach((g) => expect(validateGame(ds, g, "sorteio")).toEqual([]));
  });
});

describe("ATHENA — hipóteses contra o acaso", () => {
  it("elimina todas as hipóteses em dados uniformes", () => {
    const rng = seededRng("controle");
    const history = Array.from({ length: 2000 }, () => sampleWithoutReplacement(rng, 1, 60, 6));
    const report = investigate(history, 1, 60);
    expect(report.results).toHaveLength(4);
    expect(report.results.every((r) => r.verdict === "eliminada")).toBe(true);
  });
  it("detecta um viés real quando ele existe, sem chamá-lo de descoberta", () => {
    const rng = seededRng("viciado");
    const history = Array.from({ length: 2000 }, () => sampleWithoutReplacement(rng, 1, 40, 6)); // nunca sai > 40
    const report = investigate(history, 1, 60);
    expect(report.results.find((r) => r.id === "frequencia")!.verdict).toBe("anomalia-a-replicar");
    expect(report.summary).toMatch(/não é uma descoberta/);
  });
  it("recusa-se a concluir com poucos dados", () => {
    expect(investigate([[1, 2, 3, 4, 5, 6]], 1, 60).results).toEqual([]);
  });
});

describe("QUANTUM e EVOLUTION — modelos", () => {
  it("nenhum modelo vence o acaso em sorteios independentes", () => {
    const rng = seededRng("q");
    const history = Array.from({ length: 800 }, () => sampleWithoutReplacement(rng, 1, 60, 6));
    const report = evaluateModels(history, 1, 60, 6, "seed");
    expect(report.selectedModelId).toBe(BASELINE_MODEL_ID);
    expect(report.rows.filter((r) => r.verdict === "vantagem-a-replicar")).toEqual([]);
    for (const r of report.rows) expect(Math.abs(r.z)).toBeLessThan(4);
  });
  it("não conclui nada com amostra pequena", () => {
    const rng = seededRng("q2");
    const history = Array.from({ length: 100 }, () => sampleWithoutReplacement(rng, 1, 60, 6));
    expect(evaluateModels(history, 1, 60, 6, "s").rationale).toMatch(/abaixo do mínimo/);
  });
  it("promoção exige dados oficiais, amostra mínima e replicação", () => {
    const ev = (dataset: "oficial" | "gemeo-digital", n: number, z: number, pAdjusted: number) =>
      ({ modelVersion: "x", dataset, n, meanHits: 0, chanceMeanHits: 0, z, pAdjusted });
    expect(decidePromotion("x", []).promote).toBe(false);
    expect(decidePromotion("x", [ev("gemeo-digital", 5000, 9, 1e-9), ev("gemeo-digital", 5000, 9, 1e-9)]).promote).toBe(false);
    expect(decidePromotion("x", [ev("oficial", 100, 9, 1e-9), ev("oficial", 100, 9, 1e-9)]).promote).toBe(false);
    expect(decidePromotion("x", [ev("oficial", 1000, 4, 1e-4)]).promote).toBe(false);
    expect(decidePromotion("x", [ev("oficial", 1000, 4, 1e-4), ev("oficial", 1000, 0.2, 0.9)]).promote).toBe(false);
    expect(decidePromotion("x", [ev("oficial", 1000, 4, 1e-4), ev("oficial", 1000, 4, 1e-4)]).promote).toBe(true);
  });
});
