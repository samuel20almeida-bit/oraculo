import { beforeAll, describe, expect, it } from "vitest";
import { choose, rankCombination } from "@/core/math/combinatorics";
import { getModality, listModalities, validateGame } from "@/core/modalities";
import { createPgliteDb, migrate, type Db } from "@/server/db";
import { experimentCode, getSimulation, labModels, listSimulations, ServiceError, setSaved, startSimulation, updateAccount, verifyLedger } from "@/server/services";

let db: Db;
let userId: string;
let otherId: string;

const makeUser = async (email: string) =>
  (await db.query<{ id: string }>(`insert into users (email, name, password_hash) values ($1, 'Teste', 'x') returning id`, [email])).rows[0].id;

beforeAll(async () => {
  db = await createPgliteDb(); // PostgreSQL em memória, com as migrações reais
  expect(await migrate(db)).toEqual(["0001_init.sql", "0002_oraculo_2.sql", "0003_rastreamento.sql", "0004_conteudo.sql", "0005_imagens.sql", "0006_senha_assistente.sql", "0007_jogos_boloes.sql", "0008_sorteios.sql", "0009_compras.sql", "0010_primeiros_passos.sql", "0011_assistente_compra.sql", "0012_extras.sql"]);
  expect(await migrate(db)).toEqual([]);
  userId = await makeUser("a@teste.dev");
  otherId = await makeUser("b@teste.dev");
});

describe("registro das simulações", () => {
  it("cada registro tem modalidade, data, identificador, combinação e probabilidade", async () => {
    const s = await startSimulation(db, userId, "mega-sena", new Date("2026-12-02T12:00:00.000Z"));
    const m = getModality("mega-sena");
    expect(s.modality_id).toBe("mega-sena");
    expect(s.created_at.toISOString()).toBe("2026-12-02T12:00:00.000Z");
    expect(s.code).toMatch(/^LPX-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(validateGame(m, s.combination)).toEqual([]);
    expect(s.space).toBe("50063860");
    expect(s.one_in).toBe("50063860");
    expect(s.probability).toBeCloseTo(1 / 50_063_860, 15);
    expect(s.stages).toHaveLength(4);
    expect(BigInt(s.pools[0].rank)).toBe(rankCombination(s.combination[0], 1, 60));
    expect(s.engine_version).toBe("oraculo-2.0");
    expect(s.prev_hash).toBe("GENESIS");
    expect(s.saved).toBe(false);
  });

  it("funciona para todas as modalidades", async () => {
    for (const m of listModalities()) {
      const s = await startSimulation(db, userId, m.id);
      expect(validateGame(m, s.combination)).toEqual([]);
      expect(BigInt(s.pools[0].space)).toBe(choose(m.pools[0].max - m.pools[0].min + 1, m.pools[0].pick));
    }
    await expect(startSimulation(db, userId, "inexistente")).rejects.toBeInstanceOf(ServiceError);
  });

  it("identificadores não se repetem", () => {
    expect(new Set(Array.from({ length: 2000 }, experimentCode)).size).toBe(2000);
  });

  it("registros são imutáveis; só a marcação de salvo muda", async () => {
    const [s] = await listSimulations(db, userId);
    await expect(db.query(`update simulations set combination = '[]'::jsonb where id = $1`, [s.id])).rejects.toThrow(/imutáveis/);
    await expect(db.query(`update simulations set probability = 1 where id = $1`, [s.id])).rejects.toThrow(/imutáveis/);
    await expect(db.query(`update simulations set created_at = now() where id = $1`, [s.id])).rejects.toThrow(/imutáveis/);
    await expect(db.query(`delete from simulations where id = $1`, [s.id])).rejects.toThrow(/não podem ser apagados/);
    expect((await setSaved(db, userId, s.id, true)).saved).toBe(true);
    expect((await listSimulations(db, userId, { savedOnly: true })).map((x) => x.id)).toEqual([s.id]);
    expect((await setSaved(db, userId, s.id, false)).saved).toBe(false);
    expect(await listSimulations(db, userId, { savedOnly: true })).toEqual([]);
  });

  it("a cadeia de hashes confere e o histórico vem do mais recente ao mais antigo", async () => {
    const all = await listSimulations(db, userId);
    expect(all).toHaveLength(1 + listModalities().length);
    expect(await verifyLedger(db, userId)).toEqual({ ok: true, records: all.length, brokenAt: null });
    // Do mais recente ao mais antigo: cada registro aponta para o hash do seguinte na lista.
    all.slice(0, -1).forEach((s, i) => expect(s.prev_hash).toBe(all[i + 1].record_hash));
  });

  it("um usuário não enxerga nem altera registros de outro", async () => {
    const [s] = await listSimulations(db, userId);
    expect(await getSimulation(db, otherId, s.id)).toBeNull();
    await expect(setSaved(db, otherId, s.id, true)).rejects.toThrow(/não encontrado/);
    expect(await listSimulations(db, otherId)).toEqual([]);
    expect(await getSimulation(db, userId, "não-é-uuid")).toBeNull();
  });

  it("preferências de movimento, som e vibração", async () => {
    const prefs = async () => (await db.query(`select play_sequence, reduce_motion, sound, haptics from users where id = $1`, [userId])).rows[0];
    expect(await prefs()).toEqual({ play_sequence: true, reduce_motion: false, sound: false, haptics: true });
    await updateAccount(db, userId, { reduceMotion: true, sound: true, haptics: false });
    expect(await prefs()).toEqual({ play_sequence: true, reduce_motion: true, sound: true, haptics: false });
  });
});

describe("laboratório — estratégias de histórico não vencem a amostragem uniforme", () => {
  it("avalia, registra e nunca recomenda substituição com dados sintéticos", async () => {
    const { report, decisions } = await labModels(db, userId, "mega-sena", "controle-uniforme", "s1");
    expect(report.selectedModelId).toBe("uniforme-v1");
    expect(decisions.every((d) => !d.promote)).toBe(true);
  });
});
