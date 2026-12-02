/**
 * Teste de ponta a ponta no navegador (Playwright + Chromium).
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
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const step = (msg) => console.log(`✓ ${msg}`);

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
  await page.waitForSelector("text=Além dos limites do acaso.");
  await shot(page, "02-central-vazia");
  step("conta criada e central de comando carregada");

  // Consulta no mundo real: modalidade → concurso → consulta.
  await page.click("main >> text=Nova simulação");
  await page.waitForURL("**/consulta");
  await shot(page, "03-modalidade");
  await page.click("button:has-text('Mega-Sena')");
  await page.waitForSelector("#numero");
  await page.fill("#numero", "2950");
  await shot(page, "04-concurso");
  await page.click("text=Continuar");
  await page.click("[aria-label='Um jogo a menos']");
  await shot(page, "05-consulta");
  await page.click("text=Gerar combinações");
  await page.waitForURL("**/revelacao/**");
  await page.waitForSelector("text=Processamento");
  await page.waitForTimeout(1500);
  await shot(page, "06-sequencia-processamento");
  await page.waitForSelector("text=Convergência");
  await page.waitForTimeout(900);
  await shot(page, "07-sequencia-convergencia");
  await page.waitForSelector("text=Jogo 01", { timeout: 8000 });
  await page.waitForTimeout(1500);
  await shot(page, "08-revelacao-real");
  const realGames = await page.$$eval("ol > li.panel ul[aria-label='Dezenas']", (uls) => uls.map((ul) => [...ul.querySelectorAll("li")].map((li) => Number(li.textContent))));
  assert.equal(realGames.length, 2, "2 jogos pedidos");
  for (const g of realGames) {
    assert.equal(g.length, 6);
    assert.equal(new Set(g).size, 6);
    assert.ok(g.every((n) => n >= 1 && n <= 60));
  }
  assert.ok(await page.isVisible("text=Combinação simulada"));
  assert.ok(await page.isVisible("text=Registro salvo"));
  assert.ok(await page.isVisible("text=Não há vantagem preditiva comprovada"));
  step(`mundo real: ${realGames.map((g) => g.join("-")).join(" | ")} (simulação, Mega-Sena nº 2950)`);

  // Consulta no universo Laplace, pulando a animação.
  await page.goto(BASE + "/consulta");
  await page.click("label:has-text('Universo Laplace')");
  await page.click("button:has-text('Lotofácil')");
  await page.waitForSelector("text=Sorteio simulado previsto");
  await page.click("text=Continuar");
  // Um único jogo (a trajetória central): assim o veredito não depende dos jogos complementares aleatórios.
  await page.click("[aria-label='Um jogo a menos']");
  await page.click("[aria-label='Um jogo a menos']");
  await shot(page, "09-consulta-ficcional");
  await page.click("text=Gerar combinações");
  await page.waitForURL("**/revelacao/**");
  await page.click("text=Mostrar agora");
  await page.waitForSelector("text=Jogo 01");
  assert.ok(await page.isVisible("text=Previsão ficcional"));
  step("universo Laplace: Sequência Laplace interrompida com 'Mostrar agora'");
  await page.click("text=Executar o sorteio simulado");
  await page.waitForSelector("text=15 de 15 acertos");
  await page.waitForTimeout(400);
  await shot(page, "10-revelacao-ficcional-apurada");
  step("universo Laplace: sorteio simulado executado, previsão com 15 de 15");

  // Histórico e desempenho.
  await page.goto(BASE + "/historico");
  await page.waitForSelector("text=cadeia de hashes íntegra");
  assert.ok(await page.isVisible("text=Acima do acaso."));
  await shot(page, "11-historico");
  step("histórico: 2 registros, cadeia íntegra, desempenho exibido");

  // Laboratório.
  await page.goto(BASE + "/laboratorio");
  await page.click("text=Executar experimento");
  await page.waitForSelector("text=expoente de Lyapunov");
  await shot(page, "12-lab-laplace");
  await page.click("role=tab[name='Chronos']");
  await page.click("text=Executar experimento");
  await page.waitForSelector("text=Previsão exata");
  await shot(page, "13-lab-chronos");
  await page.click("role=tab[name='Athena']");
  await page.click("text=Executar experimento");
  await page.waitForSelector("text=sorteios analisados");
  await shot(page, "14-lab-athena");
  await page.click("role=tab[name='Quantum e Evolution']");
  await page.click("text=Executar experimento");
  await page.waitForSelector("text=Avaliação gravada no histórico");
  await shot(page, "15-lab-quantum");
  step("laboratório: quatro experimentos executados");

  // Orçamento: limite de R$ 10 bloqueia uma consulta de 2 jogos (já há R$ 12 no mês).
  await page.goto(BASE + "/orcamento");
  await page.fill("#limite", "10");
  await page.click("text=Salvar orçamento");
  await page.waitForSelector("text=Orçamento salvo");
  await shot(page, "16-orcamento");
  await page.goto(BASE + "/consulta");
  await page.click("label:has-text('Mundo real')");
  await page.click("button:has-text('Quina')");
  await page.waitForSelector("#numero");
  await page.fill("#numero", "7000");
  await page.click("text=Continuar");
  await page.waitForSelector("text=Ultrapassa o que resta");
  assert.ok(await page.isDisabled("text=Gerar combinações"));
  step("orçamento: consulta acima do limite bloqueada");

  // Conta: desligar a animação e sair.
  await page.goto(BASE + "/conta");
  assert.ok(await page.isVisible("text=Nenhuma cobrança é feita"));
  await page.uncheck("input[type=checkbox]");
  await page.click("text=Salvar alterações");
  await page.waitForSelector("text=Alterações salvas");
  await shot(page, "17-conta");
  await page.click("text=Sair da conta");
  await page.waitForURL("**/entrar");
  await page.goto(BASE + "/historico");
  await page.waitForURL("**/entrar");
  step("conta: preferências salvas, sessão encerrada, rotas protegidas");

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
  await d.waitForSelector("text=Últimas simulações");
  await shot(d, "18-desktop-central");
  await d.click("nav >> text=Laboratório");
  await d.waitForSelector("text=Versões de modelos");
  await d.click("role=tab[name='Chronos']");
  await d.click("text=Executar experimento");
  await d.waitForSelector("text=Previsão exata");
  await shot(d, "19-desktop-laboratorio");
  // Animação desligada na conta: as dezenas aparecem imediatamente.
  await d.goto(BASE + "/consulta");
  await d.click("label:has-text('Universo Laplace')");
  await d.click("button:has-text('Lotomania')");
  await d.waitForSelector("text=Sorteio simulado previsto");
  await d.click("text=Continuar");
  await d.click("text=Gerar combinações");
  await d.waitForSelector("text=Jogo 01");
  assert.equal(await d.locator("ol > li.panel").first().locator("ul[aria-label='Dezenas'] li").count(), 50);
  await shot(d, "20-desktop-lotomania");
  step("desktop: login, laboratório e Lotomania com 50 dezenas");

  assert.deepEqual(errors, [], "sem erros no console do navegador");
  console.log("\nTodos os fluxos passaram.");
} finally {
  await browser.close();
}
