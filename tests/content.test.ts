import { beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_PAGE_CONTENT, mergePageContent, pageContentSchema } from "@/content/pagina";
import { getPageContent, pageContentInfo, resetPageContent, savePageContent, undoPageContent } from "@/server/content";
import { createPgliteDb, migrate, type Db } from "@/server/db";

let db: Db;
let userId: string;
const edited = (patch: (c: typeof DEFAULT_PAGE_CONTENT) => void) => { const c = structuredClone(DEFAULT_PAGE_CONTENT); patch(c); return c; };

beforeAll(async () => {
  db = await createPgliteDb();
  expect(await migrate(db)).toContain("0004_conteudo.sql");
  userId = (await db.query<{ id: string }>(`insert into users (email, name, password_hash) values ('a@t.dev', 'A', 'x') returning id`)).rows[0].id;
});

describe("conteúdo editável da página", () => {
  it("o texto original é válido e é o que a página usa sem edições", async () => {
    expect(pageContentSchema.safeParse(DEFAULT_PAGE_CONTENT).success).toBe(true);
    expect(await getPageContent(db)).toEqual(DEFAULT_PAGE_CONTENT);
    expect(await pageContentInfo(db)).toMatchObject({ edited: false, versions: 0 });
  });

  it("salvar altera a página; desfazer e restaurar voltam atrás", async () => {
    await savePageContent(db, userId, edited((c) => { c.hero.subtitle = "Primeira versão."; }));
    await savePageContent(db, userId, edited((c) => { c.hero.subtitle = "Segunda versão."; c.acesso.price = "R$ 147,00"; }));
    const now = await getPageContent(db);
    expect(now.hero.subtitle).toBe("Segunda versão.");
    expect(now.acesso.price).toBe("R$ 147,00");
    expect(now.faq).toEqual(DEFAULT_PAGE_CONTENT.faq);
    expect(await pageContentInfo(db)).toMatchObject({ edited: true, versions: 2 });

    expect((await undoPageContent(db, userId))!.hero.subtitle).toBe("Primeira versão.");
    expect((await getPageContent(db)).acesso.price).toBe("R$ 97,00");

    await resetPageContent(db);
    expect(await getPageContent(db)).toEqual(DEFAULT_PAGE_CONTENT);
  });

  it("recusa conteúdo inválido: campo vazio, texto longo demais, vídeo sem https", async () => {
    await expect(savePageContent(db, userId, edited((c) => { c.hero.title = "  "; }))).rejects.toThrow();
    await expect(savePageContent(db, userId, edited((c) => { c.escolha.explorar = "x".repeat(19); }))).rejects.toThrow();
    await expect(savePageContent(db, userId, edited((c) => { c.vslUrl = "http://exemplo.com/v.mp4"; }))).rejects.toThrow();
    await expect(savePageContent(db, userId, edited((c) => { c.vslUrl = "javascript:alert(1)"; }))).rejects.toThrow();
    await expect(savePageContent(db, userId, { hero: DEFAULT_PAGE_CONTENT.hero })).rejects.toThrow();
    expect((await savePageContent(db, userId, edited((c) => { c.vslUrl = "https://exemplo.com/vsl.mp4"; }))).vslUrl).toBe("https://exemplo.com/vsl.mp4");
    await resetPageContent(db);
  });

  it("um dado salvo corrompido nunca derruba a página: a seção volta ao original", () => {
    const merged = mergePageContent({ hero: { title: 42 }, acesso: { ...DEFAULT_PAGE_CONTENT.acesso, price: "R$ 1,00" }, intruso: "x" });
    expect(merged.hero).toEqual(DEFAULT_PAGE_CONTENT.hero);
    expect(merged.acesso.price).toBe("R$ 1,00");
    expect("intruso" in merged).toBe(false);
    expect(mergePageContent(null)).toEqual(DEFAULT_PAGE_CONTENT);
    expect(mergePageContent("lixo")).toEqual(DEFAULT_PAGE_CONTENT);
  });
});
