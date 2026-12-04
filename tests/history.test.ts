import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined, delete: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { backtest, basePool, DEFAULT_FILTERS, drawProblem, generateFiltered, historyStats, parseGameParam, type Draw } from "@/core/history";
import { seededRng } from "@/core/math/rng";
import lotofacil from "@/data/lotofacil.json";
import bundled from "@/data/mega-sena.json";
import quina from "@/data/quina.json";
import { register } from "@/server/auth";
import { createBet, listBets } from "@/server/bets";
import { createPgliteDb, migrate, type Db } from "@/server/db";
import { addDraw, applyRemote, historyRange, loadDraws } from "@/server/draws";
import { ServiceError } from "@/server/services";
import { addDays } from "@/core/bets";

const R = { min: 1, max: 60, drawn: 6 };
const ALL: Draw[] = (bundled as [number, string, number[]][]).map(([contest, date, numbers]) => ({ contest, date, numbers }));

describe("histórico que acompanha o aplicativo", () => {
  it("concursos em sequência, datas crescentes, seis dezenas válidas e ordenadas", () => {
    expect(ALL.length).toBeGreaterThanOrEqual(3093);
    ALL.forEach((d, i) => {
      expect(d.contest).toBe(i + 1);
      expect(drawProblem(d, R)).toBeNull();
      expect([...d.numbers].sort((a, b) => a - b)).toEqual(d.numbers);
      if (i > 0) expect(d.date > ALL[i - 1].date).toBe(true);
    });
    expect(ALL[0]).toEqual({ contest: 1, date: "1996-03-11", numbers: [4, 5, 30, 33, 41, 52] });
    expect(ALL[2669]).toEqual({ contest: 2670, date: "2023-12-31", numbers: [21, 24, 33, 41, 48, 56] });
  });
});

describe("estatísticas", () => {
  const few: Draw[] = [
    { contest: 1, date: "2026-01-01", numbers: [1, 2, 3, 4, 5, 6] },
    { contest: 2, date: "2026-01-03", numbers: [2, 4, 6, 8, 10, 12] },
    { contest: 3, date: "2026-01-06", numbers: [6, 20, 33, 41, 50, 60] },
  ];

  it("contagem, atraso, pares, repetições, soma e vizinhas", () => {
    const s = historyStats(few, R);
    const of = (n: number) => s.numbers[n - 1];
    expect(of(6)).toEqual({ n: 6, count: 3, delay: 0 });
    expect(of(2)).toEqual({ n: 2, count: 2, delay: 1 });
    expect(of(1)).toEqual({ n: 1, count: 1, delay: 2 });
    expect(of(59)).toEqual({ n: 59, count: 0, delay: null });
    expect(s.numbers.reduce((a, x) => a + x.count, 0)).toBe(18);
    expect(s.expectedCount).toBeCloseTo(0.3);
    expect(s.evens[3]).toBe(1); // 1º concurso
    expect(s.evens[6]).toBe(1); // 2º
    expect(s.evens[4]).toBe(1); // 3º: 6, 20, 50, 60
    expect(s.repeats.slice(0, 4)).toEqual([0, 1, 0, 1]); // 2º repete 2, 4, 6; 3º repete 6
    expect(s.sum).toMatchObject({ min: 21, max: 210 });
    expect(s.allUpTo31).toBe(2);
    expect(s.withNeighbors).toBe(1);
  });

  it("janela: só os últimos concursos, e a repetição olha o concurso anterior à janela", () => {
    const s = historyStats(few, R, 1);
    expect(s.draws).toBe(1);
    expect(s.numbers[5].count).toBe(1);
    expect(s.numbers[0].delay).toBeNull();
    expect(s.repeats[1]).toBe(1);
  });

  it("no histórico inteiro cada dezena fica perto do esperado e as somas batem", () => {
    const s = historyStats(ALL, R);
    expect(s.numbers.reduce((a, x) => a + x.count, 0)).toBe(ALL.length * 6);
    expect(s.evens.reduce((a, b) => a + b, 0)).toBe(ALL.length);
    expect(s.repeats.reduce((a, b) => a + b, 0)).toBe(ALL.length - 1);
    for (const x of s.numbers) expect(Math.abs(x.count - s.expectedCount)).toBeLessThan(s.expectedCount * 0.25);
  });
});

