import "server-only";
import { todayIn } from "@/core/bets";
import { getModality } from "@/core/modalities";
import { pickTarget, revealOrder, targetKey, targets, type Target } from "@/core/noite";
import type { User } from "./auth";
import { getSharedSyndicate, type SyndicateDetail } from "./bets";
import { billingEnabled, VIRADA_DATE } from "./billing";
import type { Db } from "./db";
import { hasHistory, historyRange, loadDraws, syncDraws, type HistoryModality } from "./draws";
import { isAdmin } from "./tracking";

type Owner = Pick<User, "id" | "email" | "sala">;

/** A conta tem a sala para este sorteio? Sem venda ligada, a sala é de todos. */
export async function salaAllowed(db: Db, owner: Owner, t: Pick<Target, "modalityId" | "drawDate"> | null): Promise<boolean> {
  if (!billingEnabled() || owner.sala === "todas") return true;
  if (owner.sala === "virada" && t?.modalityId === "mega-sena" && t.drawDate === VIRADA_DATE) return true;
  return isAdmin(db, owner);
}

/** Sorteios do bolão que a sala sabe acompanhar (modalidades com resultado automático). */
export const roomTargets = (s: Pick<SyndicateDetail, "bets">) => targets(s.bets, hasHistory);

/** O link de consulta deste bolão tem sala aberta? Não consulta resultados. */
export async function roomOpen(db: Db, s: Pick<SyndicateDetail, "id" | "bets">, today = todayIn()): Promise<boolean> {
  const t = pickTarget(roomTargets(s), today);
  if (!t) return false;
  const owner = (await db.query<Owner>(`select u.id, u.email, u.sala from users u join syndicates s on s.user_id = u.id where s.id = $1`, [s.id])).rows[0];
  return Boolean(owner) && salaAllowed(db, owner, t);
}

const lastTry = new Map<string, number>();

/** Resultado do sorteio daquela data. No dia, busca na fonte no máximo uma vez a cada 3 minutos. */
async function drawOn(db: Db, id: HistoryModality, date: string, today: string) {
  const find = async (fresh: boolean) => (await loadDraws(db, id, fresh)).find((d) => d.date === date) ?? null;
  const known = await find(false);
  if (known || date > today || process.env.ORACULO_OFFLINE === "1") return known;
  if (Date.now() - (lastTry.get(id) ?? 0) < 180_000) return null;
  lastTry.set(id, Date.now());
  await syncDraws(db, id).catch(() => undefined);
  return find(true);
}

export interface Room {
  name: string;
  token: string;
  allowed: boolean;
  target: { key: string; modalityId: string; modality: string; drawDate: string; games: number[][]; minPrize: number; total: number } | null;
  others: { key: string; modality: string; drawDate: string }[];
  /** Dezenas na ordem em que a sala revela; null enquanto o resultado não saiu. */
  order: number[] | null;
  contest: number | null;
  /** Ensaio: o último concurso conhecido no lugar do sorteio do bolão. */
  rehearsal: { contest: number; date: string } | null;
  today: string;
}

export async function getRoom(db: Db, token: string, opts: { wanted?: string | null; rehearsal?: boolean } = {}): Promise<Room | null> {
  const today = todayIn();
  const s = await getSharedSyndicate(db, token, today);
  if (!s) return null;
  const owner = (await db.query<Owner>(`select u.id, u.email, u.sala from users u join syndicates s on s.user_id = u.id where s.id = $1`, [s.id])).rows[0];
  const all = roomTargets(s);
  const t = pickTarget(all, today, opts.wanted);
  const base = { name: s.name, token, today, others: all.filter((o) => o !== t).map((o) => ({ key: targetKey(o), modality: getModality(o.modalityId).name, drawDate: o.drawDate })) };
  const allowed = Boolean(owner) && await salaAllowed(db, owner, t);
  if (!t) return { ...base, allowed, target: null, order: null, contest: null, rehearsal: null };
  const id = t.modalityId as HistoryModality;
  const range = historyRange(id);
  const target = { key: targetKey(t), modalityId: id, modality: getModality(id).name, drawDate: t.drawDate, games: t.games, minPrize: range.minPrizeHits, total: range.drawn };
  if (!allowed) return { ...base, allowed, target, order: null, contest: null, rehearsal: null };
  if (opts.rehearsal) {
    const draws = await loadDraws(db, id);
    const last = draws[draws.length - 1];
    return { ...base, allowed, target, order: revealOrder(last.numbers, last.contest), contest: last.contest, rehearsal: { contest: last.contest, date: last.date } };
  }
  const d = await drawOn(db, id, t.drawDate, today);
  return { ...base, allowed, target, order: d ? revealOrder(d.numbers, d.contest) : null, contest: d?.contest ?? null, rehearsal: null };
}
