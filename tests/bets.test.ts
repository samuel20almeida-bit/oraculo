import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined, delete: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import {
  addDays, betStatus, claimDeadline, countHits, daysLeft, dueReminder, isDay, nextDrawDate, prizeByRule, splitByQuotas, todayIn, validateDrawn,
} from "@/core/bets";
import { budget, canAvoidDates, canPlan, distinctGames, gameId } from "@/core/bolao";
import { seededRng } from "@/core/math/rng";
import { getModality } from "@/core/modalities";
import { register } from "@/server/auth";
import {
  addMember, addSyndicateGames, checkBets, createBet, createSyndicate, deleteBet, getSharedSyndicate, getSyndicate, listBets, listSyndicates, openBets, planSyndicateGames,
  removeMember, repeatSyndicate, runReminders, setClaimed, setPrize, setSharing, updateMember, updateSyndicate,
} from "@/server/bets";
import { createPgliteDb, migrate, type Db } from "@/server/db";
import { ServiceError } from "@/server/services";

const mega = getModality("mega-sena");
const dupla = getModality("dupla-sena");

describe("regras de prazo e conferência", () => {
  it("prazo de resgate: 90 dias depois do sorteio, só para a Caixa", () => {
    expect(claimDeadline(mega, "2026-01-01")).toBe("2026-04-01");
    expect(claimDeadline(mega, "2025-12-31")).toBe("2026-03-31");
    expect(claimDeadline(getModality("powerball"), "2026-01-01")).toBeNull();
    expect(daysLeft(mega, "2026-01-01", "2026-03-25")).toBe(7);
    expect(daysLeft(mega, "2026-01-01", "2026-04-01")).toBe(0);
    expect(daysLeft(mega, "2026-01-01", "2026-04-02")).toBe(-1);
  });

  it("datas", () => {
    expect(isDay("2026-02-29")).toBe(false);
    expect(isDay("2028-02-29")).toBe(true);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(todayIn("America/Sao_Paulo", new Date("2026-12-04T01:30:00Z"))).toBe("2026-12-03");
    // 2026-12-03 é quinta: a Mega-Sena sorteia terça, quinta e sábado.
    expect(nextDrawDate(mega, "2026-12-03")).toBe("2026-12-03");
    expect(nextDrawDate(mega, "2026-12-04")).toBe("2026-12-05");
  });

  it("conta acertos e usa o melhor sorteio do concurso", () => {
    expect(countHits(mega, [[1, 2, 3, 4, 5, 6]], [[[4, 5, 6, 7, 8, 9]]]).hits).toEqual([3]);
    const r = countHits(dupla, [[1, 2, 3, 4, 5, 6]], [[[1, 10, 11, 12, 13, 14]], [[1, 2, 3, 4, 20, 21]]]);
    expect(r).toEqual({ hits: [4], draw: 1 });
    expect(validateDrawn(mega, [[[1, 2, 3, 4, 5]]]).length).toBeGreaterThan(0);
    expect(validateDrawn(dupla, [[[1, 2, 3, 4, 5, 6]]]).length).toBeGreaterThan(0);
    // Lotomania: 50 marcados, 20 sorteados.
    const loto = getModality("lotomania");
    expect(validateDrawn(loto, [[Array.from({ length: 20 }, (_, i) => i)]])).toEqual([]);
  });

  it("prêmio pela regra só onde a regra é conhecida", () => {
    expect(prizeByRule("mega-sena", [3])).toBe(false);
    expect(prizeByRule("mega-sena", [4])).toBe(true);
    expect(prizeByRule("lotofacil", [11])).toBe(true);
    expect(prizeByRule("mais-milionaria", [3, 1])).toBeNull();
  });

  it("situação do jogo", () => {
    const s = (b: Partial<Parameters<typeof betStatus>[1]>, today: string) =>
      betStatus(mega, { drawDate: "2026-01-01", checked: false, prize: null, claimed: false, ...b }, today);
    expect(s({}, "2026-01-01")).toBe("aguardando");
    expect(s({}, "2026-01-02")).toBe("conferir");
    expect(s({ checked: true }, "2026-01-02")).toBe("decidir");
    expect(s({ checked: true, prize: false }, "2026-01-02")).toBe("sem-premio");
    expect(s({ checked: true, prize: true }, "2026-04-01")).toBe("resgatar");
    expect(s({ checked: true, prize: true }, "2026-04-02")).toBe("vencido");
    expect(s({ checked: true, prize: true, claimed: true }, "2026-06-01")).toBe("resgatado");
  });

  it("lembrete: um por marco, o mais próximo do prazo, nunca repetido", () => {
    expect(dueReminder("conferir", 89, new Set())).toBeNull();
    expect(dueReminder("conferir", 87, new Set())).toBe(87);
    expect(dueReminder("resgatar", 87, new Set())).toBeNull();
    expect(dueReminder("resgatar", 30, new Set())).toBe(30);
    expect(dueReminder("resgatar", 25, new Set([30]))).toBeNull();
    expect(dueReminder("resgatar", 5, new Set([30]))).toBe(7);
    expect(dueReminder("resgatar", 0, new Set([30, 7]))).toBe(1);
    expect(dueReminder("resgatar", -1, new Set())).toBeNull();
    expect(dueReminder("sem-premio", 5, new Set())).toBeNull();
    expect(dueReminder("conferir", null, new Set())).toBeNull();
  });

  it("divide o prêmio pelas cotas sem perder centavos", () => {
    const shares = splitByQuotas([1, 1, 1], 10_000);
    expect(shares.map((s) => s.cents)).toEqual([3334, 3333, 3333]);
    expect(splitByQuotas([2, 1, 1], 20_625_000_00).map((s) => s.cents)).toEqual([10_312_500_00, 5_156_250_00, 5_156_250_00]);
    expect(splitByQuotas([3, 7], 999).reduce((n, s) => n + s.cents, 0)).toBe(999);
    expect(splitByQuotas([], 100)).toEqual([]);
  });
});

