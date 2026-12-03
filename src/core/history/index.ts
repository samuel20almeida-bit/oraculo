/**
 * HISTÓRICO DE SORTEIOS
 *
 * Contas sobre os concursos que já aconteceram: quantas vezes cada dezena
 * saiu, há quantos concursos não sai, como os sorteios se distribuem e o que
 * uma combinação teria acertado em cada um deles. Tudo aqui descreve o
 * passado. Os sorteios são independentes: nenhuma dessas contas muda a
 * chance de um jogo no próximo concurso, e o gerador mostra isso junto do jogo.
 */
import { sampleWithoutReplacement, type Rng } from "../math/rng";
import { hypergeomPmf } from "../math/stats";

export interface Draw {
  contest: number;
  /** AAAA-MM-DD */
  date: string;
  /** Dezenas em ordem crescente. */
  numbers: number[];
}

export interface Range { min: number; max: number; drawn: number }

/** Confere o formato de um concurso; devolve o motivo da recusa ou `null`. */
export function drawProblem(d: Draw, r: Range): string | null {
  if (!Number.isInteger(d.contest) || d.contest < 1) return "número do concurso inválido";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || Number.isNaN(Date.parse(`${d.date}T12:00:00Z`))) return "data inválida";
  if (!Array.isArray(d.numbers) || d.numbers.length !== r.drawn) return `devem ser ${r.drawn} dezenas`;
  if (new Set(d.numbers).size !== r.drawn) return "dezenas repetidas";
  if (d.numbers.some((n) => !Number.isInteger(n) || n < r.min || n > r.max)) return `dezenas fora de ${r.min} a ${r.max}`;
  return null;
}

export interface NumberStat {
  n: number;
  /** Em quantos concursos da janela a dezena saiu. */
  count: number;
  /** Concursos desde a última vez que saiu (0 = saiu no último). `null` se não saiu na janela. */
  delay: number | null;
}

export interface HistoryStats {
  draws: number;
  first: Draw;
  last: Draw;
  numbers: NumberStat[];
  /** Vezes que cada dezena sairia, em média, se todas tivessem a mesma chance. */
  expectedCount: number;
  /** Concursos por quantidade de dezenas pares (índice = quantidade). */
  evens: number[];
  /** Concursos por quantidade de dezenas repetidas do concurso anterior. */
  repeats: number[];
  /** Soma das dezenas: menor, maior, média e a faixa central que reúne metade dos concursos. */
  sum: { min: number; max: number; mean: number; q1: number; q3: number };
  /** Concursos em que todas as dezenas ficaram até 31 (cabem em datas). */
  allUpTo31: number;
  /** Concursos com ao menos duas dezenas vizinhas (ex.: 14 e 15). */
  withNeighbors: number;
}

/** Estatísticas dos últimos `window` concursos (ou de todos). `draws` em ordem crescente de concurso. */
export function historyStats(draws: Draw[], r: Range, window?: number): HistoryStats {
  const slice = window && window < draws.length ? draws.slice(-window) : draws;
  if (!slice.length) throw new RangeError("Sem concursos no histórico.");
  const size = r.max - r.min + 1;
  const count = new Array<number>(size).fill(0);
  const lastSeen = new Array<number>(size).fill(-1);
  const evens = new Array<number>(r.drawn + 1).fill(0);
  const repeats = new Array<number>(r.drawn + 1).fill(0);
  const sums: number[] = [];
  let allUpTo31 = 0, withNeighbors = 0;
  // A repetição do primeiro concurso da janela usa o concurso anterior a ela, se existir.
  let prev: Set<number> | null = slice.length < draws.length ? new Set(draws[draws.length - slice.length - 1].numbers) : null;
  slice.forEach((d, i) => {
    let ev = 0, sum = 0, rep = 0, neighbors = false;
    d.numbers.forEach((n, k) => {
      count[n - r.min]++;
      lastSeen[n - r.min] = i;
      if (n % 2 === 0) ev++;
      sum += n;
      if (prev?.has(n)) rep++;
      if (k > 0 && n - d.numbers[k - 1] === 1) neighbors = true;
    });
    evens[ev]++;
    if (prev) repeats[rep]++;
    sums.push(sum);
    if (d.numbers[d.numbers.length - 1] <= 31) allUpTo31++;
    if (neighbors) withNeighbors++;
    prev = new Set(d.numbers);
  });
  const sorted = [...sums].sort((a, b) => a - b);
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  return {
    draws: slice.length,
    first: slice[0],
    last: slice[slice.length - 1],
    numbers: count.map((c, i) => ({ n: r.min + i, count: c, delay: lastSeen[i] < 0 ? null : slice.length - 1 - lastSeen[i] })),
    expectedCount: (slice.length * r.drawn) / size,
    evens,
    repeats,
    sum: { min: sorted[0], max: sorted[sorted.length - 1], mean: sums.reduce((a, b) => a + b, 0) / sums.length, q1: q(0.25), q3: q(0.75) },
    allUpTo31,
    withNeighbors,
  };
}

export const BASES = ["todas", "mais-sorteadas", "menos-sorteadas", "mais-atrasadas"] as const;
export type Base = (typeof BASES)[number];

export interface Filters {
  /** De onde saem as dezenas: todas, ou as 20 que lideram um dos rankings. */
  base: Base;
  /** Não repetir dezenas do último concurso. */
  avoidLast: boolean;
  /** Três pares e três ímpares (ou a divisão mais próxima disso). */
  balanceParity: boolean;
  /** Ao menos duas dezenas acima de 31, para fugir das datas de aniversário. */
  above31: boolean;
  /** Nenhuma dezena vizinha de outra. */
  noNeighbors: boolean;
  /** Combinação que nunca foi sorteada. */
  unseen: boolean;
}

