import "server-only";
import { randomUUID } from "node:crypto";
import { investigate, type AthenaReport } from "@/core/athena";
import { commitState, ensembleForecast, initialState, precisionSweep, reconstructState, TWIN, twinDraw, twinHistory, type PrecisionSweep } from "@/core/chronos";
import { decidePromotion, type Dataset, type EvaluationRecord, type PromotionDecision } from "@/core/evolution";
import { generateCausal, generateUniform, generateWeighted, type GeneratedGame } from "@/core/horizon";
import { sensitivityReport, type SensitivityReport } from "@/core/laplace";
import { sampleWithoutReplacement, seededRng, systemRng } from "@/core/math/rng";
import { getModality, hasModality, nextDrawDate, validateGame, type DrawResult, type Game } from "@/core/modalities";
import { BASELINE_MODEL_ID, evaluateModels, getModel, type QuantumReport } from "@/core/quantum";
import { aggregate, assertBeforeDraw, GENESIS_HASH, recordHash, scorePrediction, type AggregatePerformance, type PredictionPerformance, type ScoredObservation } from "@/core/veritas";
import type { User } from "./auth";
import { ENSEMBLE_MEMBERS, PRECISIONS, universeSeed } from "./config";
import type { Db } from "./db";
import { fetchOfficial } from "./official";

export type Environment = "real" | "ficcional";

export const hasPassed = (d: Date): boolean => d.getTime() <= Date.now();

export class ServiceError extends Error {
  constructor(message: string, readonly status = 400, readonly code = "invalido") {
    super(message);
  }
}

export interface ContestRow {
  id: string;
  environment: Environment;
  modality_id: string;
  contest_number: number;
  draw_at: Date;
  status: "aberto" | "apurado";
  result: DrawResult | null;
  result_source: string | null;
  state_commit: string | null;
  state_reveal: number[] | null;
  resolved_at: Date | null;
}

export interface PipelineStep {
  step: number;
  label: string;
  detail: string;
}

export interface PredictionMeta {
  pipeline: PipelineStep[];
  rng: string;
  disclaimer: string;
  costCurrency: string;
  ensemble?: { members: number; epsilon: number; agreement: number; twinVersion: string };
  stateCommit?: string;
  gameMethods: string[];
  ensembleFrequencies?: (number | null)[];
}

export interface PredictionRow {
  id: string;
  user_id: string;
  contest_id: string;
  environment: Environment;
  kind: "simulacao" | "previsao-ficcional";
  modality_id: string;
  contest_number: number;
  generated_at: Date;
  model_version: string;
  method: string;
  games: Game[];
  meta: PredictionMeta;
  cost_cents: number;
  prev_hash: string;
  record_hash: string;
  performance: PredictionPerformance | null;
  scored_at: Date | null;
  // Do concurso:
  draw_at: Date;
  contest_status: "aberto" | "apurado";
  result: DrawResult | null;
  result_source: string | null;
}

const PREDICTION_SELECT = `
  select p.*, c.draw_at, c.status as contest_status, c.result, c.result_source
    from predictions p join contests c on c.id = p.contest_id`;

// ───────────────────────── Concursos ─────────────────────────

export interface NextContest {
  environment: Environment;
  modalityId: string;
  contestNumber: number | null;
  drawAt: string;
  source: "simulador" | "oficial-api" | "registro-local" | "manual";
  note: string;
}

