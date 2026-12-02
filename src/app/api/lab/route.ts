import { z } from "zod";
import { fail, handler, rateLimited } from "@/server/http";
import { labHypotheses, labModels, labPrecision, labSensitivity } from "@/server/services";

const schema = z.object({
  experiment: z.enum(["sensibilidade", "precisao", "hipoteses", "modelos"]),
  modalityId: z.string().max(60),
  dataset: z.enum(["oficial", "gemeo-digital", "controle-uniforme"]).default("gemeo-digital"),
  epsilon: z.number().gt(0).max(1).default(1e-9),
  seed: z.string().trim().min(1).max(40).default("laplace"),
});

export const POST = handler({ schema }, async ({ req, db, user, body }) => {
  if (rateLimited(req, "lab", 30)) return fail("Muitos experimentos em sequência. Aguarde um minuto.", 429, "limite");
  switch (body.experiment) {
    case "sensibilidade": return { sensitivity: labSensitivity(body.modalityId, body.epsilon, body.seed) };
    case "precisao": return { precision: labPrecision(body.modalityId, body.seed) };
    case "hipoteses": return { hypotheses: await labHypotheses(db, body.modalityId, body.dataset, body.seed) };
    case "modelos": return { models: await labModels(db, user.id, body.modalityId, body.dataset, body.seed) };
  }
});
