import type { Game, Modality, Pool } from "./types";

const CAIXA = "Caixa Econômica Federal";
const CAIXA_SOURCE = "https://loterias.caixa.gov.br";
const VERIFIED = "2026-12-02";

const main = (min: number, max: number, pick: number, drawn: number): Pool => ({
  id: "dezenas",
  label: "Dezenas",
  min,
  max,
  pick,
  drawn,
  pad: 2,
});

/**
 * Regras conferidas em 02/12/2026. Preços conforme reajuste de julho/2025
 * (confirmado por levantamentos de 2026). Preços e calendário mudam por
 * decisão do operador: confira a fonte oficial antes de qualquer aposta.
 */
const definitions: Modality[] = [
  {
    id: "mega-sena",
    name: "Mega-Sena",
    country: "BR",
    operator: CAIXA,
    pools: [main(1, 60, 6, 6)],
    drawsPerContest: 1,
    priceCents: 600,
    currency: "BRL",
    drawWeekdays: [2, 4, 6],
    drawTime: "21:00",
    timeZone: "America/Sao_Paulo",
    officialApiSlug: "megasena",
    rulesVerifiedAt: VERIFIED,
    rulesSource: `${CAIXA_SOURCE}/Paginas/Mega-Sena.aspx`,
  },
  {
    id: "lotofacil",
    name: "Lotofácil",
    country: "BR",
    operator: CAIXA,
    pools: [main(1, 25, 15, 15)],
    drawsPerContest: 1,
    priceCents: 350,
    currency: "BRL",
    drawWeekdays: [1, 2, 3, 4, 5, 6],
    drawTime: "21:00",
    timeZone: "America/Sao_Paulo",
    officialApiSlug: "lotofacil",
    rulesVerifiedAt: VERIFIED,
    rulesSource: `${CAIXA_SOURCE}/Paginas/Lotofacil.aspx`,
  },
  {
    id: "quina",
    name: "Quina",
    country: "BR",
    operator: CAIXA,
    pools: [main(1, 80, 5, 5)],
    drawsPerContest: 1,
    priceCents: 300,
    currency: "BRL",
    drawWeekdays: [1, 2, 3, 4, 5, 6],
    drawTime: "21:00",
    timeZone: "America/Sao_Paulo",
    officialApiSlug: "quina",
    rulesVerifiedAt: VERIFIED,
    rulesSource: `${CAIXA_SOURCE}/Paginas/Quina.aspx`,
  },
  {
    id: "dupla-sena",
    name: "Dupla Sena",
    country: "BR",
    operator: CAIXA,
    pools: [main(1, 50, 6, 6)],
    drawsPerContest: 2,
    priceCents: 300,
    currency: "BRL",
    drawWeekdays: [1, 3, 5],
    drawTime: "21:00",
    timeZone: "America/Sao_Paulo",
    officialApiSlug: "duplasena",
    rulesVerifiedAt: VERIFIED,
    rulesSource: `${CAIXA_SOURCE}/Paginas/Dupla-Sena.aspx`,
    notes: "Cada aposta concorre em dois sorteios do mesmo concurso.",
  },
  {
    id: "lotomania",
    name: "Lotomania",
    country: "BR",
    operator: CAIXA,
    pools: [{ ...main(0, 99, 50, 20) }],
    drawsPerContest: 1,
    priceCents: 300,
    currency: "BRL",
    drawWeekdays: [1, 3, 5],
    drawTime: "21:00",
    timeZone: "America/Sao_Paulo",
    officialApiSlug: "lotomania",
    rulesVerifiedAt: VERIFIED,
    rulesSource: `${CAIXA_SOURCE}/Paginas/Lotomania.aspx`,
    notes: "A aposta marca 50 números de 00 a 99; são sorteados 20.",
  },
  {
    id: "mais-milionaria",
    name: "+Milionária",
    country: "BR",
    operator: CAIXA,
    pools: [
      main(1, 50, 6, 6),
      { id: "trevos", label: "Trevos", min: 1, max: 6, pick: 2, drawn: 2, pad: 1 },
    ],
    drawsPerContest: 1,
    priceCents: 600,
    currency: "BRL",
    drawWeekdays: [3, 6],
    drawTime: "21:00",
    timeZone: "America/Sao_Paulo",
    officialApiSlug: "maismilionaria",
    rulesVerifiedAt: VERIFIED,
    rulesSource: `${CAIXA_SOURCE}/Paginas/Mais-Milionaria.aspx`,
  },
  {
    id: "dia-de-sorte",
    name: "Dia de Sorte",
    country: "BR",
    operator: CAIXA,
    pools: [
      main(1, 31, 7, 7),
      {
        id: "mes",
        label: "Mês de Sorte",
        min: 1,
        max: 12,
        pick: 1,
        drawn: 1,
        pad: 2,
        valueLabels: {
          1: "Janeiro", 2: "Fevereiro", 3: "Março", 4: "Abril", 5: "Maio", 6: "Junho",
          7: "Julho", 8: "Agosto", 9: "Setembro", 10: "Outubro", 11: "Novembro", 12: "Dezembro",
        },
      },
    ],
    drawsPerContest: 1,
    priceCents: 250,
    currency: "BRL",
    drawWeekdays: [2, 4, 6],
    drawTime: "21:00",
    timeZone: "America/Sao_Paulo",
    officialApiSlug: "diadesorte",
    rulesVerifiedAt: VERIFIED,
    rulesSource: `${CAIXA_SOURCE}/Paginas/Dia-de-Sorte.aspx`,
  },
  {
    id: "powerball",
    name: "Powerball",
    country: "US",
    operator: "Multi-State Lottery Association",
    pools: [
      { id: "brancas", label: "Bolas brancas", min: 1, max: 69, pick: 5, drawn: 5, pad: 2 },
      { id: "powerball", label: "Powerball", min: 1, max: 26, pick: 1, drawn: 1, pad: 2 },
    ],
    drawsPerContest: 1,
    priceCents: 200,
    currency: "USD",
    drawWeekdays: [1, 3, 6],
    drawTime: "22:59",
    timeZone: "America/New_York",
    rulesVerifiedAt: VERIFIED,
    rulesSource: "https://www.powerball.com/powerball-prize-chart",
  },
  {
    id: "euromillions",
    name: "EuroMillions",
    country: "EU",
    operator: "Services aux Loteries en Europe",
    pools: [
      { id: "numeros", label: "Números", min: 1, max: 50, pick: 5, drawn: 5, pad: 2 },
      { id: "estrelas", label: "Estrelas", min: 1, max: 12, pick: 2, drawn: 2, pad: 2 },
    ],
    drawsPerContest: 1,
    priceCents: 250,
    currency: "EUR",
    drawWeekdays: [2, 5],
    drawTime: "21:00",
    timeZone: "Europe/Paris",
    rulesVerifiedAt: VERIFIED,
    rulesSource: "https://www.euro-millions.com/rules",
  },
];

