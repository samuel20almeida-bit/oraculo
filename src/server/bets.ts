import "server-only";
import { randomBytes } from "node:crypto";
import {
  betStatus, claimDeadline, countHits, daysLeft, dueReminder, isDay, isOpen, prizeByRule, todayIn, validateDrawn,
  type BetStatus,
} from "@/core/bets";
import { budget, canPlan, distinctGames, gameId, MAX_PLAN_GAMES, type Budget } from "@/core/bolao";
import { systemRng } from "@/core/math/rng";
import { getModality, hasModality, validateGame, type Game } from "@/core/modalities";
import type { Db } from "./db";
import { reminderEmail, sendEmail, type ReminderItem } from "./email";
import { ServiceError } from "./services";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = (what = "Registro") => new ServiceError(`${what} não encontrado.`, 404, "registro");
const MAX_BETS = 2000;

// ───────────────────────── Jogos ─────────────────────────

export interface BetRow {
  id: string;
  user_id: string;
  syndicate_id: string | null;
  modality_id: string;
  game: Game;
  contest: string | null;
  draw_date: string;
  cost_cents: number | null;
  drawn: Game[] | null;
  hits: number[] | null;
  checked_at: Date | null;
  prize: boolean | null;
  claimed_at: Date | null;
  created_at: Date;
}

/** O jogo como as telas usam: com situação e prazo já calculados. */
export interface BetView {
  id: string;
  syndicateId: string | null;
  syndicateName: string | null;
  modalityId: string;
  game: Game;
  contest: string | null;
  drawDate: string;
  costCents: number | null;
  drawn: Game[] | null;
  hits: number[] | null;
  prize: boolean | null;
  status: BetStatus;
  deadline: string | null;
  daysLeft: number | null;
}

export function viewBet(r: BetRow & { syndicate_name?: string | null }, today: string): BetView {
  const m = getModality(r.modality_id);
  return {
    id: r.id, syndicateId: r.syndicate_id, syndicateName: r.syndicate_name ?? null, modalityId: r.modality_id, game: r.game,
    contest: r.contest, drawDate: r.draw_date, costCents: r.cost_cents, drawn: r.drawn, hits: r.hits, prize: r.prize,
    status: betStatus(m, { drawDate: r.draw_date, checked: r.checked_at !== null, prize: r.prize, claimed: r.claimed_at !== null }, today),
    deadline: claimDeadline(m, r.draw_date),
    daysLeft: daysLeft(m, r.draw_date, today),
  };
}

export interface NewBet {
  modalityId: string;
  game: Game;
  drawDate: string;
  contest?: string | null;
  costCents?: number | null;
  syndicateId?: string | null;
}

export async function createBet(db: Db, userId: string, b: NewBet): Promise<BetRow> {
  if (!hasModality(b.modalityId)) throw new ServiceError("Modalidade desconhecida.", 404, "modalidade");
  const m = getModality(b.modalityId);
  const game = b.game.map((g) => [...g].sort((x, y) => x - y));
  const errors = validateGame(m, game);
  if (errors.length) throw new ServiceError(errors.join(". ") + ".", 400, "combinacao");
  if (!isDay(b.drawDate)) throw new ServiceError("Data do sorteio inválida.", 400, "data");
  if (b.syndicateId) {
    await requireSyndicate(db, userId, b.syndicateId);
    if ((await syndicateGameKeys(db, b.syndicateId, m.id, b.drawDate)).has(JSON.stringify(game)))
      throw new ServiceError("Este jogo já está no bolão para esse sorteio.", 400, "repetido");
  }
  const count = (await db.query<{ n: number }>(`select count(*)::int as n from bets where user_id = $1`, [userId])).rows[0].n;
  if (count >= MAX_BETS) throw new ServiceError("Limite de jogos registrados atingido. Apague jogos antigos.", 400, "limite");
  const row = (await db.query<BetRow>(
    `insert into bets (user_id, syndicate_id, modality_id, game, contest, draw_date, cost_cents)
     values ($1, $2, $3, $4::jsonb, $5, $6, $7) returning *`,
    [userId, b.syndicateId ?? null, m.id, JSON.stringify(game), b.contest?.trim() || null, b.drawDate, b.costCents ?? m.priceCents])).rows[0];
  if (b.syndicateId) await logEvent(db, b.syndicateId, `Jogo de ${m.name} registrado para o sorteio de ${brDay(b.drawDate)}.`);
  return row;
}