export async function nextContest(db: Db, environment: Environment, modalityId: string): Promise<NextContest> {
  const m = requireModality(modalityId);
  const open = (await db.query<ContestRow>(
    `select * from contests where environment = $1 and modality_id = $2 and status = 'aberto' and ($1 = 'ficcional' or draw_at > now())
      order by contest_number desc limit 1`, [environment, modalityId])).rows[0];
  const last = (await db.query<{ n: number | null }>(
    `select max(contest_number) as n from contests where environment = $1 and modality_id = $2`, [environment, modalityId])).rows[0].n;

  if (environment === "ficcional") {
    if (open) return { environment, modalityId, contestNumber: open.contest_number, drawAt: open.draw_at.toISOString(), source: "simulador", note: "Concurso aberto no universo simulado." };
    return { environment, modalityId, contestNumber: (last ?? 0) + 1, drawAt: nextDrawDate(m).toISOString(), source: "simulador", note: "Próximo concurso do universo simulado." };
  }

  const official = await fetchOfficial(m);
  if (official?.nextContestNumber) {
    const drawAt = official.nextDrawDate && official.nextDrawDate > new Date() ? official.nextDrawDate : nextDrawDate(m);
    return { environment, modalityId, contestNumber: official.nextContestNumber, drawAt: drawAt.toISOString(), source: "oficial-api", note: `Identificado pela API pública de ${m.operator}.` };
  }
  if (open) return { environment, modalityId, contestNumber: open.contest_number, drawAt: open.draw_at.toISOString(), source: "registro-local", note: "Concurso já registrado neste ORÁCULO. Confira o número na fonte oficial." };
  return {
    environment, modalityId,
    contestNumber: last ? last + 1 : null,
    drawAt: nextDrawDate(m).toISOString(),
    source: last ? "registro-local" : "manual",
    note: last
      ? "Fonte oficial indisponível. Número estimado a partir do último concurso registrado — confira antes de salvar."
      : "Fonte oficial indisponível. Informe o número do concurso conforme o operador; a data segue o calendário da modalidade.",
  };
}

function requireModality(id: string) {
  if (!hasModality(id)) throw new ServiceError("Modalidade desconhecida.", 404, "modalidade");
  return getModality(id);
}

// ───────────────────────── Orçamento ─────────────────────────

export interface BudgetStatus {
  limitCents: number | null;
  spentCents: number;
  remainingCents: number | null;
  block: boolean;
  monthStart: string;
  games: number;
}

export async function budgetStatus(db: Db, user: Pick<User, "id" | "monthly_budget_cents" | "budget_block">): Promise<BudgetStatus> {
  const { rows } = await db.query<{ spent: string | number; games: string | number; month_start: Date }>(
    `select coalesce(sum(cost_cents), 0) as spent,
            coalesce(sum(jsonb_array_length(games)), 0) as games,
            date_trunc('month', now()) as month_start
       from predictions
      where user_id = $1 and environment = 'real' and generated_at >= date_trunc('month', now())`, [user.id]);
  const spentCents = Number(rows[0].spent);
  const limitCents = user.monthly_budget_cents;
  return {
    limitCents,
    spentCents,
    remainingCents: limitCents === null ? null : limitCents - spentCents,
    block: user.budget_block,
    monthStart: rows[0].month_start.toISOString(),
    games: Number(rows[0].games),
  };
}

// ───────────────────────── HORIZON: consulta ─────────────────────────

export interface ConsultInput {
  modalityId: string;
  environment: Environment;
  quantity: number;
  contestNumber?: number;
  drawAt?: string;
  /** Precisão da Reconstrução Causal (apenas ficcional). */
  epsilon?: number;
}

