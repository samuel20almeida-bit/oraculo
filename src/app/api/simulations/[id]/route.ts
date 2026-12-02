import { z } from "zod";
import { fail, handler } from "@/server/http";
import { getSimulation, setSaved } from "@/server/services";

const idOf = (pathname: string) => pathname.split("/").at(-1) ?? "";

export const GET = handler({}, async ({ req, db, user }) => {
  const simulation = await getSimulation(db, user.id, idOf(req.nextUrl.pathname));
  return simulation ? { simulation } : fail("Registro não encontrado.", 404, "registro");
});

const schema = z.object({ saved: z.boolean() });

export const PUT = handler({ schema }, async ({ req, db, user, body }) => ({
  simulation: await setSaved(db, user.id, idOf(req.nextUrl.pathname), body.saved),
}));
