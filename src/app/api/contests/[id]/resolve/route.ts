import { z } from "zod";
import { fail, handler } from "@/server/http";
import { resolveContest } from "@/server/services";

const schema = z.object({
  /** Resultado oficial digitado: um item por sorteio, cada um com os números por pool. */
  result: z.array(z.array(z.array(z.number().int()).max(100)).max(4)).max(4).optional(),
});

export const POST = handler({ schema }, async ({ req, db, user, body }) => {
  const id = req.nextUrl.pathname.split("/").at(-2) ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Concurso não encontrado.", 404, "concurso");
  // Só quem registrou combinações para o concurso pode apurá-lo.
  const mine = await db.query(`select 1 from predictions where contest_id = $1 and user_id = $2 limit 1`, [id, user.id]);
  if (!mine.rows.length) return fail("Concurso não encontrado.", 404, "concurso");
  const contest = await resolveContest(db, id, body.result);
  return { contest };
});