export async function consult(db: Db, user: User, input: ConsultInput, now: Date = new Date()): Promise<PredictionRow> {
  const m = requireModality(input.modalityId);
  const env = input.environment;
  const pipeline: PipelineStep[] = [];
  const log = (label: string, detail: string) => pipeline.push({ step: pipeline.length + 1, label, detail });

  // 1. Identificar o concurso.
  const suggested = await nextContest(db, env, m.id);
  const contestNumber = env === "ficcional" ? suggested.contestNumber! : input.contestNumber ?? suggested.contestNumber;
  if (!contestNumber) throw new ServiceError("Informe o número do concurso.", 400, "concurso");
  let contest = (await db.query<ContestRow>(
    `select * from contests where environment = $1 and modality_id = $2 and contest_number = $3`, [env, m.id, contestNumber])).rows[0];
  const drawAt = contest?.draw_at ?? (input.drawAt ? new Date(input.drawAt) : new Date(suggested.drawAt));
  if (Number.isNaN(drawAt.getTime())) throw new ServiceError("Data do sorteio inválida.", 400, "data");
  try {
    assertBeforeDraw(now, drawAt, contest?.status === "apurado", env === "real");
  } catch (e) {
    throw new ServiceError((e as Error).message, 409, "vazamento");
  }

  const cost = m.currency === "BRL" && env === "real" ? m.priceCents * input.quantity : 0;
  if (env === "real" && user.monthly_budget_cents !== null && user.budget_block) {
    const b = await budgetStatus(db, user);
    if (b.spentCents + cost > user.monthly_budget_cents) {
      throw new ServiceError("Esta consulta ultrapassa o orçamento mensal que você definiu.", 402, "orcamento");
    }
  }

  let stateCommit: string | undefined;
  if (!contest) {
    if (env === "ficcional") stateCommit = commitState(initialState(universeSeed(), m.id, contestNumber));
    contest = (await db.query<ContestRow>(
      `insert into contests (environment, modality_id, contest_number, draw_at, state_commit)
       values ($1, $2, $3, $4, $5)
       on conflict (environment, modality_id, contest_number) do update set modality_id = excluded.modality_id
       returning *`, [env, m.id, contestNumber, drawAt, stateCommit ?? null])).rows[0];
  }
  stateCommit = contest.state_commit ?? undefined;
  log("Concurso identificado", `${m.name} nº ${contestNumber} · sorteio em ${drawAt.toISOString()} · origem: ${env === "ficcional" ? "simulador" : suggested.source}`);

  // 2. Consolidar informações anteriores ao sorteio.
  const history = (await db.query<{ result: DrawResult }>(
    `select result from contests where environment = $1 and modality_id = $2 and status = 'apurado' and contest_number < $3
      order by contest_number`, [env, m.id, contestNumber])).rows.map((r) => r.result[0][0]);
  log("Informações consolidadas", `${history.length} sorteio(s) anterior(es) apurado(s) neste ambiente; nenhum dado posterior ao concurso foi lido.`);

  // 3–4. Executar os modelos e gerar.
  const champion = (await db.query<{ id: string }>(
    `select id from model_versions where environment = $1 and status = 'campeao' limit 1`, [env])).rows[0]?.id
    ?? (env === "real" ? BASELINE_MODEL_ID : "causal-lorenz-v1");
  let games: GeneratedGame[];
  let method: string;
  const meta: PredictionMeta = {
    pipeline,
    rng: "CSPRNG do sistema (node:crypto)",
    costCurrency: m.currency,
    gameMethods: [],
    disclaimer: env === "real"
      ? "Combinação simulada por amostragem aleatória uniforme. Não há vantagem preditiva comprovada: a chance de acerto é exatamente a do acaso."
      : "Previsão ficcional. Vale apenas para o sorteio do universo simulado (gêmeo digital); não se refere a nenhum sorteio real.",
  };

  if (env === "real") {
    const model = getModel(champion);
    if (champion === BASELINE_MODEL_ID || !model) {
      games = generateUniform(m, input.quantity, systemRng);
      method = "amostragem-uniforme";
      log("Modelo executado", `${champion}: nenhum modelo demonstrou vantagem sobre o acaso; aplicada amostragem uniforme.`);
    } else {
      games = generateWeighted(m, input.quantity, model, history, systemRng);
      method = "modelo-ponderado";
      log("Modelo executado", `${champion}: modelo promovido pelo EVOLUTION com evidência registrada.`);
    }
  } else {
    const epsilon = input.epsilon ?? 0;
    if (!(PRECISIONS as readonly number[]).includes(epsilon)) throw new ServiceError("Precisão de reconstrução inválida.", 400, "precisao");
    const truth = initialState(universeSeed(), m.id, contestNumber);
    const salt = randomUUID();
    const observed = reconstructState(truth, epsilon, salt);
    const forecast = ensembleForecast(observed, epsilon, m, ENSEMBLE_MEMBERS, seededRng(`ensemble|${salt}`));
    games = generateCausal(m, input.quantity, forecast, systemRng);
    method = "reconstrucao-causal-ensemble";
    meta.ensemble = { members: forecast.members, epsilon, agreement: forecast.agreement, twinVersion: TWIN.version };
    meta.stateCommit = stateCommit;
    meta.ensembleFrequencies = games.map((g) => g.ensembleFrequency ?? null);
    log("Estado inicial reconstruído", `Precisão ε = ${epsilon === 0 ? "0 (exata)" : epsilon.toExponential(0)} · compromisso ${stateCommit?.slice(0, 12)}…`);
    log("Ensemble executado", `${forecast.members} trajetória(s) no ${TWIN.version} · ${forecast.candidates.length} combinação(ões) distinta(s) · concordância ${(forecast.agreement * 100).toFixed(0)}%`);
  }
  log("Combinações geradas", `${games.length} jogo(s) de ${m.pools.map((p) => `${p.pick} ${p.label.toLowerCase()}`).join(" + ")}.`);

  // 5–6. Validar e eliminar duplicatas (já garantido pelo HORIZON; conferido de novo aqui).
  for (const g of games) {
    const errors = validateGame(m, g.numbers);
    if (errors.length) throw new ServiceError(`Falha de validação: ${errors.join("; ")}`, 500, "validacao");
  }
  log("Validação concluída", `Quantidade, intervalo ${m.pools.map((p) => `${p.min}–${p.max}`).join(" / ")} e unicidade conferidos; 0 duplicata(s) no conjunto final.`);
  meta.gameMethods = games.map((g) => g.method);

  // 7. Registrar antes do sorteio (VERITAS).
  const prevHash = (await db.query<{ record_hash: string }>(
    `select record_hash from predictions where user_id = $1 order by generated_at desc, id desc limit 1`, [user.id])).rows[0]?.record_hash ?? GENESIS_HASH;
  const numbers = games.map((g) => g.numbers);
  const generatedAt = now.toISOString();
  const hash = recordHash({ prevHash, userId: user.id, environment: env, modalityId: m.id, contestNumber, generatedAt, modelVersion: champion, method, games: numbers });
  log("Registro selado", `SHA-256 ${hash.slice(0, 16)}… encadeado a ${prevHash === GENESIS_HASH ? "GENESIS" : prevHash.slice(0, 12) + "…"} em ${generatedAt}.`);

  const { rows } = await db.query<{ id: string }>(
    `insert into predictions (user_id, contest_id, environment, kind, modality_id, contest_number, generated_at,
                              model_version, method, games, meta, cost_cents, prev_hash, record_hash)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb, $12, $13, $14) returning id`,
    [user.id, contest.id, env, env === "real" ? "simulacao" : "previsao-ficcional", m.id, contestNumber, generatedAt,
      champion, method, JSON.stringify(numbers), JSON.stringify(meta), cost, prevHash, hash]);
  return (await getPrediction(db, user.id, rows[0].id))!;
}

