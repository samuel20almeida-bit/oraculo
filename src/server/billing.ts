import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Db } from "./db";

/**
 * Venda do acesso pela Stripe, sem chave secreta no servidor:
 *  · a pessoa paga na página da própria Stripe (link de pagamento);
 *  · a Stripe avisa este site por webhook assinado;
 *  · o cadastro só é liberado para quem tem uma compra paga e ainda sem conta.
 * Sem as três variáveis abaixo a venda fica desligada e o site segue como antes.
 */
export const PRICE_CENTS = 4700;
/** Assistente: item opcional na compra do acesso, ou compra avulsa de dentro da conta. */
export const ASSISTANT_PRICE_CENTS = 1990;
export const REF_COOKIE = "oraculo_compra";

interface Config { linkUrl: string; linkId: string; webhookSecret: string }

export function billingConfig(): Config | null {
  const linkUrl = process.env.STRIPE_PAYMENT_LINK_URL, linkId = process.env.STRIPE_PAYMENT_LINK_ID, webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  return linkUrl && linkId && webhookSecret ? { linkUrl, linkId, webhookSecret } : null;
}
export const billingEnabled = () => billingConfig() !== null;

interface AssistantSale { bumpUrl: string; bumpId: string; addonUrl: string; addonId: string }

/**
 * Links da venda do Assistente: o do acesso com o Assistente como item opcional
 * (`STRIPE_BUMP_LINK_*`) e o do Assistente sozinho (`STRIPE_ASSISTANT_LINK_*`).
 * Reconhecidos pelo webhook sempre que configurados.
 */
export function assistantLinks(): AssistantSale | null {
  const e = process.env;
  const bumpUrl = e.STRIPE_BUMP_LINK_URL, bumpId = e.STRIPE_BUMP_LINK_ID, addonUrl = e.STRIPE_ASSISTANT_LINK_URL, addonId = e.STRIPE_ASSISTANT_LINK_ID;
  return billingEnabled() && bumpUrl && bumpId && addonUrl && addonId ? { bumpUrl, bumpId, addonUrl, addonId } : null;
}
/** O Assistente só é oferecido quando também está funcionando (chave da API presente): ninguém paga por algo desligado. */
export const assistantOnSale = () => Boolean(process.env.ANTHROPIC_API_KEY) && assistantLinks() !== null;

/**
 * Extras vendidos à parte, cada um com o seu link de pagamento:
 *  · Protocolo do Ganhador: item opcional na compra do acesso (`protocoloBump`) ou avulso (`protocolo`);
 *  · Noite do Sorteio: todos os sorteios (`sala`) ou só a Mega da Virada (`virada`).
 * Vêm de `STRIPE_EXTRA_LINKS`, um JSON `{ "sala": { "url": "…", "id": "plink_…" }, … }`.
 */
export const EXTRA_KINDS = ["protocolo", "sala", "virada"] as const;
export type ExtraKind = (typeof EXTRA_KINDS)[number];
export const EXTRA_PRICE_CENTS: Record<ExtraKind, number> = { protocolo: 990, sala: 3700, virada: 1490 };
/** A Mega da Virada é sorteada sempre em 31 de dezembro. */
export const VIRADA_DATE = "2026-12-31";

interface LinkRef { url: string; id: string }
type ExtraLinks = Partial<Record<ExtraKind | "protocoloBump", LinkRef>>;

