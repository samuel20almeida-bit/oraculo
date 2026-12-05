import { z } from "zod";
import { handler } from "@/server/http";
import { updateAccount } from "@/server/services";
import { markTour } from "@/server/tour";

const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  playSequence: z.boolean().optional(),
  reduceMotion: z.boolean().optional(),
  sound: z.boolean().optional(),
  haptics: z.boolean().optional(),
  remindEmail: z.boolean().optional(),
  /** Dispensa o roteiro de primeiros passos. */
  closeTour: z.literal(true).optional(),
});

export const PUT = handler({ schema }, async ({ db, user, body }) => {
  if (body.closeTour) await markTour(db, user, "fechado");
  await updateAccount(db, user.id, body);
  return { ok: true };
});
