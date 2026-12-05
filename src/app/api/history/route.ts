import { z } from "zod";
import { isDay } from "@/core/bets";
import { backtest, BASES, generateFiltered, historyStats } from "@/core/history";
import { systemRng } from "@/core/math/rng";
import { addDraw, hasHistory, historyRange, loadDraws, syncDraws } from "@/server/draws";
import { fail, handler, rateLimited } from "@/server/http";
import { markTour } from "@/server/tour";
import { isAdmin } from "@/server/tracking";

const WINDOWS = [0, 100, 500] as const;
const numbers = z.array(z.number().int().min(0).max(999)).min(1).max(60);
const modalityId = z.string().max(60).default("mega-sena");

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("generate"), modalityId,
    window: z.number().int().refine((w) => (WINDOWS as readonly number[]).includes(w), "janela inválida").default(0),
    filters: z.object({
      base: z.enum(BASES), avoidLast: z.boolean(), balanceParity: z.boolean(), above31: z.boolean(), noNeighbors: z.boolean(), unseen: z.boolean(),
    }),
  }),
  z.object({ action: z.literal("backtest"), modalityId, game: numbers }),
  z.object({ action: z.literal("sync"), modalityId }),
  z.object({ action: z.literal("add"), modalityId, contest: z.number().int().min(1).max(1_000_000), date: z.string().refine(isDay, "data inválida"), numbers }),
]);

export const POST = handler({ schema }, async ({ req, db, user, body }) => {
  if (rateLimited(req, "history", 60)) return fail("Muitas operações em sequência. Aguarde um minuto.", 429, "limite");
  if (!hasHistory(body.modalityId)) return fail("Ainda não há histórico de sorteios para esta modalidade.", 404, "modalidade");
  const id = body.modalityId;
  const range = historyRange(id);
  switch (body.action) {
    case "generate": {
      const draws = await loadDraws(db, id);
      const game = generateFiltered(draws, historyStats(draws, range, body.window || undefined), range, body.filters, systemRng);
      if (!game) return fail("Nenhum jogo atende a todos esses filtros juntos. Desmarque algum.", 400, "filtros");
      return { game };
    }
    case "backtest": {
      try {
        const report = backtest(await loadDraws(db, id), range, [...body.game].sort((a, b) => a - b), range);
        await markTour(db, user, "reais");
        return { report };
      } catch (e) {
        if (e instanceof RangeError) return fail(e.message, 400, "combinacao");
        throw e;
      }
    }
    case "sync":
    case "add": {
      if (!(await isAdmin(db, user))) return fail("Sem permissão para alterar o histórico.", 403, "permissao");
      return body.action === "sync" ? syncDraws(db, id) : addDraw(db, id, { contest: body.contest, date: body.date, numbers: body.numbers });
    }
  }
});