export function extraLinks(): ExtraLinks {
  if (!billingEnabled()) return {};
  let raw: unknown;
  try { raw = JSON.parse(process.env.STRIPE_EXTRA_LINKS || "{}"); } catch { return {}; }
  const out: ExtraLinks = {};
  for (const k of [...EXTRA_KINDS, "protocoloBump"] as const) {
    const v = (raw as Record<string, { url?: unknown; id?: unknown } | undefined> | null)?.[k];
    if (v && typeof v.url === "string" && /^https:\/\//.test(v.url) && typeof v.id === "string" && v.id) out[k] = { url: v.url, id: v.id };
  }
  return out;
}

/** O extra está à venda agora? O passe da Virada deixa de ser vendido depois do sorteio. */
export function extraOnSale(kind: ExtraKind, today: string): boolean {
  return Boolean(extraLinks()[kind]) && (kind !== "virada" || today <= VIRADA_DATE);
}
export const protocoloBumpOnSale = () => Boolean(extraLinks().protocoloBump);

/** Página de pagamento de um extra. A referência é a conta (`u-…`) ou, antes do cadastro, a da compra do acesso. */
export function extraCheckoutUrl(kind: ExtraKind, reference: string): string | null {
  const link = extraLinks()[kind];
  if (!link) return null;
  const url = new URL(link.url);
  url.searchParams.set("client_reference_id", reference);
  url.searchParams.set("locale", "pt-BR");
  return url.toString();
}
export const userReference = (userId: string) => `u-${userId}`;

/** Links cujas sessões o webhook aceita. */
export interface Links { access: string[]; assistant: string | null; protocoloBump?: string | null; extras?: Record<string, ExtraKind> }
export function acceptedLinks(): Links | null {
  const cfg = billingConfig();
  if (!cfg) return null;
  const a = assistantLinks(), x = extraLinks();
  const access = [cfg.linkId, ...(a ? [a.bumpId] : []), ...(x.protocoloBump ? [x.protocoloBump.id] : [])];
  const extras: Record<string, ExtraKind> = {};
  for (const k of EXTRA_KINDS) if (x[k]) extras[x[k].id] = k;
  return { access, assistant: a?.addonId ?? null, protocoloBump: x.protocoloBump?.id ?? null, extras };
}

/** Página de pagamento do Assistente para quem já tem conta; a referência leva o id da conta. */
export function assistantCheckoutUrl(userId: string): string | null {
  const a = assistantOnSale() ? assistantLinks() : null;
  if (!a) return null;
  const url = new URL(a.addonUrl);
  url.searchParams.set("client_reference_id", `u-${userId}`);
  url.searchParams.set("locale", "pt-BR");
  return url.toString();
}

export const newRef = () => randomBytes(24).toString("hex");
const hashRef = (ref: string) => createHash("sha256").update(ref).digest("hex");
const validRef = (ref: string | undefined | null): ref is string => typeof ref === "string" && /^[a-f0-9]{48}$/.test(ref);

/** Endereço da página de pagamento, levando a referência desta compra. */
export function checkoutUrl(ref: string): string | null {
  const cfg = billingConfig();
  if (!cfg) return null;
  // Um item opcional por vez na página de pagamento: o Protocolo tem a vez; o Assistente fica para dentro da conta.
  const url = new URL(extraLinks().protocoloBump?.url ?? (assistantOnSale() ? assistantLinks()!.bumpUrl : cfg.linkUrl));
  url.searchParams.set("client_reference_id", ref);
  url.searchParams.set("locale", "pt-BR");
  return url.toString();
}

/** Confere o cabeçalho `Stripe-Signature` (HMAC-SHA256 de "t.corpo"), com tolerância de 5 minutos. */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, now = Date.now()): boolean {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !/^\d+$/.test(t) || !sigs.length) return false;
  if (Math.abs(now / 1000 - Number(t)) > 300) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex"));
  return sigs.some((s) => {
    const given = Buffer.from(s ?? "");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

interface StripeEvent { id: string; type: string; livemode?: boolean; data: { object: Record<string, unknown> } }

export type EventOutcome = "repetido" | "ignorado" | "pago" | "pendente" | "reembolsado";

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/**
 * Trata um aviso já autenticado. A conta Stripe pode ter outros produtos:
 * só entram sessões criadas pelo link de pagamento do ORÁCULO.
 */
export async function handleStripeEvent(db: Db, event: StripeEvent, link: string | Links, now = new Date()): Promise<EventOutcome> {
  const links: Links = typeof link === "string" ? { access: [link], assistant: null } : link;
  if (!str(event.id) || !str(event.type)) return "ignorado";
  const first = (await db.query(`insert into stripe_events (id, type) values ($1, $2) on conflict do nothing returning id`, [event.id, event.type])).rows.length;
  if (!first) return "repetido";
  const o = event.data?.object ?? {};

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const link = str(o.payment_link) ?? "";
    const addon: "assistente" | ExtraKind | null = links.assistant !== null && link === links.assistant ? "assistente" : links.extras?.[link] ?? null;
    if ((!addon && !links.access.includes(link)) || o.mode !== "payment") return "ignorado";
    const sessionId = str(o.id);
    const amount = Number(o.amount_total), currency = str(o.currency);
    if (!sessionId || !Number.isInteger(amount) || amount < 0 || currency !== "brl") return "ignorado";
    const paid = o.payment_status === "paid" || o.payment_status === "no_payment_required";
    const ref = str(o.client_reference_id);
    const details = (o.customer_details ?? {}) as { email?: unknown };
    const email = (str(details.email) ?? str(o.customer_email))?.trim().toLowerCase() ?? null;

    // Extra comprado à parte. A referência traz a conta (compra de dentro do aplicativo) ou a compra do
    // acesso (oferta antes do cadastro); sem nenhuma das duas, vale o e-mail.
    if (addon) {
      const uid = /^u-([0-9a-f-]{36})$/i.exec(ref ?? "")?.[1] ?? null;
      const refHash = validRef(ref) ? hashRef(ref) : null;
      const user = (await db.query<{ id: string }>(
        `select id from users where id::text = $1
            or ($1 is null and $3::text is not null and id = (select user_id from purchases where kind = 'acesso' and ref_hash = $3 and user_id is not null limit 1))
            or ($1 is null and $3::text is null and email = $2) limit 1`, [uid, email, refHash])).rows[0];
      await db.query(
        `insert into purchases (stripe_session_id, payment_intent, ref_hash, email, amount_cents, currency, status, paid_at, user_id, kind, assistant)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         on conflict (stripe_session_id) do update set
           payment_intent = coalesce(excluded.payment_intent, purchases.payment_intent),
           user_id = coalesce(purchases.user_id, excluded.user_id),
           status = case when purchases.status = 'reembolsado' then purchases.status when excluded.status = 'pago' then 'pago' else purchases.status end,
           paid_at = coalesce(purchases.paid_at, excluded.paid_at)`,
        [sessionId, str(o.payment_intent), refHash, email, amount, currency, paid ? "pago" : "pendente", paid ? now.toISOString() : null, user?.id ?? null, addon, addon === "assistente"]);
      if (paid && user) {
        if (addon === "assistente") await db.query(`update users set assistant = true where id = $1`, [user.id]);
        else await syncExtras(db, user.id);
      }
      return paid ? "pago" : "pendente";
    }

    // O item opcional não vem no aviso; o subtotal (antes de cupom) mostra se ele foi incluído.
    const subtotal = Number(o.amount_subtotal ?? o.amount_total);
    const withProtocolo = Boolean(links.protocoloBump) && link === links.protocoloBump && Number.isFinite(subtotal) && subtotal >= PRICE_CENTS + EXTRA_PRICE_CENTS.protocolo;
    const withAssistant = !withProtocolo && link !== links.protocoloBump && Number.isFinite(subtotal) && subtotal >= PRICE_CENTS + ASSISTANT_PRICE_CENTS;
    await db.query(
      `insert into purchases (stripe_session_id, payment_intent, ref_hash, email, amount_cents, currency, status, paid_at, assistant, protocolo)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       on conflict (stripe_session_id) do update set
         assistant = purchases.assistant or excluded.assistant,
         protocolo = purchases.protocolo or excluded.protocolo,
         payment_intent = coalesce(excluded.payment_intent, purchases.payment_intent),
         email = coalesce(excluded.email, purchases.email),
         status = case when purchases.status = 'reembolsado' then purchases.status when excluded.status = 'pago' then 'pago' else purchases.status end,
         paid_at = coalesce(purchases.paid_at, excluded.paid_at)`,
      [sessionId, str(o.payment_intent), validRef(ref) ? hashRef(ref) : null, email, amount, currency, paid ? "pago" : "pendente", paid ? now.toISOString() : null, withAssistant, withProtocolo]);
    return paid ? "pago" : "pendente";
  }

  // Reembolso total ou contestação: a compra deixa de valer e a conta ligada a ela perde o acesso.
  if ((event.type === "charge.refunded" && o.refunded === true) || event.type === "charge.dispute.created") {
    const intent = str(o.payment_intent);
    if (!intent) return "ignorado";
    const rows = (await db.query<{ user_id: string | null; kind: string }>(
      `update purchases set status = 'reembolsado', refunded_at = $2 where payment_intent = $1 and status <> 'reembolsado' returning user_id, kind`, [intent, now.toISOString()])).rows;
    if (!rows.length) return "ignorado";
    for (const r of rows) {
      if (!r.user_id) continue;
      // Reembolso só do Assistente: a conta continua, sem ele.
      if (r.kind === "assistente") { await db.query(`update users set assistant = false where id = $1`, [r.user_id]); continue; }
      // Reembolso de um extra: a conta continua, só com o que ainda está pago.
      if (r.kind !== "acesso") { await syncExtras(db, r.user_id); continue; }
      await db.query(`update users set access_status = 'expirado' where id = $1`, [r.user_id]);
      await db.query(`delete from sessions where user_id = $1`, [r.user_id]);
    }
    return "reembolsado";
  }
  return "ignorado";
}

export interface PurchaseRow { id: string; status: "pendente" | "pago" | "reembolsado"; email: string | null; user_id: string | null }

/** A compra de quem está nesta tela: pela sessão da Stripe (vinda no retorno) ou pela referência do navegador. */
export async function findPurchase(db: Db, by: { sessionId?: string | null; ref?: string | null }): Promise<PurchaseRow | null> {
  const sessionId = by.sessionId && /^cs_[A-Za-z0-9_]{10,200}$/.test(by.sessionId) ? by.sessionId : null;
  const ref = validRef(by.ref) ? hashRef(by.ref) : null;
  if (!sessionId && !ref) return null;
  return (await db.query<PurchaseRow>(
    `select id, status, email, user_id from purchases where kind = 'acesso' and (stripe_session_id = $1 or ref_hash = $2)
      order by (status = 'pago' and user_id is null) desc, created_at desc limit 1`, [sessionId, ref])).rows[0] ?? null;
}

/** Compra paga e ainda sem conta que autoriza este cadastro: a desta tela ou uma feita com o mesmo e-mail. */
export async function purchaseForSignup(db: Db, by: { sessionId?: string | null; ref?: string | null; email: string }): Promise<string | null> {
  const mine = await findPurchase(db, by);
  if (mine && mine.status === "pago" && !mine.user_id) return mine.id;
  const byEmail = (await db.query<{ id: string }>(
    `select id from purchases where kind = 'acesso' and email = $1 and status = 'pago' and user_id is null order by created_at limit 1`, [by.email.trim().toLowerCase()])).rows[0];
  return byEmail?.id ?? null;
}

/** Liga a compra à conta. Falso se outra conta chegou antes. */
export async function claimPurchase(db: Db, purchaseId: string, userId: string): Promise<boolean> {
  const row = (await db.query<{ assistant: boolean; ref_hash: string | null; email: string | null }>(
    `update purchases set user_id = $2 where id = $1 and user_id is null and status = 'pago' returning assistant, ref_hash, email`, [purchaseId, userId])).rows[0];
  if (!row) return false;
  // Extras comprados na oferta antes do cadastro (mesma referência ou mesmo e-mail) vêm junto.
  const extras = (await db.query<{ kind: string }>(
    `update purchases set user_id = $1 where kind <> 'acesso' and user_id is null and (ref_hash = $2 or email = $3) returning kind`, [userId, row.ref_hash, row.email])).rows;
  await db.query(`update users set access_status = 'ativo', assistant = assistant or $2 where id = $1`,
    [userId, row.assistant || extras.some((e) => e.kind === "assistente")]);
  await syncExtras(db, userId);
  return true;
}

/** Acerta os extras da conta pelo que ela tem pago: vale tanto para liberar quanto para retirar. */
export async function syncExtras(db: Db, userId: string): Promise<void> {
  await db.query(
    `update users u set
       protocolo = exists (select 1 from purchases p where p.user_id = u.id and p.status = 'pago' and (p.kind = 'protocolo' or (p.kind = 'acesso' and p.protocolo))),
       sala = case when exists (select 1 from purchases p where p.user_id = u.id and p.status = 'pago' and p.kind = 'sala') then 'todas'
                   when exists (select 1 from purchases p where p.user_id = u.id and p.status = 'pago' and p.kind = 'virada') then 'virada'
                   else 'nenhuma' end
     where u.id = $1`, [userId]);
}

/** Extras já comprados (pagos ou aguardando) na oferta que antecede o cadastro, pela referência do navegador. */
export async function extrasForRef(db: Db, ref: string | null | undefined): Promise<ExtraKind[]> {
  if (!validRef(ref)) return [];
  const rows = (await db.query<{ kind: ExtraKind }>(
    `select kind from purchases where ref_hash = $1 and kind in ('protocolo', 'sala', 'virada') and status <> 'reembolsado'`, [hashRef(ref)])).rows;
  return rows.map((r) => r.kind);
}

export const isRef = validRef;