export async function listBets(db: Db, userId: string, opts: { syndicateId?: string; today?: string } = {}): Promise<BetView[]> {
  const today = opts.today ?? todayIn();
  const rows = (await db.query<BetRow & { syndicate_name: string | null }>(
    `select b.*, s.name as syndicate_name from bets b left join syndicates s on s.id = b.syndicate_id
      where b.user_id = $1 and ($2::uuid is null or b.syndicate_id = $2) order by b.draw_date desc, b.created_at desc limit ${MAX_BETS}`,
    [userId, opts.syndicateId ?? null])).rows;
  return rows.filter((r) => hasModality(r.modality_id)).map((r) => viewBet(r, today));
}

/** Confere, de uma vez, todos os jogos da pessoa naquela modalidade e data de sorteio. */
export async function checkBets(db: Db, userId: string, modalityId: string, drawDate: string, drawnRaw: Game[], now: Date = new Date()): Promise<number> {
  if (!hasModality(modalityId)) throw new ServiceError("Modalidade desconhecida.", 404, "modalidade");
  const m = getModality(modalityId);
  const drawn = drawnRaw.map((d) => d.map((g) => [...g].sort((x, y) => x - y)));
  const errors = validateDrawn(m, drawn);
  if (errors.length) throw new ServiceError(errors.join(". ") + ".", 400, "resultado");
  const rows = (await db.query<BetRow>(
    `select * from bets where user_id = $1 and modality_id = $2 and draw_date = $3 and claimed_at is null`, [userId, modalityId, drawDate])).rows;
  for (const r of rows) {
    const { hits } = countHits(m, r.game, drawn);
    await db.query(`update bets set drawn = $2::jsonb, hits = $3::jsonb, checked_at = $4, prize = $5 where id = $1`,
      [r.id, JSON.stringify(drawn), JSON.stringify(hits), now.toISOString(), prizeByRule(m.id, hits)]);
    if (r.syndicate_id) await logEvent(db, r.syndicate_id, `Jogo de ${m.name} conferido: ${hits.join(" + ")} acerto(s).`);
  }
  return rows.length;
}

async function requireBet(db: Db, userId: string, id: string): Promise<BetRow> {
  const row = UUID.test(id) ? (await db.query<BetRow>(`select * from bets where id = $1 and user_id = $2`, [id, userId])).rows[0] : undefined;
  if (!row) throw notFound("Jogo");
  return row;
}

export async function setPrize(db: Db, userId: string, id: string, prize: boolean): Promise<void> {
  const b = await requireBet(db, userId, id);
  if (!b.checked_at) throw new ServiceError("Confira o jogo antes.", 400, "conferencia");
  await db.query(`update bets set prize = $2, claimed_at = null where id = $1`, [id, prize]);
}

export async function setClaimed(db: Db, userId: string, id: string, claimed: boolean, now: Date = new Date()): Promise<void> {
  const b = await requireBet(db, userId, id);
  if (!b.prize) throw new ServiceError("Este jogo não está marcado como premiado.", 400, "premio");
  await db.query(`update bets set claimed_at = $2 where id = $1`, [id, claimed ? now.toISOString() : null]);
  if (b.syndicate_id) await logEvent(db, b.syndicate_id, claimed ? "Prêmio marcado como resgatado." : "Marcação de prêmio resgatado desfeita.");
}

export async function deleteBet(db: Db, userId: string, id: string): Promise<void> {
  const b = await requireBet(db, userId, id);
  await db.query(`delete from bets where id = $1`, [id]);
  if (b.syndicate_id) await logEvent(db, b.syndicate_id, `Jogo de ${getModality(b.modality_id).name} do sorteio de ${brDay(b.draw_date)} apagado.`);
}

// ───────────────────────── Bolões ─────────────────────────

export interface SyndicateRow {
  id: string;
  user_id: string;
  name: string;
  quota_cents: number | null;
  prize_cents: string | null;
  share_token: string | null;
  created_at: Date;
}
export interface MemberRow { id: string; syndicate_id: string; name: string; quotas: number; paid: boolean; paid_at: Date | null; created_at: Date }
export interface EventRow { id: string; at: Date; text: string }

const brDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
const brMoney = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);

async function logEvent(db: Db, syndicateId: string, text: string): Promise<void> {
  await db.query(`insert into syndicate_events (syndicate_id, text) values ($1, $2)`, [syndicateId, text]);
}

async function requireSyndicate(db: Db, userId: string, id: string): Promise<SyndicateRow> {
  const row = UUID.test(id) ? (await db.query<SyndicateRow>(`select * from syndicates where id = $1 and user_id = $2`, [id, userId])).rows[0] : undefined;
  if (!row) throw notFound("Bolão");
  return row;
}

/** Jogos que o bolão já tem numa modalidade e data, como texto, para barrar repetição. */
async function syndicateGameKeys(db: Db, syndicateId: string, modalityId: string, drawDate: string): Promise<Set<string>> {
  const rows = (await db.query<{ game: Game }>(
    `select game from bets where syndicate_id = $1 and modality_id = $2 and draw_date = $3`, [syndicateId, modalityId, drawDate])).rows;
  return new Set(rows.map((r) => JSON.stringify(r.game)));
}

function plannable(modalityId: string) {
  if (!hasModality(modalityId) || !canPlan(getModality(modalityId))) throw new ServiceError("O cálculo de jogos não está disponível para essa modalidade.", 400, "modalidade");
  return getModality(modalityId);
}

export interface GamePlan { budget: Budget; games: number[][] }

/** Calcula os jogos que o dinheiro do grupo paga, todos diferentes entre si e dos que o bolão já tem. Não grava nada. */
export async function planSyndicateGames(db: Db, userId: string, p: { id: string; modalityId: string; people: number; perPersonCents: number; drawDate: string; avoidDates: boolean }): Promise<GamePlan> {
  await requireSyndicate(db, userId, p.id);
  const m = plannable(p.modalityId);
  if (!isDay(p.drawDate)) throw new ServiceError("Data do sorteio inválida.", 400, "data");
  const b = budget(p.people, p.perPersonCents, m.priceCents);
  if (b.games < 1) throw new ServiceError("O valor do grupo não paga um jogo.", 400, "valor");
  if (b.games > MAX_PLAN_GAMES) throw new ServiceError(`O cálculo vai até ${MAX_PLAN_GAMES} jogos por vez. Reduza o valor e calcule em partes.`, 400, "limite");
  const taken = [...await syndicateGameKeys(db, p.id, m.id, p.drawDate)].map((k) => gameId((JSON.parse(k) as Game)[0]));
  const games = distinctGames(m, b.games, { avoidDates: p.avoidDates, taken, rng: systemRng });
  if (!games) throw new ServiceError("Não foi possível montar tantos jogos diferentes.", 400, "combinacao");
  return { budget: b, games };
}

/** Registra de uma vez os jogos calculados. Recusa a lista inteira se algum jogo se repetir. */
export async function addSyndicateGames(db: Db, userId: string, p: { id: string; modalityId: string; drawDate: string; games: number[][] }): Promise<number> {
  await requireSyndicate(db, userId, p.id);
  const m = plannable(p.modalityId);
  if (!isDay(p.drawDate)) throw new ServiceError("Data do sorteio inválida.", 400, "data");
  const seen = await syndicateGameKeys(db, p.id, m.id, p.drawDate);
  const games: Game[] = [];
  for (const g of p.games) {
    const game: Game = [[...g].sort((x, y) => x - y)];
    const errors = validateGame(m, game);
    if (errors.length) throw new ServiceError(errors.join(". ") + ".", 400, "combinacao");
    const k = JSON.stringify(game);
    if (seen.has(k)) throw new ServiceError("Há jogo repetido na lista. Calcule de novo.", 400, "repetido");
    seen.add(k);
    games.push(game);
  }
  const count = (await db.query<{ n: number }>(`select count(*)::int as n from bets where user_id = $1`, [userId])).rows[0].n;
  if (count + games.length > MAX_BETS) throw new ServiceError("Limite de jogos registrados atingido. Apague jogos antigos.", 400, "limite");
  await db.query(
    `insert into bets (user_id, syndicate_id, modality_id, game, draw_date, cost_cents)
     select $1, $2, $3, g, $5, $6 from jsonb_array_elements($4::jsonb) as g`,
    [userId, p.id, m.id, JSON.stringify(games), p.drawDate, m.priceCents]);
  await logEvent(db, p.id, `${games.length} jogo(s) de ${m.name} registrado(s) para o sorteio de ${brDay(p.drawDate)}, todos diferentes.`);
  return games.length;
}

