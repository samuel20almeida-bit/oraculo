import { z } from "zod";
import { createPasswordReset, RESET_MINUTES } from "@/server/auth";
import { emailConfigured, resetEmail, sendEmail } from "@/server/email";
import { fail, handler, rateLimited } from "@/server/http";

const schema = z.object({ email: z.email("e-mail inválido").max(200) });

/** Endereço público do site para montar o link (nunca o cabeçalho Host, que o visitante controla). */
function publicUrl(req: Request): string {
  const fixed = process.env.ORACULO_PUBLIC_URL;
  if (fixed) return fixed.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return new URL(req.url).origin;
}

export const POST = handler({ schema, auth: false }, async ({ req, body }) => {
  if (rateLimited(req, "forgot", 5)) return fail("Muitos pedidos. Aguarde um minuto.", 429, "limite");
  if (!emailConfigured()) return fail("O envio de e-mails ainda não está ativo.", 503, "email");
  const reset = await createPasswordReset(body.email);
  if (reset) {
    const link = `${publicUrl(req)}/redefinir-senha?token=${reset.token}`;
    try {
      await sendEmail({ to: reset.user.email, ...resetEmail(reset.user.name, link, RESET_MINUTES) });
    } catch (e) {
      // A resposta é a mesma: quem pede não descobre se a conta existe nem se o envio falhou.
      console.error("[oraculo] envio do e-mail de redefinição falhou", e);
    }
  }
  return { ok: true };
});
