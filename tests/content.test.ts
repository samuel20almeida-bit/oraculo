import { beforeAll, describe, expect, it } from "vitest";
import { VSL_TIMELINE } from "@/content/campanha";
import { DEFAULT_PAGE_CONTENT, getPath, mergePageContent, pageContentSchema, setPath } from "@/content/pagina";
import { ASSET_DEFAULTS, assetUrls, loadAsset, removeAsset, saveAsset, sniffImage } from "@/server/assets";
import { getPageContent, pageContentInfo, resetPageContent, savePageContent, undoPageContent } from "@/server/content";
import { createPgliteDb, migrate, type Db } from "@/server/db";

let db: Db;
let userId: string;
const edited = (patch: (c: typeof DEFAULT_PAGE_CONTENT) => void) => { const c = structuredClone(DEFAULT_PAGE_CONTENT); patch(c); return c; };

beforeAll(async () => {
  db = await createPgliteDb();
  expect(await migrate(db)).toEqual(expect.arrayContaining(["0004_conteudo.sql", "0005_imagens.sql"]));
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

  it("edição no lugar: lê e troca um texto pelo caminho, sem alterar o original", () => {
    expect(getPath(DEFAULT_PAGE_CONTENT, "hero.title")).toBe("Além dos limites do acaso.");
    expect(getPath(DEFAULT_PAGE_CONTENT, "faq.items.1.q")).toBe("O ORÁCULO prevê sorteios reais?");
    expect(getPath(DEFAULT_PAGE_CONTENT, "nao.existe")).toBe("");
    const changed = setPath(DEFAULT_PAGE_CONTENT, "oraculo.features.2.name", "Assistente");
    expect(changed.oraculo.features[2].name).toBe("Assistente");
    expect(DEFAULT_PAGE_CONTENT.oraculo.features[2].name).toBe("Assistente Oráculo");
    expect(pageContentSchema.safeParse(changed).success).toBe(true);
  });

  it("as legendas da VSL acompanham o roteiro: mesma quantidade de falas, senão valem as originais", async () => {
    const falas = VSL_TIMELINE.filter((c) => c.text).length;
    expect(DEFAULT_PAGE_CONTENT.vsl.legendas).toHaveLength(falas);
    const novo = edited((c) => { c.vsl.legendas[0] = "Fala reescrita."; });
    expect((await savePageContent(db, userId, novo)).vsl.legendas[0]).toBe("Fala reescrita.");
    expect((await getPageContent(db)).vsl.legendas[0]).toBe("Fala reescrita.");
    expect(mergePageContent({ vsl: { legendas: ["só uma"] } }).vsl).toEqual(DEFAULT_PAGE_CONTENT.vsl);
    await resetPageContent(db);
  });
});

describe("imagens trocáveis", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  it("reconhece o formato pelo conteúdo do arquivo", () => {
    expect(sniffImage(png)).toBe("image/png");
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe("image/jpeg");
    expect(sniffImage(new TextEncoder().encode("RIFF0000WEBPVP8 "))).toBe("image/webp");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("<html><script>"))).toBeNull();
  });
  it("troca, serve e devolve a imagem original", async () => {
    expect(await assetUrls(db)).toEqual(ASSET_DEFAULTS);
    await saveAsset(db, userId, "projeto", png);
    const urls = await assetUrls(db);
    expect(urls.projeto).toMatch(/^\/api\/asset\/projeto\?v=\d+$/);
    expect(urls["capa-vsl"]).toBe(ASSET_DEFAULTS["capa-vsl"]);
    const got = await loadAsset(db, "projeto");
    expect(got!.mime).toBe("image/png");
    expect([...got!.data]).toEqual([...png]);
    await removeAsset(db, "projeto");
    expect(await assetUrls(db)).toEqual(ASSET_DEFAULTS);
    expect(await loadAsset(db, "projeto")).toBeNull();
  });
  it("recusa o que não é imagem, o que é grande demais e chaves desconhecidas", async () => {
    await expect(saveAsset(db, userId, "projeto", new TextEncoder().encode("<svg/>"))).rejects.toThrow(/PNG, JPEG ou WebP/);
    const big = new Uint8Array(3 * 1024 * 1024 + 1); big.set(png);
    await expect(saveAsset(db, userId, "projeto", big)).rejects.toThrow(/3 MB/);
    expect(await loadAsset(db, "../etc/passwd")).toBeNull();
    await expect(db.query(`insert into site_assets (key, mime, data, bytes) values ('logo', 'image/png', $1, 12)`, [Buffer.from(png)])).rejects.toThrow();
  });
});
