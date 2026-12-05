import "server-only";
import type { User } from "./auth";
import type { Db } from "./db";

/** Marcas guardadas em `users.tour`. As etapas do bolão vêm dos próprios registros. */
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
  const { rows } = await db.query<{ made: boolean; games: boolean; shared: boolean }>(
    `select exists(select 1 from syndicates where user_id = $1) as made,
            exists(select 1 from bets where user_id = $1 and syndicate_id is not null) as games,
            exists(select 1 from syndicates where user_id = $1 and share_token is not null) as shared`, [user.id]);
  const steps: TourStep[] = [
    { key: "bolao", title: "Crie o seu bolão", text: "Dê um nome e inclua quem vai participar", href: "/boloes", done: rows[0].made },
    { key: "jogos", title: "Calcule os jogos do grupo", text: "Pessoas e valor por pessoa viram jogos diferentes, nenhum repetido", href: "/boloes", done: rows[0].games },
    { key: "link", title: "Mande o link no grupo", text: "Todos acompanham cotas, pagamentos e jogos sem precisar de conta", href: "/boloes", done: rows[0].shared },
    { key: "reais", title: "Teste seus números nos concursos reais", text: "Veja o que eles teriam acertado em cada sorteio", href: "/e-se?reais=1", done: user.tour.includes("reais") },
  ];
  return steps.every((s) => s.done) ? null : steps;
}