describe("gerador com filtros", () => {
  const s = historyStats(ALL, R);
  const last = new Set(ALL[ALL.length - 1].numbers);
  const seen = new Set(ALL.map((d) => d.numbers.join("-")));

  it("bases: 20 dezenas do ranking escolhido", () => {
    const top = basePool(s, "mais-sorteadas");
    expect(top).toHaveLength(20);
    const min = Math.min(...top.map((n) => s.numbers[n - 1].count));
    expect(s.numbers.filter((x) => x.count > min).every((x) => top.includes(x.n))).toBe(true);
    expect(basePool(s, "todas")).toHaveLength(60);
    const late = basePool(s, "mais-atrasadas");
    expect(late.some((n) => last.has(n))).toBe(false);
  });

  it("todo jogo gerado respeita os filtros pedidos", () => {
    const rng = seededRng("filtros");
    for (let i = 0; i < 200; i++) {
      const g = generateFiltered(ALL, s, R, { base: "mais-sorteadas", avoidLast: true, balanceParity: true, above31: true, noNeighbors: true, unseen: true }, rng)!;
      expect(g).toHaveLength(6);
      expect(new Set(g).size).toBe(6);
      expect(g.every((n) => basePool(s, "mais-sorteadas").includes(n) && !last.has(n))).toBe(true);
      expect(g.filter((n) => n % 2 === 0)).toHaveLength(3);
      expect(g.filter((n) => n > 31).length).toBeGreaterThanOrEqual(2);
      expect(g.some((n, k) => k > 0 && n - g[k - 1] === 1)).toBe(false);
      expect(seen.has(g.join("-"))).toBe(false);
    }
  });

  it("sem filtros, todas as dezenas aparecem; filtros impossíveis devolvem null", () => {
    const rng = seededRng("livre");
    const used = new Set<number>();
    for (let i = 0; i < 300; i++) generateFiltered(ALL, s, R, { ...DEFAULT_FILTERS, unseen: false }, rng)!.forEach((n) => used.add(n));
    expect(used.size).toBe(60);
    const tiny: Draw[] = [{ contest: 1, date: "2026-01-01", numbers: [1, 2, 3, 4, 5, 6] }];
    // As 20 "mais sorteadas" são 1 a 20; tirando as do último concurso sobram 14, todas abaixo de 31.
    expect(generateFiltered(tiny, historyStats(tiny, R), R, { ...DEFAULT_FILTERS, base: "mais-sorteadas", avoidLast: true, above31: true }, rng)).toBeNull();
  });
});

describe("e se, contra os concursos reais", () => {
  it("a combinação do concurso 2670 acerta as seis nele e é contada uma vez", () => {
    const r = backtest(ALL, R, [21, 24, 33, 41, 48, 56], { minPrizeHits: 4, priceCents: 600 });
    expect(r.best).toBe(6);
    expect(r.rows[6].observed).toBe(1);
    expect(r.top[0]).toMatchObject({ contest: 2670, hits: 6 });
    expect(r.rows.reduce((a, x) => a + x.observed, 0)).toBe(ALL.length);
    expect(r.prized).toBe(r.rows[4].observed + r.rows[5].observed + r.rows[6].observed);
    expect(r.costCents).toBe(ALL.length * 600);
    expect(r.rows.reduce((a, x) => a + x.theoreticalShare, 0)).toBeCloseTo(1);
    expect(r.meanHits).toBeCloseTo(0.6, 0);
  });

  it("recusa jogo inválido e lê o parâmetro de endereço", () => {
    expect(() => backtest(ALL, R, [1, 2, 3, 4, 5, 5], { minPrizeHits: 4, priceCents: 600 })).toThrow(RangeError);
    expect(() => backtest(ALL, R, [1, 2, 3, 4, 5, 61], { minPrizeHits: 4, priceCents: 600 })).toThrow(RangeError);
    expect(parseGameParam("58-4-11-23-37-45", R)).toEqual([4, 11, 23, 37, 45, 58]);
    expect(parseGameParam("4-11-23-37-45", R)).toBeNull();
    expect(parseGameParam("4-11-23-37-45-61", R)).toBeNull();
    expect(parseGameParam("4-4-23-37-45-58", R)).toBeNull();
    expect(parseGameParam("a-b", R)).toBeNull();
    expect(parseGameParam(undefined, R)).toBeNull();
  });
});

