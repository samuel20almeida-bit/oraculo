import "server-only";
import { minPrizeHits } from "@/core/bets";
import { drawProblem, type Draw, type Range } from "@/core/history";
import { getModality } from "@/core/modalities";
import lotofacil from "@/data/lotofacil.json";
import megaSena from "@/data/mega-sena.json";
import quina from "@/data/quina.json";
import { checkBets } from "./bets";
import type { Db } from "./db";
import { ServiceError } from "./services";

/**
 * Histórico de concursos reais. A base (desde o primeiro concurso de cada
 * modalidade) acompanha o aplicativo em `src/data`; o que veio depois fica na tabela `draws`,
 * trazido da fonte pública ou digitado por quem administra o site.
 */
export const HISTORY_MODALITIES = ["mega-sena", "lotofacil", "quina"] as const;
export type HistoryModality = (typeof HISTORY_MODALITIES)[number];
export const hasHistory = (id: string): id is HistoryModality => (HISTORY_MODALITIES as readonly string[]).includes(id);

const unpack = (rows: unknown): Draw[] => (rows as [number, string, number[]][]).map(([contest, date, numbers]) => ({ contest, date, numbers }));
const BUNDLED: Record<HistoryModality, Draw[]> = { "mega-sena": unpack(megaSena), lotofacil: unpack(lotofacil), quina: unpack(quina) };

/**
 * Listas públicas com todos os concursos. Dois formatos são aceitos:
 * `[concurso, "AAAA-MM-DD", [dezenas]]` e `{ concurso, data: "DD/MM/AAAA", resultado: [...] }`.
 */
const SOURCES: Record<HistoryModality, string> = {
  "mega-sena": "https://resultadomega.com.br/api/concursos.json",
  lotofacil: "https://raw.githubusercontent.com/eitchtee/loterias.json/main/data/lotofacil.json",
  quina: "https://raw.githubusercontent.com/eitchtee/loterias.json/main/data/quina.json",
};
const sourceUrl = (id: HistoryModality) => (id === "mega-sena" && process.env.ORACULO_DRAWS_URL) || SOURCES[id];

export function historyRange(id: HistoryModality): Range & { minPrizeHits: number; priceCents: number } {
  const m = getModality(id);
  const p = m.pools[0];
  return { min: p.min, max: p.max, drawn: p.drawn, minPrizeHits: minPrizeHits(id) ?? p.drawn, priceCents: m.priceCents };
}

const cache = new Map<HistoryModality, { at: number; draws: Draw[] }>();

/** Todos os concursos conhecidos, do primeiro ao último. */
export async function loadDraws(db: Db, id: HistoryModality = "mega-sena", fresh = false): Promise<Draw[]> {
  const hit = cache.get(id);
  if (!fresh && hit && Date.now() - hit.at < 60_000) return hit.draws;
  const base = BUNDLED[id];
  const lastBundled = base[base.length - 1].contest;
  const extra = (await db.query<{ contest: number; draw_date: string; numbers: number[] }>(
    `select contest, draw_date, numbers from draws where modality_id = $1 and contest > $2 order by contest`, [id, lastBundled])).rows;
  const draws = [...base];
  // Só entra o que continua a sequência: um buraco no meio distorceria os atrasos.
  for (const r of extra) {
    if (r.contest !== draws[draws.length - 1].contest + 1) break;
    draws.push({ contest: r.contest, date: r.draw_date, numbers: r.numbers });
  }
  cache.set(id, { at: Date.now(), draws });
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
  if (d.date < last.date) throw new ServiceError("A data não pode ser anterior à do último concurso.", 400, "data");
  await insert(db, id, d, "manual");
  cache.delete(id);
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
    const res = await fetch(sourceUrl(id), { signal: AbortSignal.timeout(15_000), headers: { accept: "application/json" }, cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    rows = await res.json();
  } catch {
    throw new ServiceError("A fonte dos resultados não respondeu. Tente mais tarde ou registre o concurso à mão.", 502, "fonte");
  }
  return applyRemote(db, id, rows);
}

function parseRow(r: unknown): Draw | null {
  if (Array.isArray(r)) {
    return Array.isArray(r[2]) ? { contest: Number(r[0]), date: String(r[1]), numbers: r[2].map(Number).sort((a, b) => a - b) } : null;
  }
  const o = r as { concurso?: unknown; data?: unknown; resultado?: unknown } | null;
  const br = typeof o?.data === "string" ? o.data.match(/^(\d{2})\/(\d{2})\/(\d{4})$/) : null;
  if (!o || !br || !Array.isArray(o.resultado)) return null;
  return { contest: Number(o.concurso), date: `${br[3]}-${br[2]}-${br[1]}`, numbers: o.resultado.map(Number).sort((a, b) => a - b) };
}

/** Valida e grava a lista vinda da fonte (separado da rede para poder ser testado). */
export async function applyRemote(db: Db, id: HistoryModality, rows: unknown): Promise<SyncResult> {
  const range = historyRange(id);
  const invalid = new ServiceError("A fonte dos resultados devolveu dados fora do formato esperado. Nada foi gravado.", 502, "fonte");
  if (!Array.isArray(rows) || rows.length > 50_000) throw invalid;
  const remote = new Map<number, Draw>();
  for (const r of rows) {
    const d = parseRow(r);
    if (!d) throw invalid;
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
    if (!next || next.date < last.date) break;
    await insert(db, id, next, "fonte");
    added.push(next);
    last = next;
  }
  cache.delete(id);
  return { added: added.length, last: last.contest, checkedBets: await conferBets(db, id, added) };
}

/** Busca os concursos novos de todas as modalidades com histórico; a falha de uma não impede as outras. */
export async function syncAll(db: Db): Promise<Record<string, SyncResult | { error: string }>> {
  const out: Record<string, SyncResult | { error: string }> = {};
  for (const id of HISTORY_MODALITIES) out[id] = await syncDraws(db, id).catch((e: Error) => ({ error: e.message }));
  return out;
}
