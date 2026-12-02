import { z } from "zod";
import { fail, handler, rateLimited } from "@/server/http";
import { recordEvent, TRACK_EVENTS } from "@/server/tracking";

const text = (max: number) => z.string().trim().min(1).max(max);

const schema = z.object({
  name: z.enum(TRACK_EVENTS),
  props: z.record(z.string().max(20), z.union([z.string().max(40), z.number().finite()])).refine((p) => Object.keys(p).length <= 4, "propriedades demais").default({}),
  visitor: z.uuid(),
  session: z.uuid(),
  path: text(100),
  device: z.enum(["celular", "desktop"]),
  referrerHost: text(120).optional(),
  utm_source: text(80).optional(),
  utm_medium: text(80).optional(),
  utm_campaign: text(80).optional(),
  utm_content: text(80).optional(),
  utm_term: text(80).optional(),
});

/** Recebe um evento do navegador. Não lê cookies, não grava IP. */
export const POST = handler({ schema, auth: false }, async ({ req, db, body }) => {
  if (rateLimited(req, "track", 180)) return fail("Muitos eventos.", 429, "limite");
  await recordEvent(db, body);
  return { ok: true };
});
