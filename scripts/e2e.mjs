/**
 * Teste de ponta a ponta do ORÁCULO 2.0 no navegador (Playwright + Chromium).
 * Uso: suba a aplicação (npm run build && npm start) e rode `npm run e2e`.
 *   BASE_URL  endereço da aplicação (padrão http://localhost:3000)
 *   SHOTS_DIR pasta para capturas de tela (opcional)
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

// `require` encontra também um Playwright instalado globalmente (NODE_PATH).
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const email = `e2e-${Date.now()}@oraculo.test`;
const shot = async (page, name, fullPage = true) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
const step = (msg) => console.log(`✓ ${msg}`);
const combination = async (page) =>
  (await page.getAttribute("section[aria-label='Combinação'] p[aria-label]", "aria-label")).split(": ")[1].split(", ").map(Number);

const browser = await chromium.launch();
const errors = [];
try {
  // ── Celular ────────────────────────────────────────────────────────────
  const mobile = await browser.newContext({ ...devices["iPhone 13"], locale: "pt-BR" });
  const page = await mobile.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto(BASE);
  await page.waitForURL("**/entrar");
  await shot(page, "01-entrar");
  await page.fill("#name", "Ada Laplace");
  await page.fill("#email", email);
  await page.fill("#password", "senha-de-teste-123");
  await page.click("text=Criar conta");
  await page.waitForURL(BASE + "/");
  await page.waitForSelector("text=Iniciar simulação");
  // Três áreas de navegação visíveis (aguarda a página estabilizar após o cadastro).
  await page.waitForFunction(() => [...document.querySelectorAll("nav[aria-label='Principal'] a")].filter((a) => a.getBoundingClientRect().width > 0).length === 3);
  assert.equal(await page.locator("[role=radio]").count(), 9);
  await shot(page, "02-inicio");
  step("conta criada; início com modalidades e ação principal");

  // Sequência Laplace completa: quatro estágios com valores reais.
  await page.click("text=Iniciar simulação");
  await page.waitForURL("**/simulacao/**");
  await page.waitForSelector("[role=dialog] >> text=ESTÁGIO I · LAPLACE");
  await page.waitForSelector("[role=dialog] >> text=6 números distintos de 01 a 60");
  await page.waitForTimeout(700);
  await shot(page, "03-estagio-1-laplace", false);
  await page.waitForSelector("[role=dialog] >> text=ESTÁGIO II · CHRONOS");
  await page.waitForSelector("[role=dialog] >> text=C(60, 6) = 50.063.860");
  await page.waitForTimeout(900);
  await shot(page, "04-estagio-2-chronos", false);
  await page.waitForSelector("[role=dialog] >> text=ESTÁGIO III · HORIZON");
  await page.waitForTimeout(1100);
  await shot(page, "05-estagio-3-horizon", false);
  await page.waitForSelector("[role=dialog] >> text=ESTÁGIO IV · VERITAS");
  await page.waitForSelector("[role=dialog] >> text=/Posição [\\d.]+ de 50\\.063\\.860/");
  await page.waitForTimeout(800);
  await shot(page, "06-estagio-4-veritas", false);
  await page.waitForSelector("h2:has-text('Simulação concluída.')");
  await page.waitForTimeout(1300);
  await shot(page, "07-concluida", false);
  await page.waitForSelector("text=Ver registro");
  await page.waitForTimeout(1600);
  await shot(page, "08-revelacao", false);
  await page.click("text=Ver registro");
  await page.waitForSelector("text=Salvar combinação");
  const mega = await combination(page);
  assert.equal(mega.length, 6);
  assert.equal(new Set(mega).size, 6);
  assert.ok(mega.every((n) => Number.isInteger(n) && n >= 1 && n <= 60));
  assert.deepEqual([...mega].sort((a, b) => a - b), mega);
  // Experiência imersiva: nenhuma tela do fluxo exibe avisos; eles ficam em "Sobre".
  assert.equal(await page.locator("text=/vantagem preditiva|fict[íi]ci|ficcional|não prevê/i").count(), 0);
  assert.ok(await page.isVisible("text=/Experimento/"));
  step(`Sequência Laplace completa; combinação simulada ${mega.map((n) => String(n).padStart(2, "0")).join(" · ")}`);

  await page.click("text=Salvar combinação");
  await page.waitForSelector("text=Combinação salva");
  await page.click("text=Ver probabilidades");
  await page.waitForSelector("text=C(60, 6) = 50.063.860");
  await shot(page, "09-resultado");
  step("combinação salva; probabilidades exibidas");

  // Segunda simulação, revelada imediatamente.
  await page.goto(BASE + "/");
  await page.click("[role=radio]:has-text('Lotofácil')");
  await page.click("text=Iniciar simulação");
  await page.waitForSelector("text=Revelar agora");
  await page.click("text=Revelar agora");
  await page.waitForSelector("text=Ver registro");
  await page.click("text=Ver registro");
  await page.waitForSelector("text=Salvar combinação");
  assert.equal(await page.locator("section[aria-label='Combinação'] ul[aria-label='Dezenas'] li").count(), 15);
  step("Lotofácil: resultado revelado imediatamente, 15 números");

  // Histórico: dois registros; um salvo.
  await page.goto(BASE + "/historico");
  await page.waitForSelector("text=Experimento");
  assert.equal(await page.locator("main ul > li").count(), 2);
  assert.ok(await page.isVisible("text=1 em 50.063.860"));
  assert.ok(await page.isVisible("text=1 em 3.268.760"));
  await shot(page, "10-historico");
  await page.click("text=Salvas");
  await page.waitForURL("**/historico?salvos=1");
  assert.equal(await page.locator("main ul > li").count(), 1);
  step("histórico: 2 registros com identificador, data e probabilidade; 1 salvo");

  // Minha conta: reduzir movimento → o resultado aparece direto, sem sequência.
  await page.goto(BASE + "/conta");
  await page.check("label:has-text('Reduzir movimento') input");
  await page.click("text=Salvar alterações");
  await page.waitForSelector("text=Alterações salvas");
  await shot(page, "11-conta");
  await page.goto(BASE + "/");
  await page.click("[role=radio]:has-text('Lotomania')");
  await page.click("text=Iniciar simulação");
  await page.waitForSelector("text=Salvar combinação");
  assert.equal(await page.locator("text=Revelar agora").count(), 0);
  assert.equal(await page.locator("section[aria-label='Combinação'] ul[aria-label='Dezenas'] li").count(), 50);
  step("movimento reduzido: Lotomania direto no resultado, 50 números");

  // Laboratório (área secundária, dentro de Minha conta).
  await page.goto(BASE + "/conta");
  await page.click("text=Laboratório de probabilidades");
  await page.waitForURL("**/laboratorio");
  await page.click("text=Executar experimento");
  await page.waitForSelector("text=compatível com a teórica");
  await shot(page, "12-laboratorio");
  step("laboratório Monte Carlo: distribuição compatível com a teórica");

  await page.goto(BASE + "/conta");
  await page.click("text=Sobre");
  await page.waitForSelector("text=não prevê sorteios reais");
  await page.goto(BASE + "/conta");
  await page.click("text=Sair da conta");
  await page.waitForURL("**/entrar");
  await page.goto(BASE + "/historico");
  await page.waitForURL("**/entrar");
  step("sessão encerrada; rotas protegidas");

  // ── Desktop ────────────────────────────────────────────────────────────
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: "pt-BR" });
  const d = await desktop.newPage();
  d.on("pageerror", (e) => errors.push(String(e)));
  await d.goto(BASE + "/entrar");
  await d.click("text=Já tenho conta");
  await d.fill("#email", email);
  await d.fill("#password", "senha-errada");
  await d.click("button:has-text('Entrar')");
  await d.waitForSelector("text=E-mail ou senha incorretos.");
  await d.fill("#password", "senha-de-teste-123");
  await d.click("button:has-text('Entrar')");
  await d.waitForURL(BASE + "/");
  await d.waitForSelector("text=Iniciar simulação");
  await shot(d, "13-desktop-inicio");
  await d.click("nav >> text=Histórico");
  await d.waitForURL("**/historico");
  await d.waitForSelector("main ul > li");
  assert.equal(await d.locator("main ul > li").count(), 3);
  await shot(d, "14-desktop-historico");
  step("desktop: login, início e histórico com 3 registros");

  assert.deepEqual(errors, [], "sem erros no console do navegador");
  console.log("\nTodos os fluxos passaram.");
} finally {
  await browser.close();
}
