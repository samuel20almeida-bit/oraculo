import { beforeAll, describe, expect, it } from "vitest";
import { gameKey, getModality, validateGame } from "@/core/modalities";
import type { User } from "@/server/auth";
import { createPgliteDb, migrate, type Db } from "@/server/db";
import { budgetStatus, consult, labModels, listPredictions, modelVersions, nextContest, performanceSummary, resolveContest, ServiceError, updateBudget, verifyChain } from "@/server/services";

process.env.ORACULO_OFFLINE = "1";

let db: Db;
let user: User;

async function makeUser(email: string): Promise<User> {
  const { rows } = await db.query<User>(
    `insert into users (email, name, password_hash) values ($1, 'Teste', 'x') returning *`, [email]);
  return rows[0];
}
const reload = async (u: User) => (await db.query<User>(`select * from users where id = $1`, [u.id])).rows[0];

beforeAll(async () => {
  db = await createPgliteDb(); // PostgreSQL em memória, com as migrações reais
  expect(await migrate(db)).toEqual(["0001_init.sql"]);
  expect(await migrate(db)).toEqual([]); // idempotente
  user = await makeUser("a@teste.dev");
});

describe("ambiente real — simulações", () => {
  const future = new Date(Date.now() + 3 * 86_400_000).toISOString();

  it("sem fonte oficial, exige o número do concurso", async () => {
    const next = await nextContest(db, "real", "mega-sena");
    expect(next.contestNumber).toBeNull();
    expect(next.source).toBe("manual");
    await expect(consult(db, user, { modalityId: "mega-sena", environment: "real", quantity: 3 })).rejects.toThrow(/número do concurso/);
  });

  it("gera, valida e registra combinações identificadas como simulação", async () => {
    const p = await consult(db, user, { modalityId: "mega-sena", environment: "real", quantity: 3, contestNumber: 2950, drawAt: future });
    const m = getModality("mega-sena");
    expect(p.kind).toBe("simulacao");
    expect(p.environment).toBe("real");
    expect(p.model_version).toBe("uniforme-v1");
    expect(p.method).toBe("amostragem-uniforme");
    expect(p.contest_number).toBe(2950);
    expect(p.games).toHaveLength(3);
    expect(new Set(p.games.map(gameKey)).size).toBe(3);
    for (const g of p.games) expect(validateGame(m, g)).toEqual([]);
    expect(p.cost_cents).toBe(3 * m.priceCents);
    expect(p.prev_hash).toBe("GENESIS");
    expect(p.meta.pipeline.map((s) => s.step)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(p.meta.disclaimer).toMatch(/Não há vantagem preditiva/);
    expect(p.performance).toBeNull();
  });

  it("adapta a quantidade de dezenas a cada modalidade", async () => {
    for (const [id, pick] of [["lotofacil", 15], ["quina", 5], ["dupla-sena", 6], ["lotomania", 50]] as const) {
      const p = await consult(db, user, { modalityId: id, environment: "real", quantity: 2, contestNumber: 100, drawAt: future });
      expect(p.games.every((g) => g[0].length === pick)).toBe(true);
    }
  });

  it("as combinações registradas são imutáveis e não podem ser apagadas", async () => {
    const [p] = await listPredictions(db, user.id);
    await expect(db.query(`update predictions set games = '[]'::jsonb where id = $1`, [p.id])).rejects.toThrow(/imutáveis/);
    await expect(db.query(`update predictions set generated_at = now() where id = $1`, [p.id])).rejects.toThrow(/imutáveis/);
    await expect(db.query(`delete from predictions where id = $1`, [p.id])).rejects.toThrow(/não podem ser apagados/);
    await expect(db.query(`update predictions set kind = 'previsao-ficcional' where id = $1`, [p.id])).rejects.toThrow();
  });

  it("a cadeia de hashes confere", async () => {
    expect(await verifyChain(db, user.id)).toMatchObject({ ok: true, records: 5, brokenAt: null });
  });

  it("impede vazamento: sem registro nem apuração fora de hora", async () => {
    const past = new Date(Date.now() - 3600_000).toISOString();
    await expect(consult(db, user, { modalityId: "quina", environment: "real", quantity: 1, contestNumber: 7000, drawAt: past }))
      .rejects.toThrow(/posteriores ao sorteio/);
    const p = (await listPredictions(db, user.id)).find((x) => x.modality_id === "mega-sena")!;
    await expect(resolveContest(db, p.contest_id, [[[1, 2, 3, 4, 5, 6]]])).rejects.toThrow(/ainda não ocorreu/);
  });

  it("apura com resultado oficial informado e mostra o desempenho sem maquiagem", async () => {
    const p = (await listPredictions(db, user.id)).find((x) => x.modality_id === "mega-sena")!;
    const afterDraw = new Date(p.draw_at.getTime() + 60_000);
    await expect(resolveContest(db, p.contest_id, undefined, afterDraw)).rejects.toThrow(/Informe as dezenas/);
    await expect(resolveContest(db, p.contest_id, [[[1, 2, 3, 4, 5, 99]]], afterDraw)).rejects.toThrow(/Resultado inválido/);
    const c = await resolveContest(db, p.contest_id, [[[60, 5, 4, 3, 2, 1]]], afterDraw);
    expect(c.status).toBe("apurado");
    expect(c.result_source).toBe("oficial-manual");
    expect(c.result).toEqual([[[1, 2, 3, 4, 5, 60]]]);
    const scored = (await listPredictions(db, user.id)).find((x) => x.id === p.id)!;
    expect(scored.performance!.scores).toHaveLength(3);
    expect(scored.performance!.chanceMeanHits).toBeCloseTo(0.6);
    const expected = p.games.map((g) => g[0].filter((n) => [1, 2, 3, 4, 5, 60].includes(n)).length);
    expect(scored.performance!.scores.map((s) => s.best)).toEqual(expected);
    // Resultado definitivo; apuração não se repete; novos registros são recusados.
    await expect(resolveContest(db, p.contest_id, [[[1, 2, 3, 4, 5, 6]]], afterDraw)).rejects.toThrow(/já foi apurado/);
    await expect(db.query(`update contests set result = '[]'::jsonb where id = $1`, [p.contest_id])).rejects.toThrow(/definitivo/);
    await expect(db.query(`update predictions set performance = '{}'::jsonb where id = $1`, [p.id])).rejects.toThrow(/apuração já foi registrada/);
    await expect(consult(db, user, { modalityId: "mega-sena", environment: "real", quantity: 1, contestNumber: 2950 })).rejects.toThrow(/já tem resultado/);
    const real = (await performanceSummary(db, user.id)).find((s) => s.environment === "real")!;
    expect(real.scoredGames).toBe(3);
    expect(real.records).toBe(5);
    expect(real.pendingRecords).toBe(4);
    // Depois de um concurso registrado, o próximo é estimado a partir dele.
    expect((await nextContest(db, "real", "mega-sena")).contestNumber).toBe(2951);
  });

  it("orçamento: bloqueia a consulta que ultrapassa o limite mensal", async () => {
    const u = await makeUser("orcamento@teste.dev");
    await updateBudget(db, u.id, 1000, true);
    const limited = await reload(u);
    await consult(db, limited, { modalityId: "mega-sena", environment: "real", quantity: 1, contestNumber: 3000, drawAt: future });
    expect(await budgetStatus(db, limited)).toMatchObject({ limitCents: 1000, spentCents: 600, remainingCents: 400, games: 1 });
    const err = await consult(db, limited, { modalityId: "mega-sena", environment: "real", quantity: 1, contestNumber: 3000, drawAt: future }).catch((e) => e);
    expect(err).toBeInstanceOf(ServiceError);
    expect((err as ServiceError).code).toBe("orcamento");
    // O ambiente ficcional não consome orçamento.
    const f = await consult(db, limited, { modalityId: "mega-sena", environment: "ficcional", quantity: 5 });
    expect(f.cost_cents).toBe(0);
    await updateBudget(db, u.id, 1000, false);
    await consult(db, await reload(u), { modalityId: "mega-sena", environment: "real", quantity: 1, contestNumber: 3000, drawAt: future });
  });
});

describe("ambiente ficcional — Reconstrução Causal no simulador", () => {
  it("prevê exatamente o sorteio simulado quando o estado inicial é conhecido", async () => {
    const u = await makeUser("ficcao@teste.dev");
    for (const id of ["mega-sena", "lotofacil", "quina", "dupla-sena", "lotomania", "mais-milionaria"]) {
      const m = getModality(id);
      const next = await nextContest(db, "ficcional", id);
      expect(next.source).toBe("simulador");
      const p = await consult(db, u, { modalityId: id, environment: "ficcional", quantity: 3, epsilon: 0 });
      expect(p.kind).toBe("previsao-ficcional");
      expect(p.model_version).toBe("causal-lorenz-v1");
      expect(p.contest_number).toBe(next.contestNumber);
      expect(p.meta.ensemble).toMatchObject({ epsilon: 0, agreement: 1 });
      expect(p.meta.stateCommit).toMatch(/^[0-9a-f]{64}$/);
      expect(p.meta.disclaimer).toMatch(/não se refere a nenhum sorteio real/);
      for (const g of p.games) expect(validateGame(m, g)).toEqual([]);
      const c = await resolveContest(db, p.contest_id);
      expect(c.result_source).toBe("simulador");
      expect(c.state_reveal).toHaveLength(3);
      const scored = (await listPredictions(db, u.id)).find((x) => x.id === p.id)!;
      expect(scored.performance!.bestHits).toBe(scored.performance!.maxHits);
      // O concurso seguinte passa a ser o próximo.
      expect((await nextContest(db, "ficcional", id)).contestNumber).toBe(next.contestNumber! + 1);
    }
    const fic = (await performanceSummary(db, u.id)).find((s) => s.environment === "ficcional")!;
    expect(fic.aggregate.verdict).toBe("acima-do-acaso");
    expect(await verifyChain(db, u.id)).toMatchObject({ ok: true, records: 6 });
  });

  it("com medição imprecisa a previsão deixa de ser confiável", async () => {
    const u = await makeUser("caos@teste.dev");
    const p = await consult(db, u, { modalityId: "lotomania", environment: "ficcional", quantity: 1, epsilon: 1e-3 });
    expect(p.meta.ensemble!.agreement).toBeLessThan(1);
    await resolveContest(db, p.contest_id);
    const scored = (await listPredictions(db, u.id))[0];
    expect(scored.performance!.bestHits).toBeLessThan(20);
    await expect(consult(db, u, { modalityId: "quina", environment: "ficcional", quantity: 1, epsilon: 0.5 })).rejects.toThrow(/Precisão/);
  });

  it("os dois ambientes nunca se misturam", async () => {
    const all = (await db.query<{ environment: string; kind: string; model_version: string }>(`select environment, kind, model_version from predictions`)).rows;
    for (const r of all) {
      expect(r.kind).toBe(r.environment === "real" ? "simulacao" : "previsao-ficcional");
      expect(r.model_version).toBe(r.environment === "real" ? "uniforme-v1" : "causal-lorenz-v1");
    }
    await expect(db.query(
      `insert into predictions (user_id, contest_id, environment, kind, modality_id, contest_number, generated_at, model_version, method, games, prev_hash, record_hash)
       select user_id, contest_id, 'real', 'previsao-ficcional', modality_id, contest_number, now(), 'x', 'x', games, 'p', 'h' from predictions limit 1`)).rejects.toThrow();
  });
});

describe("EVOLUTION — histórico de avaliações", () => {
  it("registra cada avaliação e não promove modelos sem evidência", async () => {
    const { report, decisions } = await labModels(db, user.id, "mega-sena", "controle-uniforme", "s1");
    expect(report.selectedModelId).toBe("uniforme-v1");
    expect(decisions).toHaveLength(3);
    expect(decisions.every((d) => !d.promote)).toBe(true);
    const versions = await modelVersions(db);
    expect(versions.find((v) => v.id === "uniforme-v1")!.status).toBe("campeao");
    expect(versions.find((v) => v.id === "frequencia-v1")!.evaluations).toBe(1);
    expect(versions.filter((v) => v.status === "campeao").map((v) => v.environment).sort()).toEqual(["ficcional", "real"]);
  });
});
