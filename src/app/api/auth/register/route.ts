import { cookies } from "next/headers";
import { z } from "zod";
import { register, startSession } from "@/server/auth";
import { billingEnabled, claimPurchase, purchaseForSignup, REF_COOKIE } from "@/server/billing";
import { fail, handler, rateLimited } from "@/server/http";

const schema = z.object({
  name: z.string().trim().min(2, "informe seu nome").max(80),
  email: z.email("e-mail inválido").max(200),
  password: z.string().min(8, "a senha precisa de ao menos 8 caracteres").max(200),
  sessionId: z.string().max(220).optional(),
});

export const POST = handler({ schema, auth: false }, async ({ req, db, body }) => {
  if (rateLimited(req, "register", 8)) return fail("Muitas tentativas. Aguarde um minuto.", 429, "limite");
  // Com a venda ligada, o cadastro pede uma compra paga que ainda não tenha conta.
  let purchaseId: string | null = null;
  if (billingEnabled()) {
    purchaseId = await purchaseForSignup(db, { sessionId: body.sessionId, ref: (await cookies()).get(REF_COOKIE)?.value, email: body.email });
    if (!purchaseId) return fail("Não encontramos uma compra paga para este e-mail. Use o e-mail informado no pagamento.", 402, "compra");
  }
  const user = await register(body.email, body.name, body.password);
  if (purchaseId && !(await claimPurchase(db, purchaseId, user.id))) {
    await db.query(`delete from users where id = $1`, [user.id]);
    return fail("Esta compra já foi usada para criar uma conta. Entre com ela.", 409, "compra");
  }
  await startSession(user.id);
  return { user: { id: user.id, name: user.name, email: user.email } };
});
