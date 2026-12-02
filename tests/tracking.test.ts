import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createPgliteDb, migrate, type Db } from "@/server/db";
import { demoReport, isAdmin, recordEvent, trackingReport, type EventInput } from "@/server/tracking";

let db: Db;
const ev = (visitor: string, name: EventInput["name"], props: EventInput["props"] = {}, extra: Partial<EventInput> = {}): EventInput =>
  ({ name, props, visitor, session: visitor, path: "/", device: "celular", ...extra });

beforeAll(async () => {
  db = await createPgliteDb();
  expect(await migrate(db)).toContain("0003_rastreamento.sql");
});

describe("rastreamento próprio", () => {
  it("o relatório conta visitantes distintos em cada etapa da jornada", async () => {
    const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()];
    // A: jornada completa, vinda de anúncio. B: deu play e voltou. C: só visitou, no computador.
    for (const e of [
      ev(a, "page_view", {}, { utm_source: "instagram", utm_campaign: "revolucao-laplace" }),
      ev(a, "page_view", {}, { utm_source: "instagram", utm_campaign: "revolucao-laplace" }), // recarregou: não conta duas vezes
      ev(a, "vsl_play", {}, { utm_source: "instagram", utm_campaign: "revolucao-laplace" }),
      ev(a, "vsl_act", { ato: 1 }), ev(a, "vsl_act", { ato: 2 }), ev(a, "vsl_act", { ato: 7 }),
      ev(a, "vsl_progress", { pct: 25 }), ev(a, "vsl_progress", { pct: 100 }),
      ev(a, "choice_click", { valor: "explorar" }),
      ev(a, "checkout_view", {}, { path: "/acesso" }), ev(a, "checkout_confirm", {}, { path: "/acesso" }),
      ev(a, "checkout_done", {}, { path: "/acesso", utm_source: "instagram", utm_campaign: "revolucao-laplace" }),
      ev(a, "app_enter", {}, { path: "/acesso" }),
      ev(b, "page_view"), ev(b, "vsl_play"), ev(b, "vsl_act", { ato: 1 }), ev(b, "choice_click", { valor: "voltar" }),
      ev(c, "page_view", {}, { device: "desktop", referrerHost: "exemplo.com" }),
    ]) await recordEvent(db, e);

    const r = await trackingReport(db, 30);
    expect(r.visitors).toBe(3);
    expect(r.funnel.map((s) => s.visitors)).toEqual([3, 2, 1, 1, 1, 1]);
    expect(r.acts).toEqual([2, 1, 0, 0, 0, 0, 1]);
    expect(r.quartiles).toEqual([1, 0, 0, 1]);
    expect(r.choices).toEqual({ explorar: 1, voltar: 1 });
    expect(r.devices).toEqual({ celular: 2, desktop: 1 });
    expect(r.sources.find((s) => s.source === "instagram")).toMatchObject({ campaign: "revolucao-laplace", visitors: 1, plays: 1, confirmed: 1 });
    expect(r.sources.find((s) => s.source === "exemplo.com")).toMatchObject({ visitors: 1 });
    expect(r.daily).toHaveLength(1);
    expect(r.demo).toBe(false);
  });

  it("o banco recusa eventos fora da lista e não tem coluna de IP", async () => {
    await expect(db.query(`insert into events (visitor, session, name, path, device) values ($1, $1, 'compra_real', '/', 'celular')`, [randomUUID()])).rejects.toThrow();
    const cols = (await db.query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = 'events'`)).rows.map((r) => r.column_name);
    expect(cols).not.toContain("ip");
    expect(cols).not.toContain("email");
    expect(cols).not.toContain("user_id");
  });

  it("o painel é só de quem administra o site", async () => {
    const mk = async (email: string) => (await db.query<{ id: string; email: string }>(`insert into users (email, name, password_hash) values ($1, 'T', 'x') returning id, email`, [email])).rows[0];
    const first = await mk("dona@teste.dev");
    const second = await mk("visita@teste.dev");
    expect(await isAdmin(db, first)).toBe(true);
    expect(await isAdmin(db, second)).toBe(false);
    process.env.ORACULO_ADMIN_EMAILS = "Visita@teste.dev";
    expect(await isAdmin(db, second)).toBe(true);
    expect(await isAdmin(db, first)).toBe(false);
    delete process.env.ORACULO_ADMIN_EMAILS;
  });

  it("os dados de demonstração são fixos e identificados", () => {
    expect(demoReport(30)).toEqual(demoReport(30));
    expect(demoReport(30).demo).toBe(true);
    const f = demoReport(30).funnel.map((s) => s.visitors);
    expect([...f].sort((x, y) => y - x)).toEqual(f); // um funil só diminui
  });
});
