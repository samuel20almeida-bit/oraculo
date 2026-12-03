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
  page.$$eval("section[aria-label='Combinação'] ul[aria-label='Dezenas'] li", (els) => els.map((li) => Number(li.textContent)));

const browser = await chromium.launch();
const errors = [];
try {
  // ── Celular ────────────────────────────────────────────────────────────
  const mobile = await browser.newContext({ ...devices["iPhone 13"], locale: "pt-BR" });
  const page = await mobile.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  // ── Jornada do personagem: página → VSL → oferta → acesso simulado → aplicativo ──
  await page.goto(BASE);
  await page.waitForSelector("h1:has-text('Além dos limites do acaso.')");
  // Aviso de cookies: nada é registrado antes do aceite.
  await page.waitForSelector("[aria-label='Aviso de cookies']");
  const sent = [];
  page.on("request", (r) => r.url().endsWith("/api/track") && sent.push(JSON.parse(r.postData()).name));
  await page.waitForTimeout(600);
  assert.deepEqual(sent, [], "sem consentimento, nenhum evento");
  await page.click("[aria-label='Aviso de cookies'] >> text=Aceitar");
  await page.waitForFunction(() => !document.querySelector("[aria-label='Aviso de cookies']"));
  assert.equal(await page.locator("main > section").count(), 7, "sete seções");
  assert.ok((await page.locator("text=CONCEITO FICCIONAL >> visible=true").count()) > 0, "marcação de ficção visível");
  await shot(page, "p1-pagina");
  await page.click("[aria-label='Assistir à VSL']");
  await page.waitForSelector("text=Ato I: O impossível");
  await page.waitForSelector("text=22:04");
  await page.click("[aria-label='Próximo ato']");
  await page.click("[aria-label='Próximo ato']");
  await page.waitForSelector("text=Ato III: A descoberta");
  await page.waitForSelector("text=1 em 10");
  await shot(page, "p2-vsl-ato3", false);
  await page.locator("[aria-label='VSL: A Revolução Laplace']").hover(); // os controles reaparecem ao gesto
  await page.waitForTimeout(250);
  await page.click("[aria-label='Próximo ato']");
  await page.click("[aria-label='Próximo ato']");
  await page.waitForSelector("text=HORIZON — Combinação gerada.", { timeout: 20000 });
  await page.locator("[aria-label='VSL: A Revolução Laplace']").hover(); // os controles reaparecem ao gesto
  await page.waitForTimeout(250);
  await page.click("[aria-label='Pausar'] >> nth=-1");
  await shot(page, "p3-vsl-ato5", false);
  step("página da campanha: 7 seções; VSL reproduz, pausa e salta entre atos");

  await page.locator("#oraculo [role=tab]:has-text('Comparador de resultados')").click();
  await page.waitForSelector("text=números em comum");
  await page.locator("#oraculo").scrollIntoViewIfNeeded();
  await shot(page, "p4-conheca", false);
  await page.locator("#escolha").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await shot(page, "p5-escolha", false);
  const [azul, rubro] = await Promise.all(["voltar", "explorar"].map((t) => page.locator(`#escolha a[data-choice=${t}]`).boundingBox()));
  assert.deepEqual([Math.round(azul.width), Math.round(azul.height)], [Math.round(rubro.width), Math.round(rubro.height)], "escolhas com o mesmo peso visual");
  assert.ok(await page.isVisible("text=Cada consulta, um registro."));

  await page.click("#escolha a[data-choice=explorar]");
  await page.waitForURL("**/acesso");
  await page.waitForSelector("text=Ícaro Valente");
  assert.equal(await page.locator("input, select, textarea").count(), 0, "nenhum campo de dados na tela de acesso");
  await shot(page, "p6-acesso");
  await page.click("button:has-text('Confirmar')");
  await page.waitForSelector("text=Estabelecendo acesso");
  await page.waitForSelector("text=ACESSO SIMULADO CONFIRMADO");
  assert.ok(await page.isVisible("text=PROJETO LAPLACE"));
  await page.waitForTimeout(900);
  await shot(page, "p7-confirmado");
  await page.click("text=Acessar o ORÁCULO");
  await page.waitForURL("**/entrar");
  for (const name of ["page_view", "vsl_play", "vsl_act", "choice_click", "checkout_view", "checkout_confirm", "checkout_done", "app_enter"]) {
    assert.ok(sent.includes(name), `evento ${name} registrado`);
  }
  step("escolha → acesso simulado confirmado → aplicativo, sem nenhum campo de pagamento");

  // Modo de gravação: sem marcações de produção, estados predefinidos pela URL e painel na tecla G.
  await page.goto(BASE + "/?gravacao=1&cena=escolha");
  await page.waitForSelector("#escolha");
  assert.equal(await page.locator("text=CONCEITO FICCIONAL").count(), 0);
  assert.equal(await page.locator("[aria-label='Aviso de cookies']").count(), 0, "sem aviso no modo de gravação");
  const before = sent.length;
  assert.ok((await page.evaluate(() => window.scrollY)) > 1000, "abre já posicionada na cena");
  await page.keyboard.press("g");
  await page.waitForSelector("text=MODO DE GRAVAÇÃO");
  await shot(page, "p8-gravacao", false);
  await page.goto(BASE + "/acesso?gravacao=1&estado=confirmado");
  await page.waitForSelector("text=ACESSO SIMULADO CONFIRMADO");
  assert.ok(await page.isVisible("text=LPX-2204-AC97"));
  assert.equal(await page.locator("text=/cobrança/i").count(), 0);
  assert.equal(sent.length, before, "o modo de gravação não gera eventos");
  step("modo de gravação: cena e estado pela URL, painel do diretor, protocolo fixo");

  await page.goto(BASE + "/entrar");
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

  // Comparador: a simulação de Mega-Sena contra "meus números" (cinco iguais, um trocado).
  await page.goto(BASE + "/historico");
  await page.click("nav[aria-label='Filtro'] >> text=Comparar");
  await page.waitForURL("**/comparar");
  await page.selectOption("#cmp-a", { label: await page.locator("#cmp-a option", { hasText: "Mega-Sena" }).first().textContent() });
  const outro = [1, 2, 3, 4, 5, 6, 7].find((n) => !mega.includes(n));
  await page.fill("#own-dezenas", [...mega.slice(0, 5), outro].join(" "));
  await page.waitForSelector("text=números em comum");
  assert.equal((await page.locator("section[aria-label='Resultado da comparação'] p >> nth=0").textContent()).trim().startsWith("5"), true);
  assert.equal(await page.locator("section[aria-label='Resultado da comparação'] .dezena-hit").count(), 10, "cinco acertos destacados de cada lado");
  await shot(page, "10b-comparar");
  await page.fill("#own-dezenas", "1 2 3");
  await page.waitForSelector("text=/esperados 6 números/");
  step("comparador: 5 números em comum destacados; entrada inválida explicada");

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

  // Painel da campanha (a conta do teste é a mais antiga do banco).
  await page.goto(BASE + "/conta");
  await page.click("text=Painel da campanha");
  await page.waitForURL("**/painel");
  await page.waitForSelector("text=Visitaram a página");
  const linha = (rotulo) => page.locator(`li:has-text('${rotulo}') .text-ivory`).first().textContent();
  assert.equal(await linha("Visitaram a página"), "1");
  assert.equal(await linha("Deram play na VSL"), "1");
  assert.equal(await linha("Escolheram Explorar"), "1");
  assert.equal(await linha("Entraram no aplicativo"), "1");
  await shot(page, "15-painel");
  await page.click("text=Ver demonstração");
  await page.waitForSelector("text=Dados de demonstração");
  await shot(page, "16-painel-demo");
  // Edição direto na página: clicar no texto, digitar, salvar.
  await page.goto(BASE + "/painel");
  await page.click("text=Editar página");
  await page.waitForURL("**/?editar=1");
  await page.waitForSelector("text=Modo de edição: clique em qualquer texto para alterar.");
  assert.equal(await page.locator("[aria-label='Aviso de cookies']").count(), 0, "sem aviso de cookies na edição");
  assert.ok((await page.locator("[data-edit]").count()) > 60, "todos os textos da página são editáveis");
  const titulo = page.locator("[data-edit='hero.title']");
  await titulo.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Título editado na própria página.");
  const pilula = page.locator("[data-edit='escolha.explorar']");
  await pilula.click(); // clicar na pílula edita o texto; não navega
  assert.ok(page.url().includes("editar=1"), "links não navegam no modo de edição");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Entrar");
  await page.locator("[data-edit='faq.title']").click(); // tira o foco: grava o campo
  await page.waitForSelector("text=Alterações não salvas");
  await shot(page, "17a-edicao-na-pagina", false);
  await page.click("[data-editbar] >> text=Salvar alterações");
  await page.waitForSelector("text=Página atualizada");
  // Trocar a imagem do Projeto Laplace por um PNG mínimo e voltar à original.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.setInputFiles("[aria-label='Arquivo da imagem projeto']", { name: "teste.png", mimeType: "image/png", buffer: png });
  await page.waitForSelector("#projeto img[src^='/api/asset/projeto']");
  await page.setInputFiles("[aria-label='Arquivo da imagem projeto']", { name: "falso.png", mimeType: "image/png", buffer: Buffer.from("<svg onload=alert(1)>") });
  await page.waitForSelector("text=Envie uma imagem PNG, JPEG ou WebP.");
  // A recusa (HTTP 400) é o comportamento esperado; o navegador a registra no console.
  const esperado = errors.findIndex((e) => e.includes("400"));
  assert.ok(esperado >= 0, "o envio do arquivo falso foi recusado pelo servidor");
  errors.splice(esperado, 1);
  await page.click("#projeto >> text=Voltar à original");
  await page.waitForSelector("#projeto img[src='/arte/nucleo-camadas.webp']");
  await page.goto(BASE + "/?pagina=1");
  await page.waitForSelector("h1:has-text('Título editado na própria página.')");
  assert.equal((await page.locator("#escolha a[data-choice=explorar]").textContent()).trim(), "Entrar");
  step("edição na página: texto e pílula alterados no lugar; imagem trocada, arquivo falso recusado, original restaurada");

  // Formulário completo: salvar muda a página de vendas na hora; restaurar volta ao original.
  await page.goto(BASE + "/painel/pagina");
  await page.waitForSelector("text=Última alteração em");
  assert.ok(await page.isDisabled("button:has-text('Salvar alterações')"), "sem mudanças, nada a salvar");
  await page.fill("#hero-sub", "Subtítulo editado pelo painel.");
  await page.click("summary:has-text('Acesso e preço')");
  await page.fill("#ace-price", "R$ 147,00");
  await shot(page, "17-editor");
  await page.click("button:has-text('Salvar alterações')");
  await page.waitForSelector("text=Página atualizada");
  await page.goto(BASE + "/?pagina=1");
  await page.waitForSelector("text=Subtítulo editado pelo painel.");
  assert.ok((await page.locator("text=R$ 147,00").count()) >= 2, "preço novo no cartão e na escolha");
  await page.goto(BASE + "/acesso");
  await page.waitForSelector("text=R$ 147,00");
  await page.goto(BASE + "/painel/pagina");
  page.once("dialog", (d) => d.accept());
  await page.click("text=Restaurar o texto original");
  await page.waitForSelector("text=A página está com o texto original.");
  await page.goto(BASE + "/?pagina=1");
  await page.waitForSelector("text=A gente te mostra tudo o que existe por trás deles.");
  assert.equal(await page.locator("text=R$ 147,00").count(), 0);
  step("editor: alteração salva aparece na página e no acesso; restaurar volta ao original");

  await page.goto(BASE + "/privacidade");
  await page.waitForSelector("text=O que não registramos");
  step("rastreamento: eventos só após o aceite; painel com a jornada; privacidade");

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
