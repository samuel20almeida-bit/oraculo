import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined), set: (k: string, v: string) => void jar.set(k, v), delete: (k: string) => void jar.delete(k) }) }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`); } }));

import { NextRequest } from "next/server";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import { POST as webhookRoute } from "@/app/api/stripe/webhook/route";
import { requireUser } from "@/server/auth";
import { assistantAllowed } from "@/server/assistant";
import { extraCheckoutUrl, extraOnSale, extrasForRef, protocoloBumpOnSale, userReference, VIRADA_DATE } from "@/server/billing";
import { salaAllowed } from "@/server/noite";
import { acceptedLinks, assistantCheckoutUrl, assistantOnSale, billingEnabled, checkoutUrl, claimPurchase, findPurchase, handleStripeEvent, newRef, purchaseForSignup, REF_COOKIE, verifyStripeSignature } from "@/server/billing";
import { createPgliteDb, migrate, type Db } from "@/server/db";

const LINK = "plink_teste";
const SECRET = "whsec_teste";
const sign = (payload: string, t = Math.floor(Date.now() / 1000), secret = SECRET) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}`;

let n = 0;
const session = (over: Record<string, unknown> = {}) => ({
  id: `cs_live_${String(++n).padStart(12, "0")}`, object: "checkout.session", mode: "payment", payment_link: LINK, payment_status: "paid",
  amount_total: 4700, currency: "brl", payment_intent: `pi_${n}`, client_reference_id: null, customer_details: { email: "Compradora@Teste.dev" }, ...over,
});
const event = (type: string, object: Record<string, unknown>) => ({ id: `evt_${++n}`, type, data: { object } });

