/**
 * JOGOS FEITOS E BOLÕES
 *
 * Regras puras: prazo de resgate, acertos de um jogo contra o resultado
 * digitado, situação de cada jogo, lembretes devidos e divisão de um
 * prêmio pelas cotas de um bolão.
 */
import { validateGame, type Game, type Modality } from "../modalities";

/** Prêmios das Loterias Caixa prescrevem 90 dias depois da data do sorteio. */
export const CLAIM_DAYS = 90;
/** Dias restantes em que um lembrete é enviado. 87 = três dias depois do sorteio, só para jogo ainda não conferido. */
export const REMINDER_MILESTONES = [87, 30, 7, 1] as const;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const utc = (day: string) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));

export function isDay(s: string): boolean {
  return DAY.test(s) && new Date(utc(s)).toISOString().slice(0, 10) === s;
}

export function addDays(day: string, n: number): string {
  return new Date(utc(day) + n * 86_400_000).toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / 86_400_000);

/** Data de hoje (AAAA-MM-DD) no fuso da modalidade. */
export function todayIn(timeZone = "America/Sao_Paulo", now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Prazo de resgate em dias; só conhecido para as modalidades da Caixa. */
export const claimDays = (m: Pick<Modality, "country">): number | null => (m.country === "BR" ? CLAIM_DAYS : null);

export function claimDeadline(m: Pick<Modality, "country">, drawDate: string): string | null {
  const d = claimDays(m);
  return d === null ? null : addDays(drawDate, d);
}

/** Valida o resultado digitado: um jogo por sorteio do concurso, com a quantidade sorteada em cada grupo. */
export function validateDrawn(m: Modality, drawn: Game[]): string[] {
  if (drawn.length !== m.drawsPerContest) return [`${m.name} tem ${m.drawsPerContest} sorteio(s) por concurso`];
  const asDraw: Modality = { ...m, pools: m.pools.map((p) => ({ ...p, pick: p.drawn })) };
  return drawn.flatMap((d, i) => validateGame(asDraw, d).map((e) => (m.drawsPerContest > 1 ? `${i + 1}º sorteio: ${e}` : e)));
}

/** Acertos por grupo no melhor sorteio do concurso. */
export function countHits(m: Modality, game: Game, drawn: Game[]): { hits: number[]; draw: number } {
  let best = { hits: m.pools.map(() => 0), draw: 0, total: -1 };
  drawn.forEach((d, i) => {
    const hits = m.pools.map((_, p) => { const s = new Set(d[p]); return game[p].filter((n) => s.has(n)).length; });
    const total = hits.reduce((a, b) => a + b, 0);
    if (total > best.total) best = { hits, draw: i, total };
  });
  return { hits: best.hits, draw: best.draw };
}

/** Menor quantidade de acertos premiada, nas modalidades em que a regra depende só das dezenas. */
const MIN_PRIZE_HITS: Record<string, number> = { "mega-sena": 4, lotofacil: 11, quina: 2, "dupla-sena": 3 };

/** true/false quando a regra é conhecida; null quando a pessoa precisa dizer. */
export function prizeByRule(modalityId: string, hits: number[]): boolean | null {
  const min = MIN_PRIZE_HITS[modalityId];
  return min === undefined ? null : hits[0] >= min;
}

export const minPrizeHits = (modalityId: string): number | null => MIN_PRIZE_HITS[modalityId] ?? null;

export type BetStatus = "aguardando" | "conferir" | "decidir" | "sem-premio" | "resgatar" | "resgatado" | "vencido";

export interface BetState {
  drawDate: string;
  checked: boolean;
  prize: boolean | null;
  claimed: boolean;
}

export function betStatus(m: Pick<Modality, "country">, b: BetState, today: string): BetStatus {
  if (b.claimed) return "resgatado";
  if (b.checked && b.prize === false) return "sem-premio";
  const deadline = claimDeadline(m, b.drawDate);
  if (deadline && today > deadline) return "vencido";
  if (b.checked) return b.prize ? "resgatar" : "decidir";
  return today > b.drawDate ? "conferir" : "aguardando";
}

/** Situações em que ainda há algo a fazer antes do prazo. */
export const isOpen = (s: BetStatus) => s === "conferir" || s === "decidir" || s === "resgatar";

/** Dias que faltam para o fim do prazo (0 = último dia); null se a modalidade não tem prazo conhecido. */
export function daysLeft(m: Pick<Modality, "country">, drawDate: string, today: string): number | null {
  const deadline = claimDeadline(m, drawDate);
  return deadline ? daysBetween(today, deadline) : null;
}

/**
 * Lembrete devido agora: o marco mais próximo do prazo que já foi atingido
 * e ainda não foi enviado. Devolve null se não há o que avisar.
 */
export function dueReminder(status: BetStatus, left: number | null, sent: ReadonlySet<number>): number | null {
  if (!isOpen(status) || left === null || left < 0) return null;
  const reached = REMINDER_MILESTONES.filter((ms) => left <= ms && (ms !== 87 || status === "conferir"));
  const due = reached.at(-1);
  return due === undefined || sent.has(due) ? null : due;
}

export interface Share { quotas: number; cents: number; fraction: number }

/** Divide um valor em centavos pelas cotas; os centavos que sobram vão para quem tem o maior resto. */
export function splitByQuotas(quotas: number[], totalCents: number): Share[] {
  const sum = quotas.reduce((a, b) => a + b, 0);
  if (sum <= 0 || totalCents < 0) return quotas.map((q) => ({ quotas: q, cents: 0, fraction: 0 }));
  const exact = quotas.map((q) => (totalCents * q) / sum);
  const cents = exact.map(Math.floor);
  let rest = totalCents - cents.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of order) { if (rest <= 0) break; cents[i]++; rest--; }
  return quotas.map((q, i) => ({ quotas: q, cents: cents[i], fraction: q / sum }));
}

/** Próxima data de sorteio da modalidade, a partir de um dia (inclusive). */
export function nextDrawDate(m: Pick<Modality, "drawWeekdays">, from: string): string {
  for (let i = 0; i < 7; i++) {
    const d = addDays(from, i);
    if (m.drawWeekdays.includes(new Date(utc(d)).getUTCDay())) return d;
  }
  return from;
}
