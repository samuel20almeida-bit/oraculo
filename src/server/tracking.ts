import "server-only";
import type { User } from "./auth";
import type { Db } from "./db";

export const TRACK_EVENTS = [
  "page_view", "section_view", "vsl_play", "vsl_act", "vsl_progress",
  "choice_click", "checkout_view", "checkout_confirm", "checkout_done", "app_enter",
] as const;
export type TrackEventName = (typeof TRACK_EVENTS)[number];

export interface EventInput {
  name: TrackEventName;
  props: Record<string, string | number>;
  visitor: string;
  session: string;
  path: string;
  device: "celular" | "desktop";
  referrerHost?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
}

export async function recordEvent(db: Db, e: EventInput): Promise<void> {
  await db.query(
    `insert into events (visitor, session, name, props, path, device, referrer_host, utm_source, utm_medium, utm_campaign, utm_content, utm_term)
     values ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [e.visitor, e.session, e.name, JSON.stringify(e.props), e.path, e.device, e.referrerHost ?? null,
      e.utm_source ?? null, e.utm_medium ?? null, e.utm_campaign ?? null, e.utm_content ?? null, e.utm_term ?? null]);
}

/**
 * Quem vê o painel: os e-mails de ORACULO_ADMIN_EMAILS ou, se a variável
 * não existir, a conta mais antiga do banco (quem instalou o site).
 */
export async function isAdmin(db: Db, user: Pick<User, "id" | "email">): Promise<boolean> {
  const list = (process.env.ORACULO_ADMIN_EMAILS ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (list.length) return list.includes(user.email.toLowerCase());
  const first = (await db.query<{ id: string }>(`select id from users order by created_at asc, id asc limit 1`)).rows[0];
  return first?.id === user.id;
}

export interface FunnelStep { key: string; label: string; visitors: number }
export interface SourceRow { source: string; campaign: string; visitors: number; plays: number; confirmed: number }

export interface TrackingReport {
  days: number;
  demo: boolean;
  visitors: number;
  sessions: number;
  funnel: FunnelStep[];
  /** Visitantes que chegaram a cada ato da VSL (1 a 7). */
  acts: number[];
  /** Visitantes que passaram de 25, 50, 75 e 100% da VSL. */
  quartiles: number[];
  choices: { explorar: number; voltar: number };
  devices: { celular: number; desktop: number };
  sources: SourceRow[];
  daily: { day: string; visitors: number }[];
}

const FUNNEL: [string, string, string][] = [
  ["page_view", "Visitaram a página", "name = 'page_view'"],
  ["vsl_play", "Deram play na VSL", "name = 'vsl_play'"],
  ["explorar", "Escolheram Explorar", "name = 'choice_click' and props->>'valor' = 'explorar'"],
  ["checkout_confirm", "Confirmaram o acesso", "name = 'checkout_confirm'"],
  ["checkout_done", "Viram a confirmação", "name = 'checkout_done'"],
  ["app_enter", "Entraram no aplicativo", "name = 'app_enter'"],
];

export async function trackingReport(db: Db, days: number): Promise<TrackingReport> {
  const since = `at >= now() - make_interval(days => $1)`;
  const one = async (where: string) =>
    Number((await db.query<{ n: number }>(`select count(distinct visitor)::int as n from events where ${since} and ${where}`, [days])).rows[0].n);

  const funnel: FunnelStep[] = [];
  for (const [key, label, where] of FUNNEL) funnel.push({ key, label, visitors: await one(where) });

  const grouped = async (expr: string, where: string) =>
    (await db.query<{ k: string | null; n: number }>(
      `select ${expr} as k, count(distinct visitor)::int as n from events where ${since} and ${where} group by 1`, [days])).rows;

  const actRows = await grouped(`props->>'ato'`, `name = 'vsl_act'`);
  const acts = Array.from({ length: 7 }, (_, i) => actRows.find((r) => r.k === String(i + 1))?.n ?? 0);
  const pctRows = await grouped(`props->>'pct'`, `name = 'vsl_progress'`);
  const quartiles = [25, 50, 75, 100].map((p) => pctRows.find((r) => r.k === String(p))?.n ?? 0);
  const choiceRows = await grouped(`props->>'valor'`, `name = 'choice_click'`);
  const deviceRows = await grouped(`device`, `name = 'page_view'`);
  const pick = (rows: { k: string | null; n: number }[], k: string) => rows.find((r) => r.k === k)?.n ?? 0;

  const sources = (await db.query<{ source: string; campaign: string; visitors: number; plays: number; confirmed: number }>(
    `select coalesce(utm_source, referrer_host, '(direto)') as source, coalesce(utm_campaign, '') as campaign,
            count(distinct visitor)::int as visitors,
            count(distinct visitor) filter (where name = 'vsl_play')::int as plays,
            count(distinct visitor) filter (where name = 'checkout_done')::int as confirmed
       from events where ${since} group by 1, 2 order by visitors desc, source limit 12`, [days])).rows;

  const daily = (await db.query<{ day: string; visitors: number }>(
    `select to_char(date_trunc('day', at at time zone 'America/Sao_Paulo'), 'YYYY-MM-DD') as day, count(distinct visitor)::int as visitors
       from events where ${since} and name = 'page_view' group by 1 order by 1`, [days])).rows;

  const sessions = Number((await db.query<{ n: number }>(`select count(distinct session)::int as n from events where ${since}`, [days])).rows[0].n);

  return {
    days, demo: false, visitors: funnel[0].visitors, sessions, funnel, acts, quartiles,
    choices: { explorar: pick(choiceRows, "explorar"), voltar: pick(choiceRows, "voltar") },
    devices: { celular: pick(deviceRows, "celular"), desktop: pick(deviceRows, "desktop") },
    sources, daily,
  };
}

/** Dados sintéticos e fixos, para o painel aparecer em cena sem expor métricas reais. */
export function demoReport(days: number): TrackingReport {
  const v = 18_420;
  const steps = [1, 0.612, 0.214, 0.151, 0.143, 0.127];
  return {
    days, demo: true, visitors: v, sessions: 21_906,
    funnel: FUNNEL.map(([key, label], i) => ({ key, label, visitors: Math.round(v * steps[i]) })),
    acts: [0.612, 0.498, 0.431, 0.377, 0.338, 0.301, 0.274].map((x) => Math.round(v * x)),
    quartiles: [0.47, 0.39, 0.32, 0.26].map((x) => Math.round(v * x)),
    choices: { explorar: Math.round(v * 0.214), voltar: Math.round(v * 0.058) },
    devices: { celular: Math.round(v * 0.81), desktop: Math.round(v * 0.19) },
    sources: [
      { source: "instagram", campaign: "revolucao-laplace", visitors: 9_870, plays: 6_214, confirmed: 1_502 },
      { source: "youtube", campaign: "teaser-22h04", visitors: 4_318, plays: 3_105, confirmed: 688 },
      { source: "tiktok", campaign: "pilula-vermelha", visitors: 2_904, plays: 1_422, confirmed: 301 },
      { source: "(direto)", campaign: "", visitors: 1_328, plays: 532, confirmed: 143 },
    ],
    daily: Array.from({ length: Math.min(days, 14) }, (_, i) => ({
      day: new Date(Date.UTC(2026, 10, 19 + i)).toISOString().slice(0, 10),
      visitors: Math.round(900 + 620 * Math.sin(i / 2.1) ** 2 + i * 55),
    })),
  };
}
