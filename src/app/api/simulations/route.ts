import { z } from "zod";
import { fail, handler, json, rateLimited } from "@/server/http";
import { listSimulations, startSimulation } from "@/server/services";

const schema = z.object({ modalityId: z.string().max(60) });

export const POST = handler({ schema }, async ({ req, db, user, body }) => {
  if (rateLimited(req, "simulate", 30)) return fail("Muitas simulações em sequência. Aguarde um minuto.", 429, "limite");
  return json({ simulation: await startSimulation(db, user.id, body.modalityId) }, 201);
});

export const GET = handler({}, async ({ req, db, user }) => ({
  simulations: await listSimulations(db, user.id, { savedOnly: req.nextUrl.searchParams.get("salvos") === "1" }),
}));
