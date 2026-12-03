import { z } from "zod";
import { isDay } from "@/core/bets";
import { checkBets, createBet, deleteBet, setClaimed, setPrize } from "@/server/bets";
import { fail, handler, rateLimited } from "@/server/http";

const numbers = z.array(z.number().int().min(0).max(999)).max(100);
const game = z.array(numbers).min(1).max(4);
const day = z.string().refine(isDay, "data inválida");
const id = z.string().uuid();

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"), modalityId: z.string().max(60), game, drawDate: day,
    contest: z.string().trim().max(20).nullish(), costCents: z.number().int().min(0).max(100_000_000).nullish(), syndicateId: id.nullish(),
  }),
  z.object({ action: z.literal("check"), modalityId: z.string().max(60), drawDate: day, drawn: z.array(game).min(1).max(3) }),
  z.object({ action: z.literal("prize"), id, prize: z.boolean() }),
  z.object({ action: z.literal("claim"), id, claimed: z.boolean() }),
  z.object({ action: z.literal("delete"), id }),
]);

export const POST = handler({ schema }, async ({ req, db, user, body }) => {
  if (rateLimited(req, "bets", 60)) return fail("Muitas operações em sequência. Aguarde um minuto.", 429, "limite");
  switch (body.action) {
    case "create": return { id: (await createBet(db, user.id, body)).id };
    case "check": return { checked: await checkBets(db, user.id, body.modalityId, body.drawDate, body.drawn) };
    case "prize": await setPrize(db, user.id, body.id, body.prize); return { ok: true };
    case "claim": await setClaimed(db, user.id, body.id, body.claimed); return { ok: true };
    case "delete": await deleteBet(db, user.id, body.id); return { ok: true };
  }
});