describe("jogos, bolões e lembretes no banco", () => {
  let db: Db;
  let ana: string;
  let bia: string;
  const outbox = fs.mkdtempSync(path.join(os.tmpdir(), "oraculo-lembretes-"));

  beforeAll(async () => {
    db = await createPgliteDb();
    await migrate(db);
    (globalThis as unknown as { __oraculoDb: Promise<Db> }).__oraculoDb = Promise.resolve(db);
    ana = (await register("ana@jogos.dev", "Ana Laplace", "senha-de-teste-1")).id;
    bia = (await register("bia@jogos.dev", "Bia Gauss", "senha-de-teste-2")).id;
    process.env.ORACULO_EMAIL_OUTBOX = outbox;
  });

  it("registra, confere todos os jogos do sorteio de uma vez e acompanha o resgate", async () => {
    const a = await createBet(db, ana, { modalityId: "mega-sena", game: [[6, 5, 4, 3, 2, 1]], drawDate: "2026-01-01", contest: "2950" });
    await createBet(db, ana, { modalityId: "mega-sena", game: [[10, 20, 30, 40, 50, 60]], drawDate: "2026-01-01" });
    await createBet(db, ana, { modalityId: "mega-sena", game: [[1, 2, 3, 4, 5, 6]], drawDate: "2026-01-03" });
    await createBet(db, bia, { modalityId: "mega-sena", game: [[1, 2, 3, 4, 5, 6]], drawDate: "2026-01-01" });
    expect(a.game).toEqual([[1, 2, 3, 4, 5, 6]]);
    expect(a.cost_cents).toBe(mega.priceCents);
    await expect(createBet(db, ana, { modalityId: "mega-sena", game: [[1, 2, 3]], drawDate: "2026-01-01" })).rejects.toBeInstanceOf(ServiceError);
    await expect(createBet(db, ana, { modalityId: "mega-sena", game: [[1, 2, 3, 4, 5, 6]], drawDate: "2026-02-30" })).rejects.toBeInstanceOf(ServiceError);

    expect((await listBets(db, ana, { today: "2026-01-02" })).map((b) => b.status).sort()).toEqual(["aguardando", "conferir", "conferir"]);
    expect(await checkBets(db, ana, "mega-sena", "2026-01-01", [[[1, 2, 3, 4, 59, 60]]])).toBe(2);
    const after = await listBets(db, ana, { today: "2026-01-02" });
    const won = after.find((b) => b.id === a.id)!;
    expect(won).toMatchObject({ status: "resgatar", hits: [4], deadline: "2026-04-01", daysLeft: 89 });
    expect(after.find((b) => b.game[0][0] === 10)).toMatchObject({ status: "sem-premio", hits: [1] });
    // O jogo de outra pessoa não é tocado.
    expect((await listBets(db, bia, { today: "2026-01-02" }))[0].status).toBe("conferir");
    await expect(setClaimed(db, bia, a.id, true)).rejects.toBeInstanceOf(ServiceError);

    expect((await openBets(db, ana, "2026-03-30")).map((b) => b.id)).toContain(a.id);
    await setClaimed(db, ana, a.id, true);
    expect((await listBets(db, ana, { today: "2026-06-01" })).find((b) => b.id === a.id)!.status).toBe("resgatado");
    await setClaimed(db, ana, a.id, false);
    await setPrize(db, ana, a.id, false);
    await expect(setClaimed(db, ana, a.id, true)).rejects.toBeInstanceOf(ServiceError);
    await setPrize(db, ana, a.id, true);
  });

  it("envia cada lembrete uma vez e respeita quem desligou o aviso", async () => {
    const run = async (today: string) => {
      for (const f of fs.readdirSync(outbox)) fs.rmSync(path.join(outbox, f));
      const result = await runReminders(db, "https://exemplo.test", today);
      const mails = fs.readdirSync(outbox).map((f) => JSON.parse(fs.readFileSync(path.join(outbox, f), "utf8")) as { to: string; subject: string; text: string });
      return { result, mails };
    };
    // Três dias depois do sorteio, quem não conferiu recebe o primeiro aviso.
    const early = await run("2026-01-06");
    expect(early.result).toMatchObject({ users: 2, bets: 2, failed: 0 });
    expect(early.mails.find((m) => m.to === "bia@jogos.dev")!.subject).toBe("Você tem 1 jogo para conferir");
    expect((await run("2026-01-07")).result.bets).toBe(0);

    // 02/03: faltam 30 dias para o prazo do sorteio de 01/01.
    const month = await run("2026-03-02");
    expect(month.result).toMatchObject({ users: 2, bets: 2 });
    const toAna = month.mails.find((m) => m.to === "ana@jogos.dev")!;
    expect(toAna.subject).toBe("Prêmio a resgatar: faltam 30 dias");
    expect(toAna.text).toContain("01/04/2026");
    expect(toAna.text).toContain("https://exemplo.test/jogos");
    expect((await run("2026-03-02")).result.bets).toBe(0);
    expect((await run("2026-03-04")).result.bets).toBe(1); // o jogo de 03/01 chega aos 30 dias
    expect((await run("2026-03-10")).result.bets).toBe(0);

    await db.query(`update users set remind_email = false where id = $1`, [bia]);
    const week = await run("2026-03-25");
    expect(week.result).toMatchObject({ users: 1, bets: 1 });
    expect(week.mails.map((m) => m.to)).toEqual(["ana@jogos.dev"]);
    // Depois do prazo não há mais aviso.
    expect((await run("2026-04-04")).result.bets).toBe(0);
  });

  it("bolão: cotas, pagamento, divisão, registro de alterações e link de consulta", async () => {
    const s = await createSyndicate(db, ana, "Bolão da firma", 1000);
    await addMember(db, ana, s.id, "Carlos", 2);
    await addMember(db, ana, s.id, "Dora", 1);
    await expect(addMember(db, bia, s.id, "Intrusa", 1)).rejects.toBeInstanceOf(ServiceError);
    let d = (await getSyndicate(db, ana, s.id))!;
    await updateMember(db, ana, d.members[0].id, { paid: true });
    await expect(updateMember(db, bia, d.members[1].id, { paid: true })).rejects.toBeInstanceOf(ServiceError);
    await createBet(db, ana, { modalityId: "mega-sena", game: [[7, 8, 9, 10, 11, 12]], drawDate: "2026-02-03", syndicateId: s.id });
    await expect(createBet(db, bia, { modalityId: "mega-sena", game: [[7, 8, 9, 10, 11, 12]], drawDate: "2026-02-03", syndicateId: s.id })).rejects.toBeInstanceOf(ServiceError);
    // O mesmo jogo não entra duas vezes no bolão para o mesmo sorteio.
    await expect(createBet(db, ana, { modalityId: "mega-sena", game: [[12, 11, 10, 9, 8, 7]], drawDate: "2026-02-03", syndicateId: s.id })).rejects.toMatchObject({ code: "repetido" });
    await updateSyndicate(db, ana, s.id, { prizeCents: 90_000 });

    // Jogos do grupo: 3 pessoas × R$ 10 pagam 5 jogos, diferentes entre si e do que o bolão já tem.
    const args = { id: s.id, modalityId: "mega-sena", drawDate: "2026-02-05" };
    const plan = await planSyndicateGames(db, ana, { ...args, people: 3, perPersonCents: 1000, avoidDates: true });
    expect(plan.budget).toMatchObject({ games: 5, leftoverCents: 0 });
    await expect(planSyndicateGames(db, bia, { ...args, people: 3, perPersonCents: 1000, avoidDates: true })).rejects.toBeInstanceOf(ServiceError);
    await expect(planSyndicateGames(db, ana, { ...args, people: 1, perPersonCents: 100, avoidDates: false })).rejects.toMatchObject({ code: "valor" });
    expect(await addSyndicateGames(db, ana, { ...args, games: plan.games })).toBe(5);
    await expect(addSyndicateGames(db, ana, { ...args, games: [plan.games[0]] })).rejects.toMatchObject({ code: "repetido" });
    await expect(addSyndicateGames(db, ana, { ...args, games: [[1, 2, 3, 4, 5, 6], [6, 5, 4, 3, 2, 1]] })).rejects.toMatchObject({ code: "repetido" });
    expect((await getSyndicate(db, ana, s.id))!.bets.filter((b) => b.drawDate === "2026-02-05")).toHaveLength(5);

    d = (await getSyndicate(db, ana, s.id))!;
    expect(d.members.map((m) => [m.name, m.quotas, m.paid])).toEqual([["Carlos", 2, true], ["Dora", 1, false]]);
    expect(d.prizeCents).toBe(90_000);
    expect(d.bets).toHaveLength(6);
    expect(splitByQuotas(d.members.map((m) => m.quotas), d.prizeCents!).map((x) => x.cents)).toEqual([60_000, 30_000]);
    const log = d.events.map((e) => e.text).reverse();
    expect(log[0]).toContain("Bolão criado");
    expect(log).toContain("Carlos pagou 2 cota(s).");
    expect(log.some((t) => t.startsWith("Prêmio informado"))).toBe(true);
    expect(await getSyndicate(db, bia, s.id)).toBeNull();
    expect((await listSyndicates(db, ana))[0]).toMatchObject({ members: 2, quotas: 3, paidQuotas: 2 });

    // Próximo sorteio: mesmo grupo e cota, ninguém pago, sem jogos nem prêmio; só de quem é dono.
    const next = (await getSyndicate(db, ana, (await repeatSyndicate(db, ana, s.id)).id))!;
    expect(next.members.map((m) => [m.name, m.quotas, m.paid])).toEqual([["Carlos", 2, false], ["Dora", 1, false]]);
    expect([next.name, next.quotaCents, next.prizeCents, next.bets.length]).toEqual(["Bolão da firma", 1000, null, 0]);
    await expect(repeatSyndicate(db, bia, s.id)).rejects.toBeInstanceOf(ServiceError);

    const token = (await setSharing(db, ana, s.id, true))!;
    expect((await getSharedSyndicate(db, token))!.name).toBe("Bolão da firma");
    expect(await getSharedSyndicate(db, "x".repeat(32))).toBeNull();
    await setSharing(db, ana, s.id, false);
    expect(await getSharedSyndicate(db, token)).toBeNull();

    await removeMember(db, ana, d.members[1].id);
    await deleteBet(db, ana, d.bets[0].id);
    d = (await getSyndicate(db, ana, s.id))!;
    expect(d.members).toHaveLength(1);
    expect(d.events[0].text).toContain("apagado");
  });
});

