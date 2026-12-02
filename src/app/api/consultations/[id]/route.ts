import { fail, handler } from "@/server/http";
import { getPrediction } from "@/server/services";

export const GET = handler({}, async ({ req, db, user }) => {
  const prediction = await getPrediction(db, user.id, req.nextUrl.pathname.split("/").at(-1) ?? "");
  return prediction ? { prediction } : fail("Registro não encontrado.", 404, "registro");
});