export const DEFAULT_FILTERS: Filters = { base: "todas", avoidLast: false, balanceParity: false, above31: false, noNeighbors: false, unseen: true };

/** Tamanho do grupo usado quando a base não é "todas". */
export const BASE_SIZE = 20;

/** As dezenas de onde o gerador sorteia, conforme a base escolhida. */
export function basePool(stats: HistoryStats, base: Base, size = BASE_SIZE): number[] {
  const all = stats.numbers;
  if (base === "todas") return all.map((x) => x.n);
  const by: Record<Exclude<Base, "todas">, (a: NumberStat, b: NumberStat) => number> = {
    "mais-sorteadas": (a, b) => b.count - a.count || a.n - b.n,
    "menos-sorteadas": (a, b) => a.count - b.count || a.n - b.n,
    "mais-atrasadas": (a, b) => (b.delay ?? Infinity) - (a.delay ?? Infinity) || a.n - b.n,
  };
  return [...all].sort(by[base]).slice(0, size).map((x) => x.n).sort((a, b) => a - b);
}

const key = (numbers: number[]) => numbers.join("-");

/**
 * Sorteia um jogo que respeita os filtros. As dezenas saem ao acaso do grupo
 * escolhido; os filtros só descartam jogos, não tornam nenhum mais provável
 * de ser sorteado. Devolve `null` se os filtros não deixam jogo possível.
 */
export function generateFiltered(draws: Draw[], stats: HistoryStats, r: Range, f: Filters, rng: Rng, tries = 5000): number[] | null {
  const last = new Set(draws[draws.length - 1]?.numbers ?? []);
  const pool = basePool(stats, f.base).filter((n) => !f.avoidLast || !last.has(n));
  if (pool.length < r.drawn) return null;
  const seen = f.unseen ? new Set(draws.map((d) => key(d.numbers))) : null;
  const half = r.drawn / 2;
  for (let t = 0; t < tries; t++) {
    const game = sampleWithoutReplacement(rng, 0, pool.length - 1, r.drawn).map((i) => pool[i]).sort((a, b) => a - b);
    if (f.balanceParity) {
      const ev = game.filter((n) => n % 2 === 0).length;
      if (ev < Math.floor(half) || ev > Math.ceil(half)) continue;
    }
    if (f.above31 && game.filter((n) => n > 31).length < 2) continue;
    if (f.noNeighbors && game.some((n, i) => i > 0 && n - game[i - 1] === 1)) continue;
    if (seen?.has(key(game))) continue;
    return game;
  }
  return null;
}

export interface BacktestHit { contest: number; date: string; hits: number; numbers: number[] }

export interface Backtest {
  contests: number;
  first: Draw;
  last: Draw;
  /** Concursos por quantidade de acertos (índice = acertos), com a parcela esperada pela teoria. */
  rows: { hits: number; observed: number; observedShare: number; theoreticalShare: number }[];
  best: number;
  /** Os concursos de melhor resultado (a partir da menor faixa premiada), do mais recente ao mais antigo. */
  top: BacktestHit[];
  /** Quantos concursos teriam dado prêmio (faixa mínima da modalidade). */
  prized: number;
  meanHits: number;
  theoreticalMean: number;
  /** Custo de ter feito a mesma aposta simples em todos, ao preço de hoje, em centavos. */
  costCents: number;
}

/** O que uma combinação teria acertado em cada concurso real do histórico. */
export function backtest(draws: Draw[], r: Range, game: number[], opts: { minPrizeHits: number; priceCents: number; topLimit?: number }): Backtest {
  if (!draws.length) throw new RangeError("Sem concursos no histórico.");
  if (game.length !== r.drawn || new Set(game).size !== game.length || game.some((n) => !Number.isInteger(n) || n < r.min || n > r.max)) {
    throw new RangeError(`Escolha ${r.drawn} números diferentes, de ${r.min} a ${r.max}.`);
  }
  const mine = new Set(game);
  const counts = new Array<number>(r.drawn + 1).fill(0);
  const all: BacktestHit[] = [];
  let best = 0, total = 0;
  for (const d of draws) {
    let h = 0;
    for (const n of d.numbers) if (mine.has(n)) h++;
    counts[h]++;
    total += h;
    if (h > best) best = h;
    all.push({ contest: d.contest, date: d.date, hits: h, numbers: d.numbers });
  }
  // Sem nenhum concurso premiado, a lista mostra os de melhor resultado.
  const floor = Math.max(1, Math.min(best, opts.minPrizeHits));
  const top = all.filter((x) => x.hits >= floor);
  const prized = all.filter((x) => x.hits >= opts.minPrizeHits).length;
  const size = r.max - r.min + 1;
  return {
    contests: draws.length,
    first: draws[0],
    last: draws[draws.length - 1],
    rows: counts.map((observed, hits) => ({ hits, observed, observedShare: observed / draws.length, theoreticalShare: hypergeomPmf(size, r.drawn, r.drawn, hits) })),
    best,
    top: top.sort((a, b) => b.hits - a.hits || b.contest - a.contest).slice(0, opts.topLimit ?? 12),
    prized,
    meanHits: total / draws.length,
    theoreticalMean: (r.drawn * r.drawn) / size,
    costCents: draws.length * opts.priceCents,
  };
}

/** Lê "4-11-23-37-45-58" (parâmetro de endereço); `null` se não for um jogo válido. */
export function parseGameParam(text: string | undefined, r: Range): number[] | null {
  if (!text || !/^\d{1,3}(-\d{1,3})*$/.test(text)) return null;
  const game = text.split("-").map(Number).sort((a, b) => a - b);
  return game.length === r.drawn && new Set(game).size === game.length && game.every((n) => n >= r.min && n <= r.max) ? game : null;
}