describe("jogos do grupo", () => {
  it("orçamento: quantos jogos o valor paga e o que sobra", () => {
    expect(budget(10, 3000, 600)).toEqual({ totalCents: 30_000, games: 50, costCents: 30_000, leftoverCents: 0 });
    expect(budget(3, 1000, 600)).toMatchObject({ games: 5, leftoverCents: 0 });
    expect(budget(1, 500, 600)).toMatchObject({ games: 0, leftoverCents: 500 });
  });

  it("jogos todos diferentes, fora dos já feitos e passando das datas", () => {
    const mega = getModality("mega-sena");
    const first = distinctGames(mega, 120, { avoidDates: true, rng: seededRng("a") })!;
    expect(new Set(first.map(gameId)).size).toBe(120);
    expect(first.every((g) => g.length === 6 && g.filter((n) => n > 31).length >= 2)).toBe(true);
    const more = distinctGames(mega, 120, { taken: first.map(gameId), rng: seededRng("a") })!;
    expect(more.some((g) => first.map(gameId).includes(gameId(g)))).toBe(false);
    // Lotofácil só vai até 25: fugir das datas não se aplica, e o cálculo segue funcionando.
    expect(canAvoidDates(getModality("lotofacil"))).toBe(false);
    expect(distinctGames(getModality("lotofacil"), 10, { avoidDates: true, rng: seededRng("b") })).toHaveLength(10);
    expect(canPlan(getModality("dupla-sena"))).toBe(false);
  });
});
