import { z } from "zod";
import { handler } from "@/server/http";
import { updateAccount } from "@/server/services";

const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  defaultEnvironment: z.enum(["real", "ficcional"]).optional(),
  playSequence: z.boolean().optional(),
});

export const PUT = handler({ schema }, async ({ db, user, body }) => {
  await updateAccount(db, user.id, body);
  return { ok: true };
});