export async function createSyndicate(db: Db, userId: string, name: string, quotaCents: number | null): Promise<SyndicateRow> {
  const count = (await db.query<{ n: number }>(`select count(*)::int as n from syndicates where user_id = $1`, [userId])).rows[0].n;
  if (count >= 200) throw new ServiceError("Limite de bolões atingido.", 400, "limite");
  const row = (await db.query<SyndicateRow>(
    `insert into syndicates (user_id, name, quota_cents) values ($1, $2, $3) returning *`, [userId, name.trim(), quotaCents])).rows[0];
  await logEvent(db, row.id, `Bolão criado${quotaCents !== null ? `, cota de ${brMoney(quotaCents)}` : ""}.`);
  return row;
}

export interface SyndicateSummary { id: string; name: string; members: number; quotas: number; paidQuotas: number; quotaCents: number | null; createdAt: Date }

export async function listSyndicates(db: Db, userId: string): Promise<SyndicateSummary[]> {
  const rows = (await db.query<{ id: string; name: string; quota_cents: number | null; created_at: Date; members: number; quotas: number; paid_quotas: number }>(
    `select s.id, s.name, s.quota_cents, s.created_at, count(m.id)::int as members, coalesce(sum(m.quotas), 0)::int as quotas,
            coalesce(sum(m.quotas) filter (where m.paid), 0)::int as paid_quotas
       from syndicates s left join syndicate_members m on m.syndicate_id = s.id
      where s.user_id = $1 group by s.id order by s.created_at desc`, [userId])).rows;
  return rows.map((r) => ({ id: r.id, name: r.name, members: r.members, quotas: r.quotas, paidQuotas: r.paid_quotas, quotaCents: r.quota_cents, createdAt: r.created_at }));
}

export interface SyndicateDetail {
  id: string;
  name: string;
  quotaCents: number | null;
  prizeCents: number | null;
  shareToken: string | null;
  createdAt: string;
  members: { id: string; name: string; quotas: number; paid: boolean; paidAt: string | null }[];
  events: { id: string; at: string; text: string }[];
  bets: BetView[];
}

async function detail(db: Db, s: SyndicateRow, today: string): Promise<SyndicateDetail> {
  const [members, events, bets] = await Promise.all([
    db.query<MemberRow>(`select * from syndicate_members where syndicate_id = $1 order by created_at, id`, [s.id]),
    db.query<EventRow>(`select id, at, text from syndicate_events where syndicate_id = $1 order by id desc limit 200`, [s.id]),
    db.query<BetRow>(`select * from bets where syndicate_id = $1 order by draw_date desc, created_at desc`, [s.id]),
  ]);
  return {
    id: s.id, name: s.name, quotaCents: s.quota_cents, prizeCents: s.prize_cents === null ? null : Number(s.prize_cents),
    shareToken: s.share_token, createdAt: new Date(s.created_at).toISOString(),
    members: members.rows.map((m) => ({ id: m.id, name: m.name, quotas: m.quotas, paid: m.paid, paidAt: m.paid_at ? new Date(m.paid_at).toISOString() : null })),
    events: events.rows.map((e) => ({ id: String(e.id), at: new Date(e.at).toISOString(), text: e.text })),
    bets: bets.rows.filter((r) => hasModality(r.modality_id)).map((r) => viewBet({ ...r, syndicate_name: s.name }, today)),
  };
}

export async function getSyndicate(db: Db, userId: string, id: string, today = todayIn()): Promise<SyndicateDetail | null> {
  if (!UUID.test(id)) return null;
  const s = (await db.query<SyndicateRow>(`select * from syndicates where id = $1 and user_id = $2`, [id, userId])).rows[0];
  return s ? detail(db, s, today) : null;
}

