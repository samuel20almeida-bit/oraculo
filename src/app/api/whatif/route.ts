import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getModality, hasModality } from "@/core/modalities";
import { whatIf, WHATIF_MAX, WHATIF_MIN } from "@/core/whatif";
import { fail, handler, rateLimited } from "@/server/http";

const schema = z.object({
  modalityId: z.string().max(60),
  game: z.array(z.array(z.number().int().min(0).max(999)).max(100)).max(4),
  trials: z.number().int().min(WHATIF_MIN).max(WHATIF_MAX).default(10_000),
  seed: z.string().trim().min(1).max(40).optional(),
});

export const POST = handler({ schema }, async ({ req, body }) => {
  if (rateLimited(req, "whatif", 30)) return fail("Muitas simulações em sequência. Aguarde um minuto.", 429, "limite");
  if (!hasModality(body.modalityId)) return fail("Modalidade desconhecida.", 404, "modalidade");
  const game = body.game.map((g) => [...g].sort((a, b) => a - b));
  try {
    return { report: whatIf(getModality(body.modalityId), game, body.trials, body.seed ?? randomBytes(6).toString("hex")) };
  } catch (e) {
    if (e instanceof RangeError) return fail(e.message, 400, "combinacao");
    throw e;
  }
});