describe("lotofácil e quina", () => {
  const sets = [
    { id: "lotofacil" as const, rows: lotofacil as [number, string, number[]][], min: 3840 },
    { id: "quina" as const, rows: quina as [number, string, number[]][], min: 7172 },
  ];

  it("histórico em sequência, com dezenas válidas para a modalidade", () => {
    for (const { id, rows, min } of sets) {
      const r = historyRange(id);
      expect(rows.length).toBeGreaterThanOrEqual(min);
      rows.forEach(([contest, date, numbers], i) => {
        expect(contest).toBe(i + 1);
        expect(drawProblem({ contest, date, numbers }, r)).toBeNull();
      });
    }
    expect(historyRange("lotofacil")).toMatchObject({ min: 1, max: 25, drawn: 15, minPrizeHits: 11 });
    expect(historyRange("quina")).toMatchObject({ min: 1, max: 80, drawn: 5, minPrizeHits: 2 });
  });

  it("estatísticas, gerador e conferência funcionam com 15 e com 5 dezenas", () => {
    for (const { id, rows } of sets) {
      const r = historyRange(id);
      const draws: Draw[] = rows.map(([contest, date, numbers]) => ({ contest, date, numbers }));
      const s = historyStats(draws, r);
      expect(s.numbers).toHaveLength(r.max);
      expect(s.numbers.reduce((a, x) => a + x.count, 0)).toBe(draws.length * r.drawn);
      const rng = seededRng(id);
      const g = generateFiltered(draws, s, r, { ...DEFAULT_FILTERS, base: "mais-sorteadas", balanceParity: true }, rng)!;
      expect(g).toHaveLength(r.drawn);
      const ev = g.filter((n) => n % 2 === 0).length;
      expect(ev === Math.floor(r.drawn / 2) || ev === Math.ceil(r.drawn / 2)).toBe(true);
      expect(draws.some((d) => d.numbers.join() === g.join())).toBe(false);
      const b = backtest(draws, r, draws[99].numbers, r);
      expect(b.best).toBe(r.drawn);
      expect(b.top[0].hits).toBe(r.drawn);
      expect(b.rows.reduce((a, x) => a + x.observed, 0)).toBe(draws.length);
      expect(b.rows.reduce((a, x) => a + x.theoreticalShare, 0)).toBeCloseTo(1);
    }
    // Na Lotofácil, dois jogos de 15 em 25 sempre têm ao menos 5 dezenas em comum.
    const lf = backtest(sets[0].rows.map(([contest, date, numbers]) => ({ contest, date, numbers })), historyRange("lotofacil"), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], historyRange("lotofacil"));
    expect(lf.rows.slice(0, 5).every((x) => x.observed === 0 && x.theoreticalShare === 0)).toBe(true);
  });

  it("a fonte no formato de objetos (data em DD/MM/AAAA) é aceita e conferida", async () => {
    const db = await createPgliteDb();
    await migrate(db);
    const rows = sets[1].rows;
    const last = rows[rows.length - 1];
    const asObject = ([contest, date, numbers]: [number, string, number[]]) => ({ concurso: contest, data: date.split("-").reverse().join("/"), resultado: numbers.map((n) => String(n).padStart(2, "0")) });
    // A Quina pode ter dois concursos na mesma data.
    const res = await applyRemote(db, "quina", [...rows.slice(-3).map(asObject), asObject([last[0] + 1, last[1], [1, 2, 3, 4, 80]])]);
    expect(res).toMatchObject({ added: 1, last: last[0] + 1 });
    expect((await loadDraws(db, "quina", true)).at(-1)).toEqual({ contest: last[0] + 1, date: last[1], numbers: [1, 2, 3, 4, 80] });
    expect((await loadDraws(db, "mega-sena", true)).length).toBe(ALL.length);
    await expect(applyRemote(db, "quina", [{ concurso: last[0] + 2, data: "2026-12-01", resultado: ["01", "02", "03", "04", "05"] }])).rejects.toBeInstanceOf(ServiceError);
    await db.close();
  });
});

