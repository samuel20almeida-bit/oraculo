import { z } from "zod";
import { MAX_GAMES_PER_CONSULTATION } from "@/core/horizon";
import { handler, json } from "@/server/http";
import { consult, listPredictions } from "@/server/services";

const schema = z.object({
  modalityId: z.string().max(60),
  environment: z.enum(["real", "ficcional"]),
  quantity: z.number().int().min(1).max(MAX_GAMES_PER_CONSULTATION),
  contestNumber: z.number().int().positive().max(1_000_000).optional(),
  drawAt: z.iso.datetime({ offset: true }).optional(),
  epsilon: z.number().min(0).max(1).optional(),
});

export const POST = handler({ schema }, async ({ db, user, body }) => json({ prediction: await consult(db, user, body) }, 201));

export const GET = handler({}, async ({ db, user }) => ({ predictions: await listPredictions(db, user.id) }));
