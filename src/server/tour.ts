import "server-only";
import type { User } from "./auth";
import type { Db } from "./db";

/** Marcas guardadas em `users.tour`. As duas primeiras etapas vêm dos próprios registros. */
export const TOUR_MARKS = ["estatisticas", "reais", "fechado"] as const;
export type TourMark = (typeof TOUR_MARKS)[number];

/** Anota que a pessoa passou por uma etapa (uma vez só; não grava de novo se já existe). */
export async function markTour(db: Db, user: Pick<User, "id" | "tour">, mark: TourMark): Promise<void> {
  if (user.tour.includes(mark)) return;
  await db.query(`update users set tour = array_append(tour, $2) where id = $1 and not ($2 = any(tour))`, [user.id, mark]);
}

export interface TourStep { key: string; title: string; text: string; href: string; done: boolean }

/** Os quatro primeiros passos e o que já foi feito; `null` quando o roteiro foi concluído ou dispensado. */
export async function tourSteps(db: Db, user: Pick<User, "id" | "tour">): Promise<TourStep[] | null> {
  if (user.tour.includes("fechado")) return null;
  const { rows } = await db.query<{ sims: boolean; bets: boolean }>(
    `select exists(select 1 from simulations where user_id = $1) as sims, exists(select 1 from bets where user_id = $1) as bets`, [user.id]);
  const steps: TourStep[] = [
    { key: "simular", title: "Faça sua primeira simulação", text: "Escolha a modalidade e acompanhe a Sequência Laplace", href: "#inicio", done: rows[0].sims },
    { key: "registrar", title: "Anote um jogo que você fez", text: "Ele é conferido e o prazo de resgate passa a ser contado", href: "/jogos", done: rows[0].bets },
    { key: "estatisticas", title: "Abra as estatísticas", text: "Todos os concursos da Mega-Sena, da Lotofácil e da Quina", href: "/estatisticas", done: user.tour.includes("estatisticas") },
    { key: "reais", title: "Teste seus números nos concursos reais", text: "Veja o que eles teriam acertado em cada sorteio", href: "/e-se?reais=1", done: user.tour.includes("reais") },
  ];
  return steps.every((s) => s.done) ? null : steps;
}