let db: Db;
const post = (url: string, body: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost${url}`, { method: "POST", body, headers: { "content-type": "application/json", ...headers } });
// Cada cadastro vem de um endereço diferente, para não esbarrar no limite por minuto.
const signup = (body: Record<string, unknown>) =>
  registerRoute(post("/api/auth/register", JSON.stringify({ name: "Ada Laplace", password: "senha-de-teste-1", ...body }), { "x-forwarded-for": `10.0.0.${++n}` }));

beforeAll(async () => {
  db = await createPgliteDb();
  await migrate(db);
  (globalThis as unknown as { __oraculoDb: Promise<Db> }).__oraculoDb = Promise.resolve(db);
});
afterAll(() => { for (const k of ["STRIPE_PAYMENT_LINK_URL", "STRIPE_PAYMENT_LINK_ID", "STRIPE_WEBHOOK_SECRET", "STRIPE_BUMP_LINK_URL", "STRIPE_BUMP_LINK_ID", "STRIPE_ASSISTANT_LINK_URL", "STRIPE_ASSISTANT_LINK_ID", "ANTHROPIC_API_KEY", "STRIPE_EXTRA_LINKS"]) delete process.env[k]; });

describe("assinatura do webhook", () => {
  it("aceita só o corpo exato, com o segredo certo e dentro de 5 minutos", () => {
    const body = JSON.stringify({ id: "evt_1" });
    expect(verifyStripeSignature(body, sign(body), SECRET)).toBe(true);
    expect(verifyStripeSignature(body + " ", sign(body), SECRET)).toBe(false);
    expect(verifyStripeSignature(body, sign(body, undefined, "whsec_outro"), SECRET)).toBe(false);
    expect(verifyStripeSignature(body, sign(body, Math.floor(Date.now() / 1000) - 301), SECRET)).toBe(false);
    expect(verifyStripeSignature(body, null, SECRET)).toBe(false);
    expect(verifyStripeSignature(body, "t=abc,v1=00", SECRET)).toBe(false);
    expect(verifyStripeSignature(body, `v1=${"0".repeat(64)}`, SECRET)).toBe(false);
  });
});

describe("venda desligada", () => {
  it("sem as variáveis, o cadastro é livre e não há página de pagamento", async () => {
    expect(billingEnabled()).toBe(false);
    expect(checkoutUrl(newRef())).toBeNull();
    expect((await signup({ email: "livre@teste.dev" })).status).toBe(200);
    expect((await webhookRoute(post("/api/stripe/webhook", "{}"))).status).toBe(503);
  });
});

describe("venda ligada", () => {
  beforeAll(() => {
    process.env.STRIPE_PAYMENT_LINK_URL = "https://buy.stripe.com/teste";
    process.env.STRIPE_PAYMENT_LINK_ID = LINK;
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
  });

  it("o endereço de pagamento leva a referência da compra", () => {
    const ref = newRef();
    expect(checkoutUrl(ref)).toBe(`https://buy.stripe.com/teste?client_reference_id=${ref}&locale=pt-BR`);
  });

  it("o webhook recusa assinatura errada e trata o evento assinado uma única vez", async () => {
    const body = JSON.stringify(event("checkout.session.completed", session({ customer_details: { email: "rota@teste.dev" } })));
    expect((await webhookRoute(post("/api/stripe/webhook", body, { "stripe-signature": sign(body, undefined, "whsec_falso") }))).status).toBe(400);
    expect((await webhookRoute(post("/api/stripe/webhook", body))).status).toBe(400);
    const ok = await webhookRoute(post("/api/stripe/webhook", body, { "stripe-signature": sign(body) }));
    expect(await ok.json()).toEqual({ received: true, outcome: "pago" });
    const again = await webhookRoute(post("/api/stripe/webhook", body, { "stripe-signature": sign(body) }));
    expect((await again.json()).outcome).toBe("repetido");
    expect((await db.query(`select 1 from purchases where email = 'rota@teste.dev'`)).rows).toHaveLength(1);
  });

  it("ignora vendas de outros produtos da mesma conta Stripe", async () => {
    expect(await handleStripeEvent(db, event("checkout.session.completed", session({ payment_link: "plink_outro" })), LINK)).toBe("ignorado");
    expect(await handleStripeEvent(db, event("checkout.session.completed", session({ payment_link: null })), LINK)).toBe("ignorado");
    expect(await handleStripeEvent(db, event("checkout.session.completed", session({ mode: "subscription" })), LINK)).toBe("ignorado");
    expect(await handleStripeEvent(db, event("checkout.session.completed", session({ currency: "usd" })), LINK)).toBe("ignorado");
    expect(await handleStripeEvent(db, event("invoice.paid", { id: "in_1" }), LINK)).toBe("ignorado");
    expect((await db.query(`select 1 from purchases where email = 'compradora@teste.dev'`)).rows).toHaveLength(0);
  });

  it("sem compra paga não há cadastro; com ela, a conta nasce ativa e a compra não serve duas vezes", async () => {
    jar.clear();
    const refused = await signup({ email: "sem-compra@teste.dev" });
    expect(refused.status).toBe(402);
    expect((await db.query(`select 1 from users where email = 'sem-compra@teste.dev'`)).rows).toHaveLength(0);

    const ref = newRef();
    const s = session({ client_reference_id: ref, customer_details: { email: "outro@pagamento.dev" } });
    expect(await handleStripeEvent(db, event("checkout.session.completed", s), LINK)).toBe("pago");
    // Mesmo navegador (referência no cookie), e-mail diferente do informado no pagamento.
    jar.set(REF_COOKIE, ref);
    expect((await findPurchase(db, { ref }))?.status).toBe("pago");
    const created = await signup({ email: "ada@teste.dev" });
    expect(created.status).toBe(200);
    const user = (await db.query<{ id: string; access_status: string }>(`select id, access_status from users where email = 'ada@teste.dev'`)).rows[0];
    expect(user.access_status).toBe("ativo");
    expect((await findPurchase(db, { sessionId: s.id as string }))?.user_id).toBe(user.id);
    // A mesma compra não libera uma segunda conta, nem pela sessão, nem pela referência.
    jar.clear();
    expect((await signup({ email: "carona@teste.dev", sessionId: s.id })).status).toBe(402);
    expect(await claimPurchase(db, (await findPurchase(db, { ref }))!.id, user.id)).toBe(false);
  });

  it("outro aparelho: vale o retorno da Stripe ou o e-mail do pagamento", async () => {
    jar.clear();
    const s1 = session({ customer_details: { email: "x@pagamento.dev" } });
    await handleStripeEvent(db, event("checkout.session.completed", s1), LINK);
    expect((await signup({ email: "pelo-retorno@teste.dev", sessionId: s1.id })).status).toBe(200);
    await handleStripeEvent(db, event("checkout.session.completed", session({ customer_details: { email: "Bia@Teste.dev" } })), LINK);
    expect(await purchaseForSignup(db, { email: "bia@teste.dev" })).not.toBeNull();
    expect((await signup({ email: "bia@teste.dev" })).status).toBe(200);
    expect(await purchaseForSignup(db, { email: "bia@teste.dev" })).toBeNull();
    expect(await findPurchase(db, { sessionId: "cs_'; drop table purchases; --" })).toBeNull();
  });

  it("boleto: fica pendente até compensar", async () => {
    jar.clear();
    const s = session({ payment_status: "unpaid", payment_intent: "pi_boleto", customer_details: { email: "boleto@teste.dev" } });
    expect(await handleStripeEvent(db, event("checkout.session.completed", s), LINK)).toBe("pendente");
    expect((await findPurchase(db, { sessionId: s.id as string }))?.status).toBe("pendente");
    expect((await signup({ email: "boleto@teste.dev", sessionId: s.id })).status).toBe(402);
    expect(await handleStripeEvent(db, event("checkout.session.async_payment_succeeded", { ...s, payment_status: "paid" }), LINK)).toBe("pago");
    expect((await signup({ email: "boleto@teste.dev" })).status).toBe(200);
  });

  it("cupom de 100%: sem cobrança, a compra vale", async () => {
    const s = session({ payment_status: "no_payment_required", amount_total: 0, payment_intent: null, customer_details: { email: "cupom@teste.dev" } });
    expect(await handleStripeEvent(db, event("checkout.session.completed", s), LINK)).toBe("pago");
    expect(await purchaseForSignup(db, { email: "cupom@teste.dev" })).not.toBeNull();
  });

  it("reembolso total ou contestação encerra o acesso e as sessões; reembolso parcial não", async () => {
    jar.clear();
    const s = session({ payment_intent: "pi_reembolso", customer_details: { email: "volta@teste.dev" } });
    await handleStripeEvent(db, event("checkout.session.completed", s), LINK);
    expect((await signup({ email: "volta@teste.dev" })).status).toBe(200);
    expect((await requireUser()).email).toBe("volta@teste.dev");
    expect(await handleStripeEvent(db, event("charge.refunded", { id: "ch_1", payment_intent: "pi_reembolso", refunded: false }), LINK)).toBe("ignorado");
    expect((await requireUser()).access_status).toBe("ativo");
    expect(await handleStripeEvent(db, event("charge.refunded", { id: "ch_1", payment_intent: "pi_reembolso", refunded: true }), LINK)).toBe("reembolsado");
    await expect(requireUser()).rejects.toThrow("redirect:/entrar");
    expect((await db.query<{ access_status: string }>(`select access_status from users where email = 'volta@teste.dev'`)).rows[0].access_status).toBe("expirado");
    expect((await findPurchase(db, { sessionId: s.id as string }))?.status).toBe("reembolsado");
    // Um aviso atrasado de "pago" não reabre a compra reembolsada.
    await handleStripeEvent(db, event("checkout.session.async_payment_succeeded", s), LINK);
    expect((await findPurchase(db, { sessionId: s.id as string }))?.status).toBe("reembolsado");
    expect(await handleStripeEvent(db, event("charge.dispute.created", { id: "dp_1", payment_intent: "pi_de_outro_produto" }), LINK)).toBe("ignorado");
  });

  it("Assistente: só é oferecido com a chave da API; marcado na compra libera junto; avulso libera a conta; reembolso avulso tira só ele", async () => {
    jar.clear();
    Object.assign(process.env, { STRIPE_BUMP_LINK_URL: "https://buy.stripe.com/bump", STRIPE_BUMP_LINK_ID: "plink_bump", STRIPE_ASSISTANT_LINK_URL: "https://buy.stripe.com/assistente", STRIPE_ASSISTANT_LINK_ID: "plink_assistente" });
    expect(assistantOnSale()).toBe(false);
    expect(checkoutUrl(newRef())).toContain("buy.stripe.com/teste");
    process.env.ANTHROPIC_API_KEY = "chave-de-teste";
    expect(assistantOnSale()).toBe(true);
    expect(checkoutUrl(newRef())).toContain("buy.stripe.com/bump");
    const links = acceptedLinks()!;
    expect(links).toEqual({ access: [LINK, "plink_bump"], assistant: "plink_assistente", protocoloBump: null, extras: {} });

    // Sem o item opcional: conta sem Assistente.
    await handleStripeEvent(db, event("checkout.session.completed", session({ payment_link: "plink_bump", amount_subtotal: 4700, customer_details: { email: "sem@teste.dev" } })), links);
    expect((await signup({ email: "sem@teste.dev" })).status).toBe(200);
    const sem = await requireUser();
    expect([sem.assistant, await assistantAllowed(db, sem)]).toEqual([false, false]);

    // Compra avulsa de dentro da conta: a referência leva o id.
    expect(assistantCheckoutUrl(sem.id)).toBe(`https://buy.stripe.com/assistente?client_reference_id=u-${sem.id}&locale=pt-BR`);
    const avulso = session({ payment_link: "plink_assistente", amount_total: 1990, amount_subtotal: 1990, payment_intent: "pi_avulso", client_reference_id: `u-${sem.id}`, customer_details: { email: "outro@teste.dev" } });
    expect(await handleStripeEvent(db, event("checkout.session.completed", avulso), links)).toBe("pago");
    expect(await assistantAllowed(db, await requireUser())).toBe(true);
    // A compra avulsa não serve de entrada para abrir outra conta.
    expect(await purchaseForSignup(db, { email: "outro@teste.dev" })).toBeNull();
    expect(await handleStripeEvent(db, event("charge.refunded", { id: "ch_a", payment_intent: "pi_avulso", refunded: true }), links)).toBe("reembolsado");
    const depois = await requireUser();
    expect([depois.assistant, depois.access_status]).toEqual([false, "ativo"]);

    // Com o item opcional (mesmo com cupom de 100%, o subtotal mostra os dois itens): conta já nasce com o Assistente.
    jar.clear();
    await handleStripeEvent(db, event("checkout.session.completed", session({ payment_link: "plink_bump", amount_total: 0, amount_subtotal: 6690, payment_status: "no_payment_required", payment_intent: null, customer_details: { email: "com@teste.dev" } })), links);
    expect((await signup({ email: "com@teste.dev" })).status).toBe(200);
    expect((await requireUser()).assistant).toBe(true);
  });

  it("Extras: Protocolo marcado na compra, sala comprada antes do cadastro, passe da Virada de dentro da conta e reembolso de cada um", async () => {
    jar.clear();
    expect([protocoloBumpOnSale(), extraOnSale("sala", "2026-12-05")]).toEqual([false, false]);
    process.env.STRIPE_EXTRA_LINKS = JSON.stringify({
      protocoloBump: { url: "https://buy.stripe.com/pbump", id: "plink_pbump" }, protocolo: { url: "https://buy.stripe.com/protocolo", id: "plink_protocolo" },
      sala: { url: "https://buy.stripe.com/sala", id: "plink_sala" }, virada: { url: "https://buy.stripe.com/virada", id: "plink_virada" },
    });
    const links = acceptedLinks()!;
    expect(links.access).toContain("plink_pbump");
    expect(links.extras).toEqual({ plink_protocolo: "protocolo", plink_sala: "sala", plink_virada: "virada" });
    // O Protocolo tem a vez na página de pagamento; o passe da Virada sai de venda depois do sorteio.
    const ref = newRef();
    expect(checkoutUrl(ref)).toContain("buy.stripe.com/pbump");
    expect([extraOnSale("virada", VIRADA_DATE), extraOnSale("virada", "2027-01-01"), extraOnSale("sala", "2027-01-01")]).toEqual([true, false, true]);

    // Acesso com o Protocolo marcado; na oferta seguinte, a sala, com a mesma referência do navegador.
    jar.set(REF_COOKIE, ref);
    await handleStripeEvent(db, event("checkout.session.completed", session({ payment_link: "plink_pbump", amount_total: 5690, amount_subtotal: 5690, client_reference_id: ref, customer_details: { email: "kit@teste.dev" } })), links);
    expect(extraCheckoutUrl("sala", ref)).toBe(`https://buy.stripe.com/sala?client_reference_id=${ref}&locale=pt-BR`);
    expect(await handleStripeEvent(db, event("checkout.session.completed", session({ payment_link: "plink_sala", amount_total: 3700, payment_intent: "pi_sala", client_reference_id: ref, customer_details: { email: "cartao-de-outro@teste.dev" } })), links)).toBe("pago");
    expect(await extrasForRef(db, ref)).toEqual(["sala"]);
    // A sala sozinha não abre conta.
    expect(await purchaseForSignup(db, { email: "cartao-de-outro@teste.dev" })).toBeNull();
    expect((await signup({ email: "kit@teste.dev" })).status).toBe(200);
    const kit = await requireUser();
    expect([kit.protocolo, kit.sala, kit.assistant]).toEqual([true, "todas", false]);
    expect(await salaAllowed(db, kit, { modalityId: "quina", drawDate: "2027-02-01" })).toBe(true);
    // Reembolso só da sala: o resto continua.
    expect(await handleStripeEvent(db, event("charge.refunded", { id: "ch_sala", payment_intent: "pi_sala", refunded: true }), links)).toBe("reembolsado");
    const semSala = await requireUser();
    expect([semSala.protocolo, semSala.sala, semSala.access_status]).toEqual([true, "nenhuma", "ativo"]);
    expect(await salaAllowed(db, semSala, { modalityId: "mega-sena", drawDate: VIRADA_DATE })).toBe(false);

    // Passe da Virada comprado de dentro da conta: vale só para a Mega-Sena de 31/12.
    await handleStripeEvent(db, event("checkout.session.completed", session({ payment_link: "plink_virada", amount_total: 1490, payment_intent: "pi_virada", client_reference_id: userReference(kit.id), customer_details: { email: "x@teste.dev" } })), links);
    const virada = await requireUser();
    expect(virada.sala).toBe("virada");
    expect([await salaAllowed(db, virada, { modalityId: "mega-sena", drawDate: VIRADA_DATE }), await salaAllowed(db, virada, { modalityId: "mega-sena", drawDate: "2027-01-02" }), await salaAllowed(db, virada, { modalityId: "quina", drawDate: VIRADA_DATE })]).toEqual([true, false, false]);

    // Sem o item opcional, a conta nasce sem o Protocolo; o avulso libera depois, e a sala paga depois do cadastro chega pela referência.
    jar.clear();
    const ref2 = newRef();
    jar.set(REF_COOKIE, ref2);
    await handleStripeEvent(db, event("checkout.session.completed", session({ payment_link: "plink_pbump", amount_subtotal: 4700, client_reference_id: ref2, customer_details: { email: "simples@teste.dev" } })), links);
    expect((await signup({ email: "simples@teste.dev" })).status).toBe(200);
    const simples = await requireUser();
    expect([simples.protocolo, simples.sala]).toEqual([false, "nenhuma"]);
    await handleStripeEvent(db, event("checkout.session.completed", session({ payment_link: "plink_protocolo", amount_total: 990, client_reference_id: userReference(simples.id) })), links);
    await handleStripeEvent(db, event("checkout.session.completed", session({ payment_link: "plink_sala", amount_total: 3700, client_reference_id: ref2, customer_details: { email: "z@teste.dev" } })), links);
    const depois = await requireUser();
    expect([depois.protocolo, depois.sala]).toEqual([true, "todas"]);
  });
});
