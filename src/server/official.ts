import "server-only";
import type { DrawResult, Modality } from "@/core/modalities";

/**
 * Consulta à API pública de resultados da Caixa. A rede pode estar
 * indisponível ou bloqueada: toda falha devolve `null` e a aplicação
 * segue com entrada manual, sem inventar dados.
 */
const BASE = "https://servicebus2.caixa.gov.br/portaldeloterias/api";

export interface OfficialContest {
  contestNumber: number;
  drawDate: Date | null;
  result: DrawResult | null;
  nextContestNumber: number | null;
  nextDrawDate: Date | null;
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function parseBrDate(s: unknown, time: string): Date | null {
  if (typeof s !== "string") return null;
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  // Horário de Brasília (UTC−3, sem horário de verão desde 2019).
  return new Date(`${m[3]}-${m[2]}-${m[1]}T${time}:00-03:00`);
}

const toNumbers = (xs: unknown): number[] | null =>
  Array.isArray(xs) && xs.length ? xs.map((x) => Number(String(x).trim())).sort((a, b) => a - b) : null;

export function parseOfficial(m: Modality, data: Record<string, unknown>): OfficialContest | null {
  const contestNumber = Number(data.numero);
  if (!Number.isInteger(contestNumber) || contestNumber <= 0) return null;
  const draws: DrawResult = [];
  const sources = [data.listaDezenas, data.listaDezenasSegundoSorteio].slice(0, m.drawsPerContest);
  for (const src of sources) {
    const mainNums = toNumbers(src);
    if (!mainNums) break;
    const game = [mainNums];
    for (const p of m.pools.slice(1)) {
      if (p.id === "trevos") {
        const t = toNumbers(data.trevosSorteados);
        if (t) game.push(t);
      } else if (p.id === "mes") {
        const idx = MONTHS.indexOf(String(data.nomeTimeCoracaoMesSorte ?? "").trim().toLowerCase());
        if (idx >= 0) game.push([idx + 1]);
      }
    }
    if (game.length === m.pools.length) draws.push(game);
  }
  return {
    contestNumber,
    drawDate: parseBrDate(data.dataApuracao, m.drawTime),
    result: draws.length === m.drawsPerContest ? draws : null,
    nextContestNumber: Number.isInteger(Number(data.numeroConcursoProximo)) && Number(data.numeroConcursoProximo) > 0 ? Number(data.numeroConcursoProximo) : null,
    nextDrawDate: parseBrDate(data.dataProximoConcurso, m.drawTime),
  };
}

export async function fetchOfficial(m: Modality, contestNumber?: number): Promise<OfficialContest | null> {
  if (!m.officialApiSlug || process.env.ORACULO_OFFLINE === "1") return null;
  try {
    const res = await fetch(`${BASE}/${m.officialApiSlug}/${contestNumber ?? ""}`, {
      signal: AbortSignal.timeout(4000),
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return parseOfficial(m, (await res.json()) as Record<string, unknown>);
  } catch {
    return null;
  }
}

/** Diagnóstico: código HTTP (ou erro de rede) da API do operador, sem interpretar o corpo. */
export async function probeOfficial(m: Modality): Promise<{ status: number | null; error: string | null; parsed: boolean }> {
  if (!m.officialApiSlug) return { status: null, error: "sem API", parsed: false };
  try {
    const res = await fetch(`${BASE}/${m.officialApiSlug}/`, { signal: AbortSignal.timeout(6000), headers: { accept: "application/json" }, cache: "no-store" });
    const data = res.ok ? ((await res.json().catch(() => null)) as Record<string, unknown> | null) : null;
    return { status: res.status, error: null, parsed: !!(data && parseOfficial(m, data)?.nextContestNumber) };
  } catch (e) {
    const err = e as Error & { cause?: { code?: string } };
    return { status: null, error: err.cause?.code ?? err.name, parsed: false };
  }
}
