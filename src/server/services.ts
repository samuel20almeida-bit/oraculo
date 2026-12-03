import "server-only";
import { randomInt } from "node:crypto";
import { investigate, type AthenaReport } from "@/core/athena";
import { initialState, precisionSweep, twinHistory, type PrecisionSweep } from "@/core/chronos";
import { decidePromotion, type Dataset, type EvaluationRecord, type PromotionDecision } from "@/core/evolution";
import { sensitivityReport, type SensitivityReport } from "@/core/laplace";
import { sampleWithoutReplacement, seededRng, sha256Hex, systemRng } from "@/core/math/rng";
import { getModality, hasModality, type Game } from "@/core/modalities";
import { monteCarlo, type MonteCarloReport } from "@/core/montecarlo";
import { evaluateModels, type QuantumReport } from "@/core/quantum";
import { runSimulation, type PoolMath, type Stage } from "@/core/simulation";
import type { Db } from "./db";

export class ServiceError extends Error {
  constructor(message: string, readonly status = 400, readonly code = "invalido") {
    super(message);
  }
}

function requireModality(id: string) {
  if (!hasModality(id)) throw new ServiceError("Modalidade desconhecida.", 404, "modalidade");
  return getModality(id);
}

// ───────────────────────── Simulações ─────────────────────────

export interface SimulationRow {
  id: string;
  user_id: string;
  /** Identificador do experimento. */
  code: string;
  modality_id: string;
  created_at: Date;
  combination: Game;
  space: string;
  odds_numerator: string;
  odds_denominator: string;
  one_in: string;
  probability: number;
  pools: PoolMath[];
  stages: Stage[];
  engine_version: string;
  prev_hash: string;
  record_hash: string;
  saved: boolean;
}

export const GENESIS_HASH = "GENESIS";
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // sem 0/O e 1/I

/** Identificador legível do experimento: LPX-XXXX-XXXX (40 bits aleatórios). */
export function experimentCode(): string {
  const part = () => Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  return `LPX-${part()}-${part()}`;
}

export function simulationHash(r: Pick<SimulationRow, "prev_hash" | "user_id" | "code" | "modality_id" | "combination" | "space" | "engine_version"> & { created_at: string }): string {
  return sha256Hex(JSON.stringify([r.prev_hash, r.user_id, r.code, r.modality_id, r.created_at, r.combination, r.space, r.engine_version]));
}

