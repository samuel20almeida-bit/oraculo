import { z } from "zod";
import { register, startSession } from "@/server/auth";
import { fail, handler, rateLimited } from "@/server/http";

const schema = z.object({
  name: z.string().trim().min(2, "informe seu nome").max(80),
  email: z.email("e-mail inválido").max(200),
  password: z.string().min(8, "a senha precisa de ao menos 8 caracteres").max(200),
});

export const POST = handler({ schema, auth: false }, async ({ req, body }) => {
  if (rateLimited(req, "register", 8)) return fail("Muitas tentativas. Aguarde um minuto.", 429, "limite");
  const user = await register(body.email, body.name, body.password);
  await startSession(user.id);
  return { user: { id: user.id, name: user.name, email: user.email } };
});
