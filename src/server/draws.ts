import "server-only";
import { minPrizeHits } from "@/core/bets";
import { drawProblem, type Draw, type Range } from "@/core/history";
import { getModality } from "@/core/modalities";
import bundled from "@/data/mega-sena.json";
import { checkBets } from "./bets";
import type { Db } from "./db";
import { ServiceError } from "./services";

/**
 * Histórico de concursos reais. A base (1996 em diante) acompanha o
 * aplicativo em `src/data`; o que veio depois fica na tabela `draws`,
 * trazido da fonte pública ou digitado por quem administra o site.
 */
export const HISTORY_MODALITIES = ["mega-sena"] as const;
export type HistoryModality = (typeof HISTORY_MODALITIES)[number];
export const hasHistory = (id: string): id is HistoryModality => (HISTORY_MODALITIES as readonly string[]).includes(id);

const BUNDLED: Draw[] = (bundled as [number, string, number[]][]).map(([contest, date, numbers]) => ({ contest, date, numbers }));

/** Lista pública com todos os concursos: `[concurso, "AAAA-MM-DD", [dezenas]]`. */
const sourceUrl = () => process.env.ORACULO_DRAWS_URL || "https://resultadomega.com.br/api/concursos.json";

export function historyRange(id: HistoryModality): Range & { minPrizeHits: number; priceCents: number } {
  const m = getModality(id);
  const p = m.pools[0];
  return { min: p.min, max: p.max, drawn: p.drawn, minPrizeHits: minPrizeHits(id) ?? p.drawn, priceCents: m.priceCents };
}

let cache: { at: number; draws: Draw[] } | null = null;

/** Todos os concursos conhecidos, do primeiro ao último. */
export async function loadDraws(db: Db, id: HistoryModality = "mega-sena", fresh = false): Promise<Draw[]> {
  if (!fresh && cache && Date.now() - cache.at < 60_000) return cache.draws;
  const lastBundled = BUNDLED[BUNDLED.length - 1].contest;
  const extra = (await db.query<{ contest: number; draw_date: string; numbers: number[] }>(
    `select contest, draw_date, numbers from draws where modality_id = $1 and contest > $2 order by contest`, [id, lastBundled])).rows;
  const draws = [...BUNDLED];
  // Só entra o que continua a sequência: um buraco no meio distorceria os atrasos.
  for (const r of extra) {
    if (r.contest !== draws[draws.length - 1].contest + 1) break;
    draws.push({ contest: r.contest, date: r.draw_date, numbers: r.numbers });
  }
  cache = { at: Date.now(), draws };
  return draws;
}

async function insert(db: Db, id: HistoryModality, d: Draw, source: string): Promise<void> {
  await db.query(`insert into draws (modality_id, contest, draw_date, numbers, source) values ($1, $2, $3, $4::jsonb, $5) on conflict do nothing`,
    [id, d.contest, d.date, JSON.stringify(d.numbers), source]);
}

/** Confere os jogos registrados (de todas as contas) para os concursos recém-chegados. */
async function conferBets(db: Db, id: HistoryModality, added: Draw[]): Promise<number> {
  let n = 0;
  for (const d of added) {
    const users = (await db.query<{ user_id: string }>(
      `select distinct user_id from bets where modality_id = $1 and draw_date = $2 and checked_at is null`, [id, d.date])).rows;
    for (const u of users) n += await checkBets(db, u.user_id, id, d.date, [[d.numbers]]);
  }
  return n;
}

export interface SyncResult { added: number; last: number; checkedBets: number }

/** Registra um concurso digitado à mão. Precisa ser o seguinte ao último conhecido. */
export async function addDraw(db: Db, id: HistoryModality, raw: Draw): Promise<SyncResult> {
  const d: Draw = { ...raw, numbers: [...raw.numbers].sort((a, b) => a - b) };
  const problem = drawProblem(d, historyRange(id));
  if (problem) throw new ServiceError(`Concurso recusado: ${problem}.`, 400, "sorteio");
  const draws = await loadDraws(db, id, true);
  const last = draws[draws.length - 1];
  if (d.contest !== last.contest + 1) throw new ServiceError(`O próximo concurso a registrar é o ${last.contest + 1}.`, 400, "sequencia");
  if (d.date <= last.date) throw new ServiceError("A data precisa ser posterior à do último concurso.", 400, "data");
  await insert(db, id, d, "manual");
  cache = null;
  return { added: 1, last: d.contest, checkedBets: await conferBets(db, id, [d]) };
}

/**
 * Busca os concursos novos na fonte pública. Antes de aceitar qualquer um,
 * compara os concursos que a fonte e o aplicativo têm em comum: se algum
 * divergir, nada é gravado.
 */
export async function syncDraws(db: Db, id: HistoryModality = "mega-sena"): Promise<SyncResult> {
  if (process.env.ORACULO_OFFLINE === "1") throw new ServiceError("Busca de resultados desligada neste ambiente.", 503, "offline");
  let rows: unknown;
  try {
    const res = await fetch(sourceUrl(), { signal: AbortSignal.timeout(15_000), headers: { accept: "application/json" }, cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    rows = await res.json();
  } catch {
    throw new ServiceError("A fonte dos resultados não respondeu. Tente mais tarde ou registre o concurso à mão.", 502, "fonte");
  }
  return applyRemote(db, id, rows);
}

/** Valida e grava a lista vinda da fonte (separado da rede para poder ser testado). */
export async function applyRemote(db: Db, id: HistoryModality, rows: unknown): Promise<SyncResult> {
  const range = historyRange(id);
  const invalid = new ServiceError("A fonte dos resultados devolveu dados fora do formato esperado. Nada foi gravado.", 502, "fonte");
  if (!Array.isArray(rows) || rows.length > 20_000) throw invalid;
  const remote = new Map<number, Draw>();
  for (const r of rows) {
    if (!Array.isArray(r) || !Array.isArray(r[2])) throw invalid;
    const d: Draw = { contest: Number(r[0]), date: String(r[1]), numbers: r[2].map(Number).sort((a, b) => a - b) };
    if (drawProblem(d, range)) throw invalid;
    remote.set(d.contest, d);
  }
  const draws = await loadDraws(db, id, true);
  for (const d of draws) {
    const other = remote.get(d.contest);
    if (other && other.numbers.join() !== d.numbers.join()) {
      throw new ServiceError(`A fonte diverge do histórico no concurso ${d.contest}. Nada foi gravado.`, 502, "divergencia");
    }
  }
  const added: Draw[] = [];
  let last = draws[draws.length - 1];
  for (;;) {
    const next = remote.get(last.contest + 1);
    if (!next || next.date <= last.date) break;
    await insert(db, id, next, "fonte");
    added.push(next);
    last = next;
  }
  cache = null;
  return { added: added.length, last: last.contest, checkedBets: await conferBets(db, id, added) };
}