export async function getPrediction(db: Db, userId: string, id: string): Promise<PredictionRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await db.query<PredictionRow>(`${PREDICTION_SELECT} where p.id = $1 and p.user_id = $2`, [id, userId])).rows[0] ?? null;
}

export async function listPredictions(db: Db, userId: string, limit = 100): Promise<PredictionRow[]> {
  return (await db.query<PredictionRow>(`${PREDICTION_SELECT} where p.user_id = $1 order by p.generated_at desc, p.id desc limit $2`, [userId, limit])).rows;
}

// ───────────────────────── VERITAS: apuração ─────────────────────────

export async function resolveContest(db: Db, contestId: string, manual?: DrawResult, now: Date = new Date()): Promise<ContestRow> {
  const contest = (await db.query<ContestRow>(`select * from contests where id = $1`, [contestId])).rows[0];
  if (!contest) throw new ServiceError("Concurso não encontrado.", 404, "concurso");
  if (contest.status === "apurado") throw new ServiceError("Este concurso já foi apurado.", 409, "apurado");
  const m = getModality(contest.modality_id);

  let result: DrawResult;
  let source: string;
  let reveal: number[] | null = null;
  if (contest.environment === "ficcional") {
    const state = initialState(universeSeed(), m.id, contest.contest_number);
    if (contest.state_commit && commitState(state) !== contest.state_commit) {
      throw new ServiceError("O estado do simulador não confere com o compromisso registrado.", 500, "commit");
    }
    result = twinDraw(state, m);
    source = "simulador";
    reveal = state;
  } else {
    if (now.getTime() < contest.draw_at.getTime()) {
      throw new ServiceError("O sorteio ainda não ocorreu. A apuração só é possível após a data do sorteio.", 409, "cedo");
    }
    const official = await fetchOfficial(m, contest.contest_number);
    if (official?.result && official.contestNumber === contest.contest_number) {
      result = official.result;
      source = "oficial-api";
    } else if (manual) {
      result = manual.map((g) => g.map((nums) => [...nums].sort((a, b) => a - b)));
      source = "oficial-manual";
    } else {
      throw new ServiceError("Resultado oficial indisponível automaticamente. Informe as dezenas publicadas pelo operador.", 422, "manual");
    }
  }
  if (result.length !== m.drawsPerContest) throw new ServiceError(`Esperado(s) ${m.drawsPerContest} sorteio(s).`, 400, "resultado");
  for (const g of result) {
    const errors = validateGame(m, g, "sorteio");
    if (errors.length) throw new ServiceError(`Resultado inválido: ${errors.join("; ")}`, 400, "resultado");
  }

  const updated = (await db.query<ContestRow>(
    `update contests set status = 'apurado', result = $2::jsonb, result_source = $3, state_reveal = $4::jsonb, resolved_at = $5
      where id = $1 and status = 'aberto' returning *`,
    [contest.id, JSON.stringify(result), source, reveal ? JSON.stringify(reveal) : null, now])).rows[0];
  if (!updated) throw new ServiceError("Este concurso já foi apurado.", 409, "apurado");

  const pending = (await db.query<{ id: string; games: Game[] }>(
    `select id, games from predictions where contest_id = $1 and performance is null`, [contest.id])).rows;
  for (const p of pending) {
    await db.query(`update predictions set performance = $2::jsonb, scored_at = $3 where id = $1`,
      [p.id, JSON.stringify(scorePrediction(m, p.games, result)), now]);
  }
  return updated;
}

