import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined, delete: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { getModality } from "@/core/modalities";
import { DAILY_LIMIT, modalityReference, recordUsage, simulationContext, systemPrompt, usageToday } from "@/server/assistant";
import { authenticate, AuthError, createPasswordReset, passwordResetValid, register, resetPassword, RESET_MINUTES } from "@/server/auth";
import { createPgliteDb, migrate, type Db } from "@/server/db";
import { resetEmail } from "@/server/email";
import { startSimulation } from "@/server/services";

let db: Db;
let userId: string;

beforeAll(async () => {
  db = await createPgliteDb();
  await migrate(db);
  (globalThis as unknown as { __oraculoDb: Promise<Db> }).__oraculoDb = Promise.resolve(db);
  userId = (await register("Ana@Teste.dev", "Ana Laplace", "senha-antiga-1")).id;
});

describe("redefinição de senha", () => {
  it("e-mail sem conta não gera token", async () => {
    expect(await createPasswordReset("ninguem@teste.dev")).toBeNull();
  });

  it("troca a senha, vale uma vez e encerra as sessões", async () => {
    await db.query(`insert into sessions (token_hash, user_id, expires_at) values ('h1', $1, now() + interval '1 day')`, [userId]);
    const reset = await createPasswordReset("ana@teste.dev");
    expect(reset?.user.id).toBe(userId);
    expect(reset!.token.length).toBeGreaterThan(40);
    // No banco fica só o hash, nunca o token.
    const stored = (await db.query<{ token_hash: string }>(`select token_hash from password_resets`)).rows;
    expect(stored.some((r) => r.token_hash === reset!.token)).toBe(false);
    expect(await passwordResetValid(reset!.token)).toBe(true);
    expect(await passwordResetValid("token-inventado-000000000000")).toBe(false);

    await resetPassword(reset!.token, "senha-nova-2");
    await expect(authenticate("ana@teste.dev", "senha-antiga-1")).rejects.toBeInstanceOf(AuthError);
    expect((await authenticate("ana@teste.dev", "senha-nova-2")).id).toBe(userId);
    expect((await db.query(`select 1 from sessions where user_id = $1`, [userId])).rows).toHaveLength(0);
    expect(await passwordResetValid(reset!.token)).toBe(false);
    await expect(resetPassword(reset!.token, "terceira-senha-3")).rejects.toBeInstanceOf(AuthError);
  });

  it("token expira e o segundo link pendente é invalidado junto", async () => {
    const t0 = new Date("2030-01-01T12:00:00Z");
    const a = await createPasswordReset("ana@teste.dev", t0);
    const later = new Date(t0.getTime() + (RESET_MINUTES + 1) * 60_000);
    expect(await passwordResetValid(a!.token, later)).toBe(false);
    await expect(resetPassword(a!.token, "qualquer-senha-4", later)).rejects.toBeInstanceOf(AuthError);
    const b = await createPasswordReset("ana@teste.dev", t0);
    const c = await createPasswordReset("ana@teste.dev", t0);
    await resetPassword(b!.token, "senha-final-5", t0);
    expect(await passwordResetValid(c!.token, t0)).toBe(false);
    // Três pedidos na mesma hora: o quarto é ignorado.
    expect(await createPasswordReset("ana@teste.dev", t0)).toBeNull();
  });

  it("o e-mail escapa o nome e traz o link nos dois formatos", () => {
    const mail = resetEmail("<b>Ana</b> Laplace", "https://exemplo.dev/redefinir-senha?token=abc&x=1", 30);
    expect(mail.html).toContain("&lt;b&gt;Ana&lt;/b&gt;");
    expect(mail.html).not.toContain("<b>Ana</b>");
    expect(mail.html).toContain("token=abc&amp;x=1");
    expect(mail.text).toContain("https://exemplo.dev/redefinir-senha?token=abc&x=1");
    expect(mail.text).toContain("30 minutos");
  });
});

describe("assistente", () => {
  it("o prompt de sistema é estável e traz a matemática exata das modalidades", () => {
    expect(systemPrompt()).toBe(systemPrompt());
    expect(modalityReference()).toBe(modalityReference());
    expect(systemPrompt()).toContain("Mega-Sena");
    expect(systemPrompt()).toContain("1 em 50.063.860");
    expect(systemPrompt()).toContain("C(60, 6)");
    expect(modalityReference().split("\n")).toHaveLength(9);
    // Nada que mude a cada pedido (datas, identificadores) pode entrar no trecho em cache.
    expect(systemPrompt()).not.toMatch(/\b20\d\d-\d\d-\d\d\b/);
  });

  it("o contexto descreve o registro aberto", async () => {
    const s = await startSimulation(db, userId, "mega-sena");
    const text = simulationContext(s);
    expect(text).toContain(s.code);
    expect(text).toContain("Mega-Sena");
    expect(text).toContain("1 em 50.063.860");
    for (const n of s.combination[0]) expect(text).toContain(String(n).padStart(2, "0"));
    expect(getModality(s.modality_id).name).toBe("Mega-Sena");
  });

  it("conta as perguntas das últimas 24 horas", async () => {
    expect(await usageToday(db, userId)).toBe(0);
    await recordUsage(db, userId);
    await recordUsage(db, userId);
    expect(await usageToday(db, userId)).toBe(2);
    expect(await usageToday(db, userId, new Date(Date.now() + 25 * 3_600_000))).toBe(0);
    expect(DAILY_LIMIT).toBeGreaterThan(2);
  });
});