/** Executa os quatro estágios e registra o resultado. */
export async function startSimulation(db: Db, userId: string, modalityId: string, now: Date = new Date()): Promise<SimulationRow> {
  const m = requireModality(modalityId);
  const result = runSimulation(m, systemRng);
  const prev = (await db.query<{ record_hash: string }>(
    `select record_hash from simulations where user_id = $1 order by seq desc limit 1`, [userId])).rows[0]?.record_hash ?? GENESIS_HASH;
  const code = experimentCode();
  const createdAt = now.toISOString();
  const hash = simulationHash({
    prev_hash: prev, user_id: userId, code, modality_id: m.id, created_at: createdAt,
    combination: result.combination, space: result.space, engine_version: result.engineVersion,
  });
  const { rows } = await db.query<SimulationRow>(
    `insert into simulations (user_id, code, modality_id, created_at, combination, space, odds_numerator, odds_denominator,
                              one_in, probability, pools, stages, engine_version, prev_hash, record_hash)
     values ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb, $13, $14, $15) returning *`,
    [userId, code, m.id, createdAt, JSON.stringify(result.combination), result.space, result.oddsNumerator, result.oddsDenominator,
      result.oneIn, result.probability, JSON.stringify(result.pools), JSON.stringify(result.stages), result.engineVersion, prev, hash]);
  return rows[0];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getSimulation(db: Db, userId: string, id: string): Promise<SimulationRow | null> {
  if (!UUID.test(id)) return null;
  return (await db.query<SimulationRow>(`select * from simulations where id = $1 and user_id = $2`, [id, userId])).rows[0] ?? null;
}

export async function listSimulations(db: Db, userId: string, opts: { savedOnly?: boolean; limit?: number } = {}): Promise<SimulationRow[]> {
  return (await db.query<SimulationRow>(
    `select * from simulations where user_id = $1 and ($2::boolean is not true or saved) order by seq desc limit $3`,
    [userId, opts.savedOnly ?? false, opts.limit ?? 200])).rows;
}

export async function setSaved(db: Db, userId: string, id: string, saved: boolean): Promise<SimulationRow> {
  if (!UUID.test(id)) throw new ServiceError("Registro não encontrado.", 404, "registro");
  const row = (await db.query<SimulationRow>(
    `update simulations set saved = $3 where id = $1 and user_id = $2 returning *`, [id, userId, saved])).rows[0];
  if (!row) throw new ServiceError("Registro não encontrado.", 404, "registro");
  return row;
}

/** Recalcula a cadeia de hashes do usuário e aponta qualquer adulteração. */
export async function verifyLedger(db: Db, userId: string): Promise<{ ok: boolean; records: number; brokenAt: string | null }> {
  const rows = (await db.query<SimulationRow>(`select * from simulations where user_id = $1 order by seq asc`, [userId])).rows;
  let prev = GENESIS_HASH;
  for (const r of rows) {
    const expected = simulationHash({ ...r, prev_hash: prev, created_at: new Date(r.created_at).toISOString() });
    if (r.prev_hash !== prev || r.record_hash !== expected) return { ok: false, records: rows.length, brokenAt: r.code };
    prev = r.record_hash;
  }
  return { ok: true, records: rows.length, brokenAt: null };
}

// ───────────────────────── Conta ─────────────────────────

export interface Preferences {
  name?: string;
  /** Exibir a Sequência Laplace animada. */
  playSequence?: boolean;
  reduceMotion?: boolean;
  sound?: boolean;
  haptics?: boolean;
  /** Lembretes de prazo por e-mail. */
  remindEmail?: boolean;
}

export async function updateAccount(db: Db, userId: string, p: Preferences): Promise<void> {
  await db.query(
    `update users set name = coalesce($2, name), play_sequence = coalesce($3, play_sequence),
            reduce_motion = coalesce($4, reduce_motion), sound = coalesce($5, sound), haptics = coalesce($6, haptics),
            remind_email = coalesce($7, remind_email)
      where id = $1`,
    [userId, p.name?.trim() || null, p.playSequence ?? null, p.reduceMotion ?? null, p.sound ?? null, p.haptics ?? null, p.remindEmail ?? null]);
}

// ───────────────────────── Laboratório ─────────────────────────

export const LAB_HISTORY_SIZE = 1000;

export function labMonteCarlo(modalityId: string, trials: number, seed: string): MonteCarloReport {
  try {
    return monteCarlo(requireModality(modalityId), trials, seed);
  } catch (e) {
    if (e instanceof RangeError) throw new ServiceError(e.message, 400, "experimentos");
    throw e;
  }
}

/** Históricos sintéticos e reproduzíveis — nunca resultados reais. */
export function labHistory(modalityId: string, dataset: Dataset, seed: string): number[][] {
  const m = requireModality(modalityId);
  const p = m.pools[0];
  if (dataset === "gemeo-digital") return twinHistory(m, LAB_HISTORY_SIZE, `lab|${seed}`);
  const rng = seededRng(`controle|${seed}|${m.id}`);
  return Array.from({ length: LAB_HISTORY_SIZE }, () => sampleWithoutReplacement(rng, p.min, p.max, p.drawn));
}

export function labSensitivity(modalityId: string, epsilon: number, seed: string): SensitivityReport {
  requireModality(modalityId);
  return sensitivityReport(initialState(`lab|${seed}`, modalityId, 1), epsilon);
}

export function labPrecision(modalityId: string, seed: string): PrecisionSweep {
  return precisionSweep(requireModality(modalityId), [0, 1e-12, 1e-9, 1e-6, 1e-3, 1], 200, `lab|${seed}`);
}

export function labHypotheses(modalityId: string, dataset: Dataset, seed: string): AthenaReport {
  const p = requireModality(modalityId).pools[0];
  return investigate(labHistory(modalityId, dataset, seed), p.min, p.max);
}

export interface ModelsLabResult {
  report: QuantumReport;
  decisions: PromotionDecision[];
}

/** Avalia estratégias baseadas em histórico contra a amostragem uniforme e grava o resultado. */
export async function labModels(db: Db, userId: string, modalityId: string, dataset: Dataset, seed: string): Promise<ModelsLabResult> {
  const p = requireModality(modalityId).pools[0];
  const report = evaluateModels(labHistory(modalityId, dataset, seed), p.min, p.max, p.pick, `quantum|${seed}`);
  const decisions: PromotionDecision[] = [];
  for (const row of report.rows) {
    if (row.verdict === "referencia" || row.n === 0) continue;
    const current: EvaluationRecord = { modelVersion: row.modelId, dataset, n: row.n, meanHits: row.meanHits, chanceMeanHits: row.chanceMeanHits, z: row.z, pAdjusted: row.pAdjusted };
    // Dados sintéticos nunca justificam trocar a amostragem uniforme.
    const decision = decidePromotion(row.modelId, [current]);
    decisions.push(decision);
    await db.query(
      `insert into evaluations (model_version, dataset, modality_id, n, mean_hits, chance_mean_hits, z, p_adjusted, verdict, decision, run_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [row.modelId, dataset, modalityId, row.n, row.meanHits, row.chanceMeanHits, row.z, row.pAdjusted, row.verdict, decision.reason, userId]);
  }
  return { report, decisions };
}
