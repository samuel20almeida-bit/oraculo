/**
 * Teste de ponta a ponta do ORÁCULO 2.0 no navegador (Playwright + Chromium).
 * Uso: suba a aplicação (npm run build && npm start) e rode `npm run e2e`.
 *   BASE_URL  endereço da aplicação (padrão http://localhost:3000)
 *   SHOTS_DIR pasta para capturas de tela (opcional)
 *   OUTBOX_DIR a mesma pasta de ORACULO_EMAIL_OUTBOX do servidor (para o teste de redefinição de senha)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

// `require` encontra também um Playwright instalado globalmente (NODE_PATH).
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const OUTBOX = process.env.OUTBOX_DIR;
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
  // Conta nova começa pelo bolão, com a apresentação por cima.
  await page.waitForURL("**/boloes?inicio=1");
  // Primeira visita: quatro telas curtas, uma única vez por aparelho.
  await page.waitForSelector("[role=dialog] >> text=Boas-vindas, Ada.");
  await page.waitForSelector("[role=dialog] >> text=Monte o bolão");
  await shot(page, "01b-boas-vindas", false);
  for (const title of ["Mande o link no grupo", "Consulte os concursos", "Simule"]) {
    await page.click("[role=dialog] >> text=Continuar");
    await page.waitForSelector(`[role=dialog] >> text=${title}`);
  }
  await page.click("[role=dialog] >> text=Começar");
  await page.waitForFunction(() => !document.querySelector("[role=dialog]"));
  await page.waitForSelector("text=Comece dando um nome ao bolão do seu grupo.");
  await page.goto(BASE + "/");
  await page.waitForSelector("text=Iniciar simulação");
  assert.equal(await page.locator("[role=dialog]").count(), 0, "as boas-vindas não voltam");
  // Primeiros passos: quatro etapas, nenhuma feita ainda.
  assert.equal(await page.locator("[data-passos] li").count(), 4);
  assert.equal(await page.locator("[data-passos] li[data-done=true]").count(), 0);
  await shot(page, "01c-primeiros-passos", false);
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
  // Os números se fixam um a um; a legenda só aparece com todos revelados.
  await page.waitForSelector("[role=dialog] .number-lock");
  await page.waitForFunction(() => document.querySelectorAll("[role=dialog] .number-lock").length === 6, null, { timeout: 8000 });
  await page.waitForTimeout(800);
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

  // Cartão para compartilhar: imagem PNG, só para o dono do registro.
  const simId = page.url().split("/simulacao/")[1].split("?")[0];
  const card = await mobile.request.get(`${BASE}/simulacao/${simId}/cartao`);
  assert.equal(card.status(), 200);
  assert.equal(card.headers()["content-type"], "image/png");
  assert.ok((await card.body()).length > 20_000, "cartão com conteúdo");
  const anon = await browser.newContext();
  assert.equal((await anon.request.get(`${BASE}/simulacao/${simId}/cartao`)).status(), 401, "cartão exige sessão");
  await anon.close();
  if (SHOTS) fs.writeFileSync(`${SHOTS}/09b-cartao.png`, await card.body());

  // "E se eu tivesse jogado?": os números do registro contra 10.000 sorteios simulados.
  await page.click("text=E se eu tivesse jogado?");
  await page.waitForURL("**/e-se?de=**");
  assert.equal(await page.locator(".pick-on").count(), 6, "abre com os números do registro");
  await page.click("button:has-text('Simular 10.000 sorteios')");
  await page.waitForSelector("section[aria-label='Resultado'] >> text=O melhor sorteio");
  const sorteios = await page.$$eval("section[aria-label='Resultado'] tbody [data-count]", (els) => els.map((e) => Number(e.textContent.replace(/\./g, ""))));
  assert.equal(sorteios.length, 7);
  assert.equal(sorteios.reduce((a, b) => a + b, 0), 10_000, "todos os sorteios contados");
  await page.waitForTimeout(1100);
  await shot(page, "09c-e-se");
  // Escolha manual: limpar, marcar cinco e o botão continua pedindo seis.
  await page.click("text=Limpar");
  for (const n of ["01", "02", "03", "04", "05"]) await page.click(`.pick:text-is('${n}')`);
  assert.ok(await page.isDisabled("button:has-text('Escolha 6 números')"));
  await page.click(".pick:text-is('06')");
  assert.ok(await page.isDisabled(".pick:text-is('07')"), "com seis marcados, os demais ficam indisponíveis");
  await page.click("button:has-text('Simular 10.000 sorteios')");
  await page.waitForSelector("section[aria-label='Resultado']");
  step("cartão em PNG; E se eu tivesse jogado? soma 10.000 sorteios e valida a escolha");

  // Assistente: sem a chave configurada, a tela informa e nada é chamado.
  await page.goto(`${BASE}/assistente?sobre=${simId}`);
  await page.waitForSelector("h1:has-text('Assistente')");
  const health = await (await mobile.request.get(`${BASE}/api/health`)).json();
  if (health.assistant) {
    await page.waitForSelector("text=Explique os números desta combinação.");
  } else {
    await page.waitForSelector("text=O assistente ainda não foi ativado.");
    const res = await mobile.request.post(`${BASE}/api/assistant`, { data: { messages: [{ role: "user", content: "Olá" }] } });
    assert.equal(res.status(), 503);
  }
  await shot(page, "09d-assistente");
  const manifest = await (await mobile.request.get(`${BASE}/manifest.webmanifest`)).json();
  assert.equal(manifest.display, "standalone");
  assert.equal((await mobile.request.get(BASE + manifest.icons[0].src)).status(), 200);
  step(`assistente ${health.assistant ? "ativo" : "desativado com aviso"}; aplicativo instalável`);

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

  // ── Meus jogos: registrar, conferir de uma vez, prazo de resgate ──
  const past = new Date(Date.now() - 10 * 86_400_000).toISOString().slice(0, 10);
  await page.goto(BASE + "/jogos");
  const form = page.locator("form[aria-label='Registrar jogo']");
  for (const n of ["01", "02", "03", "04", "05", "06"]) await form.locator(`button.pick >> text="${n}"`).click();
  assert.equal(await form.locator("button.pick:not(.pick-on):disabled").count(), 54, "com 6 marcados, o resto trava");
  await page.fill("#jogo-data", past);
  await page.fill("#jogo-concurso", "2950");
  await form.locator("button:has-text('Registrar jogo')").click();
  await page.waitForSelector("section[aria-label='Para conferir'] li");
  // Depois do primeiro registro o formulário se recolhe; abre de novo para o segundo.
  await page.waitForFunction(() => !document.querySelector("form[aria-label='Registrar jogo']").closest("details").open);
  await page.click("summary:has-text('Registrar jogo')");
  for (const n of ["11", "12", "13", "14", "15", "16"]) await form.locator(`button.pick >> text="${n}"`).click();
  await page.fill("#jogo-data", past);
  await form.locator("button:has-text('Registrar jogo')").click();
  await page.waitForFunction(() => document.querySelectorAll("section[aria-label='Para conferir'] li.panel").length === 2);
  await page.waitForSelector("text=Se houver prêmio, o resgate vai até");
  await shot(page, "15-jogos-conferir");
  await page.goto(BASE + "/");
  await page.waitForSelector("[data-alerta] >> text=2 jogos para conferir");
  await page.goto(BASE + "/jogos");
  const first = page.locator("section[aria-label='Para conferir'] li.panel").first();
  await first.locator("button:has-text('Conferir resultado')").click();
  for (const n of ["01", "02", "03", "04", "59", "60"]) await first.locator(`button.pick >> text="${n}"`).click();
  await first.locator("button:has-text('Conferir 2 jogos')").click();
  const claim = page.locator("section[aria-label='Prêmio a resgatar'] li.panel");
  await claim.waitFor();
  assert.match(await claim.innerText(), /4 acertos\./);
  assert.match(await claim.innerText(), /faltam 80 dias/);
  assert.equal(await claim.locator(".dezena-hit").count(), 4);
  await shot(page, "16-jogos-premio");
  await page.goto(BASE + "/");
  await page.waitForSelector("[data-alerta] >> text=1 prêmio a resgatar");
  await shot(page, "17-inicio-alerta", false);
  await page.goto(BASE + "/jogos");
  await page.click("button:has-text('Já resgatei')");
  await page.waitForFunction(() => document.querySelectorAll("li[data-status='resgatado']").length === 1 && document.querySelectorAll("li[data-status='sem-premio']").length === 1);
  await page.goto(BASE + "/");
  await page.waitForSelector("text=Iniciar simulação");
  assert.equal(await page.locator("[data-alerta]").count(), 0, "sem pendência, sem aviso");
  const cron = await page.request.get(BASE + "/api/cron/lembretes");
  assert.equal(cron.status(), 401, "a rota de lembretes exige o segredo");
  step("meus jogos: 2 registrados, conferidos de uma vez, 4 acertos com prazo de resgate, aviso no início");

  // ── Bolão: cotas, pagamento, divisão e link de consulta ──
  await page.goto(BASE + "/boloes");
  await page.fill("#bolao-nome", "Bolão da firma");
  await page.fill("#bolao-cota", "10,00");
  await page.click("button:has-text('Criar bolão')");
  await page.waitForURL("**/boloes/*-*");
  for (const [nome, cotas] of [["Carlos", "2"], ["Dora", "1"]]) {
    await page.fill("#membro-nome", nome);
    await page.fill("#membro-cotas", cotas);
    await page.click("button:has-text('Adicionar')");
    await page.waitForSelector(`section[aria-labelledby=participantes] li >> text=${nome}`);
  }
  await page.locator("section[aria-labelledby=participantes] li", { hasText: "Carlos" }).locator("input[type=checkbox]").click();
  await page.waitForSelector("text=2 de 3");
  await page.fill("#bolao-premio", "900,00");
  await page.click("button:has-text('Calcular divisão')");
  await page.waitForFunction(() => /R\$\s600,00/.test(document.body.innerText) && /R\$\s300,00/.test(document.body.innerText));
  // Jogos do grupo: 10 pessoas × R$ 30 = 50 jogos de Mega-Sena, nenhum repetido, registrados de uma vez.
  await page.fill("#plano-pessoas", "10");
  await page.fill("#plano-valor", "30,00");
  await page.click("button:has-text('Calcular jogos')");
  await page.waitForSelector("[data-plano]");
  assert.equal((await page.locator("[data-plano-jogos]").innerText()).trim(), "50");
  const planned = await page.$$eval("[data-plano-jogo] span:last-child", (els) => els.map((e) => e.textContent.trim()));
  assert.equal(planned.length, 50);
  assert.equal(new Set(planned).size, 50, "nenhum jogo repetido");
  assert.ok(planned.every((g) => g.split(" ").filter((n) => Number(n) > 31).length >= 2), "todo jogo passa das datas");
  assert.match(await page.locator("[data-plano]").innerText(), /50 em 50\.063\.860/);
  await shot(page, "18a-bolao-jogos");
  await page.click("button:has-text('Registrar os 50 jogos no bolão')");
  await page.waitForSelector("text=50 jogos registrados no bolão.");
  await page.click("button:has-text('Criar link de consulta')");
  const shareUrl = (await page.locator("[data-share-url]").innerText()).trim();
  // Mensagens prontas: chamar o grupo e cobrar quem falta, com o link de consulta.
  const chamar = decodeURIComponent(await page.locator("[data-chamar]").getAttribute("href"));
  assert.ok(chamar.startsWith("https://wa.me/?text=") && chamar.includes(shareUrl) && chamar.includes("Bolão da firma"));
  const cobrar = decodeURIComponent(await page.locator("[data-cobrar]").getAttribute("href"));
  assert.match(cobrar, /falta pagar\n• Dora: 1 cota \(R\$\s10,00\)/);
  assert.ok(!cobrar.includes("Carlos") && cobrar.includes(shareUrl));
  assert.match(shareUrl, /\/bolao\/[\w-]{20,}$/);
  await shot(page, "18-bolao");
  const guest = await browser.newContext({ ...devices["iPhone 13"], locale: "pt-BR" });
  const g = await guest.newPage();
  g.on("pageerror", (e) => errors.push(String(e)));
  await g.goto(shareUrl.startsWith("http") ? shareUrl : BASE + shareUrl);
  await g.waitForSelector("h1:has-text('Bolão da firma')");
  const sheet = await g.locator("main").innerText();
  assert.match(sheet, /Carlos[\s\S]*Pagou em/);
  assert.match(sheet, /Dora[\s\S]*Não pagou/);
  assert.match(sheet, /Carlos pagou 2 cota\(s\)\./);
  assert.equal(await g.locator("button").count(), 0, "a consulta não tem nenhum botão");
  await shot(g, "19-bolao-consulta");
  // Noite do Sorteio: a sala espera o resultado; no ensaio, as dezenas entram e os jogos do grupo acendem.
  const sala = decodeURIComponent(await page.locator("[data-noite-chamar]").getAttribute("href"));
  assert.ok(sala.includes(`${shareUrl}/noite`), "a mensagem leva o endereço da sala");
  await g.click("[data-noite-link]");
  await g.waitForSelector("[data-noite='espera']");
  assert.match(await g.locator("main").innerText(), /(O sorteio é em \d{2}\/\d{2}\/\d{4}|Aguardando o resultado)[\s\S]*50 jogos do grupo/);
  await g.goto(`${shareUrl.startsWith("http") ? shareUrl : BASE + shareUrl}/noite?ensaio=1&ritmo=1`);
  await g.waitForSelector("[data-noite-ensaio]");
  assert.equal(await g.locator("[data-noite-bola]").count(), 6);
  await shot(g, "19a-noite-pronta");
  await g.click("[data-noite-comecar]");
  await g.waitForSelector("[data-noite='fim'] [data-noite-fim]");
  const bolas = await g.$$eval("[data-noite-bola]", (els) => els.map((e) => e.textContent.trim()));
  assert.ok(bolas.every((b) => /^\d{2}$/.test(b)) && new Set(bolas).size === 6, "seis dezenas diferentes reveladas");
  const acertos = await g.$$eval("[data-noite-jogo]", (els) => els.map((e) => Number(e.dataset.acertos)));
  assert.equal(acertos.length, 50);
  assert.deepEqual(acertos, [...acertos].sort((a, b) => b - a), "os jogos ficam ordenados por acertos");
  const acesos = await g.$$eval("[data-noite-jogo]", (els) => els.map((e) => [Number(e.dataset.acertos), e.querySelectorAll(".dezena-hit").length]));
  assert.ok(acesos.every(([a, b]) => a === b), "cada jogo acende exatamente os acertos");
  await shot(g, "19b-noite-fim");
  await page.click("button:has-text('Desativar link')");
  await page.waitForSelector("button:has-text('Criar link de consulta')");
  assert.equal((await g.goto(shareUrl.startsWith("http") ? shareUrl : BASE + shareUrl)).status(), 404);
  await guest.close();
  // Próximo sorteio: bolão novo com o mesmo grupo, ninguém pago, sem jogos.
  const anterior = page.url();
  await page.click("button:has-text('Repetir com o mesmo grupo')");
  await page.waitForURL((u) => /\/boloes\/[\w-]+#calcular$/.test(u.href) && !anterior.startsWith(u.href.split("#")[0]));
  await page.waitForSelector("text=0 de 3");
  assert.equal(await page.locator("section[aria-labelledby=participantes] li").count(), 2);
  assert.equal(await page.locator("button:has-text('Repetir com o mesmo grupo')").count(), 0);
  // Protocolo do Ganhador: envelope lacrado, lista dos sete dias e passos marcados que ficam guardados.
  await page.goto(`${BASE}/protocolo`);
  await page.waitForSelector("[data-envelope='lacrado']");
  await shot(page, "19c-protocolo-lacrado");
  await page.click("button:has-text('Romper o lacre')");
  await page.waitForSelector("[data-envelope='aberto']");
  assert.match(await page.locator("[data-envelope]").innerText(), /0 de 16 passos feitos[\s\S]*90 dias/);
  await page.click("text=Identifique o bilhete");
  await page.waitForSelector("text=1 de 16 passos feitos");
  await page.reload();
  await page.waitForSelector("text=1 de 16 passos feitos");
  await shot(page, "19d-protocolo");
  await page.goto(`${BASE}/noite`);
  await page.waitForSelector("[data-noite-ativa]");
  step("bolão: 2 participantes, 2 de 3 cotas pagas, prêmio dividido, 50 jogos distintos calculados e registrados, consulta sem conta, mensagens de WhatsApp, link desativado, repetição com o mesmo grupo, Noite do Sorteio em ensaio e Protocolo do Ganhador");

  // ── Estatísticas: histórico real, gerador com filtros e conferência contra todos os concursos ──
  await page.goto(BASE + "/");
  await page.click("a[href='/estatisticas']");
  await page.waitForSelector("h1:has-text('Estatísticas da Mega-Sena')");
  assert.equal(await page.locator("[data-mapa] li").count(), 60, "as 60 dezenas no mapa");
  const sumCounts = async () => (await page.$$eval("[data-mapa] li span:last-child", (els) => els.map((e) => Number(e.textContent)))).reduce((a, b) => a + b, 0);
  assert.ok((await sumCounts()) >= 3093 * 6, "todas as dezenas de todos os concursos contadas");
  await page.click("button[role=radio]:has-text('Últimos 100')");
  assert.equal(await sumCounts(), 600);
  await page.click("button[role=radio]:has-text('Todos')");
  await shot(page, "19-estatisticas");
  await page.selectOption("#est-base", "mais-sorteadas");
  for (const label of ["Pares e ímpares equilibrados", "Ao menos duas acima de 31", "Sem dezenas vizinhas"]) await page.click(`label:has-text('${label}')`);
  await page.click("button:has-text('Gerar jogo')");
  await page.waitForSelector("[data-jogo] .dezena");
  const gerado = await page.$$eval("[data-jogo] .dezena", (els) => els.map((e) => Number(e.textContent)));
  assert.equal(new Set(gerado).size, 6);
  assert.equal(gerado.filter((n) => n % 2 === 0).length, 3, "três pares");
  assert.ok(gerado.filter((n) => n > 31).length >= 2 && gerado.every((n, i) => i === 0 || n - gerado[i - 1] > 1), "filtros respeitados");
  assert.match(await page.locator("[data-jogo]").innerText(), /1 em 50\.063\.860, a mesma de qualquer jogo/);
  await shot(page, "20-estatisticas-jogo");
  await page.click("text=Testar nos concursos reais");
  await page.waitForURL("**/e-se?m=mega-sena**");
  assert.equal(await page.locator(".pick-on").count(), 6, "abre com o jogo gerado");
  await page.click("button:has-text('Conferir nos concursos reais')");
  await page.waitForSelector("section[aria-label='Concursos reais'] >> text=Concursos por quantidade de acertos");
  const reais = await page.$$eval("section[aria-label='Concursos reais'] tbody [data-count]", (els) => els.map((e) => Number(e.textContent.replace(/\./g, ""))));
  assert.equal(reais.length, 7);
  assert.ok(reais.reduce((a, b) => a + b, 0) >= 3093, "todos os concursos contados");
  assert.equal(reais[6], 0, "o gerador só entrega combinação que nunca saiu");
  // A combinação da Mega da Virada de 2023 (concurso 2670) acerta as seis naquele concurso.
  await page.goto(BASE + "/e-se?n=21-24-33-41-48-56&reais=1");
  await page.click("button:has-text('Conferir nos concursos reais')");
  await page.waitForSelector("[data-concurso='2670'] >> text=6 acertos");
  assert.equal(await page.locator("[data-concurso='2670'] .dezena-hit").count(), 6);
  await page.waitForTimeout(1100);
  await shot(page, "21-e-se-reais");
  // Lotofácil e Quina: mesmas telas, com as regras de cada modalidade.
  await page.goto(BASE + "/estatisticas");
  await page.click("nav[aria-label='Modalidade'] >> text=Lotofácil");
  await page.waitForSelector("h1:has-text('Estatísticas da Lotofácil')");
  assert.equal(await page.locator("[data-mapa] li").count(), 25);
  assert.equal(await page.locator("label:has-text('Sem dezenas vizinhas')").count(), 0, "filtro impossível com 15 de 25 não aparece");
  await page.click("label:has-text('Pares e ímpares equilibrados')");
  await page.click("button:has-text('Gerar jogo')");
  await page.waitForSelector("[data-jogo] .dezena");
  const facil = await page.$$eval("[data-jogo] .dezena", (els) => els.map((e) => Number(e.textContent)));
  assert.equal(new Set(facil).size, 15);
  assert.ok([7, 8].includes(facil.filter((n) => n % 2 === 0).length), "pares e ímpares equilibrados");
  assert.match(await page.locator("[data-jogo]").innerText(), /acertar as 15: 1 em 3\.268\.760, a mesma de qualquer jogo/);
  await shot(page, "22-estatisticas-lotofacil");
  await page.click("text=Testar nos concursos reais");
  await page.waitForURL("**/e-se?m=lotofacil**");
  assert.equal(await page.locator(".pick-on").count(), 15);
  await page.click("button:has-text('Conferir nos concursos reais')");
  await page.waitForSelector("section[aria-label='Concursos reais'] >> text=Concursos por quantidade de acertos");
  const facilReais = await page.$$eval("section[aria-label='Concursos reais'] tbody [data-count]", (els) => els.map((e) => Number(e.textContent.replace(/\./g, ""))));
  assert.equal(facilReais.length, 11, "de 5 a 15 acertos");
  assert.ok(facilReais.reduce((a, b) => a + b, 0) >= 3840);
  await page.waitForTimeout(1100);
  await shot(page, "23-e-se-lotofacil");
  await page.goto(BASE + "/estatisticas?m=quina");
  await page.waitForSelector("h1:has-text('Estatísticas da Quina')");
  assert.equal(await page.locator("[data-mapa] li").count(), 80);
  await page.click("button:has-text('Gerar jogo')");
  await page.waitForSelector("[data-jogo] .dezena");
  assert.equal(await page.locator("[data-jogo] .dezena").count(), 5);
  assert.match(await page.locator("[data-jogo]").innerText(), /acertar as 5: 1 em 24\.040\.016/);
  await shot(page, "24-estatisticas-quina");
  await page.click("text=Fiz este jogo");
  await page.waitForURL("**/jogos?m=quina**");
  assert.equal(await page.locator("form[aria-label='Registrar jogo'] .pick-on").count(), 5, "o jogo gerado chega pronto para registrar");

  // Quem administra registra o concurso seguinte; a busca automática fica desligada no ambiente de teste.
  await page.goto(BASE + "/painel/sorteios");
  const proximo = Number((await page.locator("form[aria-label='Registrar concurso'] h2 .num").textContent()).trim());
  await page.click("button:has-text('Buscar agora')");
  await page.waitForSelector("[role=alert] >> text=Busca de resultados desligada");
  const desligada = errors.findIndex((e) => e.includes("503"));
  assert.ok(desligada >= 0);
  errors.splice(desligada, 1);
  for (const n of ["07", "14", "21", "28", "35", "42"]) await page.click(`form[aria-label='Registrar concurso'] .pick:text-is('${n}')`);
  await page.click(`button:has-text('Registrar concurso ${proximo}')`);
  await page.waitForSelector("[role=status] >> text=1 concurso registrado");
  await page.goto(BASE + "/estatisticas");
  await page.waitForSelector(`section[aria-label='Último concurso'] >> text=${proximo.toLocaleString("pt-BR")}`);
  assert.deepEqual(await page.$$eval("section[aria-label='Último concurso'] .dezena", (els) => els.map((e) => Number(e.textContent))), [7, 14, 21, 28, 35, 42]);
  assert.equal((await (await page.request.get(BASE + "/api/health")).json()).draws.lastContest, proximo);
  step(`estatísticas: 60 dezenas em ${proximo - 1} concursos, jogo com filtros, conferência nos concursos reais e concurso ${proximo} registrado à mão`);

  await page.goto(BASE + "/conta");
  await page.click("main a[href='/sobre']");
  await page.waitForSelector("text=não prevê sorteios reais");
  await page.goto(BASE + "/conta");
  await page.click("text=Sair da conta");
  await page.waitForURL("**/entrar");
  await page.goto(BASE + "/historico");
  await page.waitForURL("**/entrar");
  step("sessão encerrada; rotas protegidas");

  // Esqueci a senha: link por e-mail, uso único, sessões antigas encerradas.
  let senha = "senha-de-teste-123";
  if (OUTBOX && health.email) {
    await page.goto(BASE + "/entrar");
    await page.click("text=Já tenho conta");
    await page.click("text=Esqueci a senha");
    await page.waitForURL("**/esqueci-a-senha");
    await page.fill("#email", "ninguem@oraculo.test");
    await page.click("button:has-text('Enviar link')");
    await page.waitForSelector("text=Pedido recebido");
    assert.equal(fs.readdirSync(OUTBOX).length, 0, "e-mail sem conta: mesma resposta, nenhum envio");
    await page.goto(BASE + "/esqueci-a-senha");
    await page.fill("#email", email);
    await page.click("button:has-text('Enviar link')");
    await page.waitForSelector("text=Pedido recebido");
    await shot(page, "18-esqueci");
    const files = fs.readdirSync(OUTBOX);
    assert.equal(files.length, 1, "um e-mail enviado");
    const mail = JSON.parse(fs.readFileSync(`${OUTBOX}/${files[0]}`, "utf8"));
    assert.equal(mail.to, email);
    const link = mail.text.match(/https?:\/\/\S+\/redefinir-senha\?token=\S+/)[0];
    assert.ok(mail.html.includes("Criar nova senha"));
    if (SHOTS) {
      const view = await mobile.newPage();
      await view.setContent(mail.html);
      await view.screenshot({ path: `${SHOTS}/19-email.png` });
      await view.close();
    }
    await page.goto(BASE + new URL(link).pathname + new URL(link).search);
    await page.waitForSelector("h1:has-text('Nova senha')");
    await page.fill("#password", "nova-senha-456");
    await page.fill("#confirm", "outra-coisa-789");
    await page.click("button:has-text('Salvar nova senha')");
    await page.waitForSelector("text=As duas senhas precisam ser iguais.");
    await page.fill("#confirm", "nova-senha-456");
    await page.click("button:has-text('Salvar nova senha')");
    await page.waitForURL(BASE + "/");
    await page.waitForSelector("text=Iniciar simulação");
    senha = "nova-senha-456";
    // O link só vale uma vez.
    await page.goto(BASE + new URL(link).pathname + new URL(link).search);
    await page.waitForSelector("text=Este link expirou ou já foi usado.");
    await page.goto(BASE + "/conta");
    await page.click("text=Sair da conta");
    await page.waitForURL("**/entrar");
    step("esqueci a senha: e-mail com link de uso único; senha trocada; link reutilizado é recusado");
  } else {
    console.log("· redefinição de senha não testada (defina OUTBOX_DIR e ORACULO_EMAIL_OUTBOX)");
  }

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
  await d.fill("#password", senha);
  await d.click("button:has-text('Entrar')");
  await d.waitForURL(BASE + "/");
  await d.click("[role=dialog] >> text=Pular");
  await d.waitForSelector("text=Iniciar simulação");
  await shot(d, "13-desktop-inicio");
  await d.click("nav >> text=Histórico");
  await d.waitForURL("**/historico");
  await d.waitForSelector("main ul > li");
  assert.equal(await d.locator("main ul > li").count(), 3);
  // A senha antiga deixou de valer depois da redefinição.
  if (senha !== "senha-de-teste-123") {
    const old = await browser.newContext();
    const r = await old.request.post(`${BASE}/api/auth/login`, { data: { email, password: "senha-de-teste-123" } });
    assert.equal(r.status(), 400);
    await old.close();
  }
  await shot(d, "14-desktop-historico");
  step("desktop: login, início e histórico com 3 registros");

  assert.deepEqual(errors, [], "sem erros no console do navegador");
  console.log("\nTodos os fluxos passaram.");
} finally {
  await browser.close();
}