describe("concursos novos", () => {
  let db: Db;
  const last = ALL[ALL.length - 1];
  const next = (k: number, numbers: number[]): Draw => ({ contest: last.contest + k, date: addDays(last.date, 2 * k), numbers });
  const row = (d: Draw) => [d.contest, d.date, d.numbers];

  beforeAll(async () => {
    db = await createPgliteDb();
    await migrate(db);
    (globalThis as unknown as { __oraculoDb: Promise<Db> }).__oraculoDb = Promise.resolve(db);
  });

  it("começa com o histórico do aplicativo", async () => {
    expect((await loadDraws(db, "mega-sena", true)).length).toBe(ALL.length);
    expect(historyRange("mega-sena")).toMatchObject({ min: 1, max: 60, drawn: 6, minPrizeHits: 4 });
  });

  it("recusa a fonte que diverge do que já está guardado, sem gravar nada", async () => {
    const tampered = ALL.slice(-3).map(row);
    tampered[0] = [ALL[ALL.length - 3].contest, ALL[ALL.length - 3].date, [1, 2, 3, 4, 5, 6]];
    await expect(applyRemote(db, "mega-sena", [...tampered, row(next(1, [1, 2, 3, 4, 5, 6]))])).rejects.toThrow(/diverge/);
    await expect(applyRemote(db, "mega-sena", [[last.contest + 1, "ontem", [1, 2, 3, 4, 5, 6]]])).rejects.toBeInstanceOf(ServiceError);
    await expect(applyRemote(db, "mega-sena", [[last.contest + 1, next(1, []).date, [1, 2, 3, 4, 5, 99]]])).rejects.toBeInstanceOf(ServiceError);
    await expect(applyRemote(db, "mega-sena", { concursos: [] })).rejects.toBeInstanceOf(ServiceError);
    expect((await loadDraws(db, "mega-sena", true)).length).toBe(ALL.length);
  });

  it("grava só o que continua a sequência e confere os jogos registrados para o concurso", async () => {
    const user = await register("ada@historico.dev", "Ada Laplace", "senha-de-teste-1");
    const d1 = next(1, [5, 12, 23, 34, 45, 56]);
    await createBet(db, user.id, { modalityId: "mega-sena", game: [[5, 12, 23, 34, 1, 2]], drawDate: d1.date });
    // O concurso +3 fica de fora: falta o +2.
    const res = await applyRemote(db, "mega-sena", [...ALL.slice(-2).map(row), row(d1), row(next(3, [1, 2, 3, 4, 5, 6]))]);
    expect(res).toEqual({ added: 1, last: d1.contest, checkedBets: 1 });
    const draws = await loadDraws(db, "mega-sena", true);
    expect(draws.at(-1)).toEqual(d1);
    const bet = (await listBets(db, user.id, { today: d1.date }))[0];
    expect(bet.hits).toEqual([4]);
    expect(bet.status).toBe("resgatar");
    expect((await applyRemote(db, "mega-sena", [row(d1)])).added).toBe(0);
  });

  it("registro à mão: só o próximo concurso, com data posterior e dezenas válidas", async () => {
    const draws = await loadDraws(db, "mega-sena", true);
    const tip = draws.at(-1)!;
    await expect(addDraw(db, "mega-sena", { contest: tip.contest + 2, date: addDays(tip.date, 2), numbers: [1, 2, 3, 4, 5, 6] })).rejects.toThrow(/próximo concurso/);
    await expect(addDraw(db, "mega-sena", { contest: tip.contest + 1, date: addDays(tip.date, -1), numbers: [1, 2, 3, 4, 5, 6] })).rejects.toThrow(/anterior/);
    await expect(addDraw(db, "mega-sena", { contest: tip.contest + 1, date: addDays(tip.date, 2), numbers: [1, 2, 3, 4, 5, 5] })).rejects.toThrow(/repetidas/);
    const res = await addDraw(db, "mega-sena", { contest: tip.contest + 1, date: addDays(tip.date, 2), numbers: [60, 2, 3, 4, 5, 6] });
    expect(res).toMatchObject({ added: 1, last: tip.contest + 1 });
    expect((await loadDraws(db, "mega-sena", true)).at(-1)!.numbers).toEqual([2, 3, 4, 5, 6, 60]);
  });
});