export interface PerformanceSummary {
  environment: Environment;
  records: number;
  pendingRecords: number;
  scoredGames: number;
  aggregate: AggregatePerformance;
  bestHits: { modalityId: string; hits: number; max: number } | null;
}

export async function performanceSummary(db: Db, userId: string): Promise<PerformanceSummary[]> {
  const rows = (await db.query<Pick<PredictionRow, "environment" | "modality_id" | "performance">>(
    `select environment, modality_id, performance from predictions where user_id = $1`, [userId])).rows;
  return (["real", "ficcional"] as Environment[]).map((environment) => {
    const mine = rows.filter((r) => r.environment === environment);
    const obs: ScoredObservation[] = [];
    let best: PerformanceSummary["bestHits"] = null;
    let scoredGames = 0;
    for (const r of mine) {
      if (!r.performance) continue;
      scoredGames += r.performance.scores.length;
      for (const s of r.performance.scores) for (const h of s.hits) obs.push({ modalityId: r.modality_id, hits: h[0] });
      if (!best || r.performance.bestHits / r.performance.maxHits > best.hits / best.max) {
        best = { modalityId: r.modality_id, hits: r.performance.bestHits, max: r.performance.maxHits };
      }
    }
    return {
      environment,
      records: mine.length,
      pendingRecords: mine.filter((r) => !r.performance).length,
      scoredGames,
      aggregate: aggregate(obs, getModality),
      bestHits: best,
    };
  });
}

/** Recalcula a cadeia de hashes do usuário e aponta qualquer adulteração. */
export async function verifyChain(db: Db, userId: string): Promise<{ ok: boolean; records: number; brokenAt: string | null }> {
  const rows = (await db.query<PredictionRow>(
    `select * from predictions where user_id = $1 order by generated_at asc, id asc`, [userId])).rows;
  let prev = GENESIS_HASH;
  for (const r of rows) {
    const expected = recordHash({
      prevHash: prev, userId: r.user_id, environment: r.environment, modalityId: r.modality_id, contestNumber: r.contest_number,
      generatedAt: new Date(r.generated_at).toISOString(), modelVersion: r.model_version, method: r.method, games: r.games,
    });
    if (r.prev_hash !== prev || r.record_hash !== expected) return { ok: false, records: rows.length, brokenAt: r.id };
    prev = r.record_hash;
  }
  return { ok: true, records: rows.length, brokenAt: null };
}

// ───────────────────────── Conta ─────────────────────────

export async function updateAccount(db: Db, userId: string, patch: { name?: string; defaultEnvironment?: Environment; playSequence?: boolean }): Promise<void> {
  await db.query(
    `update users set name = coalesce($2, name), default_environment = coalesce($3, default_environment), play_sequence = coalesce($4, play_sequence) where id = $1`,
    [userId, patch.name?.trim() || null, patch.defaultEnvironment ?? null, patch.playSequence ?? null]);
}

export async function updateBudget(db: Db, userId: string, limitCents: number | null, block: boolean): Promise<void> {
  await db.query(`update users set monthly_budget_cents = $2, budget_block = $3 where id = $1`, [userId, limitCents, block]);
}

// ───────────────────────── Laboratório ─────────────────────────