/** Leitura pelo link compartilhado: qualquer pessoa com o endereço vê, ninguém altera. */
export async function getSharedSyndicate(db: Db, token: string, today = todayIn()): Promise<SyndicateDetail | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const s = (await db.query<SyndicateRow>(`select * from syndicates where share_token = $1`, [token])).rows[0];
  return s ? detail(db, s, today) : null;
}

export async function updateSyndicate(db: Db, userId: string, id: string, patch: { name?: string; quotaCents?: number | null; prizeCents?: number | null }): Promise<void> {
  const s = await requireSyndicate(db, userId, id);
  if (patch.name !== undefined && patch.name.trim() !== s.name) {
    await db.query(`update syndicates set name = $2 where id = $1`, [id, patch.name.trim()]);
    await logEvent(db, id, `Nome alterado para “${patch.name.trim()}”.`);
  }
  if (patch.quotaCents !== undefined && patch.quotaCents !== s.quota_cents) {
    await db.query(`update syndicates set quota_cents = $2 where id = $1`, [id, patch.quotaCents]);
    await logEvent(db, id, patch.quotaCents === null ? "Valor da cota removido." : `Valor da cota definido em ${brMoney(patch.quotaCents)}.`);
  }
  if (patch.prizeCents !== undefined && patch.prizeCents !== (s.prize_cents === null ? null : Number(s.prize_cents))) {
    await db.query(`update syndicates set prize_cents = $2 where id = $1`, [id, patch.prizeCents]);
    await logEvent(db, id, patch.prizeCents === null ? "Valor do prêmio removido." : `Prêmio informado: ${brMoney(patch.prizeCents)}.`);
  }
}

/**
 * Abre um bolão novo com o mesmo nome, a mesma cota e os mesmos participantes,
 * todos como "não pagou", para o próximo sorteio. Jogos e prêmio não são copiados.
 */
export async function repeatSyndicate(db: Db, userId: string, id: string): Promise<SyndicateRow> {
  const s = await requireSyndicate(db, userId, id);
  const row = await createSyndicate(db, userId, s.name, s.quota_cents);
  const copied = (await db.query(
    // Todos entram no mesmo instante; o deslocamento de microssegundos mantém a ordem do bolão anterior.
    `insert into syndicate_members (syndicate_id, name, quotas, created_at)
     select $2, name, quotas, now() + (row_number() over (order by created_at, id)) * interval '1 microsecond'
       from syndicate_members where syndicate_id = $1 returning id`, [id, row.id])).rows.length;
  if (copied > 0) await logEvent(db, row.id, `${copied} participante(s) trazido(s) do bolão anterior.`);
  return row;
}

export async function deleteSyndicate(db: Db, userId: string, id: string): Promise<void> {
  await requireSyndicate(db, userId, id);
  await db.query(`delete from syndicates where id = $1`, [id]);
}

/** Liga ou desliga o link de leitura. Ligar de novo gera outro endereço. */
export async function setSharing(db: Db, userId: string, id: string, on: boolean): Promise<string | null> {
  await requireSyndicate(db, userId, id);
  const token = on ? randomBytes(24).toString("base64url") : null;
  await db.query(`update syndicates set share_token = $2 where id = $1`, [id, token]);
  await logEvent(db, id, on ? "Link de consulta criado." : "Link de consulta desativado.");
  return token;
}

export async function addMember(db: Db, userId: string, syndicateId: string, name: string, quotas: number): Promise<void> {
  await requireSyndicate(db, userId, syndicateId);
  const count = (await db.query<{ n: number }>(`select count(*)::int as n from syndicate_members where syndicate_id = $1`, [syndicateId])).rows[0].n;
  if (count >= 300) throw new ServiceError("Limite de participantes atingido.", 400, "limite");
  await db.query(`insert into syndicate_members (syndicate_id, name, quotas) values ($1, $2, $3)`, [syndicateId, name.trim(), quotas]);
  await logEvent(db, syndicateId, `${name.trim()} entrou com ${quotas} cota(s).`);
}

