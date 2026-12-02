import { z } from "zod";
import { pageContentSchema } from "@/content/pagina";
import { resetPageContent, savePageContent, undoPageContent } from "@/server/content";
import { fail, handler } from "@/server/http";
import { isAdmin } from "@/server/tracking";

/** Edição da página da campanha. Só quem administra o site. */
export const PUT = handler({ schema: pageContentSchema }, async ({ db, user, body }) => {
  if (!(await isAdmin(db, user))) return fail("Sem permissão para editar a página.", 403, "permissao");
  return { content: await savePageContent(db, user.id, body) };
});

const action = z.object({ action: z.enum(["restaurar-original", "desfazer"]) });

export const POST = handler({ schema: action }, async ({ db, user, body }) => {
  if (!(await isAdmin(db, user))) return fail("Sem permissão para editar a página.", 403, "permissao");
  if (body.action === "restaurar-original") { await resetPageContent(db); return { ok: true }; }
  const content = await undoPageContent(db, user.id);
  return content ? { content } : fail("Não há versão anterior para restaurar.", 409, "historico");
});
