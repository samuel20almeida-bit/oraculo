import { z } from "zod";
import { resetPassword, startSession } from "@/server/auth";
import { fail, handler, rateLimited } from "@/server/http";

const schema = z.object({ token: z.string().min(20).max(200), password: z.string().min(8, "use ao menos 8 caracteres").max(200) });

export const POST = handler({ schema, auth: false }, async ({ req, body }) => {
  if (rateLimited(req, "reset", 10)) return fail("Muitas tentativas. Aguarde um minuto.", 429, "limite");
  const user = await resetPassword(body.token, body.password);
  await startSession(user.id);
  return { ok: true };
});
