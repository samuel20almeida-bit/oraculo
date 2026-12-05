/**
 * NOITE DO SORTEIO
 *
 * Regras puras da sala em que o grupo acompanha o resultado: qual sorteio a
 * sala mostra, em que ordem as dezenas entram e o que cada jogo tem a cada dezena.
 */

/** Nomes das faixas de acerto, por modalidade. */
const TIERS: Record<string, Record<number, string>> = {
  "mega-sena": { 4: "quadra", 5: "quina", 6: "sena" },
  quina: { 2: "duque", 3: "terno", 4: "quadra", 5: "quina" },
  lotofacil: { 11: "11 acertos", 12: "12 acertos", 13: "13 acertos", 14: "14 acertos", 15: "15 acertos" },
};

export const tierName = (modalityId: string, hits: number): string | null => TIERS[modalityId]?.[hits] ?? null;

export interface Target { modalityId: string; drawDate: string; games: number[][] }

/** Agrupa os jogos do bolão por modalidade e data de sorteio, do mais antigo ao mais novo. */
export function targets(bets: { modalityId: string; drawDate: string; game: number[][] }[], supported: (id: string) => boolean): Target[] {
  const map = new Map<string, Target>();
  for (const b of bets) {
    if (!supported(b.modalityId)) continue;
    const key = `${b.modalityId}_${b.drawDate}`;
    const t = map.get(key) ?? { modalityId: b.modalityId, drawDate: b.drawDate, games: [] };
    t.games.push(b.game[0]);
    map.set(key, t);
  }
  return [...map.values()].sort((a, b) => a.drawDate.localeCompare(b.drawDate) || a.modalityId.localeCompare(b.modalityId));
}

export const targetKey = (t: Pick<Target, "modalityId" | "drawDate">) => `${t.modalityId}_${t.drawDate}`;

/** O sorteio que a sala abre: o pedido, senão o próximo a acontecer, senão o mais recente. */
export function pickTarget(all: Target[], today: string, wanted?: string | null): Target | null {
  if (!all.length) return null;
  return all.find((t) => targetKey(t) === wanted) ?? all.find((t) => t.drawDate >= today) ?? all[all.length - 1];
}

/**
 * Ordem em que as dezenas entram na sala. A fonte dos resultados traz as dezenas
 * em ordem crescente; a sala embaralha de forma fixa por concurso, para todo o
 * grupo ver a mesma sequência.
 */
export function revealOrder(numbers: number[], seed: number): number[] {
  const out = [...numbers];
  let s = (seed * 2654435761) >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface GameState { game: number[]; index: number; hits: number; tier: string | null; missing: number | null }

/**
 * Situação de cada jogo com as dezenas já reveladas. `missing` é quanto falta para a
 * menor faixa premiada, enquanto ainda há dezenas suficientes por sair.
 */
export function standings(games: number[][], revealed: number[], total: number, modalityId: string, minPrize: number): GameState[] {
  const seen = new Set(revealed);
  const left = total - revealed.length;
  return games
    .map((game, index) => {
      const hits = game.filter((n) => seen.has(n)).length;
      const need = minPrize - hits;
      return { game, index, hits, tier: tierName(modalityId, hits), missing: need > 0 && need <= left ? need : null };
    })
    .sort((a, b) => b.hits - a.hits || a.index - b.index);
}