async function requireMember(db: Db, userId: string, memberId: string): Promise<MemberRow> {
  const row = UUID.test(memberId) ? (await db.query<MemberRow>(
    `select m.* from syndicate_members m join syndicates s on s.id = m.syndicate_id where m.id = $1 and s.user_id = $2`, [memberId, userId])).rows[0] : undefined;
  if (!row) throw notFound("Participante");
  return row;
}

export async function updateMember(db: Db, userId: string, memberId: string, patch: { paid?: boolean; quotas?: number }, now: Date = new Date()): Promise<void> {
  const m = await requireMember(db, userId, memberId);
  if (patch.paid !== undefined && patch.paid !== m.paid) {
    await db.query(`update syndicate_members set paid = $2, paid_at = $3 where id = $1`, [memberId, patch.paid, patch.paid ? now.toISOString() : null]);
    await logEvent(db, m.syndicate_id, patch.paid ? `${m.name} pagou ${m.quotas} cota(s).` : `Pagamento de ${m.name} desmarcado.`);
  }
  if (patch.quotas !== undefined && patch.quotas !== m.quotas) {
    await db.query(`update syndicate_members set quotas = $2 where id = $1`, [memberId, patch.quotas]);
    await logEvent(db, m.syndicate_id, `Cotas de ${m.name}: de ${m.quotas} para ${patch.quotas}.`);
  }
}

export async function removeMember(db: Db, userId: string, memberId: string): Promise<void> {
  const m = await requireMember(db, userId, memberId);
  await db.query(`delete from syndicate_members where id = $1`, [memberId]);
  await logEvent(db, m.syndicate_id, `${m.name} saiu do bolão (${m.quotas} cota(s)${m.paid ? ", já pagas" : ""}).`);
}

// ───────────────────────── Lembretes ─────────────────────────

/** Jogos com algo a fazer antes do prazo, do mais urgente para o menos. */
export async function openBets(db: Db, userId: string, today = todayIn()): Promise<BetView[]> {
  return (await listBets(db, userId, { today })).filter((b) => isOpen(b.status)).sort((a, b) => (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));
}

/**
 * Envia os lembretes devidos hoje: um e-mail por pessoa, com todos os jogos
 * que atingiram um marco. Cada marco de cada jogo é enviado uma única vez.
 */
export async function runReminders(db: Db, baseUrl: string, today = todayIn()): Promise<{ users: number; bets: number; failed: number }> {
  const rows = (await db.query<BetRow & { email: string; user_name: string; sent: number[] | null }>(
    `select b.*, u.email, u.name as user_name,
            (select array_agg(r.milestone) from bet_reminders r where r.bet_id = b.id) as sent
       from bets b join users u on u.id = b.user_id
      where u.remind_email and b.claimed_at is null and (b.prize is null or b.prize) and b.draw_date < $1
      order by b.user_id, b.draw_date`, [today])).rows;
  const perUser = new Map<string, { email: string; name: string; items: (ReminderItem & { betId: string; milestone: number })[] }>();
  for (const r of rows) {
    if (!hasModality(r.modality_id)) continue;
    const v = viewBet(r, today);
    const milestone = dueReminder(v.status, v.daysLeft, new Set(r.sent ?? []));
    if (milestone === null || v.daysLeft === null || !v.deadline) continue;
    const entry = perUser.get(r.user_id) ?? { email: r.email, name: r.user_name, items: [] };
    entry.items.push({
      betId: r.id, milestone, modality: getModality(r.modality_id).name, drawDate: brDay(r.draw_date), deadline: brDay(v.deadline),
      daysLeft: v.daysLeft, action: v.status === "resgatar" ? "resgatar" : v.status === "decidir" ? "decidir" : "conferir",
    });
    perUser.set(r.user_id, entry);
  }
  let bets = 0, failed = 0;
  for (const u of perUser.values()) {
    try {
      await sendEmail({ to: u.email, ...reminderEmail(u.name, u.items, `${baseUrl}/jogos`) });
      for (const it of u.items) {
        await db.query(`insert into bet_reminders (bet_id, milestone) values ($1, $2) on conflict do nothing`, [it.betId, it.milestone]);
        bets++;
      }
    } catch (e) {
      failed++;
      console.error("[oraculo] lembrete não enviado", (e as Error).message);
    }
  }
  return { users: perUser.size - failed, bets, failed };
}
