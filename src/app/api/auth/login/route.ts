import { z } from "zod";
import { authenticate, startSession } from "@/server/auth";
import { fail, handler, rateLimited } from "@/server/http";

const schema = z.object({ email: z.string().max(200), password: z.string().max(200) });

export const POST = handler({ schema, auth: false }, async ({ req, body }) => {
  if (rateLimited(req, "login", 10)) return fail("Muitas tentativas. Aguarde um minuto.", 429, "limite");
  const user = await authenticate(body.email, body.password);
  await startSession(user.id);
  return { user: { id: user.id, name: user.name, email: user.email } };
});