const registry = new Map<string, Modality>();

export function registerModality(m: Modality): void {
  const problems = validateModalityDefinition(m);
  if (problems.length) throw new Error(`Modalidade inválida (${m.id}): ${problems.join("; ")}`);
  registry.set(m.id, m);
}

export function validateModalityDefinition(m: Modality): string[] {
  const problems: string[] = [];
  if (!m.pools.length) problems.push("sem pools");
  for (const p of m.pools) {
    const size = p.max - p.min + 1;
    if (size <= 0) problems.push(`${p.id}: intervalo vazio`);
    if (p.pick < 1 || p.pick > size) problems.push(`${p.id}: pick fora do intervalo`);
    if (p.drawn < 1 || p.drawn > size) problems.push(`${p.id}: drawn fora do intervalo`);
  }
  if (m.drawsPerContest < 1) problems.push("drawsPerContest < 1");
  if (m.priceCents < 0) problems.push("preço negativo");
  if (!m.drawWeekdays.length) problems.push("sem dias de sorteio");
  return problems;
}

definitions.forEach(registerModality);

export function listModalities(): Modality[] {
  return [...registry.values()];
}

export function getModality(id: string): Modality {
  const m = registry.get(id);
  if (!m) throw new Error(`Modalidade desconhecida: ${id}`);
  return m;
}

export function hasModality(id: string): boolean {
  return registry.has(id);
}

export function poolSize(p: Pool): number {
  return p.max - p.min + 1;
}

/** Valida um jogo contra as regras: quantidade, intervalo e unicidade. */
export function validateGame(m: Modality, game: Game, mode: "aposta" | "sorteio" = "aposta"): string[] {
  const errors: string[] = [];
  if (!Array.isArray(game) || game.length !== m.pools.length) {
    return [`esperados ${m.pools.length} grupo(s) de números`];
  }
  m.pools.forEach((p, i) => {
    const nums = game[i];
    const expected = mode === "aposta" ? p.pick : p.drawn;
    if (!Array.isArray(nums) || nums.length !== expected) {
      errors.push(`${p.label}: esperados ${expected} números, recebidos ${nums?.length ?? 0}`);
      return;
    }
    if (new Set(nums).size !== nums.length) errors.push(`${p.label}: números repetidos`);
    for (const n of nums) {
      if (!Number.isInteger(n) || n < p.min || n > p.max) {
        errors.push(`${p.label}: ${n} fora do intervalo ${p.min}–${p.max}`);
      }
    }
  });
  return errors;
}

export function gameKey(game: Game): string {
  return game.map((nums) => [...nums].sort((a, b) => a - b).join(",")).join("|");
}

export function normalizeGame(game: Game): Game {
  return game.map((nums) => [...nums].sort((a, b) => a - b));
}

export function formatNumber(p: Pool, n: number): string {
  return String(n).padStart(p.pad, "0");
}

export function formatGame(m: Modality, game: Game): string {
  return m.pools
    .map((p, i) => {
      const body = game[i].map((n) => p.valueLabels?.[n] ?? formatNumber(p, n)).join(" - ");
      return i === 0 ? body : `${p.label}: ${body}`;
    })
    .join("  +  ");
}

/** Próxima data de sorteio (>= `from`) conforme o calendário da modalidade. */
export function nextDrawDate(m: Modality, from: Date = new Date()): Date {
  const [hh, mm] = m.drawTime.split(":").map(Number);
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: m.timeZone,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short",
  });
  const weekdayIndex: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  // Offset do fuso no instante `from` (suficiente para o horizonte de 8 dias).
  for (let add = 0; add < 8; add++) {
    const probe = new Date(from.getTime() + add * 86_400_000);
    const parts = Object.fromEntries(fmt.formatToParts(probe).map((x) => [x.type, x.value]));
    const wd = weekdayIndex[parts.weekday];
    if (!m.drawWeekdays.includes(wd)) continue;
    const localAsUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, hh, mm);
    const probeLocalAsUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute);
    const offset = probeLocalAsUtc - Math.floor(probe.getTime() / 60_000) * 60_000;
    const candidate = new Date(localAsUtc - offset);
    if (candidate.getTime() > from.getTime()) return candidate;
  }
  throw new Error("Calendário de sorteios inválido");
}