export const LAB_HISTORY_SIZE = 1000;

export async function labHistory(db: Db, modalityId: string, dataset: Dataset, seed: string): Promise<number[][]> {
  const m = requireModality(modalityId);
  const p = m.pools[0];
  if (dataset === "gemeo-digital") return twinHistory(m, LAB_HISTORY_SIZE, `lab|${seed}`);
  if (dataset === "controle-uniforme") {
    const rng = seededRng(`controle|${seed}|${m.id}`);
    return Array.from({ length: LAB_HISTORY_SIZE }, () => sampleWithoutReplacement(rng, p.min, p.max, p.drawn));
  }
  return (await db.query<{ result: DrawResult }>(
    `select result from contests where environment = 'real' and modality_id = $1 and status = 'apurado' order by contest_number`, [modalityId]))
    .rows.map((r) => r.result[0][0]);
}

export function labSensitivity(modalityId: string, epsilon: number, seed: string): SensitivityReport {
  requireModality(modalityId);
  return sensitivityReport(initialState(`lab|${seed}`, modalityId, 1), epsilon);
}

export function labPrecision(modalityId: string, seed: string): PrecisionSweep {
  return precisionSweep(requireModality(modalityId), [0, 1e-12, 1e-9, 1e-6, 1e-3, 1], 200, `lab|${seed}`);
}

export async function labHypotheses(db: Db, modalityId: string, dataset: Dataset, seed: string): Promise<AthenaReport> {
  const p = requireModality(modalityId).pools[0];
  return investigate(await labHistory(db, modalityId, dataset, seed), p.min, p.max);
}

export interface ModelsLabResult {
  report: QuantumReport;
  decisions: PromotionDecision[];
}

/** Avalia os modelos, grava o histórico (EVOLUTION) e devolve as decisões. */
export async function labModels(db: Db, userId: string, modalityId: string, dataset: Dataset, seed: string): Promise<ModelsLabResult> {
  const m = requireModality(modalityId);
  const p = m.pools[0];
  const history = await labHistory(db, modalityId, dataset, seed);
  const report = evaluateModels(history, p.min, p.max, p.pick, `quantum|${seed}`);
  const decisions: PromotionDecision[] = [];
  for (const row of report.rows) {
    if (row.verdict === "referencia" || row.n === 0) continue;
    const previous = (await db.query<{ model_version: string; dataset: Dataset; n: number; mean_hits: number; chance_mean_hits: number; z: number; p_adjusted: number }>(
      `select model_version, dataset, n, mean_hits, chance_mean_hits, z, p_adjusted from evaluations where model_version = $1`, [row.modelId])).rows
      .map((e): EvaluationRecord => ({ modelVersion: e.model_version, dataset: e.dataset, n: e.n, meanHits: e.mean_hits, chanceMeanHits: e.chance_mean_hits, z: e.z, pAdjusted: e.p_adjusted }));
    const current: EvaluationRecord = { modelVersion: row.modelId, dataset, n: row.n, meanHits: row.meanHits, chanceMeanHits: row.chanceMeanHits, z: row.z, pAdjusted: row.pAdjusted };
    const decision = decidePromotion(row.modelId, [...previous, current]);
    decisions.push(decision);
    await db.query(
      `insert into evaluations (model_version, dataset, modality_id, n, mean_hits, chance_mean_hits, z, p_adjusted, verdict, decision, run_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [row.modelId, dataset, modalityId, row.n, row.meanHits, row.chanceMeanHits, row.z, row.pAdjusted, row.verdict, decision.reason, userId]);
    // A troca de campeão não é automática: uma promoção recomendada precisa de revisão humana independente.
  }
  return { report, decisions };
}

export interface ModelVersionRow {
  id: string;
  name: string;
  environment: Environment;
  status: "campeao" | "desafiante" | "aposentado";
  description: string;
  evaluations: number;
  last_run_at: Date | null;
}

export async function modelVersions(db: Db): Promise<ModelVersionRow[]> {
  return (await db.query<ModelVersionRow>(
    `select mv.id, mv.name, mv.environment, mv.status, mv.description,
            count(e.id)::int as evaluations, max(e.run_at) as last_run_at
       from model_versions mv left join evaluations e on e.model_version = mv.id
      group by mv.id order by mv.environment, mv.status, mv.id`)).rows;
}
